
import express from "express";
import helmet from "helmet";
import cors from "cors";
import { rateLimit } from "express-rate-limit";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { google } from "googleapis";
import "dotenv/config";
import crypto from "node:crypto";
import { discoverJobLeads, getJobSourceDirectory, isTrustedJobPostingUrl } from "./job-lead-automation.js";
import clientCenterFiles from "./client-center-files.js";
import { registerAdvancedWorkstationRoutes } from "./advanced-workstation.js";
import { registerAiAssistantRoutes } from "./ai-assistant.js";
import { registerDigitalStoreRoutes } from "./digital-store.js";
import { isValidIsoDate, isValidIsoMonth } from "./date-validation.js";

const app = express();
app.set("trust proxy", 1); // Render runs this service behind one trusted proxy.
app.disable("x-powered-by");
app.use(helmet());
app.use(express.json({ limit: "600kb", verify: (req, _res, buffer) => { req.rawBody = Buffer.from(buffer); } }));

const allowedOrigin = "https://renzeracorpuz.site";

app.use(cors({
  origin: allowedOrigin,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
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

function auth(req, res, next) {
  const value = req.headers.authorization || "";
  const token = value.startsWith("Bearer ")
    ? value.slice(7)
    : "";

  try {
    req.owner = jwt.verify(
      token,
      requireEnv("JWT_SECRET"),
      { issuer: "robert-portfolio", audience: "social-studio" }
    );
    if (req.owner.role !== "owner") throw new Error("Owner access required.");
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
      "https://www.googleapis.com/auth/drive",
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

    const allowedEmails = requireEnv("GOOGLE_ALLOWED_EMAIL")
      .split(",")
      .map(value => value.trim().toLowerCase())
      .filter(Boolean);

    if (!email || !allowedEmails.includes(email)) {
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

    const allowedEmails = requireEnv("GOOGLE_ALLOWED_EMAIL")
      .split(",")
      .map(value => value.trim().toLowerCase())
      .filter(Boolean);

    if (!allowedEmails.includes(String(req.googleSession.email || "").toLowerCase())) {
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

      if (!isValidIsoMonth(month)) {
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
        !isValidIsoDate(date) ||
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
async function assistantHandler(req, res) {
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
}

// Public portfolio assistant remains available; private Workstation AI requires owner JWT.
app.post("/api/assistant", apiLimiter, assistantHandler);
app.post("/api/workstation/assistant", apiLimiter, auth, assistantHandler);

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

const clientLoginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 8, standardHeaders: "draft-7", legacyHeaders: false });
const clientTaskLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 20, standardHeaders: "draft-7", legacyHeaders: false });
const manilaDate = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
function clientAuth(req, res, next) {
  const value = req.headers.authorization || "";
  const token = value.startsWith("Bearer ") ? value.slice(7) : "";
  try {
    req.clientSession = jwt.verify(token, requireEnv("JWT_SECRET"), { issuer: "robert-portfolio", audience: "renzera-client" });
    if (req.clientSession.role !== "client" || !req.clientSession.clientId) throw new Error("Client access required.");
    next();
  } catch {
    res.status(401).json({ error: "Please sign in to your client portal again." });
  }
}
function readDriveJson(response) {
  let data = {};
  try { data = JSON.parse(response?.data || "{}"); } catch { data = {}; }
  for (const key of ["tasks", "leads", "notes", "applications", "clients", "transactions", "timeEntries"]) if (!Array.isArray(data[key])) data[key] = [];
  if (!data.suite || typeof data.suite !== "object" || Array.isArray(data.suite)) data.suite = {};
  return data;
}
async function saveDriveJson(drive, file, data) {
  const payload = JSON.stringify({ ...data, updatedAt: new Date().toISOString() });
  if (payload.length > 500000) throw new Error("Workstation data is too large (maximum 500 KB).");
  const media = { mimeType: "application/json", body: payload };
  if (file) await drive.files.update({ fileId: file.id, media, fields: "id,name" });
  else await drive.files.create({ requestBody: { name: "portfolio-workstation.json", mimeType: "application/json" }, media, fields: "id,name" });
}

/* ============================================
   PUBLIC WEBSITE AUDIT LEADS
   Public form -> existing Website Creation Leads
============================================ */
const publicAuditLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false
});

let publicAuditWriteQueue = Promise.resolve();
function withPublicAuditWriteLock(work) {
  const current = publicAuditWriteQueue.then(work, work);
  publicAuditWriteQueue = current.then(() => undefined, () => undefined);
  return current;
}
function mergeRecordsById(incoming, existing, keepExisting = () => false) {
  const next = Array.isArray(incoming) ? incoming : [];
  const old = Array.isArray(existing) ? existing : [];
  const ids = new Set(next.map(item => item?.id).filter(Boolean));
  return [...next, ...old.filter(item => item?.id && !ids.has(item.id) && keepExisting(item))];
}

function normalizePublicAuditWebsite(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return null;
    url.hostname = url.hostname.toLowerCase().replace(/^www\./, "");
    url.hash = "";
    url.search = "";
    url.pathname = url.pathname.replace(/\/+$/, "");
    return url.origin + url.pathname;
  } catch {
    return null;
  }
}

function publicAuditManilaDate(offsetDays = 0) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return new Date(Date.UTC(
    Number(values.year),
    Number(values.month) - 1,
    Number(values.day) + offsetDays
  )).toISOString().slice(0, 10);
}

const publicAuditServices = new Set([
  "New Business Website",
  "Website Redesign",
  "Landing Page",
  "Workflow Automation",
  "Virtual Assistant Support",
  "Website + Workflow Setup",
  "Not Sure Yet"
]);

app.post("/api/public/audit-lead", publicAuditLimiter, async (req, res) => {
  if (String(req.body?.websiteConfirm || "").trim()) {
    return res.status(400).json({ error: "Invalid submission." });
  }

  const clean = value => String(value || "").replace(/[\u0000-\u001F\u007F]/g, "").trim();
  const name = clean(req.body?.name);
  const email = clean(req.body?.email).toLowerCase();
  const website = clean(req.body?.website);
  const serviceNeeded = clean(req.body?.serviceNeeded);
  const bottleneck = clean(req.body?.bottleneck);
  const timezone = clean(req.body?.timezone);

  if (req.body?.consent !== true) {
    return res.status(400).json({ error: "Please agree to be contacted." });
  }

  if (
    name.length < 2 || name.length > 120 ||
    email.length > 180 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ||
    !publicAuditServices.has(serviceNeeded) ||
    bottleneck.length < 5 || bottleneck.length > 1500 ||
    timezone.length < 1 || timezone.length > 80
  ) {
    return res.status(400).json({ error: "Please check your information and try again." });
  }

  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone });
  } catch {
    return res.status(400).json({ error: "Please enter a valid timezone, such as Asia/Manila." });
  }

  const normalizedWebsite = normalizePublicAuditWebsite(website);
  if (!normalizedWebsite) {
    return res.status(400).json({ error: "Please enter a valid HTTPS business website URL." });
  }

  try {
    const result = await withPublicAuditWriteLock(async () => {
      const authClient = await googleAuth();
      const { drive, file } = await workstationDriveFile(authClient);

      let data = {
        tasks: [], leads: [], notes: [], applications: [],
        clients: [], transactions: [], timeEntries: [], suite: {}
      };

      if (file) {
        const response = await drive.files.get(
          { fileId: file.id, alt: "media" },
          { responseType: "text" }
        );
        data = readDriveJson(response);
      }

      data.tasks = Array.isArray(data.tasks) ? data.tasks : [];
      data.leads = Array.isArray(data.leads) ? data.leads : [];
      data.suite = data.suite && typeof data.suite === "object" && !Array.isArray(data.suite)
        ? data.suite : {};

      const websiteLeads = data.leads.filter(lead => {
        const type = String(lead.leadType || lead.category || "").toLowerCase();
        return type.includes("website") || type.includes("business");
      });

      const duplicate = websiteLeads.some(lead => {
        const existingEmail = clean(lead.email).toLowerCase();
        const existingWebsite = normalizePublicAuditWebsite(lead.website || "");
        return (existingEmail && existingEmail === email) ||
          (existingWebsite && existingWebsite === normalizedWebsite);
      });

      if (duplicate) return { duplicate: true };

      if (data.leads.length >= 500 || data.tasks.length >= 500) {
        throw new Error("WORKSTATION_CAPACITY");
      }

      const now = new Date().toISOString();
      const leadId = crypto.randomUUID();
      const taskId = crypto.randomUUID();

      const lead = {
        id: leadId,
        leadType: "website",
        company: name,
        name,
        position: "",
        businessType: serviceNeeded,
        service: serviceNeeded,
        website,
        email,
        phone: "",
        sourceUrl: website,
        dateFound: publicAuditManilaDate(),
        status: "New",
        follow: publicAuditManilaDate(2),
        qualifications: "",
        fitNotes: bottleneck,
        timezone,
        biggestBottleneck: bottleneck,
        source: "Public Website Audit Form",
        createdAt: now
      };

      const task = {
        id: taskId,
        title: "Follow up: Free website audit — " + name,
        description: [
          "Public website audit inquiry",
          "Email: " + email,
          "Website: " + website,
          "Service: " + serviceNeeded,
          "Timezone: " + timezone,
          "Biggest bottleneck: " + bottleneck
        ].join("\n"),
        due: publicAuditManilaDate(2),
        status: "To Do",
        priority: "Normal",
        tags: ["website-lead", "public-audit"],
        leadId,
        createdAt: now
      };

      data.suite.notifications = Array.isArray(data.suite.notifications)
        ? data.suite.notifications : [];
      data.suite.notifications.unshift({
        id: crypto.randomUUID(),
        type: "public-audit-lead",
        title: "New Website Creation Lead",
        detail: name + " submitted a free website and workflow audit request.",
        leadId,
        taskId,
        createdAt: now,
        read: false
      });
      data.suite.notifications = data.suite.notifications.slice(0, 500);

      if (file) {
        try {
          await ensureDailyDriveBackup(drive, file);
        } catch (backupError) {
          console.warn("Public audit lead backup skipped:", backupError.message);
        }
      }

      await saveDriveJson(drive, file, {
        ...data,
        leads: [lead, ...data.leads],
        tasks: [task, ...data.tasks]
      });

      return { duplicate: false, leadId };
    });

    if (result.duplicate) {
      return res.status(409).json({
        error: "This email address or website has already submitted an audit request."
      });
    }

    return res.status(201).json({
      ok: true,
      message: "Your audit request was received.",
      leadId: result.leadId
    });
  } catch (error) {
    console.error("Public audit lead submission failed:", error.message);
    if (error.message === "WORKSTATION_CAPACITY") {
      return res.status(409).json({
        error: "The Workstation lead or task limit has been reached. Please try again later."
      });
    }
    return res.status(502).json({
      error: "Your request could not be saved. Please try again later."
    });
  }
});

async function listDriveBackups(drive) {
  const result = await drive.files.list({
    q: "name contains 'portfolio-workstation-backup-' and trashed=false",
    spaces: "drive", orderBy: "createdTime desc",
    fields: "files(id,name,createdTime,size)", pageSize: 100
  });
  return result.data.files || [];
}
async function ensureDailyDriveBackup(drive, file) {
  if (!file) return { created: false, files: [] };
  const date = manilaDate(), name = "portfolio-workstation-backup-" + date + ".json";
  let files = await listDriveBackups(drive), created = false;
  if (!files.some(x => x.name === name)) {
    await drive.files.copy({ fileId: file.id, requestBody: { name }, fields: "id,name" });
    created = true;
    files = await listDriveBackups(drive);
  }
  const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const keep = files.slice().sort((a,b) => Date.parse(b.createdTime || 0) - Date.parse(a.createdTime || 0)).slice(0,7);
  const keepIds = new Set(keep.map(x => x.id));
  for (const old of files) {
    const age = Date.parse(old.createdTime || 0);
    if (!keepIds.has(old.id) || (Number.isFinite(age) && age < cutoff)) {
      try { await drive.files.delete({ fileId: old.id }); } catch (error) { console.warn("Could not prune old Workstation backup:", error.message); }
    }
  }
  return { created, files: keep };
}
function hashClientPassword(password) {
  return bcrypt.hash(password, 12);
}
async function verifyClientPassword(password, encoded) {
  const stored = String(encoded || "");
  if (/^\$2[aby]\$/.test(stored)) {
    try { return await bcrypt.compare(password, stored); } catch { return false; }
  }
  const parts = stored.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  try {
    const salt = Buffer.from(parts[1], "base64url"), expected = Buffer.from(parts[2], "base64url");
    if (salt.length !== 16 || expected.length !== 64) return false;
    const actual = await new Promise((resolve, reject) => crypto.scrypt(password, salt, 64, (error, key) => error ? reject(error) : resolve(key)));
    return crypto.timingSafeEqual(actual, expected);
  } catch { return false; }
}

app.get("/api/workstation/data", apiLimiter, auth, async (_req, res) => {
  try {
    const authClient = await googleAuth();
    const { drive, file } = await workstationDriveFile(authClient);
    if (!file) return res.json({ tasks: [], leads: [], notes: [], applications: [], clients: [], transactions: [], timeEntries: [] });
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
      clients: Array.isArray(data.clients) ? data.clients.map(client => ({ ...client, portal: client.portal ? { email: client.portal.email, mustChangePassword: client.portal.mustChangePassword, createdAt: client.portal.createdAt, passwordChangedAt: client.portal.passwordChangedAt } : undefined })) : [],
      transactions: Array.isArray(data.transactions) ? data.transactions : [],
      timeEntries: Array.isArray(data.timeEntries) ? data.timeEntries : [],
      suite: data.suite && typeof data.suite === "object" && !Array.isArray(data.suite) ? data.suite : {},
      jobLeadAutomation: data.jobLeadAutomation && typeof data.jobLeadAutomation === "object" ? data.jobLeadAutomation : {}
    });
  } catch (error) {
    console.error("Workstation data load failed:", error.message);
    res.status(502).json({ error: "Could not load workstation data from Google Drive. Check the Google Drive connection." });
  }
});

app.get("/api/workstation/notifications", apiLimiter, auth, async (_req, res) => {
  try {
    const authClient = await googleAuth();
    const { drive, file } = await workstationDriveFile(authClient);
    if (!file) return res.json({ notifications: [], auditLeads: [] });
    const response = await drive.files.get({ fileId: file.id, alt: "media" }, { responseType: "text" });
    const stored = readDriveJson(response);
    const notifications = Array.isArray(stored.suite?.notifications) ? stored.suite.notifications : [];
    const auditLeads = stored.leads.filter(lead => lead.source === "Public Website Audit Form" || lead.sourceName === "Public Website Audit Form" || lead.leadType === "public-audit");
    res.set("Cache-Control", "no-store, private");
    return res.json({ notifications, auditLeads, updatedAt: stored.updatedAt || null });
  } catch (error) {
    console.error("Workstation notification sync failed:", error.message);
    return res.status(502).json({ error: "Could not sync Workstation notifications from Google Drive." });
  }
});

app.put("/api/workstation/data", apiLimiter, auth, async (req, res) => {
  try {
    const data = req.body || {};
    const validArray = key => Array.isArray(data[key]) && data[key].length <= 500;
    if (!validArray("tasks") || !validArray("leads") || !validArray("notes") || !validArray("applications") || !validArray("clients") || !validArray("transactions") || !validArray("timeEntries")) {
      return res.status(400).json({ error: "Each Workstation list must contain no more than 500 items." });
    }
    const credentialLike = value => !/1password/i.test(String(value || "")) && /(?:password|passcode|secret|api[\s_-]?key|access[\s_-]?token|refresh[\s_-]?token|recovery code|one[- ]time code)/i.test(String(value || ""));
    if (data.clients.some(client => (Array.isArray(client.profile?.accessMatrix) && client.profile.accessMatrix.some(entry => credentialLike(entry.note))) || credentialLike(client.profile?.notes) || (Array.isArray(client.profile?.accessDirectory) && client.profile.accessDirectory.some(entry => [entry.toolName, entry.loginUrl, entry.assignedEmail, entry.username, entry.role, entry.twoFAOwner, entry.vaultLink].some(credentialLike))))) {
      return res.status(400).json({ error: "Client access metadata cannot contain passwords, secrets, API keys, tokens or recovery codes. Use a password manager vault link." });
    }
    let payload = JSON.stringify({
      tasks: data.tasks,
      leads: data.leads,
      notes: data.notes,
      applications: data.applications,
      clients: data.clients,
      transactions: data.transactions,
      timeEntries: data.timeEntries,
      suite: data.suite && typeof data.suite === "object" && !Array.isArray(data.suite) ? data.suite : {},
      jobLeadAutomation: data.jobLeadAutomation && typeof data.jobLeadAutomation === "object" ? data.jobLeadAutomation : {},
      updatedAt: new Date().toISOString()
    });
    if (payload.length > 500000) {
      return res.status(413).json({ error: "Workstation data is too large (maximum 500 KB)." });
    }
    await withPublicAuditWriteLock(async () => {
    const authClient = await googleAuth();
    const { drive, file } = await workstationDriveFile(authClient);
    if (file) {
      const existingResponse = await drive.files.get({ fileId: file.id, alt: "media" }, { responseType: "text" });
      const existingData = readDriveJson(existingResponse);
      const existingAuditLeads = existingData.leads.filter(lead => lead.source === "Public Website Audit Form" || lead.sourceName === "Public Website Audit Form" || lead.leadType === "public-audit");
      const auditLeadIds = new Set(existingAuditLeads.map(lead => lead.id));
      const existingAuditTasks = existingData.tasks.filter(task => auditLeadIds.has(task.leadId) || (Array.isArray(task.tags) && task.tags.includes("public-audit")));
      data.leads = mergeRecordsById(data.leads, existingAuditLeads);
      data.tasks = mergeRecordsById(data.tasks, existingAuditTasks);
      data.suite = data.suite && typeof data.suite === "object" && !Array.isArray(data.suite) ? data.suite : {};
      const incomingNotifications = Array.isArray(data.suite.notifications) ? data.suite.notifications : [];
      const existingNotifications = Array.isArray(existingData.suite?.notifications) ? existingData.suite.notifications : [];
      data.suite.notifications = mergeRecordsById(incomingNotifications, existingNotifications, item => true).slice(0, 500);
      const existingClients = new Map(existingData.clients.map(client => [client.id, client]));
      data.suite = data.suite && typeof data.suite === "object" && !Array.isArray(data.suite) ? data.suite : {};
      const oldSuite = existingData.suite && typeof existingData.suite === "object" ? existingData.suite : {};
      data.suite.portalTokens = Array.isArray(oldSuite.portalTokens) ? oldSuite.portalTokens : (Array.isArray(data.suite.portalTokens) ? data.suite.portalTokens : []);
      const oldContracts = Array.isArray(oldSuite.contracts) ? oldSuite.contracts : [];
      const incomingContracts = Array.isArray(data.suite.contracts) ? data.suite.contracts : [];
      const lockedContracts = oldContracts.filter(contract => contract.locked === true);
      const incomingIds = new Set(incomingContracts.map(contract => contract.id));
      data.suite.contracts = [...incomingContracts.filter(contract => !lockedContracts.some(old => old.id === contract.id)), ...lockedContracts.filter(contract => !incomingIds.has(contract.id))];
      const oldProposals = Array.isArray(oldSuite.proposals) ? oldSuite.proposals : [];
      const incomingProposals = Array.isArray(data.suite.proposals) ? data.suite.proposals : [];
      const lockedProposals = oldProposals.filter(proposal => proposal.locked === true);
      const proposalIds = new Set(incomingProposals.map(proposal => proposal.id));
      data.suite.proposals = [...incomingProposals.filter(proposal => !lockedProposals.some(old => old.id === proposal.id)), ...lockedProposals.filter(old => !proposalIds.has(old.id))];
      for (const client of data.clients) {
        const stored = existingClients.get(client.id);
        if (stored?.portal) {
          client.portal = { ...stored.portal, ...(client.portal && typeof client.portal === "object" ? client.portal : {}) };
          if (stored.portal.passwordHash) client.portal.passwordHash = stored.portal.passwordHash;
          if (stored.portal.inviteTokenHash && !client.portal.inviteTokenHash) client.portal.inviteTokenHash = stored.portal.inviteTokenHash;
        }
      }
      try { await ensureDailyDriveBackup(drive, file); } catch (backupError) { console.warn("Daily Workstation backup skipped; continuing the data save:", backupError.message); }
      payload = JSON.stringify({
        tasks: data.tasks, leads: data.leads, notes: data.notes, applications: data.applications,
        clients: data.clients, transactions: data.transactions, timeEntries: data.timeEntries,
        suite: data.suite && typeof data.suite === "object" && !Array.isArray(data.suite) ? data.suite : {},
        jobLeadAutomation: data.jobLeadAutomation && typeof data.jobLeadAutomation === "object" ? data.jobLeadAutomation : {},
        updatedAt: new Date().toISOString()
      });
      if (payload.length > 500000) return res.status(413).json({ error: "Workstation data is too large (maximum 500 KB)." });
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
    res.json({ ok: true, updatedAt: new Date().toISOString() });
    });
  } catch (error) {
    console.error("Workstation data save failed:", error.message);
    res.status(502).json({ error: "Could not save workstation data to Google Drive. Check the Google Drive connection." });
  }
});


// ============================================
 // CLIENT PORTAL AUTHENTICATION & TASK REQUESTS
 // Client passwords are scrypt-hashed; plaintext is never saved to Drive.
 // ============================================
app.post("/api/client/login", clientLoginLimiter, async (req, res) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    if (!email || password.length > 256) return res.status(400).json({ error: "Enter your client email and password." });
    const authClient = await googleAuth(), { drive, file } = await workstationDriveFile(authClient);
    if (!file) return res.status(401).json({ error: "Client account not found or access is not active." });
    const response = await drive.files.get({ fileId: file.id, alt: "media" }, { responseType: "text" });
    const data = readDriveJson(response);
    const client = data.clients.find(x => String(x.portal?.email || "").toLowerCase() === email && x.status !== "Inactive");
    if (!client?.portal?.passwordHash || !(await verifyClientPassword(password, client.portal.passwordHash))) return res.status(401).json({ error: "Incorrect email or password." });
    const mustChangePassword = client.portal.mustChangePassword === true;
    const token = jwt.sign({ role: "client", clientId: client.id, mustChangePassword }, requireEnv("JWT_SECRET"), { expiresIn: "8h", issuer: "robert-portfolio", audience: "renzera-client" });
    res.json({ token, expiresIn: 28800, mustChangePassword, clientName: client.name });
  } catch (error) {
    console.error("Client portal login failed:", error.message);
    res.status(502).json({ error: "Client portal is temporarily unavailable. Please try again later." });
  }
});
app.post("/api/client/password", clientLoginLimiter, clientAuth, async (req, res) => {
  try {
    const password = String(req.body?.password || "");
    if (password.length < 12 || password.length > 128) return res.status(400).json({ error: "Choose a password between 12 and 128 characters." });
    const authClient = await googleAuth(), { drive, file } = await workstationDriveFile(authClient);
    if (!file) return res.status(404).json({ error: "Client account not found." });
    const response = await drive.files.get({ fileId: file.id, alt: "media" }, { responseType: "text" }), data = readDriveJson(response);
    const client = data.clients.find(x => x.id === req.clientSession.clientId && x.status !== "Inactive");
    if (!client?.portal) return res.status(404).json({ error: "Client account not found." });
    client.portal.passwordHash = await hashClientPassword(password);
    client.portal.mustChangePassword = false;
    client.portal.passwordChangedAt = new Date().toISOString();
    try { await ensureDailyDriveBackup(drive, file); } catch (backupError) { console.warn("Daily Workstation backup skipped; continuing the data save:", backupError.message); }
    await saveDriveJson(drive, file, data);
    const token = jwt.sign({ role: "client", clientId: client.id, mustChangePassword: false }, requireEnv("JWT_SECRET"), { expiresIn: "8h", issuer: "robert-portfolio", audience: "renzera-client" });
    res.json({ ok: true, token, expiresIn: 28800 });
  } catch (error) {
    console.error("Client password update failed:", error.message);
    res.status(502).json({ error: "Could not update your password. Please try again." });
  }
});
app.post("/api/client/tasks", clientTaskLimiter, clientAuth, async (req, res) => {
  try {
    if (req.clientSession.mustChangePassword) return res.status(403).json({ error: "Change your temporary password before submitting a task." });
    const title = String(req.body?.title || "").trim(), description = String(req.body?.description || "").trim(), due = String(req.body?.due || "");
    if (!title || title.length > 180 || description.length > 3000 || (due && !isValidIsoDate(due))) return res.status(400).json({ error: "Enter a task title (180 characters max), details (3,000 characters max), and a valid optional due date." });
    if (/(?:password|passcode|secret|api[\s_-]?key|access[\s_-]?token|refresh[\s_-]?token|recovery code|one[- ]time code)/i.test(description)) return res.status(400).json({ error: "Do not submit passwords, API keys, tokens or recovery codes in task requests." });
    const authClient = await googleAuth(), { drive, file } = await workstationDriveFile(authClient);
    if (!file) return res.status(404).json({ error: "Workstation data is unavailable." });
    const response = await drive.files.get({ fileId: file.id, alt: "media" }, { responseType: "text" }), data = readDriveJson(response);
    const client = data.clients.find(x => x.id === req.clientSession.clientId && x.status !== "Inactive");
    if (!client) return res.status(404).json({ error: "Client account is no longer active." });
    if (data.tasks.length >= 500) return res.status(409).json({ error: "The Workstation task limit has been reached. Contact your VA." });
    const task = { id: crypto.randomUUID(), title, description, due, status: "To Do", priority: "Normal", clientId: client.id, clientName: client.name, clientSubmitted: true, createdAt: new Date().toISOString() };
    data.tasks.unshift(task);
    data.suite.notifications = Array.isArray(data.suite.notifications) ? data.suite.notifications : [];
    data.suite.notifications.unshift({ id: crypto.randomUUID(), type: "client-task", title: "New task request from " + client.name, detail: title, clientId: client.id, taskId: task.id, createdAt: new Date().toISOString(), read: false });
    data.suite.notifications = data.suite.notifications.slice(0, 100);
    try { await ensureDailyDriveBackup(drive, file); } catch (backupError) { console.warn("Daily Workstation backup skipped; continuing the data save:", backupError.message); }
    await saveDriveJson(drive, file, data);
    res.json({ ok: true, task: { id: task.id, title: task.title, due: task.due } });
  } catch (error) {
    console.error("Client task request failed:", error.message);
    res.status(502).json({ error: "Could not submit the task request. Please try again." });
  }
});

// ============================================
// OWNER-ONLY CLIENT PROVISIONING & DRIVE BACKUPS
// ============================================
app.post("/api/workstation/clients/provision", apiLimiter, auth, async (req, res) => {
  try {
    const leadId = String(req.body?.leadId || "");
    const authClient = await googleAuth(), { drive, file } = await workstationDriveFile(authClient);
    if (!file) return res.status(404).json({ error: "No Workstation data file was found in Google Drive." });
    const response = await drive.files.get({ fileId: file.id, alt: "media" }, { responseType: "text" }), data = readDriveJson(response);
    const lead = data.leads.find(x => x.id === leadId);
    if (!lead) return res.status(404).json({ error: "Lead not found." });
    const email = String(lead.email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "Add a valid public email to this lead before converting it to a client." });
    if (data.clients.some(x => String(x.portal?.email || x.email || "").toLowerCase() === email)) return res.status(409).json({ error: "A client with this email already exists." });
    if (data.clients.length >= 500 || data.tasks.length + 5 > 500) return res.status(409).json({ error: "The client or task record limit has been reached." });
    const tempPassword = "Rz!" + crypto.randomBytes(15).toString("base64url");
    const clientId = crypto.randomUUID(), now = new Date().toISOString();
    const passwordHash = await hashClientPassword(tempPassword);
    const client = { id: clientId, name: String(lead.company || lead.name || "New client").slice(0,180), email, service: String(lead.position || lead.service || "Virtual Assistant Services").slice(0,180), project: String(lead.company || lead.name || "").slice(0,180), status: "Active", profile: { start: manilaDate(), currency: "USD", scope: String(lead.position || lead.service || "").slice(0,1000), accessMatrix: [] }, portal: { email, passwordHash, mustChangePassword: true, createdAt: now } };
    const onboarding = ["Confirm service scope and deliverables","Sign service agreement and confidentiality terms","Confirm working schedule and timezone","Set up approved tools and role-based access","Complete kickoff and agree first priority"];
    data.clients.unshift(client);
    lead.status = "Client"; lead.convertedClientId = clientId; lead.convertedAt = now;
    for (const title of onboarding) data.tasks.unshift({ id: crypto.randomUUID(), title, description: "Client onboarding · " + client.name, due: "", status: "To Do", priority: "Normal", clientId, clientName: client.name, tags: ["client-onboarding"], createdAt: now });
    data.suite.notifications = Array.isArray(data.suite.notifications) ? data.suite.notifications : [];
    data.suite.notifications.unshift({ id: crypto.randomUUID(), type: "client-created", title: "Client profile created", detail: client.name, clientId, createdAt: now, read: false });
    await ensureDailyDriveBackup(drive, file);
    await saveDriveJson(drive, file, data);
    res.status(201).json({ ok: true, client: { id: client.id, name: client.name, email: client.email, service: client.service, status: client.status, portal: { email, mustChangePassword: true } }, onboardingTasks: onboarding, tempPassword, portalUrl: "https://renzeracorpuz.site/client-portal.html" });
  } catch (error) {
    console.error("Client provisioning failed:", error.message);
    res.status(502).json({ error: "Could not create the client profile. Check Google Drive sync and try again." });
  }
});
app.get("/api/workstation/backups", apiLimiter, auth, async (_req, res) => {
  try {
    const authClient = await googleAuth(), { drive } = await workstationDriveFile(authClient);
    const files = await listDriveBackups(drive);
    res.json({ backups: files.map(x => ({ name: x.name, createdTime: x.createdTime, size: x.size || null })) });
  } catch (error) { console.error("Backup list failed:", error.message); res.status(502).json({ error: "Could not list Google Drive backups." }); }
});
app.post("/api/workstation/backups", apiLimiter, auth, async (_req, res) => {
  try {
    const authClient = await googleAuth(), { drive, file } = await workstationDriveFile(authClient);
    if (!file) return res.status(404).json({ error: "No Workstation data exists to back up." });
    const result = await ensureDailyDriveBackup(drive, file);
    res.json({ ok: true, created: result.created, backups: (await listDriveBackups(drive)).map(x => ({ name: x.name, createdTime: x.createdTime, size: x.size || null })) });
  } catch (error) { console.error("Backup creation failed:", error.message); res.status(502).json({ error: "Could not create a Google Drive backup." }); }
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
      if (!name || !company || !sourceUrl || !isTrustedJobPostingUrl(sourceUrl)) return null;
      const safeUrl = new URL(sourceUrl).toString();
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
        leadType: "Job lead",
        dateAdded: new Date().toISOString()
      };
    }).filter(Boolean);
    if (!clean.length) {
      return res.status(400).json({ error: "No valid Work Leads. Each imported job needs a role, employer, and a direct HTTPS posting link from an approved Philippine job source." });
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
      timeEntries: Array.isArray(data.timeEntries) ? data.timeEntries : [],
      suite: data.suite && typeof data.suite === "object" && !Array.isArray(data.suite) ? data.suite : {},
      updatedAt: new Date().toISOString()
    });
    if (payload.length > 500000) {
      return res.status(413).json({ error: "Workstation data is too large (maximum 500 KB)." });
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
    if (!force && previous.discoveryVersion === 2 && Number.isFinite(lastRun) && Date.now() - lastRun < 20 * 60 * 60 * 1000) {
      console.info("[job-leads] Automatic search skipped; a search completed within the last 20 hours.", { lastRunAt: previous.lastRunAt });
      return res.json({ ok: true, skipped: true, reason: "Daily search already completed recently. Press Discover Jobs to run a fresh search now.", lastRunAt: previous.lastRunAt, added: 0, duplicates: 0, leads: [] });
    }
    console.info("[job-leads] Starting Philippine job-board discovery.", { force, previousRunAt: previous.lastRunAt || null });
    const discovery = await discoverJobLeads(100);
    const discovered = discovery.leads;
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
        id: crypto.randomUUID(), name: item.name, company: item.company || "", position: item.position || item.name, roleCategory: item.roleCategory || "Admin Assistant", email: "",
        service: item.name, follow: "", status: "New", sourceUrl: item.sourceUrl,
        location: item.location, workSetup: item.workSetup, salary: item.salary,
        deadline: item.deadline, qualifications: item.qualifications, fitNotes: item.fitNotes,
        leadType: "Job lead", sourceName: item.sourceName, postedDate: item.postedDate, dateFound: item.postedDate,
        dateAdded: new Date().toISOString()
      });
    }
    if (data.leads.length + added.length > 500) return res.status(409).json({ error: "CRM capacity reached (500 leads). Archive older leads before importing." });
    const lastRunAt = new Date().toISOString();
    data.jobLeadAutomation = { discoveryVersion: 2, lastRunAt, searched: discovered.length, added: added.length, duplicates, checkedSources: discovery.checkedSources, sources: discovery.sources, sourceErrors: discovery.errors };
    const payload = JSON.stringify({ tasks: data.tasks, leads: [...added, ...data.leads], notes: data.notes, applications: Array.isArray(data.applications) ? data.applications : [], clients: Array.isArray(data.clients) ? data.clients : [], transactions: Array.isArray(data.transactions) ? data.transactions : [], timeEntries: Array.isArray(data.timeEntries) ? data.timeEntries : [], suite: data.suite && typeof data.suite === "object" && !Array.isArray(data.suite) ? data.suite : {}, jobLeadAutomation: data.jobLeadAutomation, updatedAt: lastRunAt });
    if (payload.length > 500000) return res.status(413).json({ error: "Workstation data is too large (maximum 500 KB)." });
    const media = { mimeType: "application/json", body: payload };
    if (file) await drive.files.update({ fileId: file.id, media, fields: "id,name" });
    else await drive.files.create({ requestBody: { name: "portfolio-workstation.json", mimeType: "application/json" }, media, fields: "id,name" });
    console.info("[job-leads] Discovery completed.", {
      found: discovered.length,
      added: added.length,
      duplicates,
      checkedSources: discovery.checkedSources,
      sources: discovery.sources
    });
    res.json({ ok: true, skipped: false, searched: discovered.length, added: added.length, duplicates, checkedSources: discovery.checkedSources, sources: discovery.sources, sourceErrors: discovery.errors, governmentSources: getJobSourceDirectory().government, lastRunAt, leads: added });
  } catch (error) {
    console.error("[job-leads] Discovery failed:", error.message);
    res.status(502).json({ error: error.message || "Could not search and import job leads." });
  } finally { jobDiscoveryInFlight = false; }
});

/* Workstation Calendar: owner-password session + server-side Google refresh token. */
app.get("/api/workstation/calendar", apiLimiter, auth, async (req, res) => {
  try {
    const month = String(req.query.month || "");
    if (!isValidIsoMonth(month)) return res.status(400).json({ error: "Choose a valid calendar month." });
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
    if (!isValidIsoDate(date) ||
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
// SCHEDULED WORKSTATION AUTOMATION (GitHub Actions)
// Requires WORKSTATION_SCHEDULER_SECRET in Render.
// ============================================
app.post("/api/workstation/automation/scheduled", apiLimiter, async (req, res) => {
  const configured = process.env.WORKSTATION_SCHEDULER_SECRET || "";
  const supplied = String(req.headers["x-workstation-scheduler"] || "");
  if (!configured) return res.status(503).json({ error: "Scheduled automation is not configured." });
  const a = Buffer.from(supplied, "utf8"), b = Buffer.from(configured, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ error: "Unauthorized scheduler." });
  }
  try {
    const authClient = await googleAuth();
    const { drive, file } = await workstationDriveFile(authClient);
    if (!file) return res.json({ ok: true, created: 0, reason: "No Workstation data file exists yet." });
    try { await ensureDailyDriveBackup(drive, file); } catch (backupError) { console.warn("Scheduled Workstation backup skipped; continuing automation:", backupError.message); }
    const response = await drive.files.get({ fileId: file.id, alt: "media" }, { responseType: "text" });
    const data = JSON.parse(response.data || "{}");
    data.tasks = Array.isArray(data.tasks) ? data.tasks : [];
    data.leads = Array.isArray(data.leads) ? data.leads : [];
    data.suite = data.suite && typeof data.suite === "object" && !Array.isArray(data.suite) ? data.suite : {};
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    const automation = data.suite.automation && typeof data.suite.automation === "object" ? data.suite.automation : {};
    const rules = automation.rules && typeof automation.rules === "object" ? automation.rules : {};
    if (rules.followupTasks === false) return res.json({ ok: true, created: 0, reason: "Follow-up task automation is disabled." });
    let created = 0;
    for (const lead of data.leads) {
      if (data.tasks.length >= 500) break;
      if (!isValidIsoDate(lead.follow) || lead.follow > today || ["Client", "Lost"].includes(lead.status)) continue;
      const marker = "lead-followup:" + String(lead.id || lead.name) + ":" + lead.follow;
      if (data.tasks.some(task => task.automationKey === marker)) continue;
      data.tasks.unshift({
        id: crypto.randomUUID(),
        title: "Follow up: " + String(lead.name || "Lead").slice(0, 180),
        description: "Automated reminder for " + String(lead.company || "").slice(0, 180) + " · Review the lead record before contacting.",
        status: "To Do",
        due: today,
        priority: "Normal",
        automationKey: marker,
        createdAt: new Date().toISOString()
      });
      created++;
    }
    automation.history = Array.isArray(automation.history) ? automation.history : [];
    automation.history.unshift({ id: crypto.randomUUID(), at: new Date().toISOString(), action: "Scheduled automation", detail: created + " follow-up tasks created for " + today + "." });
    automation.history = automation.history.slice(0, 50);
    data.suite.automation = automation;
    const payload = JSON.stringify({ ...data, updatedAt: new Date().toISOString() });
    if (payload.length > 500000) return res.status(413).json({ error: "Workstation data is too large (maximum 500 KB)." });
    await drive.files.update({ fileId: file.id, media: { mimeType: "application/json", body: payload }, fields: "id,name" });
    return res.json({ ok: true, created, date: today });
  } catch (error) {
    console.error("Scheduled Workstation automation failed:", error.message);
    return res.status(502).json({ error: "Scheduled automation could not update Google Drive." });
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

  const configuredPassword = process.env.CLIENT_CENTER_PASSWORD || "";
  if (!configuredPassword) {
    return res.status(503).json({ error: "Client Center downloads are not configured. Add CLIENT_CENTER_PASSWORD in Render Environment." });
  }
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

registerDigitalStoreRoutes(app, { apiLimiter, googleAuth, auth });
registerAdvancedWorkstationRoutes(app, { apiLimiter, auth, googleAuth, workstationDriveFile, readDriveJson, saveDriveJson, hashClientPassword, ensureDailyDriveBackup });
registerAiAssistantRoutes(app, { apiLimiter, auth });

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
