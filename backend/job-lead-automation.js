
const SEARCH_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/interactions";

function extractOutput(data) {
  if (typeof data?.output_text === "string" && data.output_text.trim()) return data.output_text.trim();
  const parts = (data?.steps || []).filter(step => step.type === "model_output")
    .flatMap(step => Array.isArray(step.content) ? step.content : [])
    .filter(part => part.type === "text" && typeof part.text === "string");
  return parts.map(part => part.text).join("\n").trim();
}

function parseJson(text) {
  const cleaned = String(text || "").trim();
  try { return JSON.parse(cleaned); } catch {}
  const start = cleaned.indexOf("{"), end = cleaned.lastIndexOf("}");
  if (start >= 0 && end > start) return JSON.parse(cleaned.slice(start, end + 1));
  throw new Error("Job search returned an unreadable result. Please try again.");
}

export async function discoverJobLeads(apiKey, limit = 50) {
  const today = new Date().toISOString().slice(0, 10);
  const prompt = [
    "You are a careful Philippine job research assistant. Search the live web now and return ONLY current, real job vacancies.",
    "Today is " + today + ". Find up to " + limit + " distinct active job openings suitable for a Philippines-based applicant with about 6-12 months of customer service/sales support experience and beginner-to-intermediate VA/admin skills.",
    "Prioritize remote or work-from-home full-time roles: General VA, Administrative VA, Executive/Operations Assistant (only if requirements fit), Data Entry/Encoder, Customer Service/Non-voice/CSR, Lead Generation, Appointment Setter, Sales Support. Also include suitable Philippine government clerical, administrative, records, encoder, and computer operator vacancies, including Quezon City/Metro Manila and nationwide/remote where available.",
    "Search JobStreet, Indeed, company career pages, and the official CSC portal at https://csc.gov.ph/career/ for government roles. For government roles, use only official agency or CSC pages. Never use unofficial government job aggregators.",
    "Include only a specific job posting with a direct HTTPS application/detail URL, a named employer/agency, and evidence it is still accepting applications as of today. Exclude expired/closed postings, generic search pages, talent pools without a specific vacancy, duplicates, unpaid training, commission-only roles, and listings requiring payment.",
    "Do not invent salary, deadlines, qualifications, or posting dates. Use an empty string when not stated. For fit, clearly mention requirements that may exceed the candidate's 6-12 months experience; do not claim the candidate meets qualifications not provided.",
    "Return JSON only, no markdown, with this exact shape: {\"leads\":[{\"title\":\"job title\",\"company\":\"employer\",\"applicationUrl\":\"direct HTTPS job detail/application URL\",\"sourceName\":\"source/site\",\"location\":\"location or Philippines\",\"workSetup\":\"Remote / Hybrid / On-site / Not stated\",\"salary\":\"exact published salary or empty string\",\"deadline\":\"YYYY-MM-DD or empty string\",\"postedDate\":\"YYYY-MM-DD or empty string\",\"qualifications\":\"brief requirements from posting\",\"fitNotes\":\"brief honest fit assessment and any gaps\"}]}",
    "Maximum " + limit + " entries. Prefer fewer accurate postings over filling the quota. Do not return a lead if you cannot identify a specific direct job page."
  ].join("\n");
  const response = await fetch(SEARCH_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey, "Api-Revision": "2026-05-20" },
    body: JSON.stringify({ model: "gemini-3.8-flash", input: prompt, tools: [{ type: "google_search" }], generation_config: { max_output_tokens: 9000, thinking_level: "low" }, store: false })
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error?.message || "Live job search service is unavailable.");
  const parsed = parseJson(extractOutput(payload));
  const entries = Array.isArray(parsed) ? parsed : parsed.leads;
  if (!Array.isArray(entries)) throw new Error("Job search did not return a leads list.");
  const seen = new Set(), clean = [];
  for (const item of entries) {
    if (!item || typeof item !== "object") continue;
    const title = String(item.title || item.name || "").trim().slice(0, 180);
    const company = String(item.company || item.employer || "").trim().slice(0, 180);
    const rawUrl = String(item.applicationUrl || item.sourceUrl || item.url || "").trim();
    if (!title || !company || !rawUrl) continue;
    let url;
    try { url = new URL(rawUrl); if (url.protocol !== "https:" || !url.hostname.includes(".")) continue; } catch { continue; }
    const key = url.toString().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    clean.push({
      name: title, company, sourceUrl: url.toString(),
      sourceName: String(item.sourceName || "").trim().slice(0, 120),
      location: String(item.location || "Philippines").trim().slice(0, 180),
      workSetup: String(item.workSetup || "Not stated").trim().slice(0, 100),
      salary: String(item.salary || "").trim().slice(0, 120),
      deadline: String(item.deadline || "").trim().slice(0, 80),
      postedDate: String(item.postedDate || "").trim().slice(0, 80),
      qualifications: String(item.qualifications || "").trim().slice(0, 1200),
      fitNotes: String(item.fitNotes || "").trim().slice(0, 1200)
    });
    if (clean.length >= limit) break;
  }
  if (!clean.length) throw new Error("No specific active job postings with direct application links were found. No records were added.");
  return clean;
}
