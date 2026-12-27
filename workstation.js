(()=>{"use strict";
let deferredInstallPrompt=null;
if("serviceWorker" in navigator){
 window.addEventListener("load",()=>navigator.serviceWorker.register("./workstation-sw.js").catch(error=>console.warn("Workstation offline shell registration failed:",error)));
}
window.addEventListener("beforeinstallprompt",event=>{
 event.preventDefault();deferredInstallPrompt=event;
 const button=document.getElementById("install-app");if(button)button.classList.remove("hidden");
});
window.addEventListener("appinstalled",()=>{
 deferredInstallPrompt=null;
 const button=document.getElementById("install-app");if(button)button.classList.add("hidden");
});
document.getElementById("install-app")?.addEventListener("click",async()=>{
 if(!deferredInstallPrompt)return;
 deferredInstallPrompt.prompt();
 await deferredInstallPrompt.userChoice;
 deferredInstallPrompt=null;
 const button=document.getElementById("install-app");if(button)button.classList.add("hidden");
});

const API="https://portfolio-8d8g.onrender.com",$=id=>document.getElementById(id),esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let token=sessionStorage.getItem("rw_owner_token")||"",data={tasks:[],leads:[],notes:[]},timer=null;
const stages=["To Do","In Progress","Review","Completed"],leadStages=["New","Contacted","Qualified","Proposal","Client","Lost"];
const auth=()=>({"Content-Type":"application/json","Authorization":"Bearer "+token});
async function api(path,opts={}){const r=await fetch(API+path,{...opts,headers:{...auth(),...(opts.headers||{})}}),d=await r.json().catch(()=>({}));if(r.status===401){logout();throw Error("Session expired. Sign in again.");}if(!r.ok)throw Error(d.error||"Request failed.");return d;}
function show(){ $("login-view").classList.add("hidden");$("app-view").classList.remove("hidden");$("logout").classList.remove("hidden");}
function logout(){token="";sessionStorage.removeItem("rw_owner_token");$("app-view").classList.add("hidden");$("login-view").classList.remove("hidden");$("logout").classList.add("hidden");}
$("logout").onclick=logout;
$("login-form").onsubmit=async e=>{e.preventDefault();$("login-error").textContent="Checking…";try{const r=await fetch(API+"/api/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({password:$("password").value})}),d=await r.json();if(!r.ok)throw Error(d.error||"Login failed.");token=d.token;sessionStorage.setItem("rw_owner_token",token);$("password").value="";$("login-error").textContent="";await start();}catch(x){$("login-error").textContent=x.message;}};
async function start(){show();try{data=await api("/api/workstation/data");for(const k of ["tasks","leads","notes","applications","clients","transactions","dailyChecklist"])if(!Array.isArray(data[k]))data[k]=[];render();$("sync-status").textContent="✓ Synced with private Google Drive";discoverJobs(false);}catch(e){$("sync-status").textContent=e.message;}}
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
function render(){metrics();tasks();leads();notes();overview();todayView();renderReminders();if(window.renderWorkstationExtras)window.renderWorkstationExtras();globalSearch();}
function globalSearch(){
 const q=$("global-search").value.trim().toLowerCase(),root=$("global-search-results");
 if(!q){root.classList.add("hidden");root.innerHTML="";return;}
 const sources=[
  ...data.tasks.map(x=>({kind:"Task",title:x.title,detail:x.description||"",tab:"tasks"})),
  ...data.leads.map(x=>({kind:"Lead",title:x.name,detail:x.company||x.email||"",tab:"leads"})),
  ...data.notes.map(x=>({kind:"Note",title:x.title,detail:x.body||"",tab:"notes"})),
  ...(data.clients||[]).map(x=>({kind:"Client",title:x.name,detail:x.service||x.email||"",tab:"clients"})),
  ...(data.applications||[]).map(x=>({kind:"Application",title:x.role,detail:x.company||"",tab:"applications"}))
 ];
 const found=sources.filter(x=>(x.title+" "+x.detail).toLowerCase().includes(q)).slice(0,30);
 root.classList.remove("hidden");
 root.innerHTML=found.map((x,i)=>'<button class="event global-result" data-tab="'+x.tab+'" style="width:100%;text-align:left;border:0;margin:4px 0"><div><strong>'+esc(x.title||"(Untitled)")+'</strong><small>'+x.kind+' · '+esc(x.detail)+'</small></div><span class="pill">Open</span></button>').join("")||'<div class="empty">No matching records.</div>';
 root.querySelectorAll(".global-result").forEach(b=>b.onclick=()=>{tab(b.dataset.tab);root.classList.add("hidden");});
}
$("global-search").oninput=globalSearch;
$("quick-capture").onclick=()=>{
 const kind=(prompt("Quick capture type: task, note, or lead","task")||"").trim().toLowerCase();
 if(!["task","note","lead"].includes(kind))return;
 const title=prompt(kind==="task"?"Task title:":kind==="note"?"Note title:":"Lead / contact name:");
 if(!title?.trim())return;
 if(kind==="task")data.tasks.unshift({id:crypto.randomUUID(),title:title.trim(),description:"",due:"",status:"To Do",priority:"Normal",tags:[],subtasks:[],recurrence:"none"});
 if(kind==="note")data.notes.unshift({id:crypto.randomUUID(),title:title.trim(),body:prompt("Note details (optional):")||"",updated:new Date().toLocaleDateString()});
 if(kind==="lead")data.leads.unshift({id:crypto.randomUUID(),name:title.trim(),company:prompt("Company (optional):")||"",email:"",service:"",follow:"",status:"New"});
 save();render();tab(kind==="task"?"tasks":kind==="note"?"notes":"leads");
};
function metrics(){ $("m-tasks").textContent=data.tasks.filter(x=>x.status!=="Completed").length;$("m-leads").textContent=data.leads.filter(x=>!["Client","Lost"].includes(x.status)).length;const today=new Date().toISOString().slice(0,10);$("m-follow").textContent=data.leads.filter(x=>x.follow&&x.follow<=today&&!["Client","Lost"].includes(x.status)).length;$("m-notes").textContent=data.notes.length;}
function tasks(){
 const root=$("task-board");
 root.innerHTML=stages.map(stage=>{
  const list=data.tasks.filter(t=>t.status===stage);
  return '<div class="lane"><h3>'+esc(stage)+' <span class="lane-count">'+list.length+'</span></h3>'+list.map(t=>{
   const subtasks=Array.isArray(t.subtasks)?t.subtasks:[];
   const done=subtasks.filter(x=>x.done).length;
   const tags=Array.isArray(t.tags)?t.tags:[];
   return '<article class="task-card"><div class="task-title-row"><strong>'+esc(t.title)+'</strong><span class="priority '+esc((t.priority||"normal").toLowerCase())+'">'+esc(t.priority||"Normal")+'</span></div><p>'+esc(t.description||"")+'</p>'+(tags.length?'<div class="task-tags">'+tags.map(tag=>'<span class="pill">'+esc(tag)+'</span>').join("")+'</div>':"")+'<div class="card-meta"><span>'+esc(t.due||"No due date")+(t.recurrence&&t.recurrence!=="none"?" · ↻ "+esc(t.recurrence):"")+'</span><select class="field task-stage" data-id="'+esc(t.id)+'" style="width:auto;padding:4px">'+stages.map(v=>'<option '+(v===stage?"selected":"")+'>'+esc(v)+'</option>').join("")+'</select></div>'+(subtasks.length?'<div class="task-subtasks"><small>'+done+'/'+subtasks.length+' subtasks</small>'+subtasks.map((sub,i)=>'<label><input type="checkbox" class="task-subtask" data-id="'+esc(t.id)+'" data-index="'+i+'" '+(sub.done?"checked":"")+'> '+esc(sub.text)+'</label>').join("")+'</div>':"")+'<div class="card-meta"><button class="btn soft task-edit" data-id="'+esc(t.id)+'">Edit</button><button class="btn danger task-del" data-id="'+esc(t.id)+'">Delete</button></div></article>';
  }).join("")+'</div>';
 }).join("");
 root.querySelectorAll(".task-stage").forEach(x=>x.onchange=()=>{
  const task=data.tasks.find(t=>t.id===x.dataset.id);if(!task)return;
  task.status=x.value;
  if(x.value==="Completed"&&task.recurrence&&task.recurrence!=="none"){
   const next=new Date((task.due||new Date().toISOString().slice(0,10))+"T00:00:00Z");
   if(task.recurrence==="daily")next.setUTCDate(next.getUTCDate()+1);
   if(task.recurrence==="weekly")next.setUTCDate(next.getUTCDate()+7);
   if(task.recurrence==="monthly")next.setUTCMonth(next.getUTCMonth()+1);
   data.tasks.unshift({...task,id:crypto.randomUUID(),due:next.toISOString().slice(0,10),status:"To Do",subtasks:(task.subtasks||[]).map(x=>({...x,done:false}))});
  }
  save();render();
 });
 root.querySelectorAll(".task-subtask").forEach(x=>x.onchange=()=>{
  const task=data.tasks.find(t=>t.id===x.dataset.id),sub=task?.subtasks?.[Number(x.dataset.index)];
  if(sub){sub.done=x.checked;save();render();}
 });
 root.querySelectorAll(".task-del").forEach(x=>x.onclick=()=>{if(confirm("Delete task?")){data.tasks=data.tasks.filter(t=>t.id!==x.dataset.id);save();render();}});
 root.querySelectorAll(".task-edit").forEach(x=>x.onclick=()=>{
  const t=data.tasks.find(t=>t.id===x.dataset.id);if(!t)return;
  const title=prompt("Task title:",t.title);if(title===null)return;if(!title.trim())return;
  t.title=title.trim();t.description=prompt("Description:",t.description||"")??t.description;
  t.due=prompt("Due date YYYY-MM-DD:",t.due||"")??t.due;
  t.priority=prompt("Priority: Low, Normal, High, Urgent",t.priority||"Normal")??t.priority;
  t.tags=(prompt("Tags separated by commas:",(t.tags||[]).join(", "))??(t.tags||[]).join(", ")).split(",").map(x=>x.trim()).filter(Boolean).slice(0,8);
  t.recurrence=prompt("Repeat: none, daily, weekly, monthly",t.recurrence||"none")??(t.recurrence||"none");
  const raw=prompt("Subtasks separated by commas:",(t.subtasks||[]).map(x=>x.text).join(", "));
  if(raw!==null)t.subtasks=raw.split(",").map(x=>x.trim()).filter(Boolean).slice(0,12).map(text=>({text,done:false}));
  save();render();
 });
}
$("add-task").onclick=()=>{
 const title=prompt("Task title:");if(!title?.trim())return;
 const due=prompt("Due date YYYY-MM-DD (optional):")||"";
 const priority=prompt("Priority: Low, Normal, High, Urgent","Normal")||"Normal";
 const tags=(prompt("Tags separated by commas (optional):")||"").split(",").map(x=>x.trim()).filter(Boolean).slice(0,8);
 const recurrence=prompt("Repeat: none, daily, weekly, monthly","none")||"none";
 const subtasks=(prompt("Subtasks separated by commas (optional):")||"").split(",").map(x=>x.trim()).filter(Boolean).slice(0,12).map(text=>({text,done:false}));
 data.tasks.unshift({id:crypto.randomUUID(),title:title.trim(),description:prompt("Description (optional):")||"",due,status:"To Do",priority:["Low","Normal","High","Urgent"].includes(priority)?priority:"Normal",tags,subtasks,recurrence:["daily","weekly","monthly"].includes(recurrence)?recurrence:"none"});
 save();render();
};
function leads(){const q=$("lead-search").value.toLowerCase(),a=data.leads.filter(l=>[l.name,l.company,l.email,l.service].join(" ").toLowerCase().includes(q));$("lead-rows").innerHTML=a.map(l=>'<tr><td><b>'+esc(l.name)+'</b><br><span class="hint">'+esc(l.company||"")+(l.location?" · "+esc(l.location):"")+(l.sourceName?" · Source: "+esc(l.sourceName):"")+(l.salary?" · "+esc(l.salary):"")+'</span>'+(l.sourceUrl?'<br><a href="'+esc(l.sourceUrl)+'" target="_blank" rel="noopener noreferrer">View job posting ↗</a>':"")+(l.deadline?'<br><span class="hint">Deadline: '+esc(l.deadline)+'</span>':"")+(l.qualifications||l.fitNotes?'<details style="margin-top:5px"><summary class="hint">Requirements & fit</summary><p class="hint">'+esc(l.qualifications||"")+'</p><p class="hint">'+esc(l.fitNotes||"")+'</p></details>':"")+'</td><td>'+esc(l.email||"")+'</td><td>'+esc(l.service||"")+'</td><td><select class="field lead-stage" data-id="'+esc(l.id)+'" style="min-width:110px;padding:6px">'+leadStages.map(s=>'<option '+(l.status===s?"selected":"")+'>'+s+'</option>').join("")+'</select></td><td>'+esc(l.follow||"—")+'</td><td><button class="btn soft lead-edit" data-id="'+esc(l.id)+'">Edit</button> <button class="btn danger lead-del" data-id="'+esc(l.id)+'">×</button></td></tr>').join("")||'<tr><td colspan="6">No leads yet.</td></tr>';$("lead-rows").querySelectorAll(".lead-stage").forEach(x=>x.onchange=()=>{data.leads.find(l=>l.id===x.dataset.id).status=x.value;save();render();});$("lead-rows").querySelectorAll(".lead-del").forEach(x=>x.onclick=()=>{if(confirm("Delete lead?")){data.leads=data.leads.filter(l=>l.id!==x.dataset.id);save();render();}});$("lead-rows").querySelectorAll(".lead-edit").forEach(x=>x.onclick=()=>{const l=data.leads.find(l=>l.id===x.dataset.id);for(const [k,n] of [["name","Name"],["company","Company"],["email","Email"],["service","Service"],["follow","Follow-up YYYY-MM-DD"]]){const v=prompt(n+":",l[k]||"");if(v===null)return;l[k]=v;}save();render();});}
$("toggle-ai-import").onclick=()=>{$("ai-import-panel").classList.toggle("hidden");};
$("lead-search").oninput=leads;$("add-lead").onclick=()=>{const name=prompt("Lead / contact name:");if(!name?.trim())return;data.leads.unshift({id:crypto.randomUUID(),name:name.trim(),company:prompt("Company:")||"",email:prompt("Email:")||"",service:prompt("Service interested in:")||"",follow:prompt("Next follow-up YYYY-MM-DD:")||"",status:"New"});save();render();};
function notes(){ $("notes-grid").innerHTML=data.notes.filter(n=>!["meeting","content","timezone","report","habit","goal","focus"].includes(n.type)).map(n=>'<article class="note-card"><h3>'+esc(n.title)+'</h3><p>'+esc(n.body)+'</p><footer><span>'+esc(n.updated||"")+'</span><span><button class="btn soft note-edit" data-id="'+esc(n.id)+'">Edit</button> <button class="btn danger note-del" data-id="'+esc(n.id)+'">×</button></span></footer></article>').join("")||'<div class="empty">No notes yet. Add your first note.</div>';$("notes-grid").querySelectorAll(".note-edit").forEach(x=>x.onclick=()=>{const n=data.notes.find(n=>n.id===x.dataset.id),t=prompt("Title:",n.title);if(t===null)return;n.title=t;n.body=prompt("Note:",n.body)??n.body;n.updated=new Date().toLocaleDateString();save();render();});$("notes-grid").querySelectorAll(".note-del").forEach(x=>x.onclick=()=>{if(confirm("Delete note?")){data.notes=data.notes.filter(n=>n.id!==x.dataset.id);save();render();}});}
$("add-note").onclick=()=>{const title=prompt("Note title:");if(!title?.trim())return;const body=prompt("Write your note:");if(body===null)return;data.notes.unshift({id:crypto.randomUUID(),title,body,updated:new Date().toLocaleDateString()});save();render();};
function todayView(){
 const date=new Date().toISOString().slice(0,10);
 $("today-date").textContent=new Date(date+"T00:00:00").toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric"});
 const due=data.tasks.filter(t=>t.status!=="Completed"&&t.due&&t.due<=date);
 $("today-tasks").innerHTML=due.map(t=>'<div class="event"><div><strong>'+esc(t.title)+'</strong><small>'+(t.due<date?"Overdue":"Due today")+' · '+esc(t.status)+'</small></div><button class="btn soft today-task-done" data-id="'+esc(t.id)+'">Done</button></div>').join("")||'<div class="empty">No tasks due today. You are clear.</div>';
 $("today-tasks").querySelectorAll(".today-task-done").forEach(b=>b.onclick=()=>{const task=data.tasks.find(t=>t.id===b.dataset.id);if(task){task.status="Completed";save();render();}});
 const items=data.dailyChecklist.filter(x=>x.date===date);
 $("today-checklist").innerHTML=items.map(x=>'<label class="event" style="justify-content:flex-start"><input type="checkbox" data-check="'+esc(x.id)+'" '+(x.done?"checked":"")+'><span style="flex:1;'+(x.done?"text-decoration:line-through;opacity:.6":"")+'">'+esc(x.text)+'</span><button class="btn danger today-item-del" type="button" data-id="'+esc(x.id)+'">×</button></label>').join("")||'<div class="empty">Your daily checklist is empty.</div>';
 $("today-checklist").querySelectorAll("[data-check]").forEach(c=>c.onchange=()=>{const item=data.dailyChecklist.find(x=>x.id===c.dataset.check);if(item){item.done=c.checked;save();todayView();}});
 $("today-checklist").querySelectorAll(".today-item-del").forEach(b=>b.onclick=()=>{data.dailyChecklist=data.dailyChecklist.filter(x=>x.id!==b.dataset.id);save();todayView();});
 const done=items.filter(x=>x.done).length;$("today-progress").textContent=items.length?done+" of "+items.length+" checklist items completed today.":"Add a few steps to build your daily routine.";
}
$("add-today-item").onclick=()=>{const text=prompt("What do you want to complete today?");if(!text?.trim())return;data.dailyChecklist.unshift({id:crypto.randomUUID(),text:text.trim().slice(0,180),done:false,date:new Date().toISOString().slice(0,10)});save();todayView();};
function renderReminders(){
 const today=new Date().toISOString().slice(0,10);
 const dueTasks=data.tasks.filter(t=>t.status!=="Completed"&&t.due&&t.due<=today);
 const dueLeads=data.leads.filter(l=>l.follow&&l.follow<=today&&!["Client","Lost"].includes(l.status));
 const dueApplications=(data.applications||[]).filter(x=>x.follow&&x.follow<=today&&!["Hired","Rejected"].includes(x.status));
 const rows=[
  ...dueTasks.map(t=>({kind:"Task",title:t.title,date:t.due,late:t.due<today,id:t.id})),
  ...dueLeads.map(l=>({kind:"Follow-up",title:(l.name||"Lead")+" · "+(l.company||"Prospect"),date:l.follow,late:l.follow<today,id:l.id})),
  ...dueApplications.map(x=>({kind:"Application follow-up",title:(x.role||"Application")+" · "+(x.company||"Employer"),date:x.follow,late:x.follow<today,id:x.id}))
 ];
 $("reminder-alerts").innerHTML=rows.map(x=>'<div class="event"><div><strong>'+esc(x.title)+'</strong><small>'+x.kind+' · '+(x.late?"Overdue":"Due today")+' · '+esc(x.date)+'</small></div><span class="pill">'+(x.late?"Overdue":"Today")+'</span></div>').join("")||'<div class="empty">No reminders due. You are all caught up.</div>';
}
$("enable-notifications").onclick=async()=>{
 const status=$("notification-status");
 if(!("Notification" in window)){status.textContent="This browser does not support notifications.";return;}
 try{
  const permission=await Notification.requestPermission();
  if(permission!=="granted"){status.textContent="Notifications were not enabled. In-app reminders remain available.";return;}
  status.textContent="✓ Browser notifications enabled on this device.";
  const today=new Date().toISOString().slice(0,10),key="rw_notified_"+today;
  if(localStorage.getItem(key)!=="1"){
   const dueTasks=data.tasks.filter(t=>t.status!=="Completed"&&t.due&&t.due<=today).length;
   const dueLeads=data.leads.filter(l=>l.follow&&l.follow<=today&&!["Client","Lost"].includes(l.status)).length;
   if(dueTasks+dueLeads)new Notification("Renzera Workstation",{body:dueTasks+" task(s) and "+dueLeads+" follow-up(s) need attention."});
   localStorage.setItem(key,"1");
  }
 }catch(error){status.textContent="Could not enable notifications: "+error.message;}
};
function overview(){const t=data.tasks.filter(x=>x.status!=="Completed").slice(0,5);$("overview-tasks").innerHTML=t.map(x=>'<div class="event"><div><strong>'+esc(x.title)+'</strong><small>'+esc(x.status)+' · '+esc(x.due||"No due date")+'</small></div></div>').join("")||'<div class="empty">No open tasks.</div>';const l=data.leads.filter(x=>!["Client","Lost"].includes(x.status)).slice(0,5);$("overview-leads").innerHTML=l.map(x=>'<div class="event"><div><strong>'+esc(x.name)+'</strong><small>'+esc(x.company||x.service||"Prospect")+'</small></div><span class="pill">'+esc(x.status)+'</span></div>').join("")||'<div class="empty">No active leads.</div>';}
$("calendar-month").value=new Date().toISOString().slice(0,7);$("event-date").value=new Date().toISOString().slice(0,10);
async function calendar(){ $("calendar-connect").classList.add("hidden");$("calendar-status").textContent="Loading…";try{const d=await api("/api/workstation/calendar?month="+encodeURIComponent($("calendar-month").value));$("events-list").innerHTML=d.events.map(e=>'<div class="event"><div><strong>'+esc(e.title)+'</strong><small>'+esc(e.date)+'</small></div><button class="btn danger ev-del" data-id="'+esc(e.id)+'">Delete</button></div>').join("")||'<div class="empty">No events this month.</div>';$("events-list").querySelectorAll(".ev-del").forEach(b=>b.onclick=async()=>{if(confirm("Delete calendar event?")){try{await api("/api/workstation/calendar/"+encodeURIComponent(b.dataset.id),{method:"DELETE"});calendar();}catch(e){$("calendar-status").textContent=e.message;}}});$("calendar-status").textContent="✓ Synced with Google Calendar";}catch(e){$("calendar-status").textContent=e.message;}}
$("calendar-month").onchange=calendar;
$("event-form").onsubmit=async e=>{e.preventDefault();try{await api("/api/workstation/calendar",{method:"POST",body:JSON.stringify({date:$("event-date").value,title:$("event-title").value.trim()})});$("event-title").value="";calendar();}catch(x){$("calendar-status").textContent=x.message;}};
const themeRoot=document.documentElement;
const storedTheme=localStorage.getItem("rw_theme");
if(storedTheme==="dark"||storedTheme==="light")themeRoot.dataset.theme=storedTheme;
function syncThemeButton(){const dark=themeRoot.dataset.theme==="dark";$("theme-toggle").textContent=dark?"☀":"☾";$("theme-toggle").setAttribute("aria-label",dark?"Switch to light mode":"Switch to dark mode");}
syncThemeButton();
$("theme-toggle").onclick=()=>{themeRoot.dataset.theme=themeRoot.dataset.theme==="dark"?"light":"dark";localStorage.setItem("rw_theme",themeRoot.dataset.theme);syncThemeButton();};
$("backup-data").onclick=async()=>{
 const button=$("backup-data");button.disabled=true;button.textContent="Preparing…";
 try{
  const response=await fetch(API+"/api/workstation/backup",{headers:auth()});
  if(!response.ok){const error=await response.json().catch(()=>({}));throw Error(error.error||"Backup failed.");}
  const blob=await response.blob(),url=URL.createObjectURL(blob),link=document.createElement("a");
  link.href=url;link.download="renzera-workstation-backup-"+new Date().toISOString().slice(0,10)+".json";
  document.body.append(link);link.click();link.remove();URL.revokeObjectURL(url);
  $("sync-status").textContent="✓ Backup downloaded to your device";
 }catch(error){$("sync-status").textContent=error.message;}
 finally{button.disabled=false;button.textContent="Backup";}
};
$("restore-data").onclick=()=>$("restore-file").click();
$("restore-file").onchange=async()=>{
 const file=$("restore-file").files?.[0];if(!file)return;
 if(file.size>120*1024){alert("Backup file is larger than 120 KB.");$("restore-file").value="";return;}
 if(!confirm("Restore this backup? Your current Workstation records will be replaced by the records in this file. Download a backup first if you may need the current data.")){$("restore-file").value="";return;}
 try{
  const backup=JSON.parse(await file.text());
  const result=await api("/api/workstation/restore",{method:"POST",body:JSON.stringify({backup})});
  $("sync-status").textContent="✓ Backup restored. Reloading…";
  alert("Restore successful. Workstation will reload with the restored records.");
  location.reload();
 }catch(error){$("sync-status").textContent="Restore failed: "+error.message;alert("Restore failed: "+error.message);}
 finally{$("restore-file").value="";}
};
window.RW={getData:()=>data,save,api,render,tab};
})();