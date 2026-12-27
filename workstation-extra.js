(()=>{"use strict";
const $=id=>document.getElementById(id),esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money=v=>new Intl.NumberFormat("en-PH",{style:"currency",currency:"PHP",maximumFractionDigits:2}).format(Number(v)||0);
const today=()=>new Date().toISOString().slice(0,10);
const tabs=document.querySelector(".tabs"),pages=document.querySelector("#app-view");
const style=document.createElement("style");style.textContent=`
.extra-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:14px 0}
.extra-card{background:#fff;border:1px solid #e7eaf2;border-radius:15px;padding:16px;box-shadow:0 8px 22px #28395d0a;min-width:0}
.extra-card small{color:#7d879b;font-weight:700}.extra-card strong{display:block;font:800 1.35rem Manrope;margin-top:5px}
.extra-toolbar{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}.extra-toolbar input,.extra-toolbar select{max-width:230px}
.extra-table{width:100%;border-collapse:collapse;min-width:650px}.extra-table th,.extra-table td{text-align:left;padding:10px 8px;border-bottom:1px solid #e7eaf2;font-size:.77rem;vertical-align:top}.extra-table th{font-size:.66rem;color:#7d879b;text-transform:uppercase;letter-spacing:.06em}
.extra-actions{display:flex;gap:5px;flex-wrap:wrap}.extra-actions button{border:0;border-radius:8px;padding:6px 9px;font-weight:700;background:#edf1fb;color:#43516e}.extra-actions .remove{background:#fff0ef;color:#b45c54}
.briefing{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:12px}.briefing div{padding:11px;border-radius:12px;background:#f5f7fc}.briefing b{display:block;font:800 1.2rem Manrope}.briefing span{font-size:.68rem;color:#7d879b}
@media(max-width:850px){.extra-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.briefing{grid-template-columns:repeat(2,1fr)}}
@media(max-width:560px){.extra-grid{grid-template-columns:1fr}.extra-toolbar input,.extra-toolbar select{max-width:none;width:100%}}
`;document.head.append(style);
const addTab=(name,label)=>{if(!document.querySelector('[data-tab="'+name+'"]')){const b=document.createElement("button");b.className="tab";b.dataset.tab=name;b.textContent=label;tabs.append(b);b.onclick=()=>window.RW?.tab(name);}if(!$("page-"+name)){const s=document.createElement("section");s.className="tabpage hidden";s.id="page-"+name;s.innerHTML='<div class="panel"><div class="panel-head"><div><h2>'+label+'</h2><p>Saved securely with your private Google Drive Workstation data.</p></div></div><div id="extra-'+name+'"></div></div>';pages.append(s);}};
addTab("applications","Applications");addTab("clients","Clients");addTab("income","Income");
addTab("time","Time Tracker");
const brief=document.createElement("div");brief.className="panel";brief.style.marginTop="14px";brief.innerHTML='<div class="panel-head"><div><h2>Daily Briefing</h2><p>Your quick priorities for today</p></div><span class="pill" id="brief-date"></span></div><div class="briefing" id="briefing-stats"></div><p class="hint" id="briefing-tip" style="margin:12px 0 0"></p>';
$("page-overview").append(brief);
const data=()=>window.RW?.getData()||{applications:[],clients:[],transactions:[],tasks:[],leads:[],notes:[],timeEntries:[]};
const save=()=>window.RW?.save();
function rowsTable(headers,rows){return '<div class="table-wrap"><table class="extra-table"><thead><tr>'+headers.map(x=>'<th>'+x+'</th>').join("")+'</tr></thead><tbody>'+rows+'</tbody></table></div>';}
function renderApplications(){const d=data(),a=d.applications||[];const root=$("extra-applications");root.innerHTML='<div class="extra-grid"><div class="extra-card"><small>Total applications</small><strong>'+a.length+'</strong></div><div class="extra-card"><small>Interviews</small><strong>'+a.filter(x=>x.status==="Interview").length+'</strong></div><div class="extra-card"><small>Hired</small><strong>'+a.filter(x=>x.status==="Hired").length+'</strong></div></div><div class="extra-toolbar"><button class="btn primary" id="app-add">＋ Add application</button><button class="btn soft" id="app-export">Export CSV</button><input class="field" id="app-filter" placeholder="Filter company or role"></div><div id="app-table"></div>';
const draw=()=>{const q=$("app-filter").value.toLowerCase();$("app-table").innerHTML=rowsTable(["Role / Company","Date applied","Status","Follow-up","Actions"],a.filter(x=>(x.role+" "+x.company).toLowerCase().includes(q)).map(x=>'<tr><td><b>'+esc(x.role)+'</b><br><span class="hint">'+esc(x.company)+'</span>'+(x.url?'<br><a target="_blank" rel="noopener" href="'+esc(x.url)+'">Job post ↗</a>':"")+'</td><td>'+esc(x.applied||"—")+'</td><td><span class="pill">'+esc(x.status)+'</span></td><td>'+esc(x.follow||"—")+'</td><td><div class="extra-actions"><button data-edit="'+esc(x.id)+'">Edit</button><button class="remove" data-del="'+esc(x.id)+'">Delete</button></div></td></tr>').join("")||'<tr><td colspan="5">No applications recorded yet.</td></tr>');};
$("app-filter").oninput=draw;draw();
$("app-add").onclick=()=>{const role=prompt("Job title / role:");if(!role?.trim())return;const company=prompt("Company / employer:")||"";const url=prompt("Job posting URL (optional):")||"";const applied=prompt("Date applied (YYYY-MM-DD):",today())||today();const follow=prompt("Follow-up date (YYYY-MM-DD, optional):")||"";a.unshift({id:crypto.randomUUID(),role:role.trim(),company,url,applied,follow,status:"Applied"});save();renderApplications();renderBriefing();};
$("app-export").onclick=()=>csv("renzera-applications.csv",["Role","Company","Applied","Status","Follow-up","URL"],a.map(x=>[x.role,x.company,x.applied,x.status,x.follow,x.url]));
$("app-table").onclick=e=>{const del=e.target.closest("[data-del]"),edit=e.target.closest("[data-edit]");if(del&&confirm("Delete this application?")){d.applications=a.filter(x=>x.id!==del.dataset.del);save();renderApplications();renderBriefing();}if(edit){const x=a.find(v=>v.id===edit.dataset.edit);const status=prompt("Status: Applied, Interview, Assessment, Rejected, Hired",x.status);if(status===null)return;x.status=status;const f=prompt("Follow-up date YYYY-MM-DD:",x.follow||"");if(f!==null)x.follow=f;save();renderApplications();renderBriefing();}};}
function renderClients(){
 const d=data(),a=d.clients||[],root=$("extra-clients");
 root.innerHTML='<div class="extra-grid"><div class="extra-card"><small>Prospects & clients</small><strong>'+a.length+'</strong></div><div class="extra-card"><small>Active clients</small><strong>'+a.filter(x=>x.stage==="Active").length+'</strong></div><div class="extra-card"><small>Potential monthly value</small><strong>'+money(a.reduce((n,x)=>n+(Number(x.value)||0),0))+'</strong></div></div><div class="extra-toolbar"><button class="btn primary" id="client-add">＋ Add client / prospect</button></div><div id="client-table"></div>';
 $("client-table").innerHTML=rowsTable(["Client profile","Contact","Service","Stage","Onboarding","Actions"],a.map(x=>{
  const steps=Array.isArray(x.onboarding)?x.onboarding:[];
  const done=steps.filter(v=>v.done).length;
  return '<tr><td><b>'+esc(x.name)+'</b><br><span class="hint">'+esc(x.company||x.type||"Client")+'</span>'+(x.startDate?'<br><span class="hint">Started: '+esc(x.startDate)+'</span>':"")+(x.notes?'<details><summary class="hint">Profile notes</summary><p class="hint">'+esc(x.notes)+'</p></details>':"")+'</td><td>'+esc(x.email||"—")+(x.phone?'<br>'+esc(x.phone):"")+(x.timezone?'<br><span class="hint">'+esc(x.timezone)+'</span>':"")+'</td><td>'+esc(x.service||"—")+'</td><td><span class="pill">'+esc(x.stage)+'</span></td><td><span class="pill">'+done+'/'+steps.length+' done</span>'+(steps.length?'<details><summary class="hint">Checklist</summary>'+steps.map((v,i)=>'<label style="display:block;margin:5px 0"><input type="checkbox" data-onboard="'+esc(x.id)+'" data-index="'+i+'" '+(v.done?"checked":"")+'> '+esc(v.text)+'</label>').join("")+'</details>':"")+'</td><td><div class="extra-actions"><button data-edit="'+esc(x.id)+'">Edit profile</button><button class="remove" data-del="'+esc(x.id)+'">Delete</button></div></td></tr>';
 }).join("")||'<tr><td colspan="6">No clients yet.</td></tr>');
 $("client-add").onclick=()=>{
  const name=prompt("Client / company name:");if(!name?.trim())return;
  const email=prompt("Email (optional):")||"",phone=prompt("Phone (optional):")||"",service=prompt("Service:")||"",value=prompt("Potential monthly value in PHP:","0")||"0",timezone=prompt("Client timezone (optional):")||"",startDate=prompt("Start date YYYY-MM-DD (optional):")||"";
  const steps=["Agreement / scope confirmed","Access and assets received","Communication channel agreed","First task / milestone set","Kickoff completed"];
  a.unshift({id:crypto.randomUUID(),name:name.trim(),email,phone,service,value:Number(value)||0,timezone,startDate,stage:"Prospect",notes:"",onboarding:steps.map(text=>({text,done:false}))});
  save();renderClients();renderBriefing();
 };
 $("client-table").onclick=e=>{
  const del=e.target.closest("[data-del]"),edit=e.target.closest("[data-edit]");
  if(del&&confirm("Delete this client record?")){d.clients=a.filter(x=>x.id!==del.dataset.del);save();renderClients();renderBriefing();}
  if(edit){const x=a.find(v=>v.id===edit.dataset.edit);if(!x)return;
   for(const [key,label] of [["name","Client name"],["email","Email"],["phone","Phone"],["service","Service"],["timezone","Timezone"],["startDate","Start date YYYY-MM-DD"],["notes","Profile notes"]]){const value=prompt(label+":",x[key]||"");if(value===null)return;x[key]=value;}
   const stage=prompt("Stage: Prospect, Contacted, Proposal, Active, Paused, Closed",x.stage||"Prospect");if(stage!==null)x.stage=stage;
   save();renderClients();renderBriefing();
  }
 };
 $("client-table").querySelectorAll("[data-onboard]").forEach(c=>c.onchange=()=>{
  const client=a.find(x=>x.id===c.dataset.onboard),step=client?.onboarding?.[Number(c.dataset.index)];
  if(step){step.done=c.checked;save();renderClients();}
 });
}
function renderIncome(){
 const d=data(),a=d.transactions||[],root=$("extra-income"),invoices=a.filter(x=>x.type==="invoice"),payments=a.filter(x=>x.type!=="invoice"),total=payments.reduce((n,x)=>n+(Number(x.amount)||0),0),paid=payments.filter(x=>x.status==="Paid").reduce((n,x)=>n+(Number(x.amount)||0),0),outstanding=invoices.filter(x=>!["Paid","Cancelled"].includes(x.status)).reduce((n,x)=>n+(Number(x.amount)||0),0);
 root.innerHTML='<div class="extra-grid"><div class="extra-card"><small>Payments recorded</small><strong>'+money(total)+'</strong></div><div class="extra-card"><small>Received</small><strong>'+money(paid)+'</strong></div><div class="extra-card"><small>Invoice outstanding</small><strong>'+money(outstanding)+'</strong></div></div><div class="extra-toolbar"><button class="btn primary" id="invoice-add">＋ Create invoice</button><button class="btn soft" id="income-add">＋ Add payment</button><button class="btn soft" id="income-export">Export CSV</button></div><h3 style="font:800 .9rem Manrope;margin:18px 0 8px">Invoices</h3><div id="invoice-table"></div><h3 style="font:800 .9rem Manrope;margin:18px 0 8px">Payments</h3><div id="income-table"></div>';
 $("invoice-table").innerHTML=rowsTable(["Invoice","Client","Description","Due date","Amount","Status","Actions"],invoices.map(x=>{
  const status=x.status==="Sent"&&x.dueDate&&x.dueDate<today()?"Overdue":x.status;
  return '<tr><td><b>'+esc(x.invoiceNo||"Invoice")+'</b><br><span class="hint">'+esc(x.date)+'</span></td><td>'+esc(x.client)+'</td><td>'+esc(x.description)+'</td><td>'+esc(x.dueDate||"—")+'</td><td>'+money(x.amount)+'</td><td><span class="pill">'+esc(status)+'</span></td><td><div class="extra-actions"><button data-invoice-edit="'+esc(x.id)+'">Update</button><button class="remove" data-invoice-del="'+esc(x.id)+'">Delete</button></div></td></tr>';
 }).join("")||'<tr><td colspan="7">No invoices created yet.</td></tr>');
 $("income-table").innerHTML=rowsTable(["Date","Client / Source","Description","Amount","Status","Actions"],payments.map(x=>'<tr><td>'+esc(x.date)+'</td><td>'+esc(x.client)+'</td><td>'+esc(x.description)+'</td><td>'+money(x.amount)+'</td><td><span class="pill">'+esc(x.status)+'</span></td><td><div class="extra-actions"><button data-edit="'+esc(x.id)+'">Edit status</button><button class="remove" data-del="'+esc(x.id)+'">Delete</button></div></td></tr>').join("")||'<tr><td colspan="6">No payments recorded yet.</td></tr>');
 $("invoice-add").onclick=()=>{
  const client=prompt("Bill to (client name):");if(!client?.trim())return;
  const description=prompt("Invoice description / service:")||"VA services";
  const amount=Number(prompt("Invoice amount in PHP:","0"));if(!Number.isFinite(amount)||amount<=0){alert("Enter a valid invoice amount.");return;}
  const dueDate=prompt("Due date YYYY-MM-DD:",today())||today();
  const invoiceNo="RZ-"+new Date().getFullYear()+"-"+String(Date.now()).slice(-6);
  a.unshift({id:crypto.randomUUID(),type:"invoice",invoiceNo,date:today(),dueDate,client:client.trim(),description,amount,status:"Draft"});
  save();renderIncome();renderBriefing();
 };
 $("income-add").onclick=()=>{const client=prompt("Client / income source:");if(!client?.trim())return;const description=prompt("Description:")||"VA service";const amount=prompt("Amount in PHP:","0");if(amount===null||!Number.isFinite(Number(amount))||Number(amount)<=0){alert("Enter a valid amount.");return;}a.unshift({id:crypto.randomUUID(),date:today(),client:client.trim(),description,amount:Number(amount),status:"Pending"});save();renderIncome();renderBriefing();};
 $("income-export").onclick=()=>csv("renzera-income-invoices.csv",["Type","Invoice","Date","Due date","Client","Description","Amount PHP","Status"],a.map(x=>[x.type||"payment",x.invoiceNo,x.date,x.dueDate,x.client,x.description,x.amount,x.status]));
 $("invoice-table").onclick=e=>{
  const del=e.target.closest("[data-invoice-del]"),edit=e.target.closest("[data-invoice-edit]");
  if(del&&confirm("Delete this invoice?")){d.transactions=a.filter(x=>x.id!==del.dataset.invoiceDel);save();renderIncome();renderBriefing();}
  if(edit){const x=a.find(v=>v.id===edit.dataset.invoiceEdit);if(!x)return;const status=prompt("Invoice status: Draft, Sent, Paid, Cancelled",x.status);if(status===null)return;if(!["Draft","Sent","Paid","Cancelled"].includes(status)){alert("Choose Draft, Sent, Paid, or Cancelled.");return;}x.status=status;save();renderIncome();renderBriefing();}
 };
 $("income-table").onclick=e=>{const del=e.target.closest("[data-del]"),edit=e.target.closest("[data-edit]");if(del&&confirm("Delete this payment record?")){d.transactions=a.filter(x=>x.id!==del.dataset.del);save();renderIncome();renderBriefing();}if(edit){const x=a.find(v=>v.id===edit.dataset.edit),v=prompt("Payment status: Pending or Paid",x.status);if(v===null)return;x.status=v==="Paid"?"Paid":"Pending";save();renderIncome();renderBriefing();}};
}
let timerTick=null;
function activeTimer(){try{return JSON.parse(localStorage.getItem("rw_active_timer")||"null");}catch{return null;}}
function formatDuration(seconds){const h=Math.floor(seconds/3600),m=Math.floor(seconds%3600/60),sec=seconds%60;return [h,m,sec].map(v=>String(v).padStart(2,"0")).join(":");}
function renderTimeTracker(){
 const d=data(),entries=d.timeEntries||(d.timeEntries=[]),active=activeTimer(),now=Date.now();
 const startWeek=new Date();startWeek.setHours(0,0,0,0);startWeek.setDate(startWeek.getDate()-((startWeek.getDay()+6)%7));
 const endWeek=new Date(startWeek);endWeek.setDate(endWeek.getDate()+7);
 const weekly=entries.filter(x=>{const date=new Date(x.startedAt||x.date);return date>=startWeek&&date<endWeek;});
 const seconds=weekly.reduce((n,x)=>n+(Number(x.durationSeconds)||0),0);
 const root=$("extra-time");
 root.innerHTML='<div class="extra-grid"><div class="extra-card"><small>This week</small><strong>'+formatDuration(seconds)+'</strong></div><div class="extra-card"><small>Time entries</small><strong>'+weekly.length+'</strong></div><div class="extra-card"><small>Current timer</small><strong id="timer-clock">'+(active?formatDuration(Math.max(0,Math.floor((now-active.startedAt)/1000))):"00:00:00")+'</strong></div></div><div class="panel" style="padding:15px;margin-bottom:14px"><div class="formrow"><input class="field" id="timer-label" placeholder="What are you working on?" value="'+esc(active?.label||"")+'"><button class="btn primary" id="timer-toggle">'+(active?"Stop timer":"Start timer")+'</button></div><p class="hint" id="timer-status">'+(active?"Timer running since "+new Date(active.startedAt).toLocaleTimeString():"Start a timer to track focused work. The active timer is kept on this device.")+'</p></div><div class="extra-toolbar"><button class="btn soft" id="time-manual">＋ Add manual entry</button><button class="btn soft" id="time-export">Export weekly CSV</button></div><div id="time-table"></div>';
 $("timer-toggle").onclick=()=>{
  const current=activeTimer();
  if(!current){
   const label=$("timer-label").value.trim();if(!label){alert("Enter what you are working on first.");return;}
   localStorage.setItem("rw_active_timer",JSON.stringify({label,startedAt:Date.now()}));
  }else{
   const endedAt=Date.now(),durationSeconds=Math.max(1,Math.floor((endedAt-current.startedAt)/1000));
   entries.unshift({id:crypto.randomUUID(),label:current.label,startedAt:new Date(current.startedAt).toISOString(),endedAt:new Date(endedAt).toISOString(),date:new Date(current.startedAt).toISOString().slice(0,10),durationSeconds});
   localStorage.removeItem("rw_active_timer");save();
  }
  renderTimeTracker();
 };
 $("time-manual").onclick=()=>{
  const label=prompt("Work description:");if(!label?.trim())return;
  const hours=Number(prompt("Hours worked (e.g. 1.5):","1"));if(!Number.isFinite(hours)||hours<=0||hours>24){alert("Enter a number between 0 and 24.");return;}
  const date=prompt("Work date YYYY-MM-DD:",today())||today();
  entries.unshift({id:crypto.randomUUID(),label:label.trim(),date,durationSeconds:Math.round(hours*3600),manual:true});save();renderTimeTracker();
 };
 $("time-export").onclick=()=>csv("renzera-weekly-timesheet.csv",["Date","Work","Duration seconds","Hours"],weekly.map(x=>[x.date,x.label,x.durationSeconds,(Number(x.durationSeconds)||0)/3600]));
 $("time-table").innerHTML=rowsTable(["Date","Work","Duration","Type"],weekly.map(x=>'<tr><td>'+esc(x.date)+'</td><td>'+esc(x.label)+'</td><td>'+formatDuration(Number(x.durationSeconds)||0)+'</td><td><span class="pill">'+(x.manual?"Manual":"Timer")+'</span></td></tr>').join("")||'<tr><td colspan="4">No time entries this week yet.</td></tr>');
 if(timerTick)clearInterval(timerTick);
 if(active)timerTick=setInterval(()=>{const t=activeTimer();if(t&&$("timer-clock"))$("timer-clock").textContent=formatDuration(Math.max(0,Math.floor((Date.now()-t.startedAt)/1000)));},1000);
}
function renderBriefing(){const d=data(),apps=d.applications||[],due=apps.filter(x=>x.follow&&x.follow<=today()&&!["Hired","Rejected"].includes(x.status)).length,taskDue=(d.tasks||[]).filter(x=>x.status!=="Completed"&&x.due&&x.due<=today()).length,follow=(d.leads||[]).filter(x=>x.follow&&x.follow<=today()&&!["Client","Lost"].includes(x.status)).length,pending=(d.transactions||[]).filter(x=>x.status!=="Paid").length;$("brief-date").textContent=new Date().toLocaleDateString();$("briefing-stats").innerHTML=[[taskDue,"Tasks due"],[follow+due,"Follow-ups due"],[apps.filter(x=>x.status==="Interview").length,"Interviews"],[pending,"Pending payments"]].map(([n,l])=>'<div><b>'+n+'</b><span>'+l+'</span></div>').join("");$("briefing-tip").textContent=taskDue||follow||due?"Start with overdue tasks and follow-ups, then update your application statuses.":"You're clear on tracked deadlines. Add your next priority to keep momentum.";}
function csv(name,heads,rows){const text=[heads,...rows].map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\r\n"),url=URL.createObjectURL(new Blob([text],{type:"text/csv;charset=utf-8"})),a=document.createElement("a");a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);}
window.renderWorkstationExtras=()=>{if(!window.RW)return;renderApplications();renderClients();renderIncome();renderBriefing();};
const wait=setInterval(()=>{if(window.RW){clearInterval(wait);window.renderWorkstationExtras();}},100);
})();