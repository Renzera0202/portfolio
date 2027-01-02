// Multi-source Philippine job discovery. Bing RSS only discovers candidates;
// every imported record must resolve to a direct HTTPS posting on an approved board
// and have a recent publication date. Search feeds never become CRM leads themselves.
const SOURCES = [
  { name:"JobStreet Philippines", host:"ph.jobstreet.com", url:"https://ph.jobstreet.com/jobs", accepts:u=>/\/(job|job-listing)\//i.test(u.pathname) },
  { name:"OnlineJobs.ph", host:"onlinejobs.ph", url:"https://v2.onlinejobs.ph/jobs", accepts:u=>/\/jobseekers\/job\//i.test(u.pathname) },
  { name:"Kalibrr", host:"kalibrr.ph", url:"https://www.kalibrr.ph/home/all-jobs", accepts:u=>/\/jobs?\//i.test(u.pathname)||/\/c\/[^/]+\/jobs?\//i.test(u.pathname) },
  { name:"Bossjob Philippines", host:"bossjob.ph", url:"https://bossjob.ph/", accepts:u=>/\/(en-us\/)?job\//i.test(u.pathname)||/\/job-detail\//i.test(u.pathname) },
  { name:"Mynimo", host:"mynimo.com", url:"https://www.mynimo.com/philippines", accepts:u=>/\/(job|jobs)\//i.test(u.pathname) },
  { name:"PhilJobNet (DOLE)", host:"philjobnet.gov.ph", url:"https://philjobnet.gov.ph/job-vacancies/", accepts:u=>/\/job-vacancies\/[^/]+/i.test(u.pathname) },
  { name:"Indeed Philippines", host:"ph.indeed.com", url:"https://ph.indeed.com/jobs", accepts:u=>/\/(viewjob|rc\/clk)/i.test(u.pathname) },
  { name:"Foundit Philippines", host:"foundit.com.ph", url:"https://www.foundit.com.ph/", accepts:u=>/\/job\//i.test(u.pathname) },
  { name:"Jora Philippines", host:"ph.jora.com", url:"https://ph.jora.com/jobs-in-Philippines", accepts:u=>/\/job\//i.test(u.pathname) },
  { name:"LinkedIn Jobs", host:"www.linkedin.com", url:"https://www.linkedin.com/jobs/search/?location=Philippines", accepts:u=>/\/jobs\/view\//i.test(u.pathname) },
  { name:"VirtualStaff.ph", host:"virtualstaff.ph", url:"https://www.virtualstaff.ph/jobs-in-philippines", accepts:u=>/\/(jobs-in-philippines|job)\//i.test(u.pathname) },
  { name:"RemoteStaff", host:"remotestaff.ph", url:"https://www.remotestaff.ph/jobs", accepts:u=>/\/(jobs|job)\//i.test(u.pathname) },
  { name:"CSC Government Job Portal", host:"csc.gov.ph", url:"https://csc.gov.ph/career/index.php", accepts:u=>/\/career\//i.test(u.pathname)&&(u.searchParams.has("id")||u.searchParams.has("vacancy")||/\/(job|vacancy|posting)\//i.test(u.pathname)) }
];
export const GOVERNMENT_JOB_SOURCES = [
  {name:"Civil Service Commission — official government vacancies",url:"https://csc.gov.ph/career/index.php"},
  {name:"PhilJobNet — DOLE official job portal",url:"https://philjobnet.gov.ph/job-vacancies/"},
  {name:"DOLE — Public Employment Service Offices",url:"https://ble.dole.gov.ph/peso-directory/"}
];
const ROLE_SEARCHES = [
  {category:"Customer Service",terms:["customer service representative","customer support","call center agent","chat support","email support","customer care"]},
  {category:"Sales Representative",terms:["sales representative","sales agent","inbound sales","outbound sales","appointment setter","lead generation"]},
  {category:"Admin Assistant",terms:["administrative assistant","admin assistant","virtual assistant","data entry","office assistant","office staff","encoder","administrative aide","records clerk","executive assistant"]}
];
const ALL_TERMS=ROLE_SEARCHES.flatMap(x=>x.terms);
const BLOCKED=["commission only","unpaid","volunteer","us only","usa only","must reside in the us","must be located in the united states","registration fee","training fee","pay to apply","processing fee","crypto task"];
const clean=v=>String(v||"").replace(/<!\[CDATA\[|\]\]>/g," ").replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ").replace(/<[^>]+>/g," ").replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/&#39;|&apos;/gi,"'").replace(/&quot;/gi,'"').replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n))).replace(/\s+/g," ").trim().slice(0,3500);
function tag(xml,n){const m=xml.match(new RegExp("<"+n+"(?:\\s[^>]*)?>([\\s\\S]*?)<\\/"+n+">","i"));return m?clean(m[1]):"";}
function unwrapSearchUrl(value){
 try{let current=String(value||"");for(let i=0;i<2;i++){const u=new URL(current);if(!/(^|\\.)bing\\.com$/i.test(u.hostname))return current;const wrapped=u.searchParams.get("u")||u.searchParams.get("url");if(!wrapped)return current;let decoded=wrapped;if(/^a1/i.test(decoded))decoded=decoded.slice(2);try{const candidate=Buffer.from(decoded,"base64url").toString("utf8");if(/^https?:\\/\\//i.test(candidate))decoded=candidate;}catch{}if(decoded===current||!/^https?:\\/\\//i.test(decoded))return current;current=decoded;}return current;}catch{return String(value||"");}
}
function directPosting(source,value){try{const u=new URL(unwrapSearchUrl(value)),host=u.hostname.toLowerCase(),aliases=source.host==="onlinejobs.ph"?["www.onlinejobs.ph","v2.onlinejobs.ph"]:source.host==="virtualstaff.ph"?["www.virtualstaff.ph"]:source.host==="remotestaff.ph"?["www.remotestaff.ph"]:["www."+source.host];return u.protocol==="https:"&&(host===source.host||aliases.includes(host))&&source.accepts(u);}catch{return false;}}
function classify(text){const h=String(text||"").toLowerCase();for(const group of ROLE_SEARCHES){if(group.terms.some(term=>h.includes(term)))return group.category;}return "";}
async function searchFeed(source,role){
 const q='site:'+source.host+' Philippines "'+role.terms.join('" OR "')+'"';
 const url="https://www.bing.com/search?format=rss&q="+encodeURIComponent(q);
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 try{
  const response=await fetch(url,{signal:controller.signal,headers:{Accept:"application/rss+xml, application/xml, text/xml","User-Agent":"Mozilla/5.0 (compatible; RenzeraWorkstation/1.0)"}});
  if(!response.ok)throw Error("Search feed HTTP "+response.status);
  const xml=await response.text(),matches=[...xml.matchAll(/<item\b[\s\S]*?<\/item>/gi)];
  const leads=[],rejected={url:0,terms:0,date:0},today=Date.now();
  for(const match of matches){
   const item=match[0],title=tag(item,"title"),rawLink=tag(item,"link")||tag(item,"guid"),link=unwrapSearchUrl(rawLink),description=tag(item,"description"),published=tag(item,"pubDate"),stamp=Date.parse(published),hay=(title+" "+description).toLowerCase(),category=classify(title+" "+description)||role.category;
   if(!title||!directPosting(source,link)){rejected.url++;continue;}
   if(!role.terms.some(term=>hay.includes(term))||BLOCKED.some(term=>hay.includes(term))){rejected.terms++;continue;}
   if(!Number.isFinite(stamp)||stamp>today+86400000||today-stamp>60*86400000){rejected.date++;continue;}
   let company=tag(item,"source");const at=title.match(/\s(?:at|@|\|)\s(.+)$/i);if(!company&&at)company=at[1].trim();
   leads.push({name:title,position:title,roleCategory:category,company:company||"",sourceUrl:link,sourceName:source.name,location:"Philippines",workSetup:/remote|work from home|wfh|home-based/i.test(hay)?"Remote":"Not specified",salary:"",deadline:"",postedDate:new Date(stamp).toISOString().slice(0,10),qualifications:"",fitNotes:"Discovered from a recent search result on "+source.name+". Open the original posting to verify it remains active and review employer details."});
  }
  return {source:source.name,category:role.category,ok:true,found:leads.length,feedItems:matches.length,rejected,leads};
 }finally{clearTimeout(timer);}
}
export function isTrustedJobPostingUrl(value){return SOURCES.some(source=>directPosting(source,value));}
export function getJobSourceDirectory(){return {boards:SOURCES.map(({name,url})=>({name,url})),government:GOVERNMENT_JOB_SOURCES};}
export async function discoverJobLeads(limit=50){
 const jobs=[];for(const source of SOURCES){for(const role of ROLE_SEARCHES)jobs.push({source,role});}
 const results=[];for(let i=0;i<jobs.length;i+=8){results.push(...await Promise.allSettled(jobs.slice(i,i+8).map(x=>searchFeed(x.source,x.role))));}
 const all=[],sourcesByName=new Map(),errors=[];
 for(let i=0;i<results.length;i++){const r=results[i],job=jobs[i];if(r.status==="fulfilled"){const x=r.value;const prev=sourcesByName.get(x.source)||{name:x.source,ok:true,found:0,feedItems:0,rejected:{url:0,terms:0,date:0},categories:[]};prev.found+=x.found;prev.feedItems+=x.feedItems;for(const k of Object.keys(prev.rejected))prev.rejected[k]+=x.rejected[k];if(!prev.categories.includes(x.category))prev.categories.push(x.category);sourcesByName.set(x.source,prev);all.push(...x.leads);}else{const message=String(r.reason?.message||"unavailable");const prev=sourcesByName.get(job.source.name)||{name:job.source.name,ok:false,error:message,found:0,feedItems:0,categories:[]};prev.error=prev.error||message;sourcesByName.set(job.source.name,prev);errors.push(job.source.name+" ("+job.role.category+"): "+message);}}
 const seen=new Set(),out=[];for(const lead of all){const key=lead.sourceUrl.toLowerCase().replace(/[?#].*$/,"").replace(/\/$/,"");if(seen.has(key))continue;seen.add(key);out.push(lead);if(out.length>=limit)break;}
 const sources=[...sourcesByName.values()];if(!sources.some(s=>s.ok))throw Error("All Philippine job-board search feeds are temporarily unavailable. Use the official job-board links below. "+errors.slice(0,5).join("; "));
 return {leads:out,sources,errors,checkedSources:sources.filter(s=>s.ok).length};
}
