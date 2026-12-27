
import express from "express";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import jwt from "jsonwebtoken";
import { google } from "googleapis";
import "dotenv/config";
import crypto from "node:crypto";
import { discoverJobLeads } from "./job-lead-automation.js";
import clientCenterFiles from "./client-center-files.js";

const app = express();
app.set("trust proxy", 1); // Render runs this service behind one trusted proxy.
app.disable("x-powered-by");
app.use(helmet());
app.use(express.json({ limit: "150kb" }));

const allowedOrigin = process.env.FRONTEND_ORIGIN;

app.use(cors({
  origin: allowedOrigin,
  methods: ["GET", "POST", "PUT", "DELETE"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: "draft-7",
  legacyHeaders: false
});

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false
});

function requireEnv(name) {
  if (!process.env[name]) {
    throw new Error(`Missing environment variable: ${name}`);
  }
  return process.env[name];
}

function isDigits(value) {
  return typeof value === "string" && value.length > 0 &&
    [...value].every(character => character >= "0" && character <= "9");
}

function isValidCalendarMonth(value) {
  if (typeof value !== "string" || value.length !== 7) return false;
  const [yearText, monthText] = value.split("-");
  if (!isDigits(yearText) || yearText.length !== 4 ||
      !isDigits(monthText) || monthText.length !== 2) return false;
  const year = Number(yearText);
  const month = Number(monthText);
  return year >= 1 && month >= 1 && month <= 12;
}

function isValidCalendarDate(value) {
  if (typeof value !== "string" || value.length !== 10) return false;
  const [yearText, monthText, dayText] = value.split("-");
  if (!isDigits(yearText) || yearText.length !== 4 ||
      !isDigits(monthText) || monthText.length !== 2 ||
      !isDigits(dayText) || dayText.length !== 2) return false;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return year >= 1 && month >= 1 && month <= 12 &&
    day >= 1 && parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day;
}

function auth(req, res, next) {
  const value = req.headers.authorization || "";
  const token = value.startsWith("Bearer ")
    ? value.slice(7)
    : "";

  try {
    req.owner = jwt.verify(
      token,
      requireEnv("JWT_SECRET"),
      { issuer: "robert-portfolio" }
    );
    next();
  } catch {
    res.status(401).json({
      error: "Please sign in again."
    });
  }
}

async function buffer(query, variables = {}) {
  const response = await fetch("https://api.buffer.com", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${requireEnv("BUFFER_API_KEY")}`
    },
    body: JSON.stringify({ query, variables })
  });

  const payload = await response.json();

  if (!response.ok || payload.errors?.length) {
    throw new Error(
      payload.errors?.[0]?.message ||
      "Buffer API request failed"
    );
  }

  return payload.data;
}

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

// ============================================
// OWNER LOGIN
// ============================================

app.post("/api/login", loginLimiter, async (req, res) => {
  const password = String(req.body?.password || "");
  const configuredPassword = requireEnv("OWNER_PASSWORD");
  const submitted = Buffer.from(password, "utf8");
  const expected = Buffer.from(configuredPassword, "utf8");
  const valid =
    submitted.length === expected.length &&
    crypto.timingSafeEqual(submitted, expected);

  if (!valid) {
    return res.status(401).json({
      error: "Incorrect owner password."
    });
  }

  const token = jwt.sign(
    { role: "owner" },
    requireEnv("JWT_SECRET"),
    {
      expiresIn: "2h",
      issuer: "robert-portfolio",
      audience: "social-studio"
    }
  );

  res.json({
    token,
    expiresIn: 7200
  });
});

// ============================================
// BUFFER CHANNELS
// ============================================

app.get("/api/channels", apiLimiter, auth, async (_req, res) => {
  try {
    const query = `
      query {
        account {
          organizations {
            id
            name
          }
        }
      }
    `;

    const data = await buffer(query);
    const organizations = data.account?.organizations || [];

    if (!organizations.length) {
      return res.json({ channels: [] });
    }

    const orgId =
      process.env.BUFFER_ORGANIZATION_ID ||
      organizations[0].id;

    const result = await buffer(
      `
      query Channels($orgId: OrganizationId!) {
        channels(input: {
          organizationId: $orgId
        }) {
          id
          name
          service
          descriptor
        }
      }
      `,
      { orgId }
    );

    res.json({
      channels: result.channels || []
    });

  } catch (e) {
    res.status(502).json({ error: e.message });
  }
});

// ============================================
// BUFFER POSTS
// ============================================

app.get("/api/posts", apiLimiter, auth, async (_req, res) => {
  try {
    const orgs = await buffer(`
      query {
        account {
          organizations {
            id
            name
          }
        }
      }
    `);

    const orgId =
      process.env.BUFFER_ORGANIZATION_ID ||
      orgs.account?.organizations?.[0]?.id;

    if (!orgId) {
      return res.json({ posts: [] });
    }

    const data = await buffer(
      `
      query Posts($orgId: OrganizationId!) {
        posts(
          first: 30,
          input: { organizationId: $orgId }
        ) {
          edges {
            node {
              id
              text
              dueAt
              status
              channelId
            }
          }
        }
      }
      `,
      { orgId }
    );

    const posts = (data.posts?.edges || [])
      .map(e => e.node);

    res.json({ posts });

  } catch (e) {
    res.status(502).json({ error: e.message });
  }
});

app.post("/api/posts", apiLimiter, auth, async (req, res) => {
  try {
    const {
      text,
      channelIds,
      mediaUrl,
      mediaType = "image",
      pinBoardId,
      pinTitle,
      youtubeTitle,
      youtubeCategoryId = "22",
      mode = "queue",
      dueAt
    } = req.body || {};

    if (
      typeof text !== "string" ||
      !text.trim() ||
      text.length > 5000
    ) {
      return res.status(400).json({
        error: "Post text is required (maximum 5,000 characters)."
      });
    }

    if (
      !Array.isArray(channelIds) ||
      channelIds.length < 1 ||
      channelIds.length > 10
    ) {
      return res.status(400).json({
        error: "Select between 1 and 10 channels."
      });
    }

    if (!["image", "video", "none"].includes(mediaType)) {
      return res.status(400).json({
        error: "Invalid media type."
      });
    }

    if (mediaType !== "none" && !mediaUrl) {
      return res.status(400).json({
        error: "Provide a public media URL or select No media."
      });
    }

    if (mediaType === "none" && mediaUrl) {
      return res.status(400).json({
        error: "Choose Image or Video when supplying a media URL."
      });
    }

    if (mediaUrl) {
      let u;
      try {
        u = new URL(mediaUrl);
      } catch {
        return res.status(400).json({
          error: "Media URL is invalid."
        });
      }

      if (u.protocol !== "https:") {
        return res.status(400).json({
          error: "Media must use a public HTTPS URL."
        });
      }
    }

    if (
      typeof pinBoardId !== "string" ||
      pinBoardId.length > 200
    ) {
      return res.status(400).json({
        error: "Invalid Pinterest board service ID."
      });
    }

    if (
      typeof youtubeTitle !== "string" ||
      youtubeTitle.length > 100
    ) {
      return res.status(400).json({
        error: "YouTube title must be 100 characters or fewer."
      });
    }

    if (!["queue", "custom", "now"].includes(mode)) {
      return res.status(400).json({
        error: "Invalid scheduling mode."
      });
    }

    if (
      mode === "custom" &&
      (
        !dueAt ||
        !Number.isFinite(Date.parse(dueAt)) ||
        Date.parse(dueAt) <= Date.now()
      )
    ) {
      return res.status(400).json({
        error: "Choose a valid future publishing time."
      });
    }

    const orgId =
      process.env.BUFFER_ORGANIZATION_ID ||
      (await buffer(`
        query {
          account {
            organizations {
              id
            }
          }
        }
      `)).account.organizations[0].id;

    const channelData = await buffer(
      `
      query Channels($orgId: OrganizationId!) {
        channels(input: {
          organizationId: $orgId
        }) {
          id
          name
          service
        }
      }
      `,
      { orgId }
    );

    const allowed = new Map(
      (channelData.channels || []).map(c => [c.id, c])
    );

    const results = [];

    for (const channelId of channelIds) {
      const channel = allowed.get(channelId);

      if (!channel) {
        results.push({
          channelId,
          error: "Channel not found in your Buffer account."
        });
        continue;
      }

      const service = String(channel.service).toLowerCase();

      const needsMedia = [
        "instagram",
        "tiktok",
        "pinterest",
        "youtube"
      ].includes(service);

      if (needsMedia && !mediaUrl) {
        results.push({
          channelId,
          channelName: channel.name,
          error: `${service} requires media. Add a publicly accessible media URL.`
        });
        continue;
      }

      if (service === "youtube" && mediaType !== "video") {
        results.push({
          channelId,
          channelName: channel.name,
          error: "YouTube publishing requires a video URL."
        });
        continue;
      }

      if (
        service === "pinterest" &&
        (mediaType !== "image" || !pinBoardId)
      ) {
        results.push({
          channelId,
          channelName: channel.name,
          error: "Pinterest requires an image URL and board service ID."
        });
        continue;
      }

      const assets = mediaUrl
        ? [{ [mediaType]: { url: mediaUrl } }]
        : [];

      const metadata = {};

      if (service === "facebook") {
        metadata.facebook = { type: "post" };
      }

      if (service === "instagram") {
        metadata.instagram = {
          type: "post",
          shouldShareToFeed: true
        };
      }

      if (service === "pinterest") {
        metadata.pinterest = {
          boardServiceId: pinBoardId,
          ...(pinTitle ? { title: pinTitle } : {})
        };
      }

      if (service === "youtube") {
        if (!youtubeTitle.trim()) {
          results.push({
            channelId,
            channelName: channel.name,
            error: "YouTube requires a video title."
          });
          continue;
        }

        metadata.youtube = {
          title: youtubeTitle.trim(),
          categoryId: String(youtubeCategoryId || "22")
        };
      }

      const schedule =
        mode === "custom"
          ? "mode: customScheduled, dueAt: $dueAt"
          : mode === "now"
            ? "mode: shareNow"
            : "mode: addToQueue";

      const mutation = `
        mutation CreatePost(
          $text: String!,
          $channelId: ChannelId!,
          $assets: [AssetInput!]!,
          $metadata: PostInputMetaData,
          $dueAt: DateTime
        ) {
          createPost(input: {
            text: $text,
            channelId: $channelId,
            schedulingType: automatic,
            ${schedule},
            assets: $assets,
            metadata: $metadata
          }) {
            ... on PostActionSuccess {
              post {
                id
                text
                dueAt
                status
              }
            }
            ... on MutationError {
              message
            }
          }
        }
      `;

      try {
        const variables = {
          text: text.trim(),
          channelId,
          assets,
          metadata,
          ...(mode === "custom" ? { dueAt } : {})
        };

        const data = await buffer(mutation, variables);
        const created = data.createPost;

        if (created?.message) {
          results.push({
            channelId,
            channelName: channel.name,
            error: created.message
          });
        } else {
          results.push({
            channelId,
            channelName: channel.name,
            post: created?.post
          });
        }

      } catch (e) {
        results.push({
          channelId,
          channelName: channel.name,
          error: e.message
        });
      }
    }

    res.json({ results });

  } catch (e) {
    res.status(502).json({ error: e.message });
  }
});

// ============================================
// GOOGLE OAUTH
// ============================================

const oauthClient = () => new google.auth.OAuth2(
  requireEnv("GOOGLE_CLIENT_ID"),
  requireEnv("GOOGLE_CLIENT_SECRET"),
  requireEnv("GOOGLE_OAUTH_REDIRECT_URI")
);

// The refresh token is stored in Render Environment Variables.
// Notes themselves are stored in Google Drive.
// Calendar events are stored in Google Calendar.

function getGoogleRefreshToken() {
  return requireEnv("GOOGLE_REFRESH_TOKEN");
}

app.get("/auth/google/start", (req, res) => {
  const widget =
    req.query.widget === "calendar"
      ? "calendar"
      : "notes";

  const state = jwt.sign(
    {
      widget,
      nonce: crypto.randomBytes(16).toString("hex")
    },
    requireEnv("JWT_SECRET"),
    {
      expiresIn: "10m",
      issuer: "robert-portfolio-google"
    }
  );

  const oauth = oauthClient();

  const url = oauth.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: true,
    state,
    scope: [
      "openid",
      "email",
      "https://www.googleapis.com/auth/drive.file",
      "https://www.googleapis.com/auth/calendar.events"
    ]
  });

  res.redirect(url);
});

// ============================================
// GOOGLE OAUTH CALLBACK
// ============================================

app.get("/auth/google/callback", async (req, res) => {
  try {
    const state = jwt.verify(
      String(req.query.state || ""),
      requireEnv("JWT_SECRET"),
      { issuer: "robert-portfolio-google" }
    );

    if (!req.query.code) {
      throw new Error("Google authorization was cancelled.");
    }

    const oauth = oauthClient();

    const { tokens } = await oauth.getToken(
      String(req.query.code)
    );

    oauth.setCredentials(tokens);

    const userInfo = await google
      .oauth2({
        version: "v2",
        auth: oauth
      })
      .userinfo.get();

    const email = String(
      userInfo.data.email || ""
    ).toLowerCase();

    const allowedEmail = requireEnv(
      "GOOGLE_ALLOWED_EMAIL"
    ).toLowerCase();

    if (!email || email !== allowedEmail) {
      return res.status(403).send(
        "This Google account is not authorized for this portfolio."
      );
    }

    const hadPersistentRefreshToken = Boolean(
      process.env.GOOGLE_REFRESH_TOKEN
    );

    const refreshToken =
      tokens.refresh_token ||
      process.env.GOOGLE_REFRESH_TOKEN ||
      null;

    if (!refreshToken) {
      throw new Error(
        "Google did not return a refresh token. Remove this app from your Google Account permissions and try again."
      );
    }

    // Keep it available for this running process.
    // For persistence across Render restarts, add it once
    // as GOOGLE_REFRESH_TOKEN in Render Environment.

    process.env.GOOGLE_REFRESH_TOKEN = refreshToken;

    if (!hadPersistentRefreshToken) {
      const safeToken = String(refreshToken).replace(
        /[&<>"']/g,
        ch => ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;"
        }[ch])
      );

      return res.status(200).type("html").send(`
        <!doctype html>
        <html>
        <head>
          <meta name="viewport" content="width=device-width,initial-scale=1">
          <title>Finish Google Drive setup</title>
        </head>
        <body style="font-family:Arial,sans-serif;max-width:720px;margin:40px auto;padding:20px;line-height:1.5">
          <h2>One-time setup: save your Google refresh token</h2>
          <p>
            Copy the token below. In Render, open your backend service,
            go to Environment, and create a variable named
            <b>GOOGLE_REFRESH_TOKEN</b>. Paste the value there.
          </p>
          <p>
            Keep this token private. Do not put it in GitHub
            or send it in chat.
          </p>
          <textarea id="token" readonly style="width:100%;height:110px;box-sizing:border-box">${safeToken}</textarea>
          <p>
            <button onclick="navigator.clipboard.writeText(document.getElementById('token').value)">
              Copy token
            </button>
          </p>
          <p>
            After adding it to Render, redeploy your service
            and sign in again from your portfolio.
          </p>
        </body>
        </html>
      `);
    }

    const session = jwt.sign(
      {
        role: "google-user",
        email
      },
      requireEnv("JWT_SECRET"),
      {
        expiresIn: "30d",
        issuer: "robert-portfolio-google",
        audience: "portfolio-widgets"
      }
    );

    const frontend = requireEnv("FRONTEND_ORIGIN");

    res.redirect(
      `${frontend.replace(/\/+$/, "")}/?google_auth=${encodeURIComponent(session)}&widget=${state.widget}`
    );

  } catch (e) {
    res.status(400).send(
      `Google sign-in failed: ${String(
        e.message || "Please try again."
      )}`
    );
  }
});

// ============================================
// GOOGLE SESSION AUTHENTICATION
// ============================================

function googleSession(req, res, next) {
  const value = req.headers.authorization || "";

  try {
    const token = value.startsWith("Bearer ")
      ? value.slice(7)
      : "";

    req.googleSession = jwt.verify(
      token,
      requireEnv("JWT_SECRET"),
      {
        issuer: "robert-portfolio-google",
        audience: "portfolio-widgets"
      }
    );

    if (
      req.googleSession.email !==
      requireEnv("GOOGLE_ALLOWED_EMAIL").toLowerCase()
    ) {
      throw new Error("Not authorized");
    }

    next();

  } catch {
    res.status(401).json({
      error: "Please connect your Google account again."
    });
  }
}

async function googleAuth() {
  const oauth = oauthClient();

  oauth.setCredentials({
    refresh_token: getGoogleRefreshToken()
  });

  return oauth;
}

// ============================================
// GOOGLE DRIVE NOTES
// ============================================

async function driveNotesFile(authClient) {
  const drive = google.drive({
    version: "v3",
    auth: authClient
  });

  const found = await drive.files.list({
    q: "name='portfolio-notes.json' and trashed=false",
    spaces: "drive",
    fields: "files(id,name)",
    pageSize: 10
  });

  return {
    drive,
    file: found.data.files?.[0] || null
  };
}

// Get saved notes
app.get(
  "/api/notes",
  apiLimiter,
  googleSession,
  async (_req, res) => {
    try {
      const authClient = await googleAuth();
      const { drive, file } = await driveNotesFile(authClient);

      if (!file) {
        return res.json({ text: "" });
      }

      const response = await drive.files.get(
        {
          fileId: file.id,
          alt: "media"
        },
        {
          responseType: "text"
        }
      );

      let data = {};

      try {
        data = JSON.parse(response.data || "{}");
      } catch {
        data = {};
      }

      res.json({
        text:
          typeof data.text === "string"
            ? data.text
            : ""
      });

    } catch {
      res.status(502).json({
        error: "Google Drive notes sync failed. Check your Google Drive authorization."
      });
    }
  }
);

// Save notes to Google Drive
app.put(
  "/api/notes",
  apiLimiter,
  googleSession,
  async (req, res) => {
    try {
      const text = req.body?.text;

      if (
        typeof text !== "string" ||
        text.length > 30000
      ) {
        return res.status(400).json({
          error: "Notes must be text up to 30,000 characters."
        });
      }

      const authClient = await googleAuth();

      const { drive, file } =
        await driveNotesFile(authClient);

      const media = {
        mimeType: "application/json",
        body: JSON.stringify({
          text,
          updatedAt: new Date().toISOString()
        })
      };

      if (file) {
        await drive.files.update({
          fileId: file.id,
          media,
          fields: "id,name"
        });
      } else {
        await drive.files.create({
          requestBody: {
            name: "portfolio-notes.json",
            mimeType: "application/json"
          },
          media,
          fields: "id,name"
        });
      }

      res.json({ ok: true });

    } catch {
      res.status(502).json({
        error: "Google Drive could not save your notes. Check your Google authorization."
      });
    }
  }
);

// ============================================
// GOOGLE CALENDAR
// ============================================

// Load events for a month
app.get(
  "/api/calendar",
  apiLimiter,
  googleSession,
  async (req, res) => {
    try {
      const month = String(req.query.month || "");

      if (!isValidCalendarMonth(month)) {
        return res.status(400).json({
          error: "Choose a valid calendar month."
        });
      }

      const [year, mon] = month
        .split("-")
        .map(Number);

      const start = new Date(
        Date.UTC(year, mon - 1, 1)
      );

      const end = new Date(
        Date.UTC(year, mon, 1)
      );

      const calendar = google.calendar({
        version: "v3",
        auth: await googleAuth()
      });

      const result = await calendar.events.list({
        calendarId: "primary",
        timeMin: start.toISOString(),
        timeMax: end.toISOString(),
        singleEvents: true,
        orderBy: "startTime",
        maxResults: 250
      });

      const events = (result.data.items || [])
        .map(ev => ({
          id: ev.id,
          title: ev.summary || "(Untitled event)",
          date:
            ev.start?.date ||
            (
              ev.start?.dateTime
                ? ev.start.dateTime.slice(0, 10)
                : ""
            )
        }))
        .filter(ev => ev.id && ev.date);

      res.json({ events });

    } catch {
      res.status(502).json({
        error: "Google Calendar sync failed. Check your Google Calendar authorization."
      });
    }
  }
);

// Add calendar event
app.post(
  "/api/calendar",
  apiLimiter,
  googleSession,
  async (req, res) => {
    try {
      const { date, title } = req.body || {};

      if (
        typeof date !== "string" ||
        !isValidCalendarDate(date) ||
        typeof title !== "string" ||
        !title.trim() ||
        title.length > 120
      ) {
        return res.status(400).json({
          error: "Enter a valid date and event title (maximum 120 characters)."
        });
      }

      const calendar = google.calendar({
        version: "v3",
        auth: await googleAuth()
      });

      const next = new Date(date + "T00:00:00Z");
      next.setUTCDate(next.getUTCDate() + 1);

      const result = await calendar.events.insert({
        calendarId: "primary",
        requestBody: {
          summary: title.trim(),
          start: { date },
          end: {
            date: next.toISOString().slice(0, 10)
          }
        }
      });

      res.json({
        ok: true,
        id: result.data.id
      });

    } catch {
      res.status(502).json({
        error: "Google Calendar could not save this event. Check your Google authorization."
      });
    }
  }
);

// Delete calendar event
app.delete(
  "/api/calendar/:id",
  apiLimiter,
  googleSession,
  async (req, res) => {
    try {
      if (
        !/^[a-zA-Z0-9_@.-]{5,300}$/.test(req.params.id)
      ) {
        return res.status(400).json({
          error: "Invalid calendar event."
        });
      }

      const calendar = google.calendar({
        version: "v3",
        auth: await googleAuth()
      });

      await calendar.events.delete({
        calendarId: "primary",
        eventId: req.params.id
      });

      res.json({ ok: true });

    } catch {
      res.status(502).json({
        error: "Google Calendar could not delete this event."
      });
    }
  }
);

// ============================================
// AI ASSISTANT - GEMINI 3.8 FLASH (INTERACTIONS API)
// API key stays securely in Render Environment
// ============================================
app.post("/api/assistant", apiLimiter, auth, async (req, res) => {
  const prompt = String(req.body?.prompt || "").trim();

  if (!prompt || prompt.length > 6000) {
    return res.status(400).json({
      error: "Enter a prompt of up to 6,000 characters."
    });
  }

  try {
    const apiKey = requireEnv("GEMINI_API_KEY");

    // Retry temporary overload / rate-limit / server errors up to 3 attempts.
    // Delays: 1.5 seconds, then 3 seconds. Other errors are returned immediately.
    let response;
    let data;

    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        response = await fetch(
          "https://generativelanguage.googleapis.com/v1beta/interactions",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": apiKey,
              "Api-Revision": "2026-05-20"
            },
            body: JSON.stringify({
              model: "gemini-3.8-flash",
              input: prompt,
              system_instruction: "You are a friendly and professional AI assistant on a virtual assistant portfolio website. Help users with writing, grammar, email drafting, summaries, planning, productivity, coding, and general questions. Give clear, useful, accurate answers. Keep responses easy to understand.",
              generation_config: {
                max_output_tokens: 700,
                thinking_level: "low"
              },
              store: false
            })
          }
        );

        data = await response.json();

        const temporaryFailure = response.status === 429 || response.status === 500 ||
          response.status === 502 || response.status === 503 || response.status === 504;

        if (response.ok || !temporaryFailure || attempt === 3) {
          break;
        }

        console.warn(`Gemini temporary error (HTTP ${response.status}); retrying attempt ${attempt + 1}/3.`);
        await new Promise(resolve => setTimeout(resolve, attempt * 1500));
      } catch (fetchError) {
        if (attempt === 3) throw fetchError;
        console.warn(`Gemini network error; retrying attempt ${attempt + 1}/3.`);
        await new Promise(resolve => setTimeout(resolve, attempt * 1500));
      }
    }

    if (!response.ok) {
      console.error("Gemini Interactions API error:", data.error);
      return res.status(502).json({
        error: data.error?.message || "Gemini AI request failed. Please try again."
      });
    }

    // The Interactions API exposes the final text as output_text in
    // supported responses; the steps fallback handles raw REST responses.
    let reply = typeof data.output_text === "string" ? data.output_text.trim() : "";

    if (!reply && Array.isArray(data.steps)) {
      reply = data.steps
        .filter(step => step.type === "model_output")
        .flatMap(step => Array.isArray(step.content) ? step.content : [])
        .filter(part => part.type === "text" && typeof part.text === "string")
        .map(part => part.text)
        .join("")
        .trim();
    }

    if (!reply && Array.isArray(data.output)) {
      reply = data.output
        .filter(part => part.type === "text" && typeof part.text === "string")
        .map(part => part.text)
        .join("")
        .trim();
    }

    if (!reply) {
      console.error("Gemini returned no readable text:", JSON.stringify(data).slice(0, 2000));
      return res.status(502).json({
        error: "Gemini did not return a text response. Please try again."
      });
    }

    return res.json({ reply });

  } catch (error) {
    console.error("AI assistant error:", error);
    return res.status(500).json({
      error: error.message || "AI assistant is currently unavailable."
    });
  }
});


// ============================================
// PRIVATE WORKSTATION DATA (OWNER ONLY)
// ============================================
// Protected by the existing owner JWT. Data is stored in the
// app-created portfolio-workstation.json file in the owner's Drive.
async function workstationDriveFile(authClient) {
  const drive = google.drive({ version: "v3", auth: authClient });
  const found = await drive.files.list({
    q: "name='portfolio-workstation.json' and trashed=false",
    spaces: "drive",
    fields: "files(id,name)",
    pageSize: 1
  });
  return { drive, file: found.data.files?.[0] || null };
}

app.get("/api/workstation/data", apiLimiter, auth, async (_req, res) => {
  try {
    const authClient = await googleAuth();
    const { drive, file } = await workstationDriveFile(authClient);
    if (!file) return res.json({ tasks: [], leads: [], notes: [], applications: [], clients: [], transactions: [], dailyChecklist: [], timeEntries: [], templates: [] });
    const response = await drive.files.get(
      { fileId: file.id, alt: "media" },
      { responseType: "text" }
    );
    let data = {};
    try { data = JSON.parse(response.data || "{}"); } catch { data = {}; }
    res.json({
      tasks: Array.isArray(data.tasks) ? data.tasks : [],
      leads: Array.isArray(data.leads) ? data.leads : [],
      notes: Array.isArray(data.notes) ? data.notes : [],
      applications: Array.isArray(data.applications) ? data.applications : [],
      clients: Array.isArray(data.clients) ? data.clients : [],
      transactions: Array.isArray(data.transactions) ? data.transactions : [],
      timeEntries: Array.isArray(data.timeEntries) ? data.timeEntries : [],
      templates: Array.isArray(data.templates) ? data.templates : [],
      dailyChecklist: Array.isArray(data.dailyChecklist) ? data.dailyChecklist : [],
      jobLeadAutomation: data.jobLeadAutomation && typeof data.jobLeadAutomation === "object" ? data.jobLeadAutomation : {}
    });
  } catch (error) {
    console.error("Workstation data load failed:", error.message);
    res.status(502).json({ error: "Could not load workstation data from Google Drive. Check the Google Drive connection." });
  }
});

app.put("/api/workstation/data", apiLimiter, auth, async (req, res) => {
  try {
    const data = req.body || {};
    const validArray = key => Array.isArray(data[key]) && data[key].length <= 500;
    if (!validArray("tasks") || !validArray("leads") || !validArray("notes") || !validArray("applications") || !validArray("clients") || !validArray("transactions") || !validArray("dailyChecklist") || !validArray("timeEntries") || !validArray("templates")) {
      return res.status(400).json({ error: "Each Workstation list must contain no more than 500 items." });
    }
    const payload = JSON.stringify({
      tasks: data.tasks,
      leads: data.leads,
      notes: data.notes,
      applications: data.applications,
      clients: data.clients,
      transactions: data.transactions,
      timeEntries: Array.isArray(data.timeEntries) ? data.timeEntries : [],
      dailyChecklist: Array.isArray(data.dailyChecklist) ? data.dailyChecklist : [],
      templates: Array.isArray(data.templates) ? data.templates : [],
      jobLeadAutomation: data.jobLeadAutomation && typeof data.jobLeadAutomation === "object" ? data.jobLeadAutomation : {},
      updatedAt: new Date().toISOString()
    });
    if (Buffer.byteLength(payload, "utf8") > 120 * 1024) {
      return res.status(413).json({ error: "Workstation data is too large (maximum 120 KB)." });
    }
    const authClient = await googleAuth();
    const { drive, file } = await workstationDriveFile(authClient);
    const media = { mimeType: "application/json", body: payload };
    if (file) {
      await drive.files.update({ fileId: file.id, media, fields: "id,name" });
    } else {
      await drive.files.create({
        requestBody: { name: "portfolio-workstation.json", mimeType: "application/json" },
        media,
        fields: "id,name"
      });
    }
    res.json({ ok: true, updatedAt: new Date().toISOString() });
  } catch (error) {
    console.error("Workstation data save failed:", error.message);
    res.status(502).json({ error: "Could not save workstation data to Google Drive. Check the Google Drive connection." });
  }
});


// Owner-only portable backup and confirmed restore for Workstation data.
app.get("/api/workstation/backup", apiLimiter, auth, async (_req, res) => {
  try {
    const authClient = await googleAuth();
    const { drive, file } = await workstationDriveFile(authClient);
    let backup = { tasks: [], leads: [], notes: [], applications: [], clients: [], transactions: [], dailyChecklist: [], timeEntries: [], templates: [], jobLeadAutomation: {} };
    if (file) {
      const response = await drive.files.get({ fileId: file.id, alt: "media" }, { responseType: "text" });
      try { backup = JSON.parse(response.data || "{}"); } catch { throw new Error("Saved Workstation data is not valid JSON; backup was stopped."); }
    }
    const payload = JSON.stringify(backup);
    if (Buffer.byteLength(payload, "utf8") > 120 * 1024) {
      return res.status(413).json({ error: "Saved Workstation data exceeds the 120 KB backup limit." });
    }
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="renzera-workstation-backup.json"');
    return res.status(200).send(payload);
  } catch (error) {
    console.error("Workstation backup failed:", error.message);
    return res.status(502).json({ error: "Could not create a Workstation backup from Google Drive." });
  }
});

app.post("/api/workstation/restore", apiLimiter, auth, async (req, res) => {
  try {
    const incoming = req.body?.backup;
    if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) {
      return res.status(400).json({ error: "Choose a valid Workstation backup file." });
    }
    const requiredKeys = ["tasks", "leads", "notes", "applications", "clients", "transactions"];
    const optionalKeys = ["dailyChecklist", "timeEntries", "templates"];
    for (const key of requiredKeys) {
      if (!Array.isArray(incoming[key]) || incoming[key].length > 500) {
        return res.status(400).json({ error: "Backup is invalid: each required Workstation list must contain no more than 500 items." });
      }
    }
    for (const key of optionalKeys) {
      if (incoming[key] !== undefined && (!Array.isArray(incoming[key]) || incoming[key].length > 500)) {
        return res.status(400).json({ error: "Backup is invalid: optional Workstation lists must contain no more than 500 items." });
      }
    }
    const restored = {
      tasks: incoming.tasks,
      leads: incoming.leads,
      notes: incoming.notes,
      applications: incoming.applications,
      clients: incoming.clients,
      transactions: incoming.transactions,
      timeEntries: Array.isArray(incoming.timeEntries) ? incoming.timeEntries : [],
      templates: Array.isArray(incoming.templates) ? incoming.templates : [],
      dailyChecklist: Array.isArray(incoming.dailyChecklist) ? incoming.dailyChecklist : [],
      jobLeadAutomation: incoming.jobLeadAutomation && typeof incoming.jobLeadAutomation === "object" && !Array.isArray(incoming.jobLeadAutomation) ? incoming.jobLeadAutomation : {},
      updatedAt: new Date().toISOString()
    };
    const payload = JSON.stringify(restored);
    if (Buffer.byteLength(payload, "utf8") > 120 * 1024) {
      return res.status(413).json({ error: "Backup exceeds the 120 KB Workstation storage limit." });
    }
    const authClient = await googleAuth();
    const { drive, file } = await workstationDriveFile(authClient);
    const media = { mimeType: "application/json", body: payload };
    if (file) {
      await drive.files.update({ fileId: file.id, media, fields: "id,name" });
    } else {
      await drive.files.create({
        requestBody: { name: "portfolio-workstation.json", mimeType: "application/json" },
        media,
        fields: "id,name"
      });
    }
    return res.json({ ok: true, restoredAt: restored.updatedAt });
  } catch (error) {
    console.error("Workstation restore failed:", error.message);
    return res.status(502).json({ error: "Could not restore Workstation data to Google Drive." });
  }
});

// Import an AI-generated lead batch. Owner JWT only; merge into the existing Drive CRM.
app.post("/api/workstation/leads/import", apiLimiter, auth, async (req, res) => {
  try {
    const incoming = Array.isArray(req.body?.leads) ? req.body.leads : [];
    if (!incoming.length || incoming.length > 50) {
      return res.status(400).json({ error: "Provide between 1 and 50 leads per import." });
    }
    const clean = incoming.map((item) => {
      const value = (key, max = 1000) => typeof item?.[key] === "string" ? item[key].trim().slice(0, max) : "";
      const name = value("name", 180) || value("role", 180);
      const company = value("company", 180) || value("employer", 180);
      const sourceUrl = value("sourceUrl", 2000) || value("url", 2000);
      if (!name || !company) return null;
      let safeUrl = "";
      if (sourceUrl) {
        try {
          const parsed = new URL(sourceUrl);
          if (parsed.protocol !== "https:") return null;
          safeUrl = parsed.toString();
        } catch { return null; }
      }
      return {
        id: crypto.randomUUID(),
        name,
        company,
        email: value("email", 180),
        service: value("service", 300) || value("role", 300),
        follow: value("follow", 10),
        status: "New",
        sourceUrl: safeUrl,
        location: value("location", 180),
        workSetup: value("workSetup", 100),
        salary: value("salary", 120),
        deadline: value("deadline", 80),
        qualifications: value("qualifications", 1200),
        fitNotes: value("fitNotes", 1200),
        leadType: value("leadType", 80) || "Job lead",
        dateAdded: new Date().toISOString()
      };
    }).filter(Boolean);
    if (!clean.length) {
      return res.status(400).json({ error: "No valid leads. Each lead needs a name/role and company/employer; source URLs must use HTTPS." });
    }

    const authClient = await googleAuth();
    const { drive, file } = await workstationDriveFile(authClient);
    let data = { tasks: [], leads: [], notes: [] };
    if (file) {
      const response = await drive.files.get({ fileId: file.id, alt: "media" }, { responseType: "text" });
      try { data = JSON.parse(response.data || "{}"); } catch { data = {}; }
    }
    data.tasks = Array.isArray(data.tasks) ? data.tasks : [];
    data.leads = Array.isArray(data.leads) ? data.leads : [];
    data.notes = Array.isArray(data.notes) ? data.notes : [];

    const keys = new Set(data.leads.map(l => {
      const url = String(l.sourceUrl || l.url || "").trim().toLowerCase();
      return url ? "url:" + url : "name:" + String(l.name || "").trim().toLowerCase() + "|" + String(l.company || "").trim().toLowerCase();
    }));
    const added = [];
    let duplicates = 0;
    for (const lead of clean) {
      const key = lead.sourceUrl
        ? "url:" + lead.sourceUrl.toLowerCase()
        : "name:" + lead.name.toLowerCase() + "|" + lead.company.toLowerCase();
      if (keys.has(key)) { duplicates++; continue; }
      keys.add(key);
      added.push(lead);
    }
    if (data.leads.length + added.length > 500) {
      return res.status(409).json({ error: "CRM capacity reached (500 leads). Delete or archive old leads before importing." });
    }
    const payload = JSON.stringify({
      tasks: data.tasks,
      leads: [...added, ...data.leads],
      notes: data.notes,
      applications: Array.isArray(data.applications) ? data.applications : [],
      clients: Array.isArray(data.clients) ? data.clients : [],
      transactions: Array.isArray(data.transactions) ? data.transactions : [],
      dailyChecklist: Array.isArray(data.dailyChecklist) ? data.dailyChecklist : [],
      timeEntries: Array.isArray(data.timeEntries) ? data.timeEntries : [],
      templates: Array.isArray(data.templates) ? data.templates : [],
      jobLeadAutomation: data.jobLeadAutomation && typeof data.jobLeadAutomation === "object" ? data.jobLeadAutomation : {},
      updatedAt: new Date().toISOString()
    });
    if (Buffer.byteLength(payload, "utf8") > 120 * 1024) {
      return res.status(413).json({ error: "Workstation data is too large (maximum 120 KB)." });
    }
    const media = { mimeType: "application/json", body: payload };
    if (file) {
      await drive.files.update({ fileId: file.id, media, fields: "id,name" });
    } else {
      await drive.files.create({
        requestBody: { name: "portfolio-workstation.json", mimeType: "application/json" },
        media,
        fields: "id,name"
      });
    }
    res.json({ ok: true, added: added.length, duplicates, invalid: incoming.length - clean.length, leads: added });
  } catch (error) {
    console.error("Workstation lead import failed:", error.message);
    res.status(502).json({ error: "Could not import leads into Google Drive. Check the Google Drive connection." });
  }
});



let jobDiscoveryInFlight = false;
app.post("/api/workstation/leads/discover", apiLimiter, auth, async (req, res) => {
  if (jobDiscoveryInFlight) return res.status(409).json({ error: "A job search is already running. Please wait." });
  jobDiscoveryInFlight = true;
  try {
    const authClient = await googleAuth();
    const { drive, file } = await workstationDriveFile(authClient);
    let data = { tasks: [], leads: [], notes: [], jobLeadAutomation: {} };
    if (file) {
      const response = await drive.files.get({ fileId: file.id, alt: "media" }, { responseType: "text" });
      try { data = JSON.parse(response.data || "{}"); } catch { data = {}; }
    }
    data.tasks = Array.isArray(data.tasks) ? data.tasks : [];
    data.leads = Array.isArray(data.leads) ? data.leads : [];
    data.notes = Array.isArray(data.notes) ? data.notes : [];
    const previous = data.jobLeadAutomation || {};
    const lastRun = Date.parse(previous.lastRunAt || "");
    const force = req.body?.force === true;
    if (!force && Number.isFinite(lastRun) && Date.now() - lastRun < 20 * 60 * 60 * 1000) {
      return res.json({ ok: true, skipped: true, reason: "Daily search already completed recently.", lastRunAt: previous.lastRunAt, added: 0, duplicates: 0, leads: [] });
    }
    const discovered = await discoverJobLeads(50);
    const existing = new Set(data.leads.map(l => {
      const url = String(l.sourceUrl || l.url || "").trim().toLowerCase();
      return url ? "url:" + url : "name:" + String(l.name || "").trim().toLowerCase() + "|" + String(l.company || "").trim().toLowerCase();
    }));
    const added = [];
    let duplicates = 0;
    for (const item of discovered) {
      const key = "url:" + item.sourceUrl.toLowerCase();
      if (existing.has(key)) { duplicates++; continue; }
      existing.add(key);
      added.push({
        id: crypto.randomUUID(), name: item.name, company: item.company, email: "",
        service: item.name, follow: "", status: "New", sourceUrl: item.sourceUrl,
        location: item.location, workSetup: item.workSetup, salary: item.salary,
        deadline: item.deadline, qualifications: item.qualifications, fitNotes: item.fitNotes,
        leadType: "Job lead", sourceName: item.sourceName, postedDate: item.postedDate,
        dateAdded: new Date().toISOString()
      });
    }
    if (data.leads.length + added.length > 500) return res.status(409).json({ error: "CRM capacity reached (500 leads). Archive older leads before importing." });
    const lastRunAt = new Date().toISOString();
    data.jobLeadAutomation = { lastRunAt, searched: discovered.length, added: added.length, duplicates };
    const payload = JSON.stringify({ tasks: data.tasks, leads: [...added, ...data.leads], notes: data.notes, applications: Array.isArray(data.applications) ? data.applications : [], clients: Array.isArray(data.clients) ? data.clients : [], transactions: Array.isArray(data.transactions) ? data.transactions : [], dailyChecklist: Array.isArray(data.dailyChecklist) ? data.dailyChecklist : [], timeEntries: Array.isArray(data.timeEntries) ? data.timeEntries : [], templates: Array.isArray(data.templates) ? data.templates : [], jobLeadAutomation: data.jobLeadAutomation, updatedAt: lastRunAt });
    if (Buffer.byteLength(payload, "utf8") > 120 * 1024) return res.status(413).json({ error: "Workstation data is too large (maximum 120 KB)." });
    const media = { mimeType: "application/json", body: payload };
    if (file) await drive.files.update({ fileId: file.id, media, fields: "id,name" });
    else await drive.files.create({ requestBody: { name: "portfolio-workstation.json", mimeType: "application/json" }, media, fields: "id,name" });
    res.json({ ok: true, skipped: false, searched: discovered.length, added: added.length, duplicates, lastRunAt, leads: added });
  } catch (error) {
    console.error("AI job lead discovery failed:", error.message);
    res.status(502).json({ error: error.message || "Could not search and import job leads." });
  } finally { jobDiscoveryInFlight = false; }
});

/* Workstation Calendar: owner-password session + server-side Google refresh token. */
app.get("/api/workstation/calendar", apiLimiter, auth, async (req, res) => {
  try {
    const month = String(req.query.month || "");
    if (!isValidCalendarMonth(month)) return res.status(400).json({ error: "Choose a valid calendar month." });
    const [year, mon] = month.split("-").map(Number);
    const start = new Date(Date.UTC(year, mon - 1, 1));
    const end = new Date(Date.UTC(year, mon, 1));
    const calendar = google.calendar({ version: "v3", auth: await googleAuth() });
    const result = await calendar.events.list({
      calendarId: "primary", timeMin: start.toISOString(), timeMax: end.toISOString(),
      singleEvents: true, orderBy: "startTime", maxResults: 250
    });
    const events = (result.data.items || []).map(ev => ({
      id: ev.id, title: ev.summary || "(Untitled event)",
      date: ev.start?.date || (ev.start?.dateTime ? ev.start.dateTime.slice(0, 10) : "")
    })).filter(ev => ev.id && ev.date);
    res.json({ events });
  } catch (error) {
    console.error("Workstation Calendar load failed:", error.message);
    res.status(502).json({ error: "Google Calendar could not load. Check the Google account connection in Render." });
  }
});

app.post("/api/workstation/calendar", apiLimiter, auth, async (req, res) => {
  try {
    const { date, title } = req.body || {};
    if (typeof date !== "string" || !isValidCalendarDate(date) ||
        typeof title !== "string" || !title.trim() || title.length > 120) {
      return res.status(400).json({ error: "Enter a valid date and event title (maximum 120 characters)." });
    }
    const next = new Date(date + "T00:00:00Z");
    next.setUTCDate(next.getUTCDate() + 1);
    const calendar = google.calendar({ version: "v3", auth: await googleAuth() });
    const result = await calendar.events.insert({
      calendarId: "primary",
      requestBody: { summary: title.trim(), start: { date }, end: { date: next.toISOString().slice(0, 10) } }
    });
    res.json({ ok: true, id: result.data.id });
  } catch (error) {
    console.error("Workstation Calendar create failed:", error.message);
    res.status(502).json({ error: "Google Calendar could not save this event." });
  }
});

app.delete("/api/workstation/calendar/:id", apiLimiter, auth, async (req, res) => {
  try {
    if (!/^[a-zA-Z0-9_@.-]{5,300}$/.test(req.params.id)) return res.status(400).json({ error: "Invalid calendar event." });
    const calendar = google.calendar({ version: "v3", auth: await googleAuth() });
    await calendar.events.delete({ calendarId: "primary", eventId: req.params.id });
    res.json({ ok: true });
  } catch (error) {
    console.error("Workstation Calendar delete failed:", error.message);
    res.status(502).json({ error: "Google Calendar could not delete this event." });
  }
});

// ============================================
// PASSWORD-PROTECTED CLIENT CENTER DOWNLOADS
// ============================================

const clientDownloadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: "draft-7",
  legacyHeaders: false
});

app.post("/api/client-center/download", clientDownloadLimiter, (req, res) => {
  const fileName = String(req.body?.fileName || "");
  const password = String(req.body?.password || "");
  const file = clientCenterFiles[fileName];

  if (!file || password.length > 512) {
    return res.status(400).json({ error: "Invalid file request." });
  }

  const configuredPassword = requireEnv("OWNER_PASSWORD");
  const submitted = Buffer.from(password, "utf8");
  const expected = Buffer.from(configuredPassword, "utf8");
  const valid = submitted.length === expected.length &&
    crypto.timingSafeEqual(submitted, expected);

  if (!valid) {
    return res.status(401).json({ error: "Incorrect password. Please try again." });
  }

  res.set({
    "Content-Type": "text/html; charset=utf-8",
    "Content-Disposition": 'inline; filename="' + fileName.replace(/[^a-zA-Z0-9._-]/g, "") + '"',
    "Cache-Control": "no-store, private",
    "X-Content-Type-Options": "nosniff"
  });
  return res.send(file);
});

// ============================================
// NOT FOUND
// ============================================

app.use((_req, res) => {
  res.status(404).json({
    error: "Not found"
  });
});

// ============================================
// START SERVER
// ============================================

const port = Number(process.env.PORT || 3000);

app.listen(port, () => {
  console.log(
    `Social Studio backend listening on ${port}`
  );
});
