import crypto from "node:crypto";

const currencies = new Set(["USD", "AUD", "GBP", "EUR", "PHP"]);
const clean = (v, max = 500) => String(v ?? "").replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, max);
const validEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
const credentialPattern = /(?:password|passcode|secret|api[\s_-]?key|access[\s_-]?token|refresh[\s_-]?token|recovery code|one[- ]time code)/i;
const containsCredential = value => !/1password/i.test(String(value || "")) && credentialPattern.test(String(value || ""));
const sha = value => crypto.createHash("sha256").update(value).digest("hex");
const timingSafeHex = (a, b) => {
  try {
    const x = Buffer.from(a, "hex"), y = Buffer.from(b, "hex");
    return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y);
  } catch { return false; }
};
const id = () => crypto.randomUUID();
const dateOnly = d => new Date(d).toISOString().slice(0, 10);

export function registerAdvancedWorkstationRoutes(app, deps) {
  const { apiLimiter, auth, googleAuth, workstationDriveFile, readDriveJson, saveDriveJson, hashClientPassword } = deps;

  async function load() {
    const authClient = await googleAuth();
    const { drive, file } = await workstationDriveFile(authClient);
    if (!file) throw Object.assign(new Error("Workstation data is not initialized."), { status: 404 });
    const response = await drive.files.get({ fileId: file.id, alt: "media" }, { responseType: "text" });
    return { drive, file, data: readDriveJson(response) };
  }
  async function persist(ctx) {
    try { await deps.ensureDailyDriveBackup(ctx.drive, ctx.file); } catch (e) { console.warn("Advanced Workstation backup skipped:", e.message); }
    await saveDriveJson(ctx.drive, ctx.file, ctx.data);
  }
  const arr = (obj, key) => Array.isArray(obj[key]) ? obj[key] : (obj[key] = []);

  // 1-click onboarding: create client, draft contract, draft invoice, portal invite and welcome email.
  app.post("/api/leads/:id/onboard", apiLimiter, auth, async (req, res) => {
    try {
      const leadId = clean(req.params.id, 100);
      const ctx = await load(), { data } = ctx;
      const lead = arr(data, "leads").find(x => x.id === leadId);
      if (!lead) return res.status(404).json({ error: "Lead not found." });
      if (!["Won", "Client", "Proposal Accepted", "Accepted"].includes(String(lead.status || ""))) {
        return res.status(409).json({ error: "Only a Won or accepted lead can be converted to an active client." });
      }
      if (lead.convertedClientId || data.clients.some(c => c.id === lead.convertedClientId)) {
        return res.status(409).json({ error: "This lead has already been converted." });
      }
      const email = clean(lead.email, 180).toLowerCase();
      if (!validEmail(email)) return res.status(400).json({ error: "Add a valid client email before onboarding." });
      if (data.clients.some(c => clean(c.email || c.portal?.email, 180).toLowerCase() === email)) {
        return res.status(409).json({ error: "A client with this email already exists." });
      }
      if (data.clients.length >= 500 || arr(data, "tasks").length >= 495) return res.status(409).json({ error: "Workstation record capacity reached." });

      const now = new Date().toISOString();
      const clientId = id();
      const rawPortalSecret = crypto.randomBytes(32).toString("base64url");
      const portalSlug = crypto.randomBytes(18).toString("base64url");
      const temporaryPassword = "Rz!" + crypto.randomBytes(18).toString("base64url");
      const passwordHash = await hashClientPassword(temporaryPassword);
      const clientName = clean(lead.company || lead.name || lead.contactName || "New client", 180);
      const service = clean(lead.service || lead.position || lead.businessType || "Virtual Assistant Services", 180);
      const timezone = clean(lead.timezone || lead.clientTimezone || "Asia/Manila", 80);
      try { new Intl.DateTimeFormat("en-US", { timeZone: timezone }); } catch { return res.status(400).json({ error: "The lead timezone is invalid. Correct it before onboarding." }); }

      const client = {
        id: clientId, name: clientName, email, phone: clean(lead.phone || lead.contactNumber, 80),
        service, project: clientName, status: "Active", createdAt: now,
        profile: { start: dateOnly(now), timezone, currency: currencies.has(lead.currency) ? lead.currency : "USD",
          contactPerson: clean(lead.contactName || lead.name, 180), scope: clean(lead.scope || service, 1500),
          accessMatrix: [], accessDirectory: [] },
        portal: { email, passwordHash, mustChangePassword: true, createdAt: now,
          slug: portalSlug, inviteTokenHash: sha(rawPortalSecret), inviteExpiresAt: new Date(Date.now() + 7 * 86400000).toISOString() }
      };

      const templates = arr(data.suite || (data.suite = {}), "contractTemplates");
      const template = templates.find(t => t.default === true) || templates[0];
      const templateText = clean(template?.body || template?.content ||
        "SERVICE AGREEMENT\n\nClient: {{client_name}}\nService: {{service}}\nStart date: {{date}}\n\nScope, deliverables, fees, payment terms, confidentiality, and termination terms must be reviewed and completed by both parties before signing.", 12000);
      const contractBody = templateText.replace(/\{\{client_name\}\}/g, clientName)
        .replace(/\{\{service\}\}/g, service).replace(/\{\{date\}\}/g, dateOnly(now));
      const contract = {
        id: id(), clientId, clientName, client: clientName, title: clean(template?.name || "Service Agreement", 180),
        type: "Contract", status: "Draft", body: contractBody, currency: client.profile.currency,
        amount: Number(lead.proposedAmount || lead.amount || 0) || 0, createdAt: now,
        locked: false, signature: null
      };
      const invoice = {
        id: id(), clientId, clientName, client: clientName, email, title: "Initial invoice · " + service,
        number: "RZ-" + now.slice(0,10).replace(/-/g,"") + "-" + crypto.randomBytes(2).toString("hex").toUpperCase(),
        currency: client.profile.currency, amount: Number(lead.proposedAmount || lead.amount || 0) || 0,
        amountPHP: null, exchangeRate: null, status: "Draft", issueDate: dateOnly(now), created: dateOnly(now), dueDate: "", due: "", paymentLinks: {}, createdAt: now, source: "client-onboarding"
      };
      data.clients.unshift(client);
      arr(data.suite, "contracts").unshift(contract);
      arr(data.suite, "invoices").unshift(invoice);
      arr(data, "transactions").unshift({ id: id(), type: "Income", category: "Invoice", description: invoice.title,
        amount: invoice.amount, currency: invoice.currency, status: "Pending", invoiceId: invoice.id, clientId, date: dateOnly(now) });
      lead.convertedClientId = clientId; lead.convertedAt = now; lead.status = "Client";
      const welcome = {
        to: email, subject: "Welcome aboard — next steps for " + clientName,
        body: "Hi " + clean(lead.contactName || lead.name || "there", 100) + ",\n\nWelcome aboard! I'm looking forward to working with you.\n\nYour client portal: https://renzeracorpuz.site/client-portal.html\nEmail: " + email + "\n\nFor security, create your password using the one-time invitation link. We can finalize the service agreement and initial invoice together before work begins.\n\nBest,\nRobert Corpuz\nrobert.corpuzpup@gmail.com\nViber: +639922880302",
        status: "Draft", createdAt: now
      };
      arr(data.suite, "emailDrafts").unshift({ id: id(), ...welcome, clientId, leadId });
      arr(data, "tasks").unshift(
        { id: id(), title: "Review and finalize service agreement", status: "To Do", priority: "High", due: "", clientId, clientName, createdAt: now },
        { id: id(), title: "Review initial invoice and payment terms", status: "To Do", priority: "Normal", due: "", clientId, clientName, createdAt: now },
        { id: id(), title: "Schedule client kickoff", status: "To Do", priority: "Normal", due: "", clientId, clientName, createdAt: now }
      );
      arr(data.suite, "notifications").unshift({ id: id(), type: "client-created", title: "Lead converted to active client", detail: clientName, clientId, createdAt: now, read: false });
      await persist(ctx);
      res.status(201).json({
        ok: true, client: { id: client.id, name: client.name, email, phone: client.phone, service: client.service, project: client.project, timezone, status: client.status, profile: client.profile, portal: { email, mustChangePassword: true, createdAt: now, slug: portalSlug } },
        contract, invoice, welcomeEmail: { ...welcome, body: welcome.body + "\n\nActivate your client portal using this one-time invitation link: https://renzeracorpuz.site/client-portal.html?invite=" + encodeURIComponent(rawPortalSecret) },
        portalUrl: "https://renzeracorpuz.site/client-portal.html",
        portalSlug, inviteUrl: "https://renzeracorpuz.site/client-portal.html?invite=" + encodeURIComponent(rawPortalSecret)
      });
    } catch (error) {
      console.error("Advanced client onboarding failed:", error.message);
      res.status(error.status || 502).json({ error: error.status ? error.message : "Could not complete client onboarding. Check Google Drive sync." });
    }
  });

  // Tokenized contract signing: token is random, only its SHA-256 hash is stored.
  app.get("/api/public/sign/:token", apiLimiter, async (req, res) => {
    try {
      const token = clean(req.params.token, 180);
      if (!/^[A-Za-z0-9_-]{32,100}$/.test(token)) return res.status(404).json({ error: "Signing link is invalid or expired." });
      const ctx = await load(), { data } = ctx;
      const tokenHash = sha(token);
      const record = arr(data.suite || (data.suite = {}), "portalTokens").find(x => timingSafeHex(x.tokenHash, tokenHash));
      if (!record || record.revoked || Date.parse(record.expiresAt || "") < Date.now()) return res.status(404).json({ error: "Signing link is invalid or expired." });
      const docs = record.documentType === "proposal" ? arr(data.suite, "proposals") : arr(data.suite, "contracts");
      const contract = docs.find(x => x.id === record.contractId);
      if (!contract) return res.status(404).json({ error: "Contract not found." });
      if (contract.locked) return res.status(409).json({ error: "This contract has already been signed." });
      res.set("Cache-Control", "no-store");
      res.json({ title: contract.title || contract.name || "Proposal / Contract", clientName: contract.clientName || contract.client || "", body: contract.body || contract.content || contract.description || contract.text || "", amount: contract.amount, currency: contract.currency });
    } catch (error) {
      res.status(502).json({ error: "Could not load the signing document." });
    }
  });

  app.post("/api/workstation/contracts/:id/signing-link", apiLimiter, auth, async (req, res) => {
    try {
      const ctx = await load(), { data } = ctx;
      const suite = data.suite || (data.suite = {});
      let documentType = "contract";
      let contract = arr(suite, "contracts").find(x => x.id === clean(req.params.id, 100));
      if (!contract) { documentType = "proposal"; contract = arr(suite, "proposals").find(x => x.id === clean(req.params.id, 100)); }
      if (!contract) return res.status(404).json({ error: "Proposal or contract not found." });
      if (contract.locked) return res.status(409).json({ error: "Signed contracts are locked." });
      const raw = crypto.randomBytes(32).toString("base64url"), now = new Date().toISOString();
      const tokenRecord = { id: id(), contractId: contract.id, documentType, tokenHash: sha(raw), createdAt: now, expiresAt: new Date(Date.now() + 14 * 86400000).toISOString(), revoked: false };
      arr(data.suite, "portalTokens").unshift(tokenRecord);
      contract.signingLinkCreatedAt = now;
      await persist(ctx);
      res.status(201).json({ url: "https://renzeracorpuz.site/sign-contract.html?token=" + encodeURIComponent(raw), expiresAt: tokenRecord.expiresAt });
    } catch (error) {
      res.status(502).json({ error: "Could not create a signing link." });
    }
  });

  app.post("/api/public/sign/:token", apiLimiter, async (req, res) => {
    try {
      const token = clean(req.params.token, 180);
      const signerName = clean(req.body?.signerName, 160);
      const signatureData = String(req.body?.signatureData || "");
      if (!/^[A-Za-z0-9_-]{32,100}$/.test(token) || signerName.length < 2 ||
          !/^data:image\/png;base64,[A-Za-z0-9+/=]{100,180000}$/.test(signatureData)) {
        return res.status(400).json({ error: "Enter your name and provide a valid signature." });
      }
      const ctx = await load(), { data } = ctx, tokenHash = sha(token);
      const record = arr(data.suite || (data.suite = {}), "portalTokens").find(x => timingSafeHex(x.tokenHash, tokenHash));
      if (!record || record.revoked || Date.parse(record.expiresAt || "") < Date.now()) return res.status(404).json({ error: "Signing link is invalid or expired." });
      const contract = arr(data.suite, "contracts").find(x => x.id === record.contractId);
      if (!contract) return res.status(404).json({ error: "Contract not found." });
      if (contract.locked || contract.signature) return res.status(409).json({ error: "This contract has already been signed and locked." });
      const png = Buffer.from(signatureData.slice("data:image/png;base64,".length), "base64");
      if (png.length < 100 || png.length > 128 * 1024 || png.subarray(0,8).toString("hex") !== "89504e470d0a1a0a") return res.status(400).json({ error: "Signature image must be a PNG under 128 KB." });
      const signedAt = new Date().toISOString();
      contract.signature = { signerName, imageData: signatureData, signedAt, ipAddress: String(req.ip || "").slice(0, 80), userAgent: clean(req.headers["user-agent"], 300) };
      contract.status = "Signed"; contract.locked = true; contract.lockedAt = signedAt;
      record.usedAt = signedAt; record.revoked = true;
      await persist(ctx);
      res.json({ ok: true, signedAt, contract: { id: contract.id, title: contract.title || contract.name || "Proposal / Contract", clientName: contract.clientName || contract.client || "", body: contract.body || contract.content || contract.description || contract.text || "", currency: contract.currency, amount: contract.amount, signature: contract.signature } });
    } catch (error) {
      console.error("Contract signature save failed:", error.message);
      res.status(502).json({ error: "Could not save the signature. Please try again." });
    }
  });


  app.post("/api/public/client-invite/:token", apiLimiter, async (req, res) => {
    try {
      const token = clean(req.params.token, 180), password = String(req.body?.password || "");
      if (!/^[A-Za-z0-9_-]{32,100}$/.test(token) || password.length < 12 || password.length > 128) return res.status(400).json({ error: "Use a valid invitation link and a password between 12 and 128 characters." });
      const ctx = await load(), clients = arr(ctx.data, "clients"), hash = sha(token);
      const client = clients.find(x => x.portal?.inviteTokenHash && timingSafeHex(x.portal.inviteTokenHash, hash));
      if (!client || !client.portal.inviteExpiresAt || Date.parse(client.portal.inviteExpiresAt) < Date.now() || client.status === "Inactive") return res.status(404).json({ error: "This invitation is invalid, expired or already used." });
      client.portal.passwordHash = await hashClientPassword(password);
      client.portal.mustChangePassword = false;
      client.portal.passwordChangedAt = new Date().toISOString();
      delete client.portal.inviteTokenHash;
      delete client.portal.inviteExpiresAt;
      await persist(ctx);
      res.json({ ok: true, message: "Password created. You can now sign in to the Client Center." });
    } catch (error) { res.status(502).json({ error: "Could not activate this client invitation." }); }
  });

  // Weekly report aggregates existing time entries, completed tasks and meeting notes.
  app.get("/api/workstation/reports/weekly", apiLimiter, auth, async (req, res) => {
    try {
      const clientId = clean(req.query.clientId, 100), from = clean(req.query.from, 10), to = clean(req.query.to, 10);
      if (!clientId || !/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to) return res.status(400).json({ error: "Choose a client and valid date range." });
      const { data } = await load(), client = arr(data, "clients").find(x => x.id === clientId);
      if (!client) return res.status(404).json({ error: "Client not found." });
      const belongs = x => x.clientId === clientId || clean(x.clientName || x.client, 180).toLowerCase() === clean(client.name, 180).toLowerCase() || clean(x.project, 180).toLowerCase() === clean(client.name, 180).toLowerCase();
      const entries = arr(data, "timeEntries").filter(x => belongs(x) && (x.date || String(x.startedAt || x.endedAt || "").slice(0,10)) >= from && (x.date || String(x.startedAt || x.endedAt || "").slice(0,10)) <= to && x.endedAt);
      const hours = x => Number(x.durationMs) > 0 ? Number(x.durationMs) / 3600000 : Number(x.hours || 0);
      const billableHours = entries.filter(x => x.billable !== false && x.nonBillable !== true).reduce((n,x)=>n+hours(x),0);
      const nonBillableHours = entries.filter(x => x.billable === false || x.nonBillable === true).reduce((n,x)=>n+hours(x),0);
      const tasks = arr(data, "tasks").filter(x => belongs(x) && x.status === "Completed" && String(x.completedAt || x.updatedAt || x.createdAt || "").slice(0,10) >= from && String(x.completedAt || x.updatedAt || x.createdAt || "").slice(0,10) <= to).map(x=>({ title: clean(x.title,180), completedAt: x.completedAt || x.updatedAt || x.createdAt || "" }));
      const noteDate = x => { const parsed = Date.parse(x.createdAt || x.date || ""); return Number.isFinite(parsed) ? new Date(parsed).toISOString().slice(0,10) : String(x.date || "").slice(0,10); };
      const meetings = [...arr(data.suite || {}, "meetingNotes"), ...arr(data.suite || {}, "clientLogs"), ...arr(data, "notes")].filter(x => belongs(x) && noteDate(x) >= from && noteDate(x) <= to);
      const decisions = meetings.flatMap(x => {
        const explicit = Array.isArray(x.decisions) ? x.decisions : x.decision ? [x.decision] : [];
        const lines = String(x.text || x.content || "").split(/\r?\n/).map(v=>v.trim()).filter(v=>/^decisions?\s*[:—-]/i.test(v)).map(v=>v.replace(/^decisions?\s*[:—-]\s*/i,""));
        return [...explicit, ...lines].map(v=>clean(v,500));
      }).filter(Boolean);
      const actions = meetings.flatMap(x => {
        const explicit = Array.isArray(x.nextActions) ? x.nextActions : Array.isArray(x.actionItems) ? x.actionItems : x.nextWeek ? [x.nextWeek] : [];
        const lines = String(x.text || x.content || "").split(/\r?\n/).map(v=>v.trim()).filter(v=>/^(?:next week|next action|action item)s?\s*[:—-]/i.test(v)).map(v=>v.replace(/^(?:next week|next action|action item)s?\s*[:—-]\s*/i,""));
        const typed = /action item|next week|next action/i.test(String(x.type || "")) ? [x.text || x.content || ""] : [];
        return [...explicit, ...lines, ...typed].map(v=>clean(typeof v==="string"?v:v.title,500));
      }).filter(Boolean);
      res.json({ client: { id: client.id, name: client.name, email: client.email }, from, to,
        billableHours: Number(billableHours.toFixed(2)), nonBillableHours: Number(nonBillableHours.toFixed(2)),
        completedTasks: tasks, decisions, nextWeekActions: actions });
    } catch (error) { res.status(502).json({ error: "Could not build the client report from saved records." }); }
  });

  // Daily-cached free FX source. Returns rates relative to PHP.
  let fxCache = { at: 0, rates: null };
  app.get("/api/workstation/finance/rates", apiLimiter, auth, async (_req, res) => {
    try {
      if (!fxCache.rates || Date.now() - fxCache.at > 24 * 60 * 60 * 1000) {
        const response = await fetch("https://open.er-api.com/v6/latest/PHP", { signal: AbortSignal.timeout(7000) });
        const payload = await response.json();
        if (!response.ok || payload.result !== "success" || !payload.rates) throw new Error("FX provider unavailable");
        fxCache = { at: Date.now(), rates: Object.fromEntries(["PHP","USD","AUD","GBP","EUR"].map(c => [c, Number(payload.rates[c] || 0)])) };
      }
      const rates = { PHP: 1 };
      for (const c of ["USD","AUD","GBP","EUR"]) rates[c] = fxCache.rates[c] > 0 ? 1 / fxCache.rates[c] : null;
      res.json({ base: "PHP", rates, cachedAt: new Date(fxCache.at).toISOString(), source: "open.er-api.com" });
    } catch { res.status(503).json({ error: "Live exchange rates are unavailable. Enter a manual PHP conversion rate on the invoice." }); }
  });

  // Secure metadata-only access directory; never accept credential values in any field.
  app.put("/api/workstation/clients/:id/access-directory", apiLimiter, auth, async (req, res) => {
    try {
      const entries = Array.isArray(req.body?.entries) ? req.body.entries : null;
      if (!entries || entries.length > 100) return res.status(400).json({ error: "Provide up to 100 access metadata entries." });
      for (const entry of entries) {
        const fields = [entry.toolName, entry.loginUrl, entry.assignedEmail, entry.username, entry.role, entry.twoFAOwner, entry.vaultLink, entry.note];
        if (fields.some(containsCredential)) return res.status(400).json({ error: "Passwords, API keys, tokens and recovery codes are prohibited. Store credentials only in a password manager." });
        if (!clean(entry.toolName,100) || !["Admin","Editor","Viewer","Billing","Other"].includes(entry.role)) return res.status(400).json({ error: "Each access record needs a tool name and valid role." });
        for (const field of ["loginUrl","vaultLink"]) if (entry[field]) { try { const u = new URL(entry[field]); if (u.protocol !== "https:") throw new Error(); } catch { return res.status(400).json({ error: "Login and vault links must be valid HTTPS URLs." }); } }
      }
      const ctx = await load(), client = arr(ctx.data, "clients").find(x => x.id === clean(req.params.id,100));
      if (!client) return res.status(404).json({ error: "Client not found." });
      client.profile = client.profile && typeof client.profile === "object" ? client.profile : {};
      client.profile.accessDirectory = entries.map(e => ({
        id: clean(e.id,100) || id(), toolName: clean(e.toolName,100), loginUrl: clean(e.loginUrl,1000),
        assignedEmail: clean(e.assignedEmail,180), username: clean(e.username,180), role: e.role,
        twoFAOwner: clean(e.twoFAOwner,180), vaultLink: clean(e.vaultLink,1000),
        billingDate: clean(e.billingDate,10), revoked: e.revoked === true, updatedAt: new Date().toISOString()
      }));
      await persist(ctx);
      res.json({ ok: true, entries: client.profile.accessDirectory });
    } catch (error) { res.status(502).json({ error: "Could not save the access directory." }); }
  });

  // Resend API is optional. No credentials are stored in Google Drive or frontend.
  app.post("/api/workstation/email/send", apiLimiter, auth, async (req, res) => {
    try {
      const to = clean(req.body?.to, 180).toLowerCase(), subject = clean(req.body?.subject, 180), body = String(req.body?.body || "").trim();
      if (!validEmail(to) || !subject || !body || body.length > 12000) return res.status(400).json({ error: "Enter a valid recipient, subject and message (12,000 characters max)." });
      if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM_EMAIL) return res.status(503).json({ error: "Direct email is not configured. Add RESEND_API_KEY and RESEND_FROM_EMAIL in Render Environment, or use the email draft." });
      const result = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: "Bearer " + process.env.RESEND_API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ from: process.env.RESEND_FROM_EMAIL, to: [to], subject, text: body }) });
      const payload = await result.json().catch(()=>({}));
      if (!result.ok) return res.status(502).json({ error: clean(payload.message || "Email provider rejected the message.",300) });
      const ctx = await load(), now = new Date().toISOString();
      const clientId = clean(req.body?.clientId,100), leadId = clean(req.body?.leadId,100);
      const emailLog = { id: id(), to, subject, sentAt: now, provider: "Resend", providerId: payload.id || "", clientId, leadId };
      arr(ctx.data.suite || (ctx.data.suite = {}), "emailLogs").unshift(emailLog);
      const clientRecord = arr(ctx.data, "clients").find(x => x.id === clientId);
      if (clientRecord) { clientRecord.history = Array.isArray(clientRecord.history) ? clientRecord.history : []; clientRecord.history.unshift({ ...emailLog, type: "email-sent" }); }
      const leadRecord = arr(ctx.data, "leads").find(x => x.id === leadId);
      if (leadRecord) { leadRecord.history = Array.isArray(leadRecord.history) ? leadRecord.history : []; leadRecord.history.unshift({ ...emailLog, type: "email-sent" }); }
      if (clientId || leadId) {
        const due = new Date(Date.now() + 3 * 86400000).toISOString().slice(0,10);
        arr(ctx.data, "tasks").unshift({ id: id(), title: "Follow up on email: " + subject.slice(0,120), description: "Check for a reply from " + to + " before contacting again.", due, status: "To Do", priority: "Normal", clientId, leadId, automationKey: "email-followup:" + payload.id, createdAt: now });
      }
      await persist(ctx);
      res.json({ ok: true, sentAt: now, providerId: payload.id || "" });
    } catch (error) { console.error("Email send failed:", error.message); res.status(502).json({ error: "Email could not be sent. Review the provider configuration and try again." }); }
  });
}
