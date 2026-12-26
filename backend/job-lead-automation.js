const SOURCES = [
  {
    name: "Jobicy",
    url: "https://jobicy.com/api/jobs?count=100&geo=apac,anywhere"
  },
  {
    name: "Remotive",
    url: "https://remotive.com/api/remote-jobs?limit=100"
  },
  {
    name: "Remote OK",
    url: "https://remoteok.com/api"
  }
];

const ROLE_TERMS = [
  "virtual assistant", "administrative assistant", "admin assistant",
  "customer support", "customer service", "customer success",
  "data entry", "data annotator", "appointment setter",
  "lead generation", "sales support", "sales development",
  "operations assistant", "executive assistant", "support specialist",
  "call center", "non voice", "email support"
];

const BLOCKED_TERMS = [
  "commission only", "unpaid", "volunteer", "must be located in the united states",
  "us only", "usa only", " uk only", "europe only", "must reside in the us"
];

function cleanText(value, max = 1200) {
  return String(value || "").replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ").replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&").replace(/&#39;/gi, "'")
    .replace(/&quot;/gi, '"').replace(/\s+/g, " ").trim().slice(0, max);
}

function eligibleLocation(value) {
  const s = String(value || "").toLowerCase();
  if (!s) return false;
  if (/worldwide|anywhere|global|asia.?pacific|apac|philippines|philippine|southeast asia|south east asia|asia/.test(s)) return true;
  return false;
}

function relevantRole(title, description) {
  const hay = (String(title || "") + " " + cleanText(description, 3500)).toLowerCase();
  return ROLE_TERMS.some(term => hay.includes(term));
}

function validHttps(value) {
  try {
    const u = new URL(value);
    return u.protocol === "https:" && u.hostname.includes(".");
  } catch { return false; }
}

function freshDate(value, maxDays = 45) {
  const date = Date.parse(value || "");
  return Number.isFinite(date) && date <= Date.now() + 86400000 &&
    Date.now() - date <= maxDays * 86400000;
}

async function fetchJson(url, source) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { "Accept": "application/json", "User-Agent": "RenzeraWorkstationJobFinder/1.0" }
    });
    if (!response.ok) throw new Error(source + " returned HTTP " + response.status);
    return await response.json();
  } finally { clearTimeout(timer); }
}

function normalize(job, source) {
  const title = cleanText(job.title || job.jobTitle || job.position || job.name, 180);
  const company = cleanText(job.companyName || job.company_name || job.company || job.employer, 180);
  const url = String(job.url || job.jobUrl || job.job_url || job.apply_url || "").trim();
  const location = cleanText(job.geo || job.jobGeo || job.candidate_required_location || job.location || job.region || "", 180);
  const description = cleanText(job.description || job.jobDescription || job.jobExcerpt || job.excerpt || "", 3500);
  const posted = job.pubDate || job.publication_date || job.date || job.created_at || job.published_at || "";
  const parsedPosted = Date.parse(posted || "");\n  const postedDate = Number.isFinite(parsedPosted) ? new Date(parsedPosted).toISOString().slice(0, 10) : "";
  const hay = (title + " " + description).toLowerCase();
  if (!title || !company || !validHttps(url) || !eligibleLocation(location)) return null;
  if (!relevantRole(title, description)) return null;
  if (BLOCKED_TERMS.some(term => hay.includes(term))) return null;
  if (posted && !freshDate(posted, source === "Jobicy" ? 8 : 45)) return null;
  return {
    title, company, applicationUrl: url, sourceName: source,
    location: location || "Remote",
    workSetup: "Remote",
    salary: cleanText(job.salary || (job.annualSalaryMin && job.annualSalaryMax ? String(job.annualSalaryMin) + " - " + String(job.annualSalaryMax) : ""), 120),
    deadline: "",
    postedDate,
    qualifications: cleanText(job.tags?.join ? job.tags.join(", ") : job.requirements || "", 500) || "See the employer's original posting for full requirements.",
    fitNotes: "Remote listing surfaced from " + source + ". Confirm that the employer accepts applicants residing in the Philippines before applying."
  };
}

export async function discoverJobLeads(limit = 50) {
  const results = await Promise.allSettled(SOURCES.map(async source => {
    const data = await fetchJson(source.url, source.name);
    let jobs = [];
    if (source.name === "Remote OK") jobs = Array.isArray(data) ? data.filter(x => x && x.position) : [];
    else jobs = Array.isArray(data.jobs) ? data.jobs : [];
    return jobs.map(job => normalize(job, source.name)).filter(Boolean);
  }));

  const all = [];
  const failed = [];
  for (let i = 0; i < results.length; i++) {
    const result = results[i];
    if (result.status === "fulfilled") all.push(...result.value);
    else failed.push(SOURCES[i].name + ": " + String(result.reason?.message || "unavailable"));
  }

  const seen = new Set();
  const clean = [];
  for (const item of all) {
    const key = item.applicationUrl.toLowerCase().replace(/\/$/, "");
    if (seen.has(key)) continue;
    seen.add(key);
    clean.push({
      name: item.title, company: item.company, sourceUrl: item.applicationUrl,
      sourceName: item.sourceName, location: item.location, workSetup: item.workSetup,
      salary: item.salary, deadline: item.deadline, postedDate: item.postedDate,
      qualifications: item.qualifications, fitNotes: item.fitNotes
    });
    if (clean.length >= limit) break;
  }

  if (!clean.length) {
    const suffix = failed.length ? " Sources unavailable: " + failed.join("; ") : "";
    throw new Error("No matching recent remote VA, admin, data-entry, customer-support, or sales-support vacancies were found in the free public feeds." + suffix);
  }
  return clean;
}
