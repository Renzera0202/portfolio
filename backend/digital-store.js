import crypto from "node:crypto";
import { google } from "googleapis";

const PRODUCTS = {
  "va-prompts": { id: "va-prompts", name: "VA ChatGPT Prompt Pack", price: 49900, label: "₱499", description: "25 practical prompts for email, admin, customer support, research, and client communication.", bullets: ["25 ready-to-customize prompts", "Email and client communication", "Admin and customer support workflows"] },
  "job-kit": { id: "job-kit", name: "VA Job Application Kit", price: 84900, label: "₱849", description: "Application templates and interview preparation for aspiring virtual assistants.", bullets: ["Cover letter and outreach templates", "Interview answer framework", "Application tracking sheet"] },
  "workstation-templates": { id: "workstation-templates", name: "VA Workstation Templates", price: 164900, label: "₱1,649", description: "Practical systems for tracking tasks, clients, follow-ups, and weekly work.", bullets: ["Client and task tracker layouts", "Follow-up and weekly planning templates", "SOP and handover checklists"] },
  "starter-bundle": { id: "starter-bundle", name: "Ultimate VA Starter Bundle", price: 279900, label: "₱2,799", description: "All three resources combined in one VA starter bundle.", bullets: ["VA prompt pack", "Job application kit", "Workstation templates"] }
};

const DOWNLOADS = {
  "va-prompts": "RENZERA — VA CHATGPT PROMPT PACK\n\nHOW TO USE: Replace [brackets] with your details. Never paste passwords, OTPs, payment details, or confidential client records into AI tools.\n\nEMAIL & CLIENT COMMUNICATION\n1. Draft a concise, friendly reply to [client message]. Confirm the request and next action without inventing commitments.\n2. Rewrite this email to sound professional, warm, and natural: [draft].\n3. Create a polite follow-up about [topic] after [number] days. Avoid sounding pushy.\n4. Turn these notes into a client update with completed work, blockers, and next steps: [notes].\n5. Summarize this email thread into decisions, action items, owners, and deadlines: [thread].\n6. Create three clear subject lines for this email: [draft].\n7. Draft a meeting confirmation for [date/time/time zone] with this agenda: [agenda].\n\nADMIN & ORGANIZATION\n8. Prioritize this task list by urgency and deadline: [tasks]. Flag missing deadlines.\n9. Turn this process into a step-by-step SOP: [process].\n10. Convert these notes into a checklist with clear action verbs: [notes].\n11. Build a weekly admin plan for [work hours] and [responsibilities].\n12. Create a handover note for the next team member: [details].\n13. Suggest a file naming convention for [project/team].\n\nCUSTOMER SUPPORT\n14. Draft an empathetic response to [customer issue]. Do not promise an unapproved refund or outcome.\n15. Categorize these anonymized support tickets by urgency and topic: [tickets].\n16. Create a troubleshooting checklist based only on these verified facts: [facts].\n17. Rewrite this response in plain language: [response].\n18. Summarize this feedback into recurring themes and suggested follow-ups: [feedback].\n\nRESEARCH & OUTREACH\n19. Compare these verified sources and list key differences: [sources].\n20. Create objective lead qualification criteria for [industry].\n21. Draft a personalized business introduction using only these verified details: [prospect details].\n22. Write a respectful three-step outreach sequence for [service].\n23. Turn this research into a one-page brief with source links and unknowns: [research].\n24. Extract action items from these meeting notes: [notes].\n25. Review this draft for clarity, tone, missing facts, and unsupported claims: [draft].\n\nQUALITY CHECK: Verify names, dates, links, facts, and client instructions before sending AI-assisted work.",
  "job-kit": "RENZERA — VA JOB APPLICATION KIT\n\nCOVER LETTER\nSubject: Application for [Role] — [Your Name]\n\nHello [Hiring Manager],\nI’m applying for the [Role] position. I can support your team with [truthful skills], including [task 1] and [task 2]. I’m organized, willing to learn your processes, and careful about communicating progress and deadlines.\nI’d welcome the opportunity to discuss how I can help.\nBest regards,\n[Your Name]\n[Portfolio URL] | [Email]\n\nSHORT APPLICATION MESSAGE\nHi [Name], I’m interested in your [Role] opening. My background includes [truthful experience/skills], and I can help with [responsibilities]. Here is my portfolio: [URL]. Thank you for considering my application.\n\nFOLLOW-UP\nHello [Name], I’m following up on my application for [Role] submitted on [date]. I remain interested and would be happy to provide additional information. Thank you for your time.\n\nINTERVIEW FRAMEWORK\nTell me about yourself: Share your professional focus, relevant experience, strengths, and interest in the role.\nWhy should we hire you? Match role requirements with truthful examples.\nHow do you prioritize? Explain how you confirm deadlines, rank urgency, track progress, and communicate blockers.\nWhat if you do not know a task? Explain how you review instructions, research approved resources, ask focused questions, and document the process.\n\nAPPLICATION TRACKER COLUMNS\nDate Applied | Company | Role | Source URL | Contact | Status | Follow-up Date | Notes\n\nJOB SAFETY CHECKLIST\n- Verify the company and recruiter independently.\n- Never pay a recruiter to secure a job.\n- Never share OTPs or banking passwords.\n- Confirm compensation, schedule, and responsibilities in writing.\n- Keep a copy of the original job post and communications.\nCustomize every application and keep all experience claims accurate.",
  "workstation-templates": "RENZERA — VA WORKSTATION TEMPLATES\n\nCLIENT PROFILE\nClient / Company:\nPrimary Contact:\nEmail:\nTime Zone:\nPreferred Communication:\nWorking Hours:\nServices / Scope:\nImportant Instructions:\nShared Folder Link:\nLast Reviewed:\n\nTASK TRACKER\nTask ID | Task | Client | Priority | Status | Due Date | Next Action | Notes\nPriority: Urgent / High / Normal / Low\nStatus: To Do / In Progress / Waiting / Done\n\nFOLLOW-UP TRACKER\nContact | Company | Topic | Last Contacted | Follow-up Date | Channel | Status | Next Step\n\nWEEKLY PLANNER\nMonday — Top 3 outcomes:\nTuesday — Top 3 outcomes:\nWednesday — Top 3 outcomes:\nThursday — Top 3 outcomes:\nFriday — Top 3 outcomes:\nWaiting on:\nRisks / blockers:\nWins:\nNext week's priorities:\n\nCLIENT ONBOARDING\n[ ] Confirm scope and deliverables\n[ ] Confirm schedule and time zone\n[ ] Confirm communication channel\n[ ] Request approved access securely\n[ ] Agree file naming and folder structure\n[ ] Confirm approval process\n[ ] Document recurring tasks\n[ ] Schedule first review\n\nSOP TEMPLATE\nTitle:\nPurpose:\nOwner:\nTools / access required:\nSteps:\n1.\n2.\n3.\nQuality check:\nEscalation path:\nLast updated:\n\nEND-OF-DAY UPDATE\nCompleted:\nIn progress:\nWaiting for:\nQuestions / blockers:\nNext working session:\n\nUse a separate copy for each client. Never store passwords or OTPs in these templates.",
  "starter-bundle": "RENZERA — ULTIMATE VA STARTER BUNDLE\n\nIncludes the VA ChatGPT Prompt Pack, VA Job Application Kit, and VA Workstation Templates.\n\nPROMPT IDEAS\n1. Draft a professional reply to [client message].\n2. Rewrite [email] in a warm, concise tone.\n3. Create a polite follow-up for [topic].\n4. Summarize [email thread] into action items.\n5. Turn [process] into an SOP.\n6. Prioritize [task list] by deadline.\n7. Build a weekly plan for [work hours].\n8. Create a client handover from [notes].\n9. Categorize anonymized support tickets.\n10. Draft an empathetic response to [issue].\n11. Create a troubleshooting checklist from [facts].\n12. Summarize customer feedback themes.\n13. Compare [verified sources].\n14. Create lead qualification criteria for [industry].\n15. Draft outreach using verified prospect details.\n16. Write a three-step outreach sequence.\n17. Create meeting notes from [transcript].\n18. Extract decisions and owners from [notes].\n19. Create a client onboarding checklist.\n20. Draft a weekly client report from [metrics].\n21. Suggest subject lines for [email].\n22. Rewrite [response] in plain language.\n23. Create a file naming convention.\n24. Build a task tracker structure.\n25. Review [draft] for unsupported claims.\n\nJOB APPLICATION TEMPLATES\nCover letter: Hello [Hiring Manager], I’m applying for [Role]. I can support [Company] with [truthful skills and examples]. My portfolio is [URL]. I’d welcome a conversation. Best, [Name].\nFollow-up: Hello [Name], I’m following up on my [Role] application submitted [date]. I remain interested and can provide more information. Thank you.\nTracker: Date Applied | Company | Role | Source URL | Status | Follow-up Date | Notes.\n\nWORKSTATION TEMPLATES\nTask tracker: Task | Client | Priority | Status | Due Date | Next Action.\nClient profile: Contact | Time Zone | Schedule | Scope | Communication | Shared Folder.\nFollow-up tracker: Contact | Topic | Last Contact | Follow-up Date | Channel | Next Step.\nWeekly review: Wins | Completed | Blockers | Pending Approvals | Next Week Priorities.\nSOP: Purpose | Owner | Tools | Steps | Quality Check | Escalation | Last Updated.\n\nSAFETY: Verify employers and clients. Never pay to obtain a job. Do not store passwords, OTPs, or private client information in these templates. Review AI-generated work before sending."
};

function verifySignature(rawBody, secret, header, liveMode) {
  if (!Buffer.isBuffer(rawBody) || !secret || !header) return false;
  const parts = Object.fromEntries(String(header).split(",").map(part => {
    const [key, ...value] = part.trim().split("=");
    return [key, value.join("=")];
  }));
  const timestamp = parts.t;
  const supplied = liveMode ? parts.li : parts.te;
  if (!timestamp || !supplied || !/^\d+$/.test(timestamp)) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  const expected = crypto.createHmac("sha256", secret).update(timestamp + ".").update(rawBody).digest("hex");
  const actual = Buffer.from(supplied, "hex");
  const wanted = Buffer.from(expected, "hex");
  return actual.length === wanted.length && crypto.timingSafeEqual(actual, wanted);
}

export function registerDigitalStoreRoutes(app, { apiLimiter, googleAuth, auth }) {
  let queue = Promise.resolve();
  async function driveFile() {
    const auth = await googleAuth();
    const drive = google.drive({ version: "v3", auth });
    const found = await drive.files.list({ q: "name='renzera-store-orders.json' and trashed=false", spaces: "drive", fields: "files(id,name)", pageSize: 1 });
    return { drive, file: found.data.files?.[0] || null };
  }
  async function readOrders() {
    const { drive, file } = await driveFile();
    if (!file) return [];
    const response = await drive.files.get({ fileId: file.id, alt: "media" }, { responseType: "text" });
    try { const data = JSON.parse(response.data || "{}"); return Array.isArray(data.orders) ? data.orders : []; } catch { return []; }
  }
  async function saveOrders(orders) {
    const work = queue.then(async () => {
      const { drive, file } = await driveFile();
      const media = { mimeType: "application/json", body: JSON.stringify({ orders: orders.slice(-500), updatedAt: new Date().toISOString() }) };
      if (file) await drive.files.update({ fileId: file.id, media, fields: "id,name" });
      else await drive.files.create({ requestBody: { name: "renzera-store-orders.json", mimeType: "application/json" }, media, fields: "id,name" });
    });
    queue = work.catch(() => undefined);
    return work;
  }
  async function patchOrder(reference, patch) {
    const orders = await readOrders();
    const index = orders.findIndex(item => item.reference === reference);
    if (index < 0) return null;
    orders[index] = { ...orders[index], ...patch, updatedAt: new Date().toISOString() };
    await saveOrders(orders);
    return orders[index];
  }

  app.get("/api/store/private-templates", apiLimiter, auth, (_req, res) => {
    res.set("Cache-Control", "no-store, private");
    res.json({ templates: Object.entries(DOWNLOADS).map(([id, content]) => ({
      id, name: PRODUCTS[id]?.name || id, content, updatedAt: "2027-01-02"
    })) });
  });

  app.get("/api/store/products", (_req, res) => {
    res.json({ currency: "PHP", products: Object.values(PRODUCTS).map(({ id, name, description, label, bullets }) => ({ id, name, description, price: label, bullets })) });
  });

  app.post("/api/store/checkout", apiLimiter, async (req, res) => {
    try {
      const product = PRODUCTS[String(req.body?.productId || "")];
      if (!product) return res.status(400).json({ error: "Choose a valid product." });
      const name = String(req.body?.name || "").trim().slice(0, 120);
      const email = String(req.body?.email || "").trim().toLowerCase().slice(0, 254);
      if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "Enter your name and a valid email address." });
      const secretKey = process.env.PAYMONGO_SECRET_KEY || "";
      if (!secretKey) return res.status(503).json({ error: "Payments are not configured yet. Please try again later." });
      const reference = "RZ-" + crypto.randomUUID().replace(/-/g, "").slice(0, 16).toUpperCase();
      const orders = await readOrders();
      orders.push({ reference, productId: product.id, productName: product.name, amount: product.price, currency: "PHP", name, email, status: "pending", createdAt: new Date().toISOString() });
      await saveOrders(orders);
      const response = await fetch("https://api.paymongo.com/v2/checkout_sessions", {
        method: "POST",
        headers: { Authorization: "Basic " + Buffer.from(secretKey + ":").toString("base64"), "Content-Type": "application/json" },
        body: JSON.stringify({ data: { attributes: {
          line_items: [{ name: product.name, amount: product.price, currency: "PHP", quantity: 1 }],
          payment_method_types: ["gcash", "paymaya", "card", "qrph"],
          success_url: "https://renzeracorpuz.site/?store=success&reference=" + encodeURIComponent(reference),
          cancel_url: "https://renzeracorpuz.site/#digital-store",
          reference_number: reference,
          description: "Renzera Digital Store — " + product.name,
          send_email_receipt: true,
          metadata: { reference, product_id: product.id }
        } } })
      });
      const payload = await response.json().catch(() => ({}));
      const checkoutUrl = payload?.data?.attributes?.checkout_url;
      if (!response.ok || !checkoutUrl) {
        console.error("PayMongo checkout error:", payload?.errors || response.status);
        await patchOrder(reference, { status: "checkout_failed" });
        return res.status(502).json({ error: "Could not start PayMongo checkout. Please try again." });
      }
      await patchOrder(reference, { checkoutSessionId: payload.data.id });
      return res.json({ checkoutUrl, reference });
    } catch (error) {
      console.error("Store checkout failed:", error.message);
      return res.status(502).json({ error: "Checkout is temporarily unavailable." });
    }
  });


  // Manual GCash / UnionBank transfer orders. Receipt images are stored privately in Drive.
  app.post("/api/store/manual-order", apiLimiter, async (req, res) => {
    try {
      const product = PRODUCTS[String(req.body?.productId || "")];
      const method = String(req.body?.method || "");
      const name = String(req.body?.name || "").trim().slice(0, 120);
      const email = String(req.body?.email || "").trim().toLowerCase().slice(0, 254);
      const proof = String(req.body?.proofData || "");
      if (!product || !["gcash", "unionbank"].includes(method)) return res.status(400).json({ error: "Choose a valid product and payment method." });
      if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "Enter your name and a valid email address." });
      if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(proof) || proof.length > 220000) return res.status(400).json({ error: "Upload a clear PNG, JPG, or WebP payment receipt under 160 KB." });
      const reference = "RZ-" + crypto.randomUUID().replace(/-/g, "").slice(0, 16).toUpperCase();
      const orders = await readOrders();
      orders.push({ reference, productId: product.id, productName: product.name, amount: product.price, currency: "PHP", name, email, paymentMethod: method, status: "pending_review", proofData: proof, createdAt: new Date().toISOString() });
      await saveOrders(orders);
      return res.status(201).json({ ok: true, reference, status: "pending_review", amount: product.label });
    } catch (error) {
      console.error("Manual store order failed:", error.message);
      return res.status(502).json({ error: "Could not submit the payment proof. Please try again." });
    }
  });

  app.get("/api/store/admin/orders", apiLimiter, auth, async (_req, res) => {
    try {
      const orders = (await readOrders()).map(x => ({
        reference: x.reference, productId: x.productId, productName: x.productName, amount: x.amount,
        name: x.name, email: x.email, paymentMethod: x.paymentMethod || "paymongo", status: x.status,
        createdAt: x.createdAt, paidAt: x.paidAt || null, accessExpiresAt: x.accessExpiresAt || null, accessDuration: x.accessDuration || null, hasAccess: Boolean(x.accessPasswordHash) && x.status === "paid", proofData: x.status === 'pending_review' ? x.proofData : undefined
      })).sort((a,b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      res.set("Cache-Control", "no-store, private");
      return res.json({ orders });
    } catch (error) {
      console.error("Store admin orders failed:", error.message);
      return res.status(502).json({ error: "Could not load store orders." });
    }
  });

  app.post("/api/store/admin/grant", apiLimiter, auth, async (req, res) => {
    try {
      const reference = String(req.body?.reference || "");
      const password = String(req.body?.password || "").trim();
      const duration = String(req.body?.duration || "3d");
      const durations = { "1d": 24, "3d": 72, "7d": 168, "15d": 360, "30d": 720, "24h": 24, "72h": 72, lifetime: null, custom: Number(req.body?.customHours) };
      if (!Object.prototype.hasOwnProperty.call(durations, duration) || (duration === "custom" && (!Number.isInteger(durations.custom) || durations.custom < 1 || durations.custom > 8760))) return res.status(400).json({ error: "Choose a valid access duration. Custom hours must be between 1 and 8760." });
      if (!/^RZ-[A-F0-9]{16}$/.test(reference)) return res.status(400).json({ error: "Invalid order reference." });
      if (password.length < 8 || password.length > 80) return res.status(400).json({ error: "Access password must be 8–80 characters." });
      const current = (await readOrders()).find(x => x.reference === reference);
      if (!current || (!current.paymentMethod && current.status !== "paid")) return res.status(404).json({ error: "Paid order not found." });
      if (!["pending_review", "paid", "rejected"].includes(current.status)) return res.status(409).json({ error: "This order cannot be granted." });
      const hours = durations[duration];
      const expiresAt = hours === null ? null : new Date(Date.now() + hours * 3600000).toISOString();
      const accessSalt = crypto.randomBytes(16).toString("hex");
      const accessHash = crypto.scryptSync(password, accessSalt, 64).toString("hex");
      const updated = await patchOrder(reference, {
        status: "paid", paidAt: current.paidAt || new Date().toISOString(),
        accessPasswordHash: accessHash, accessPasswordSalt: accessSalt,
        accessDuration: duration, accessExpiresAt: expiresAt, accessGrantedAt: new Date().toISOString(),
        proofData: undefined, rejectedAt: undefined
      });
      return res.json({ ok: true, reference, email: updated.email, name: updated.name, productName: updated.productName, duration, expiresAt, status: "paid" });
    } catch (error) {
      console.error("Store access grant failed:", error.message);
      return res.status(502).json({ error: "Could not grant customer access." });
    }
  });

  app.post("/api/store/admin/update-access", apiLimiter, auth, async (req, res) => {
    try {
      const reference = String(req.body?.reference || "");
      const duration = String(req.body?.duration || "");
      const customHours = Number(req.body?.customHours);
      const durations = { "24h": 24, "72h": 72, "7d": 168, lifetime: null };
      let hours = durations[duration];
      if (duration === "custom") {
        if (!Number.isInteger(customHours) || customHours < 1 || customHours > 8760) return res.status(400).json({ error: "Custom hours must be between 1 and 8760." });
        hours = customHours;
      } else if (!Object.prototype.hasOwnProperty.call(durations, duration)) {
        return res.status(400).json({ error: "Choose a valid access duration." });
      }
      if (!/^RZ-[A-F0-9]{16}$/.test(reference)) return res.status(400).json({ error: "Invalid order reference." });
      const current = (await readOrders()).find(x => x.reference === reference);
      if (!current || current.status !== "paid" || !current.accessPasswordHash) return res.status(404).json({ error: "Active customer access not found." });
      const expiresAt = hours === null ? null : new Date(Date.now() + hours * 3600000).toISOString();
      const updated = await patchOrder(reference, { accessDuration: duration, accessExpiresAt: expiresAt, accessUpdatedAt: new Date().toISOString() });
      return res.json({ ok: true, reference, duration, expiresAt, status: updated.status });
    } catch (error) {
      console.error("Store access duration update failed:", error.message);
      return res.status(502).json({ error: "Could not update customer access duration." });
    }
  });

  app.post("/api/store/admin/revoke", apiLimiter, auth, async (req, res) => {
    try {
      const reference = String(req.body?.reference || "");
      if (!/^RZ-[A-F0-9]{16}$/.test(reference)) return res.status(400).json({ error: "Invalid order reference." });
      const current = (await readOrders()).find(x => x.reference === reference);
      if (!current) return res.status(404).json({ error: "Order not found." });
      await patchOrder(reference, { accessPasswordHash: undefined, accessPasswordSalt: undefined, accessExpiresAt: new Date().toISOString(), status: "revoked" });
      return res.json({ ok: true, reference, status: "revoked" });
    } catch (error) {
      console.error("Store access revoke failed:", error.message);
      return res.status(502).json({ error: "Could not revoke customer access." });
    }
  });

  const BUNDLE_FILES = {
    prompts: { id: "1tyRMvHY4QFprtTUAYIek_KniJR3Poj_M", name: "RENZERA_25_VA_Prompts.txt", mimeType: "text/plain" },
    bundlePdf: { id: process.env.RENZERA_STORE_BUNDLE_PDF_FILE_ID || "", name: "RENZERA_Ultimate_VA_Starter_Bundle.pdf", mimeType: "application/pdf" },
    workstationHtml: { id: "1xYQQ9_LQIsU9BBrv5vj49TsPcNbmpjzc", name: "RENZERA_VA_Starter_Workstation.html", mimeType: "text/html" },
    githubGuide: { id: process.env.RENZERA_STORE_GITHUB_GUIDE_FILE_ID || "", name: "RENZERA_GitHub_Setup_Guide.pdf", mimeType: "application/pdf" }
  };

  async function verifyBuyer(req) {
    const reference = String(req.params.reference || "");
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    if (!/^RZ-[A-F0-9]{16}$/.test(reference) || password.length < 8 || password.length > 80) return null;
    const order = (await readOrders()).find(x => x.reference === reference);
    const suppliedHash = order?.accessPasswordSalt ? crypto.scryptSync(password, order.accessPasswordSalt, 64) : Buffer.alloc(64);
    const storedHash = order?.accessPasswordHash && /^[a-f0-9]{128}$/i.test(order.accessPasswordHash)
      ? Buffer.from(order.accessPasswordHash, "hex") : Buffer.alloc(64);
    const passwordMatches = crypto.timingSafeEqual(suppliedHash, storedHash) && Boolean(order?.accessPasswordHash);
    if (!order || order.status !== "paid" || !passwordMatches ||
        (order.accessExpiresAt && Date.now() > Date.parse(order.accessExpiresAt)) ||
        email !== String(order.email || "").toLowerCase()) return null;
    return order;
  }

  app.post("/api/store/access/:reference", apiLimiter, async (req, res) => {
    try {
      const order = await verifyBuyer(req);
      if (!order) return res.status(403).json({ error: "Access details are invalid, expired, or not yet approved." });
      if (order.productId !== "starter-bundle") return res.status(403).json({ error: "This purchase does not include the four-file starter bundle." });
      res.set("Cache-Control", "no-store, private");
      return res.json({
        productName: order.productName,
        expiresAt: order.accessExpiresAt || null,
        duration: order.accessDuration || null,
        files: Object.entries(BUNDLE_FILES).filter(([, file]) => file.id).map(([key, file]) => ({ key, name: file.name }))
      });
    } catch (error) {
      console.error("Store customer access failed:", error.message);
      return res.status(502).json({ error: "Could not verify access. Please try again." });
    }
  });

  app.post("/api/store/download/:reference/:fileKey", apiLimiter, async (req, res) => {
    try {
      const order = await verifyBuyer(req);
      if (!order) return res.status(403).send("Access details are invalid, expired, or not yet approved.");
      if (order.productId !== "starter-bundle") return res.status(403).send("This purchase does not include the four-file starter bundle.");
      const file = BUNDLE_FILES[String(req.params.fileKey || "")];
      if (!file) return res.status(404).send("File not found.");
      const auth = await googleAuth();
      const drive = google.drive({ version: "v3", auth });
      if (!file.id) return res.status(503).send("The PDF file mapping is not confirmed yet.");
      const meta = await drive.files.get({ fileId: file.id, fields: "id,name,mimeType,trashed" });
      if (meta.data.trashed) return res.status(404).send("File is unavailable.");
      const perms = await drive.permissions.list({ fileId: file.id, fields: "permissions(type,role,emailAddress)" });
      if ((perms.data.permissions || []).some(p => p.type === "anyone" || p.type === "domain")) {
        return res.status(503).send("This resource must be restricted in Google Drive before downloads can be enabled.");
      }
      const downloaded = await drive.files.get({ fileId: file.id, alt: "media" }, { responseType: "arraybuffer" });
      const body = Buffer.from(downloaded.data);
      res.set({
        "Content-Type": file.mimeType,
        "Content-Length": String(body.length),
        "Content-Disposition": 'attachment; filename="' + file.name + '"',
        "Cache-Control": "no-store, private",
        "X-Content-Type-Options": "nosniff"
      });
      return res.send(body);
    } catch (error) {
      console.error("Store Drive download failed:", error.message);
      return res.status(502).send("Download is temporarily unavailable. Check Google Drive authorization and file access.");
    }
  });

  app.get("/api/store/manual-orders", apiLimiter, auth, async (_req, res) => {
    try {
      const orders = (await readOrders()).filter(x => x.paymentMethod && x.status === "pending_review").map(x => ({
        reference: x.reference, productName: x.productName, amount: x.amount, name: x.name, email: x.email,
        paymentMethod: x.paymentMethod, proofData: x.proofData, createdAt: x.createdAt
      }));
      return res.json({ orders });
    } catch (error) {
      console.error("Manual orders load failed:", error.message);
      return res.status(502).json({ error: "Could not load pending payment proofs." });
    }
  });

  app.post("/api/store/manual-orders/:reference/approve", apiLimiter, auth, async (req, res) => {
    try {
      const reference = String(req.params.reference || "");
      if (!/^RZ-[A-F0-9]{16}$/.test(reference)) return res.status(400).json({ error: "Invalid order reference." });
      const order = await patchOrder(reference, { status: "paid", paidAt: new Date().toISOString(), verifiedManually: true, proofData: undefined });
      if (!order || !order.paymentMethod) return res.status(404).json({ error: "Manual payment order not found." });
      return res.json({ ok: true, reference, status: "paid" });
    } catch (error) {
      console.error("Manual payment approval failed:", error.message);
      return res.status(502).json({ error: "Could not approve this payment." });
    }
  });

  app.post("/api/store/manual-orders/:reference/reject", apiLimiter, auth, async (req, res) => {
    try {
      const reference = String(req.params.reference || "");
      if (!/^RZ-[A-F0-9]{16}$/.test(reference)) return res.status(400).json({ error: "Invalid order reference." });
      const order = await patchOrder(reference, { status: "rejected", rejectedAt: new Date().toISOString(), proofData: undefined });
      if (!order || !order.paymentMethod) return res.status(404).json({ error: "Manual payment order not found." });
      return res.json({ ok: true, reference, status: "rejected" });
    } catch (error) {
      console.error("Manual payment rejection failed:", error.message);
      return res.status(502).json({ error: "Could not reject this payment." });
    }
  });

  app.post("/webhooks/paymongo", async (req, res) => {
    let event;
    try { event = JSON.parse(req.rawBody?.toString("utf8") || ""); }
    catch { return res.status(400).json({ error: "Invalid webhook payload." }); }
    const eventData = event?.data;
    const session = eventData?.data;
    const liveMode = Boolean(session?.attributes?.livemode);
    if (!verifySignature(req.rawBody, process.env.PAYMONGO_WEBHOOK_SECRET || "", req.headers["paymongo-signature"], liveMode)) return res.status(401).json({ error: "Invalid webhook signature." });
    if (eventData?.type === "checkout_session.payment.paid") {
      const reference = String(session?.attributes?.reference_number || "");
      if (!/^RZ-[A-F0-9]{16}$/.test(reference)) return res.sendStatus(200);
      try {
        const order = await patchOrder(reference, { status: "paid", paidAt: new Date().toISOString(), checkoutSessionId: session?.id || null });
        if (!order) return res.status(404).json({ error: "Order not found." });
      } catch (error) {
        console.error("PayMongo webhook save failed:", error.message);
        return res.status(500).json({ error: "Could not save payment confirmation." });
      }
    }
    return res.sendStatus(200);
  });

  app.get("/api/store/order-status/:reference", apiLimiter, async (req, res) => {
    const reference = String(req.params.reference || "");
    if (!/^RZ-[A-F0-9]{16}$/.test(reference)) return res.status(400).json({ error: "Invalid reference." });
    try {
      const order = (await readOrders()).find(item => item.reference === reference);
      if (!order) return res.status(404).json({ error: "Order not found." });
      return res.json({ reference, productName: order.productName, status: order.status, downloadUrl: order.status === "paid" && order.productId !== "starter-bundle" ? "/api/store/download/" + encodeURIComponent(reference) : null });
    } catch (error) {
      console.error("Store status failed:", error.message);
      return res.status(502).json({ error: "Order status is temporarily unavailable." });
    }
  });

  app.get("/api/store/download/:reference", apiLimiter, async (req, res) => {
    const reference = String(req.params.reference || "");
    if (!/^RZ-[A-F0-9]{16}$/.test(reference)) return res.status(400).send("Invalid reference.");
    try {
      const order = (await readOrders()).find(item => item.reference === reference);
      if (!order || order.status !== "paid" || order.productId === "starter-bundle" || order.paymentMethod) return res.status(403).send("This order requires verified buyer access.");
      const file = DOWNLOADS[order.productId];
      if (!file) return res.status(404).send("Digital product not found.");
      res.set({ "Content-Type": "text/plain; charset=utf-8", "Content-Disposition": 'attachment; filename="' + order.productId + '-renzera.txt"', "Cache-Control": "no-store, private", "X-Content-Type-Options": "nosniff" });
      return res.send(file);
    } catch (error) {
      console.error("Store download failed:", error.message);
      return res.status(502).send("Download is temporarily unavailable.");
    }
  });
}
