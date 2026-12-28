// Multi-source Philippine job discovery. Search-engine RSS is used only to locate
// original postings; only direct HTTPS URLs on the allow-listed job boards are imported.
// Government vacancies are surfaced through the official CSC/DOLE portals and never
// fabricated from generic search snippets.
const SOURCES = [
  { name:"JobStreet Philippines", host:"ph.jobstreet.com", url:"https://ph.jobstreet.com/jobs?keywords=virtual%20assistant%20OR%20administrative%20assistant", accepts:u=>/\/(job|job-listing)\//i.test(u.pathname) },
  { name:"OnlineJobs.ph", host:"onlinejobs.ph", url:"https://v2.onlinejobs.ph/jobs", accepts:u=>/\/jobseekers\/job\//i.test(u.pathname) },
  { name:"Kalibrr", host:"kalibrr.ph", url:"https://www.kalibrr.ph/home/all-jobs", accepts:u=>/\/jobs?\//i.test(u.pathname)||/\/c\/[^/]+\/jobs?\//i.test(u.pathname) },
  { name:"Bossjob Philippines", host:"bossjob.ph", url:"https://bossjob.ph/", accepts:u=>/\/(en-us\/)?job\//i.test(u.pathname)||/\/job-detail\//i.test(u.pathname) },
  { name:"Mynimo", host:"mynimo.com", url:"https://www.mynimo.com/philippines", accepts:u=>/\/job\//i.test(u.pathname)||/\/jobs\//i.test(u.pathname) },
  { name:"PhilJobNet (DOLE)", host:"philjobnet.gov.ph", url:"https://philjobnet.gov.ph/job-vacancies/", accepts:u=>/\/job-vacancies\/[^/]+/i.test(u.pathname) },
  { name:"Indeed Philippines", host:"ph.indeed.com", url:"https://ph.indeed.com/jobs?q=administrative+assistant&l=Philippines", accepts:u=>/\/(viewjob|rc\/clk)/i.test(u.pathname) },
  { name:"Foundit Philippines", host:"foundit.com.ph", url:"https://www.foundit.com.ph/search/administrative-jobs", accepts:u=>/\/job\//i.test(u.pathname) },
  { name:"Jora Philippines", host:"ph.jora.com", url:"https://ph.jora.com/jobs-in-Philippines", accepts:u=>/\/job\//i.test(u.pathname) },
  { name:"LinkedIn Jobs", host:"www.linkedin.com", url:"https://www.linkedin.com/jobs/search/?keywords=administrative%20assistant&location=Philippines", accepts:u=>/\/jobs\/view\//i.test(u.pathname) },
  { name:"CSC Government Job Portal", host:"csc.gov.ph", url:"https://csc.gov.ph/career/index.php", accepts:u=>/\/career\//i.test(u.pathname)&&(u.searchParams.has("id")||u.searchParams.has("vacancy")||/\/(job|vacancy|posting)\//i.test(u.pathname)) }
];
export const GOVERNMENT_JOB_SOURCES = [
  {name:"Civil Service Commission — official government vacancies",url:"https://csc.gov.ph/career/index.php"},
  {name:"PhilJobNet — DOLE official job portal (Government Jobs filter)",url:"https://philjobnet.gov.ph/job-vacancies/"},
  {name:"DOLE — Public Employment Service Offices",url:"https://ble.dole.gov.ph/peso-directory/"}
];
const TERMS = ["virtual assistant","administrative assistant","administrative officer","office assistant","office staff","office clerk","data entry","data encoder","encoder","records officer","records clerk","administrative aide","admin aide","clerk","executive assistant","customer support","customer service","appointment setter","lead generation","operations assistant","government administrative assistant","accounting clerk","personnel assistant","human resource assistant","office secretary","receptionist","computer operator"];
const BLOCKED = ["commission only","unpaid","volunteer","us only","usa only","must reside in the us","must be located in the united states"];
const clean=v=>String(v||"").replace(/<!\[CDATA\[|\]\]>/g," ").replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ").replace(/<[^>]+>/g," ").replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/&#39;|&apos;/gi,"'").replace(/&quot;/gi,'"').replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n))).replace(/\s+/g," ").trim().slice(0,3500);
function tag(xml,n){const m=xml.match(new RegExp("<"+n+"(?:\\s[^>]*)?>([\\s\\S]*?)<\\/"+n+">","i"));return m?clean(m[1]):"";}
function unwrapSearchUrl(value){
 try{
  let current=String(value||"");
  for(let i=0;i<2;i++){
   const u=new URL(current);
   if(!/(^|\\.)bing\\.com$/i.test(u.hostname))return current;
   const wrapped=u.searchParams.get("u")||u.searchParams.get("url");
   if(!wrapped)return current;
   let decoded=wrapped;
   if(/^a1/i.test(decoded))decoded=decoded.slice(2);
   try{const candidate=Buffer.from(decoded,"base64url").toString("utf8");if(/^https?:\\/\\//i.test(candidate))decoded=candidate;}catch{}
   if(decoded===current||!/^https?:\\/\\//i.test(decoded))return current;
   current=decoded;
  }
  return current;
 }catch{return String(value||"");}
}
function unwrapSearchUrl(value){
 try{
  let current=String(value||"");
  for(let i=0;i<2;i++){
   const u=new URL(current);
   if(!/(^|\.)bing\.com$/i.test(u.hostname))return current;
   const wrapped=u.searchParams.get("u")||u.searchParams.get("url");
   if(!wrapped)return current;
   let decoded=wrapped;
   if(/^a1/i.test(decoded))decoded=decoded.slice(2);
   try{const candidate=Buffer.from(decoded,"base64url").toString("utf8");if(/^https?:\/\//i.test(candidate))decoded=candidate;}catch{}
   if(decoded===current||!/^https?:\/\//i.test(decoded))return current;
   current=decoded;
  }
  return current;
 }catch{return String(value||"");}
}
function directPosting(source,value){try{const u=new URL(unwrapSearchUrl(value)),host=u.hostname.toLowerCase(),aliases=source.host==="onlinejobs.ph"?["www.onlinejobs.ph","v2.onlinejobs.ph"]:["www."+source.host];return u.protocol==="https:"&&(host===source.host||aliases.includes(host))&&source.accepts(u);}catch{return false;}}
async function searchSource(source){
 const searchTerms=["virtual assistant","administrative assistant","data entry","office assistant","customer support","appointment setter"];
 const q='site:'+source.host+' Philippines ("'+searchTerms.join('" OR "')+'")';
 const url="https://www.bing.com/search?format=rss&q="+encodeURIComponent(q);
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 try{
  const response=await fetch(url,{signal:controller.signal,headers:{Accept:"application/rss+xml, application/xml, text/xml","User-Agent":"Mozilla/5.0 (compatible; RenzeraWorkstation/1.0)"}});
  if(!response.ok)throw Error("Search feed HTTP "+response.status);
  const xml=await response.text();
  const matches=[...xml.matchAll(/<item\b[\s\S]*?<\/item>/gi)];
  if(!matches.length)return {source:source.name,ok:true,found:0,feedItems:0,rejected:{url:0,terms:0,date:0},leads:[]};
  const leads=[],rejected={url:0,terms:0,date:0};
  for(const match of matches){
   const item=match[0],title=tag(item,"title"),rawLink=tag(item,"link")||tag(item,"guid"),link=unwrapSearchUrl(rawLink),description=tag(item,"description"),published=tag(item,"pubDate"),stamp=Date.parse(published),hay=(title+" "+description).toLowerCase();
   if(!title||!directPosting(source,link)){rejected.url++;continue;}
   if(!TERMS.some(term=>hay.includes(term))||BLOCKED.some(term=>hay.includes(term))){rejected.terms++;continue;}
   if(!Number.isFinite(stamp)||stamp>Date.now()+86400000||Date.now()-stamp>45*86400000){rejected.date++;continue;}
   const company=tag(item,"source");
   leads.push({name:title,position:title,company:company||"",sourceUrl:link,sourceName:source.name,location:"Philippines",workSetup:/remote|work from home|wfh|home-based/i.test(hay)?"Remote":"Not specified",salary:"",deadline:"",postedDate:new Date(stamp).toISOString().slice(0,10),qualifications:"",fitNotes:"Found in a recent search result on "+source.name+". Open the original posting to confirm it is still active and review qualifications."});
  }
  return {source:source.name,ok:true,found:leads.length,feedItems:matches.length,rejected,leads};
 }finally{clearTimeout(timer);}
}
export function isTrustedJobPostingUrl(value){return SOURCES.some(source=>directPosting(source,value));}
export function getJobSourceDirectory(){return {boards:SOURCES.map(({name,url})=>({name,url})),government:GOVERNMENT_JOB_SOURCES};}
export async function discoverJobLeads(limit=50){
 const results=[],all=[],sources=[],errors=[];
 for(let i=0;i<SOURCES.length;i+=4){results.push(...await Promise.allSettled(SOURCES.slice(i,i+4).map(searchSource)));}
 for(let i=0;i<results.length;i++){
  const r=results[i];
  if(r.status==="fulfilled"){sources.push({name:r.value.source,ok:true,found:r.value.found,feedItems:r.value.feedItems,rejected:r.value.rejected});all.push(...r.value.leads);}
  else{const message=String(r.reason?.message||"unavailable");sources.push({name:SOURCES[i].name,ok:false,error:message});errors.push(SOURCES[i].name+": "+message);}
 }
 const seen=new Set(),out=[];
 for(const lead of all){const key=lead.sourceUrl.toLowerCase().replace(/[?#].*$/,"").replace(/\/$/,"");if(seen.has(key))continue;seen.add(key);out.push(lead);if(out.length>=limit)break;}
 if(!sources.some(s=>s.ok))throw Error("All Philippine job-board search feeds are temporarily unavailable. Use the official job-board links below. "+errors.slice(0,5).join("; "));
 return {leads:out,sources,errors,checkedSources:sources.filter(s=>s.ok).length};
}

// Keep this module dependency-free so the existing free Render service can run it.
