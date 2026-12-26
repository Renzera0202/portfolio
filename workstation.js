(()=>{"use strict";
const API="https://portfolio-8d8g.onrender.com",$=id=>document.getElementById(id),esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let token=sessionStorage.getItem("rw_owner_token")||"",data={tasks:[],leads:[],notes:[]},timer=null;
const stages=["To Do","In Progress","Review","Completed"],leadStages=["New","Contacted","Qualified","Proposal","Client","Lost"];
const auth=()=>({"Content-Type":"application/json","Authorization":"Bearer "+token});
async function api(path,opts={}){const r=await fetch(API+path,{...opts,headers:{...auth(),...(opts.headers||{})}}),d=await r.json().catch(()=>({}));if(r.status===401){logout();throw Error("Session expired. Sign in again.");}if(!r.ok)throw Error(d.error||"Request failed.");return d;}
function show(){ $("login-view").classList.add("hidden");$("app-view").classList.remove("hidden");$("logout").classList.remove("hidden");}
function logout(){token="";sessionStorage.removeItem("rw_owner_token");$("app-view").classList.add("hidden");$("login-view").classList.remove("hidden");$("logout").classList.add("hidden");}
$("logout").onclick=logout;
$("login-form").onsubmit=async e=>{e.preventDefault();$("login-error").textContent="Checking…";try{const r=await fetch(API+"/api/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({password:$("password").value})}),d=await r.json();if(!r.ok)throw Error(d.error||"Login failed.");token=d.token;sessionStorage.setItem("rw_owner_token",token);$("password").value="";$("login-error").textContent="";await start();}catch(x){$("login-error").textContent=x.message;}};
async function start(){show();try{data=await api("/api/workstation/data");for(const k of ["tasks","leads","notes"])if(!Array.isArray(data[k]))data[k]=[];render();$("sync-status").textContent="✓ Synced with private Google Drive";discoverJobs(false);}catch(e){$("sync-status").textContent=e.message;}}
async function discoverJobs(force=false){
 const status=$("job-discovery-status"),button=$("discover-job-leads");
 if(!status)return;
 if(button)button.disabled=true;
 status.textContent=force?"Searching current job vacancies…":"Checking for today's job leads…";
 try{
  const result=await api("/api/workstation/leads/discover",{method:"POST",body:JSON.stringify({force})});
  if(result.skipped){status.textContent="✓ Daily search already completed. Last run: "+new Date(result.lastRunAt).toLocaleString();return;}
  data.jobLeadAutomation={lastRunAt:result.lastRunAt,searched:result.searched,added:result.added,duplicates:result.duplicates};
  if(Array.isArray(result.leads)&&result.leads.length){const ids=new Set(data.leads.map(x=>x.id));data.leads=[...result.leads.filter(x=>!ids.has(x.id)),...data.leads];render();}
  status.textContent="✓ Search complete: "+result.added+" new leads added; "+result.duplicates+" duplicates skipped. "+result.searched+" postings reviewed.";
  $("sync-status").textContent="✓ Job leads saved to private Google Drive";
 }catch(e){status.textContent="Job search unavailable: "+e.message;$("sync-status").textContent="Job search unavailable: "+e.message;}
 finally{if(button)button.disabled=false;}
}
$("discover-job-leads")?.addEventListener("click",()=>discoverJobs(true));
if(token)start();
function save(){ $("sync-status").textContent="Saving…";clearTimeout(timer);timer=setTimeout(async()=>{try{await api("/api/workstation/data",{method:"PUT",body:JSON.stringify(data)});$("sync-status").textContent="✓ Saved to Google Drive";}catch(e){$("sync-status").textContent=e.message;}},500);}
function tab(n){document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===n));document.querySelectorAll(".tabpage").forEach(p=>p.classList.toggle("hidden",p.id!=="page-"+n));if(n==="calendar")calendar();}
document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>tab(b.dataset.tab));document.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>tab(b.dataset.go));
function render(){metrics();tasks();leads();notes();overview();}
function metrics(){ $("m-tasks").textContent=data.tasks.filter(x=>x.status!=="Completed").length;$("m-leads").textContent=data.leads.filter(x=>!["Client","Lost"].includes(x.status)).length;const today=new Date().toISOString().slice(0,10);$("m-follow").textContent=data.leads.filter(x=>x.follow&&x.follow<=today&&!["Client","Lost"].includes(x.status)).length;$("m-notes").textContent=data.notes.length;}
function tasks(){const root=$("task-board");root.innerHTML=stages.map(s=>{const a=data.tasks.filter(t=>t.status===s);return '<div class="lane"><h3>'+esc(s)+' <span class="lane-count">'+a.length+'</span></h3>'+a.map(t=>'<article class="task-card"><strong>'+esc(t.title)+'</strong><p>'+esc(t.description||"")+'</p><div class="card-meta"><span>'+esc(t.due||"No due date")+'</span><select class="field task-stage" data-id="'+esc(t.id)+'" style="width:auto;padding:4px">'+stages.map(v=>'<option '+(v===s?"selected":"")+'>'+esc(v)+'</option>').join("")+'</select></div><div class="card-meta"><button class="btn soft task-edit" data-id="'+esc(t.id)+'">Edit</button><button class="btn danger task-del" data-id="'+esc(t.id)+'">Delete</button></div></article>').join("")+'</div>';}).join("");root.querySelectorAll(".task-stage").forEach(x=>x.onchange=()=>{const t=data.tasks.find(t=>t.id===x.dataset.id);t.status=x.value;save();render();});root.querySelectorAll(".task-del").forEach(x=>x.onclick=()=>{if(confirm("Delete task?")){data.tasks=data.tasks.filter(t=>t.id!==x.dataset.id);save();render();}});root.querySelectorAll(".task-edit").forEach(x=>x.onclick=()=>{const t=data.tasks.find(t=>t.id===x.dataset.id),v=prompt("Task title:",t.title);if(v===null)return;t.title=v;t.description=prompt("Description:",t.description||"")??t.description;save();render();});}
$("add-task").onclick=()=>{const title=prompt("Task title:");if(!title?.trim())return;data.tasks.unshift({id:crypto.randomUUID(),title:title.trim(),description:prompt("Description (optional):")||"",due:prompt("Due date YYYY-MM-DD (optional):")||"",status:"To Do"});save();render();};
function leads(){const q=$("lead-search").value.toLowerCase(),a=data.leads.filter(l=>[l.name,l.company,l.email,l.service].join(" ").toLowerCase().includes(q));$("lead-rows").innerHTML=a.map(l=>'<tr><td><b>'+esc(l.name)+'</b><br><span class="hint">'+esc(l.company||"")+'</span></td><td>'+esc(l.email||"")+'</td><td>'+esc(l.service||"")+'</td><td><select class="field lead-stage" data-id="'+esc(l.id)+'" style="min-width:110px;padding:6px">'+leadStages.map(s=>'<option '+(l.status===s?"selected":"")+'>'+s+'</option>').join("")+'</select></td><td>'+esc(l.follow||"—")+'</td><td><button class="btn soft lead-edit" data-id="'+esc(l.id)+'">Edit</button> <button class="btn danger lead-del" data-id="'+esc(l.id)+'">×</button></td></tr>').join("")||'<tr><td colspan="6">No leads yet.</td></tr>';$("lead-rows").querySelectorAll(".lead-stage").forEach(x=>x.onchange=()=>{data.leads.find(l=>l.id===x.dataset.id).status=x.value;save();render();});$("lead-rows").querySelectorAll(".lead-del").forEach(x=>x.onclick=()=>{if(confirm("Delete lead?")){data.leads=data.leads.filter(l=>l.id!==x.dataset.id);save();render();}});$("lead-rows").querySelectorAll(".lead-edit").forEach(x=>x.onclick=()=>{const l=data.leads.find(l=>l.id===x.dataset.id);for(const [k,n] of [["name","Name"],["company","Company"],["email","Email"],["service","Service"],["follow","Follow-up YYYY-MM-DD"]]){const v=prompt(n+":",l[k]||"");if(v===null)return;l[k]=v;}save();render();});}
$("toggle-ai-import").onclick=()=>{$("ai-import-panel").classList.toggle("hidden");};
$("cancel-ai-import").onclick=()=>{$("ai-import-panel").classList.add("hidden");};
$("import-ai-leads").onclick=async()=>{
  const status=$("ai-import-status"),button=$("import-ai-leads");
  let parsed;
  try { parsed=JSON.parse($("ai-leads-json").value); }
  catch { status.textContent="Invalid JSON. Check the pasted content."; return; }
  const batch=Array.isArray(parsed)?parsed:parsed?.leads;
  if(!Array.isArray(batch)||!batch.length){status.textContent="Paste a JSON array or an object containing a leads array.";return;}
  if(batch.length>50){status.textContent="Maximum 50 leads per import.";return;}
  button.disabled=true;status.textContent="Validating and saving to private Google Drive…";
  try {
    const result=await api("/api/workstation/leads/import",{method:"POST",body:JSON.stringify({leads:batch})});
    data.leads=[...result.leads,...data.leads];
    $("ai-leads-json").value="";
    render();
    status.textContent="Import complete: "+result.added+" added, "+result.duplicates+" duplicates skipped, "+result.invalid+" invalid entries skipped.";
    $("sync-status").textContent="✓ AI leads saved to private Google Drive";
  } catch(error) { status.textContent=error.message; }
  finally { button.disabled=false; }
};
$("lead-search").oninput=leads;$("add-lead").onclick=()=>{const name=prompt("Lead / contact name:");if(!name?.trim())return;data.leads.unshift({id:crypto.randomUUID(),name:name.trim(),company:prompt("Company:")||"",email:prompt("Email:")||"",service:prompt("Service interested in:")||"",follow:prompt("Next follow-up YYYY-MM-DD:")||"",status:"New"});save();render();};
function notes(){ $("notes-grid").innerHTML=data.notes.map(n=>'<article class="note-card"><h3>'+esc(n.title)+'</h3><p>'+esc(n.body)+'</p><footer><span>'+esc(n.updated||"")+'</span><span><button class="btn soft note-edit" data-id="'+esc(n.id)+'">Edit</button> <button class="btn danger note-del" data-id="'+esc(n.id)+'">×</button></span></footer></article>').join("")||'<div class="empty">No notes yet. Add your first note.</div>';$("notes-grid").querySelectorAll(".note-edit").forEach(x=>x.onclick=()=>{const n=data.notes.find(n=>n.id===x.dataset.id),t=prompt("Title:",n.title);if(t===null)return;n.title=t;n.body=prompt("Note:",n.body)??n.body;n.updated=new Date().toLocaleDateString();save();render();});$("notes-grid").querySelectorAll(".note-del").forEach(x=>x.onclick=()=>{if(confirm("Delete note?")){data.notes=data.notes.filter(n=>n.id!==x.dataset.id);save();render();}});}
$("add-note").onclick=()=>{const title=prompt("Note title:");if(!title?.trim())return;const body=prompt("Write your note:");if(body===null)return;data.notes.unshift({id:crypto.randomUUID(),title,body,updated:new Date().toLocaleDateString()});save();render();};
function overview(){const t=data.tasks.filter(x=>x.status!=="Completed").slice(0,5);$("overview-tasks").innerHTML=t.map(x=>'<div class="event"><div><strong>'+esc(x.title)+'</strong><small>'+esc(x.status)+' · '+esc(x.due||"No due date")+'</small></div></div>').join("")||'<div class="empty">No open tasks.</div>';const l=data.leads.filter(x=>!["Client","Lost"].includes(x.status)).slice(0,5);$("overview-leads").innerHTML=l.map(x=>'<div class="event"><div><strong>'+esc(x.name)+'</strong><small>'+esc(x.company||x.service||"Prospect")+'</small></div><span class="pill">'+esc(x.status)+'</span></div>').join("")||'<div class="empty">No active leads.</div>';}
$("calendar-month").value=new Date().toISOString().slice(0,7);$("event-date").value=new Date().toISOString().slice(0,10);
async function calendar(){ $("calendar-connect").classList.add("hidden");$("calendar-status").textContent="Loading…";try{const d=await api("/api/workstation/calendar?month="+encodeURIComponent($("calendar-month").value));$("events-list").innerHTML=d.events.map(e=>'<div class="event"><div><strong>'+esc(e.title)+'</strong><small>'+esc(e.date)+'</small></div><button class="btn danger ev-del" data-id="'+esc(e.id)+'">Delete</button></div>').join("")||'<div class="empty">No events this month.</div>';$("events-list").querySelectorAll(".ev-del").forEach(b=>b.onclick=async()=>{if(confirm("Delete calendar event?")){try{await api("/api/workstation/calendar/"+encodeURIComponent(b.dataset.id),{method:"DELETE"});calendar();}catch(e){$("calendar-status").textContent=e.message;}}});$("calendar-status").textContent="✓ Synced with Google Calendar";}catch(e){$("calendar-status").textContent=e.message;}}
$("calendar-month").onchange=calendar;
$("event-form").onsubmit=async e=>{e.preventDefault();try{await api("/api/workstation/calendar",{method:"POST",body:JSON.stringify({date:$("event-date").value,title:$("event-title").value.trim()})});$("event-title").value="";calendar();}catch(x){$("calendar-status").textContent=x.message;}};
})();