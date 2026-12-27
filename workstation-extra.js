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
addTab("pipeline","Proposals & Contracts");
addTab("library","SOP & Templates");
addTab("meetings","Meeting Notes");
addTab("content","Content Calendar");
addTab("timezone","Timezone Planner");
addTab("reports","Client Reports");
addTab("focus","Focus & Goals");
addTab("assistant","AI Assistant");
const brief=document.createElement("div");brief.className="panel";brief.style.marginTop="14px";brief.innerHTML='<div class="panel-head"><div><h2>Daily Briefing</h2><p>Your quick priorities for today</p></div><span class="pill" id="brief-date"></span></div><div class="briefing" id="briefing-stats"></div><p class="hint" id="briefing-tip" style="margin:12px 0 0"></p>';
$("page-overview").append(brief);
const data=()=>window.RW?.getData()||{applications:[],clients:[],transactions:[],tasks:[],leads:[],notes:[],timeEntries:[]};
const save=()=>window.RW?.save();
function rowsTable(headers,rows){return '<div class="table-wrap"><table class="extra-table"><thead><tr>'+headers.map(x=>'<th>'+x+'</th>').join("")+'</tr></thead><tbody>'+rows+'</tbody></table></div>';}
function renderApplications(){
 const d=data(),a=d.applications||[],root=$("extra-applications"),statuses=["Saved","Applied","Follow-up","Interview","Assessment","Offer","Rejected","Hired"];
 root.innerHTML='<div class="extra-grid"><div class="extra-card"><small>Total applications</small><strong>'+a.length+'</strong></div><div class="extra-card"><small>Interviews</small><strong>'+a.filter(x=>x.status==="Interview").length+'</strong></div><div class="extra-card"><small>Offers / hired</small><strong>'+a.filter(x=>["Offer","Hired"].includes(x.status)).length+'</strong></div></div><div class="extra-toolbar"><button class="btn primary" id="app-add">＋ Add application</button><button class="btn soft" id="app-export">Export CSV</button><input class="field" id="app-filter" placeholder="Filter company or role"></div><div id="app-table"></div>';
 const draw=()=>{const q=$("app-filter").value.toLowerCase();$("app-table").innerHTML=rowsTable(["Role / employer","Applied","Status","Follow-up","Next action","Actions"],a.filter(x=>(x.role+" "+x.company+" "+(x.location||"")).toLowerCase().includes(q)).map(x=>'<tr><td><b>'+esc(x.role)+'</b><br><span class="hint">'+esc(x.company)+'</span>'+(x.location?'<br><span class="hint">'+esc(x.location)+'</span>':"")+(x.url?'<br><a target="_blank" rel="noopener noreferrer" href="'+esc(x.url)+'">Job post ↗</a>':"")+(x.notes?'<details><summary class="hint">Notes</summary><p class="hint">'+esc(x.notes)+'</p></details>':"")+'</td><td>'+esc(x.applied||"—")+'</td><td><span class="pill">'+esc(x.status)+'</span></td><td>'+esc(x.follow||"—")+'</td><td>'+esc(x.nextAction||"—")+'</td><td><div class="extra-actions"><button data-edit="'+esc(x.id)+'">Edit</button><button class="remove" data-del="'+esc(x.id)+'">Delete</button></div></td></tr>').join("")||'<tr><td colspan="6">No applications recorded yet.</td></tr>');};
 $("app-filter").oninput=draw;draw();
 $("app-add").onclick=()=>{const role=prompt("Job title / role:");if(!role?.trim())return;const company=prompt("Company / employer:")||"",url=prompt("Job posting URL (optional):")||"",location=prompt("Location / work setup:")||"",salary=prompt("Salary range (optional):")||"",applied=prompt("Date applied (YYYY-MM-DD):",today())||today(),follow=prompt("Follow-up date (YYYY-MM-DD, optional):")||"",nextAction=prompt("Next action (optional):")||"";a.unshift({id:crypto.randomUUID(),role:role.trim(),company,url,location,salary,applied,follow,nextAction,notes:"",status:"Applied"});save();renderApplications();renderBriefing();};
 $("app-export").onclick=()=>csv("renzera-applications.csv",["Role","Company","Location","Salary","Applied","Status","Follow-up","Next action","Notes","URL"],a.map(x=>[x.role,x.company,x.location,x.salary,x.applied,x.status,x.follow,x.nextAction,x.notes,x.url]));
 $("app-table").onclick=e=>{const del=e.target.closest("[data-del]"),edit=e.target.closest("[data-edit]");if(del&&confirm("Delete this application?")){d.applications=a.filter(x=>x.id!==del.dataset.del);save();renderApplications();renderBriefing();}if(edit){const x=a.find(v=>v.id===edit.dataset.edit);if(!x)return;for(const [key,label] of [["role","Role"],["company","Company"],["location","Location / work setup"],["salary","Salary range"],["url","Job posting URL"],["applied","Date applied YYYY-MM-DD"],["follow","Follow-up date YYYY-MM-DD"],["nextAction","Next action"],["notes","Notes"]]){const value=prompt(label+":",x[key]||"");if(value===null)return;x[key]=value;}const status=prompt("Status: "+statuses.join(", "),x.status||"Applied");if(status===null)return;x.status=statuses.includes(status)?status:"Applied";save();renderApplications();renderBriefing();}};
}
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
 const d=data(),a=d.transactions||[],root=$("extra-income"),invoices=a.filter(x=>x.type==="invoice"),expenses=a.filter(x=>x.type==="expense"),payments=a.filter(x=>!["invoice","expense"].includes(x.type)),incomeTotal=payments.filter(x=>x.status==="Paid").reduce((n,x)=>n+(Number(x.amount)||0),0),expenseTotal=expenses.reduce((n,x)=>n+(Number(x.amount)||0),0),outstanding=invoices.filter(x=>!["Paid","Cancelled"].includes(x.status)).reduce((n,x)=>n+(Number(x.amount)||0),0);
 const months=Array.from({length:6},(_,i)=>{const dt=new Date();dt.setDate(1);dt.setMonth(dt.getMonth()-(5-i));return {key:dt.toISOString().slice(0,7),label:dt.toLocaleDateString(undefined,{month:"short"})};});
 const series=months.map(m=>({ ...m,income:payments.filter(x=>x.status==="Paid"&&String(x.date||"").slice(0,7)===m.key).reduce((n,x)=>n+(Number(x.amount)||0),0),expense:expenses.filter(x=>String(x.date||"").slice(0,7)===m.key).reduce((n,x)=>n+(Number(x.amount)||0),0)}));
 const max=Math.max(1,...series.flatMap(x=>[x.income,x.expense]));
 root.innerHTML='<div class="extra-grid"><div class="extra-card"><small>Received income</small><strong>'+money(incomeTotal)+'</strong></div><div class="extra-card"><small>Expenses</small><strong>'+money(expenseTotal)+'</strong></div><div class="extra-card"><small>Net recorded</small><strong>'+money(incomeTotal-expenseTotal)+'</strong></div><div class="extra-card"><small>Invoice outstanding</small><strong>'+money(outstanding)+'</strong></div></div><div class="extra-card" style="margin-bottom:14px"><h3 style="font:800 .9rem Manrope;margin:0 0 12px">Income vs expenses · 6 months</h3><div class="finance-bars">'+series.map(x=>'<div class="finance-month"><div class="finance-pair"><span title="Income '+money(x.income)+'" style="height:'+Math.max(3,x.income/max*100)+'%"></span><span title="Expenses '+money(x.expense)+'" style="height:'+Math.max(3,x.expense/max*100)+'%"></span></div><small>'+x.label+'</small></div>').join("")+'</div><p class="hint">Each month shows paid income and recorded expenses. Amounts are in PHP.</p></div><div class="extra-toolbar"><button class="btn primary" id="invoice-add">＋ Create invoice</button><button class="btn soft" id="expense-add">＋ Add expense</button><button class="btn soft" id="income-add">＋ Add payment</button><button class="btn soft" id="income-export">Export CSV</button></div><h3 style="font:800 .9rem Manrope;margin:18px 0 8px">Invoices</h3><div id="invoice-table"></div><h3 style="font:800 .9rem Manrope;margin:18px 0 8px">Expenses</h3><div id="expense-table"></div><h3 style="font:800 .9rem Manrope;margin:18px 0 8px">Payments</h3><div id="income-table"></div>';
 $("invoice-table").innerHTML=rowsTable(["Invoice","Client","Description","Due date","Amount","Status","Actions"],invoices.map(x=>{const status=x.status==="Sent"&&x.dueDate&&x.dueDate<today()?"Overdue":x.status;return '<tr><td><b>'+esc(x.invoiceNo||"Invoice")+'</b><br><span class="hint">'+esc(x.date)+'</span></td><td>'+esc(x.client)+'</td><td>'+esc(x.description)+'</td><td>'+esc(x.dueDate||"—")+'</td><td>'+money(x.amount)+'</td><td><span class="pill">'+esc(status)+'</span></td><td><div class="extra-actions"><button data-invoice-edit="'+esc(x.id)+'">Update</button><button class="remove" data-invoice-del="'+esc(x.id)+'">Delete</button></div></td></tr>';}).join("")||'<tr><td colspan="7">No invoices created yet.</td></tr>');
 $("expense-table").innerHTML=rowsTable(["Date","Category","Description","Amount","Actions"],expenses.map(x=>'<tr><td>'+esc(x.date)+'</td><td>'+esc(x.category||"General")+'</td><td>'+esc(x.description)+'</td><td>'+money(x.amount)+'</td><td><button class="remove" data-expense-del="'+esc(x.id)+'">Delete</button></td></tr>').join("")||'<tr><td colspan="5">No expenses recorded yet.</td></tr>');
 $("income-table").innerHTML=rowsTable(["Date","Client / Source","Description","Amount","Status","Actions"],payments.map(x=>'<tr><td>'+esc(x.date)+'</td><td>'+esc(x.client)+'</td><td>'+esc(x.description)+'</td><td>'+money(x.amount)+'</td><td><span class="pill">'+esc(x.status)+'</span></td><td><div class="extra-actions"><button data-edit="'+esc(x.id)+'">Edit status</button><button class="remove" data-del="'+esc(x.id)+'">Delete</button></div></td></tr>').join("")||'<tr><td colspan="6">No payments recorded yet.</td></tr>');
 $("invoice-add").onclick=()=>{const client=prompt("Bill to (client name):");if(!client?.trim())return;const description=prompt("Invoice description / service:")||"VA services";const amount=Number(prompt("Invoice amount in PHP:","0"));if(!Number.isFinite(amount)||amount<=0){alert("Enter a valid invoice amount.");return;}const dueDate=prompt("Due date YYYY-MM-DD:",today())||today();const invoiceNo="RZ-"+new Date().getFullYear()+"-"+String(Date.now()).slice(-6);a.unshift({id:crypto.randomUUID(),type:"invoice",invoiceNo,date:today(),dueDate,client:client.trim(),description,amount,status:"Draft"});save();renderIncome();renderBriefing();};
 $("expense-add").onclick=()=>{const category=prompt("Expense category (e.g. Internet, Software, Equipment):")||"General";const description=prompt("Expense description:");if(!description?.trim())return;const amount=Number(prompt("Expense amount in PHP:","0"));if(!Number.isFinite(amount)||amount<=0){alert("Enter a valid expense amount.");return;}const date=prompt("Expense date YYYY-MM-DD:",today())||today();a.unshift({id:crypto.randomUUID(),type:"expense",category,description:description.trim(),amount,date,status:"Paid"});save();renderIncome();renderBriefing();};
 $("income-add").onclick=()=>{const client=prompt("Client / income source:");if(!client?.trim())return;const description=prompt("Description:")||"VA service";const amount=prompt("Amount in PHP:","0");if(amount===null||!Number.isFinite(Number(amount))||Number(amount)<=0){alert("Enter a valid amount.");return;}a.unshift({id:crypto.randomUUID(),date:today(),client:client.trim(),description,amount:Number(amount),status:"Pending"});save();renderIncome();renderBriefing();};
 $("income-export").onclick=()=>csv("renzera-finance.csv",["Type","Invoice","Date","Due date","Client","Category","Description","Amount PHP","Status"],a.map(x=>[x.type||"payment",x.invoiceNo,x.date,x.dueDate,x.client,x.category,x.description,x.amount,x.status]));
 $("invoice-table").onclick=e=>{const del=e.target.closest("[data-invoice-del]"),edit=e.target.closest("[data-invoice-edit]");if(del&&confirm("Delete this invoice?")){d.transactions=a.filter(x=>x.id!==del.dataset.invoiceDel);save();renderIncome();renderBriefing();}if(edit){const x=a.find(v=>v.id===edit.dataset.invoiceEdit);if(!x)return;const status=prompt("Invoice status: Draft, Sent, Paid, Cancelled",x.status);if(status===null)return;if(!["Draft","Sent","Paid","Cancelled"].includes(status)){alert("Choose Draft, Sent, Paid, or Cancelled.");return;}x.status=status;save();renderIncome();renderBriefing();}};
 $("expense-table").onclick=e=>{const del=e.target.closest("[data-expense-del]");if(del&&confirm("Delete this expense?")){d.transactions=a.filter(x=>x.id!==del.dataset.expenseDel);save();renderIncome();renderBriefing();}};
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
function renderPipeline(){
 const d=data(),a=d.leads||[],root=$("extra-pipeline");
 const withProposal=a.filter(x=>x.proposalStatus||x.contractStatus);
 root.innerHTML='<div class="extra-grid"><div class="extra-card"><small>Leads / prospects</small><strong>'+a.length+'</strong></div><div class="extra-card"><small>Proposals sent</small><strong>'+a.filter(x=>x.proposalStatus==="Sent").length+'</strong></div><div class="extra-card"><small>Signed / active contracts</small><strong>'+a.filter(x=>["Signed","Active"].includes(x.contractStatus)).length+'</strong></div></div><div class="extra-toolbar"><input class="field" id="pipeline-search" placeholder="Filter lead or company"><button class="btn soft" id="pipeline-export">Export CSV</button></div><div id="pipeline-table"></div>';
 const draw=()=>{const q=$("pipeline-search").value.toLowerCase();$("pipeline-table").innerHTML=rowsTable(["Lead / company","Proposal","Amount","Contract","Dates","Actions"],withProposal.filter(x=>(x.name+" "+x.company).toLowerCase().includes(q)).map(x=>'<tr><td><b>'+esc(x.name)+'</b><br><span class="hint">'+esc(x.company||"")+'</span></td><td><span class="pill">'+esc(x.proposalStatus||"Not started")+'</span><br><span class="hint">'+esc(x.proposalTitle||"")+'</span></td><td>'+money(x.proposalAmount)+'</td><td><span class="pill">'+esc(x.contractStatus||"Not started")+'</span></td><td><span class="hint">'+esc(x.contractStart||"—")+' → '+esc(x.contractEnd||"—")+'</span></td><td><div class="extra-actions"><button data-proposal="'+esc(x.id)+'">Proposal</button><button data-contract="'+esc(x.id)+'">Contract</button></div></td></tr>').join("")||'<tr><td colspan="6">No proposals or contracts tracked yet. Start from a lead in your CRM.</td></tr>');};
 $("pipeline-search").oninput=draw;draw();
 $("pipeline-export").onclick=()=>csv("renzera-proposals-contracts.csv",["Lead","Company","Proposal title","Proposal amount PHP","Proposal date","Proposal status","Contract status","Start","End"],withProposal.map(x=>[x.name,x.company,x.proposalTitle,x.proposalAmount,x.proposalDate,x.proposalStatus,x.contractStatus,x.contractStart,x.contractEnd]));
 $("pipeline-table").onclick=e=>{const p=e.target.closest("[data-proposal]"),c=e.target.closest("[data-contract]");if(p){const x=a.find(v=>v.id===p.dataset.proposal);if(!x)return;const title=prompt("Proposal / scope title:",x.proposalTitle||"");if(title===null)return;const amount=prompt("Proposed amount in PHP:",String(x.proposalAmount||"0"));if(amount===null)return;if(!Number.isFinite(Number(amount))||Number(amount)<0){alert("Enter a valid amount.");return;}const date=prompt("Proposal date YYYY-MM-DD:",x.proposalDate||today());if(date===null)return;const status=prompt("Proposal status: Draft, Sent, Accepted, Declined",x.proposalStatus||"Draft");if(status===null)return;x.proposalTitle=title;x.proposalAmount=Number(amount);x.proposalDate=date;x.proposalStatus=["Draft","Sent","Accepted","Declined"].includes(status)?status:"Draft";if(["Sent","Accepted"].includes(x.proposalStatus))x.status="Proposal";save();renderPipeline();renderBriefing();}if(c){const x=a.find(v=>v.id===c.dataset.contract);if(!x)return;const status=prompt("Contract status: Not started, Drafting, Sent, Signed, Active, Completed, Cancelled",x.contractStatus||"Not started");if(status===null)return;x.contractStatus=status;const start=prompt("Contract start date YYYY-MM-DD:",x.contractStart||"");if(start===null)return;const end=prompt("Contract end date YYYY-MM-DD (optional):",x.contractEnd||"");if(end===null)return;x.contractStart=start;x.contractEnd=end;save();renderPipeline();renderBriefing();}};
}
function renderLibrary(){
 const d=data(),items=d.templates||(d.templates=[]),root=$("extra-library");
 root.innerHTML='<div class="extra-toolbar"><button class="btn primary" id="template-add">＋ New SOP / template</button><input class="field" id="template-search" placeholder="Search title, category or content"></div><div id="template-grid" class="notes-grid"></div>';
 const draw=()=>{
  const q=$("template-search").value.toLowerCase();
  $("template-grid").innerHTML=items.filter(x=>(x.title+" "+x.category+" "+x.body).toLowerCase().includes(q)).map(x=>'<article class="note-card"><span class="pill">'+esc(x.category||"General")+'</span><h3 style="margin-top:9px">'+esc(x.title)+'</h3><p>'+esc(x.body)+'</p><footer><span>'+esc(x.updated||"")+'</span><span><button class="btn soft" data-copy="'+esc(x.id)+'">Copy</button> <button class="btn soft" data-edit="'+esc(x.id)+'">Edit</button> <button class="btn danger" data-del="'+esc(x.id)+'">×</button></span></footer></article>').join("")||'<div class="empty">No SOPs or templates yet. Create your first reusable guide or email draft.</div>';
 };
 $("template-search").oninput=draw;draw();
 $("template-add").onclick=()=>{const title=prompt("SOP or template title:");if(!title?.trim())return;const category=prompt("Category: SOP, Email, Client onboarding, Reporting, Other","Email")||"Other";const body=prompt("Template content. Use placeholders like [Client Name] or [Date]:");if(body===null)return;items.unshift({id:crypto.randomUUID(),title:title.trim(),category,body,updated:today()});save();draw();};
 $("template-grid").onclick=async e=>{
  const copy=e.target.closest("[data-copy]"),edit=e.target.closest("[data-edit]"),del=e.target.closest("[data-del]");
  if(copy){const x=items.find(v=>v.id===copy.dataset.copy);if(!x)return;try{await navigator.clipboard.writeText(x.body);copy.textContent="Copied";}catch{alert("Clipboard access unavailable. Open this page in a secure browser context and try again.");}}
  if(edit){const x=items.find(v=>v.id===edit.dataset.edit);if(!x)return;const title=prompt("Title:",x.title);if(title===null)return;const category=prompt("Category:",x.category||"Other");if(category===null)return;const body=prompt("Content:",x.body);if(body===null)return;x.title=title;x.category=category;x.body=body;x.updated=today();save();draw();}
  if(del&&confirm("Delete this SOP / template?")){d.templates=items.filter(v=>v.id!==del.dataset.del);save();renderLibrary();}
 };
}
function renderMeetings(){
 const d=data(),a=d.notes||(d.notes=[]),meetings=a.filter(x=>x.type==="meeting"),root=$("extra-meetings");
 root.innerHTML='<div class="extra-toolbar"><button class="btn primary" id="meeting-add">＋ New meeting note</button><span class="hint">'+meetings.length+' meeting records</span></div><div class="notes-grid" id="meeting-grid"></div>';
 $("meeting-grid").innerHTML=meetings.map(x=>'<article class="note-card"><span class="pill">'+esc(x.meetingDate||x.updated||"Meeting")+'</span><h3 style="margin-top:8px">'+esc(x.title)+'</h3>'+(x.attendees?'<p><b>Attendees:</b> '+esc(x.attendees)+'</p>':"")+'<p style="margin-top:8px">'+esc(x.body||"")+'</p>'+(Array.isArray(x.actionItems)&&x.actionItems.length?'<div style="margin-top:10px"><b style="font-size:.75rem">Action items</b>'+x.actionItems.map((v,i)=>'<label style="display:block;margin:6px 0;font-size:.75rem"><input type="checkbox" data-meeting="'+esc(x.id)+'" data-index="'+i+'" '+(v.done?"checked":"")+'> '+esc(v.text)+'</label>').join("")+'</div>':"")+'<footer><span>'+((x.actionItems||[]).filter(v=>v.done).length)+'/'+((x.actionItems||[]).length)+' actions done</span><button class="btn danger" data-meeting-del="'+esc(x.id)+'">Delete</button></footer></article>').join("")||'<div class="empty">No meeting notes yet.</div>';
 $("meeting-add").onclick=()=>{const title=prompt("Meeting title:");if(!title?.trim())return;const meetingDate=prompt("Meeting date YYYY-MM-DD:",today())||today(),attendees=prompt("Attendees (optional):")||"",body=prompt("Meeting notes / decisions:")||"",items=(prompt("Action items separated by commas (optional):")||"").split(",").map(x=>x.trim()).filter(Boolean).slice(0,20).map(text=>({text,done:false}));a.unshift({id:crypto.randomUUID(),type:"meeting",title:title.trim(),meetingDate,attendees,body,actionItems:items,updated:today()});save();renderMeetings();};
 $("meeting-grid").querySelectorAll("[data-meeting]").forEach(c=>c.onchange=()=>{const m=meetings.find(x=>x.id===c.dataset.meeting),item=m?.actionItems?.[Number(c.dataset.index)];if(item){item.done=c.checked;save();renderMeetings();}});
 $("meeting-grid").querySelectorAll("[data-meeting-del]").forEach(b=>b.onclick=()=>{if(confirm("Delete this meeting note?")){d.notes=a.filter(x=>x.id!==b.dataset.meetingDel);save();renderMeetings();}});
}
function renderContentCalendar(){
 const d=data(),a=d.notes||(d.notes=[]),items=a.filter(x=>x.type==="content"),root=$("extra-content");
 root.innerHTML='<div class="extra-toolbar"><button class="btn primary" id="content-add">＋ Plan content</button><span class="hint">'+items.length+' planned posts</span></div><div class="notes-grid" id="content-grid"></div>';
 $("content-grid").innerHTML=items.slice().sort((x,y)=>(x.publishDate||"").localeCompare(y.publishDate||"")).map(x=>'<article class="note-card"><span class="pill">'+esc(x.platform||"Social")+' · '+esc(x.status||"Draft")+'</span><h3 style="margin-top:8px">'+esc(x.title)+'</h3><p class="hint">Publish: '+esc(x.publishDate||"Not scheduled")+' · Tone: '+esc(x.tone||"Friendly")+'</p><p style="margin-top:8px">'+esc(x.caption||"No caption generated yet.")+'</p><footer><span>'+esc(x.updated||"")+'</span><span><button class="btn soft" data-caption="'+esc(x.id)+'">Generate</button> <button class="btn soft" data-copy-content="'+esc(x.id)+'">Copy</button> <button class="btn soft" data-edit-content="'+esc(x.id)+'">Edit</button> <button class="btn danger" data-del-content="'+esc(x.id)+'">×</button></span></footer></article>').join("")||'<div class="empty">No content planned yet.</div>';
 $("content-add").onclick=()=>{const title=prompt("Content topic / title:");if(!title?.trim())return;const platform=prompt("Platform (Facebook, Instagram, LinkedIn, TikTok, etc.):","Facebook")||"Social";const publishDate=prompt("Publish date YYYY-MM-DD:",today())||today();const tone=prompt("Tone (friendly, professional, playful, educational):","Friendly")||"Friendly";a.unshift({id:crypto.randomUUID(),type:"content",title:title.trim(),platform,publishDate,tone,status:"Draft",caption:"",updated:today()});save();renderContentCalendar();};
 $("content-grid").onclick=async ev=>{
  const gen=ev.target.closest("[data-caption]"),copy=ev.target.closest("[data-copy-content]"),edit=ev.target.closest("[data-edit-content]"),del=ev.target.closest("[data-del-content]");
  if(gen){const x=items.find(v=>v.id===gen.dataset.caption);if(!x)return;gen.disabled=true;gen.textContent="Writing…";try{const result=await window.RW.api("/api/assistant",{method:"POST",body:JSON.stringify({prompt:"Write one original social media caption for this content plan. Topic: "+x.title+". Platform: "+x.platform+". Tone: "+x.tone+". Include a clear call to action and a few relevant hashtags. Avoid inventing facts, client results, prices, or promises. Return only the caption."})});x.caption=result.reply;x.updated=today();save();renderContentCalendar();}catch(error){alert("Caption generation failed: "+error.message);gen.disabled=false;gen.textContent="Generate";}}
  if(copy){const x=items.find(v=>v.id===copy.dataset.copyContent);if(x){try{await navigator.clipboard.writeText(x.caption||"");copy.textContent="Copied";}catch{alert("Clipboard access unavailable.");}}}
  if(edit){const x=items.find(v=>v.id===edit.dataset.editContent);if(!x)return;for(const [key,label] of [["title","Topic / title"],["platform","Platform"],["publishDate","Publish date YYYY-MM-DD"],["tone","Tone"],["caption","Caption"]]){const v=prompt(label+":",x[key]||"");if(v===null)return;x[key]=v;}const status=prompt("Status: Draft, Scheduled, Published",x.status||"Draft");if(status!==null)x.status=["Draft","Scheduled","Published"].includes(status)?status:"Draft";x.updated=today();save();renderContentCalendar();}
  if(del&&confirm("Delete this content plan?")){d.notes=a.filter(v=>v.id!==del.dataset.delContent);save();renderContentCalendar();}
 };
}
const commonZones=["Asia/Manila","America/New_York","America/Los_Angeles","America/Chicago","Europe/London","Europe/Paris","Australia/Sydney","UTC"];
function zonedDateToUtc(value,zone){
 const [date,time]=value.split("T"),[y,m,d]=date.split("-").map(Number),[hh,mm]=time.split(":").map(Number);
 const target=Date.UTC(y,m-1,d,hh,mm);let guess=target;
 for(let i=0;i<4;i++){
  const parts=new Intl.DateTimeFormat("en-CA",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date(guess));
  const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));
  const represented=Date.UTC(Number(p.year),Number(p.month)-1,Number(p.day),Number(p.hour),Number(p.minute));
  guess+=target-represented;
 }
 return new Date(guess);
}
function renderTimezone(){
 const d=data(),a=d.notes||(d.notes=[]),items=a.filter(x=>x.type==="timezone"),root=$("extra-timezone");
 root.innerHTML='<div class="extra-toolbar"><button class="btn primary" id="timezone-add">＋ Plan a meeting</button><span class="hint">Convert one meeting time across client timezones.</span></div><div class="notes-grid" id="timezone-grid"></div>';
 $("timezone-grid").innerHTML=items.map(x=>{let utc;try{utc=zonedDateToUtc(x.localDateTime,x.baseZone);}catch{return "";}const conversions=(x.zones||[]).map(zone=>'<div class="event"><div><strong>'+esc(zone)+'</strong><small>'+new Intl.DateTimeFormat(undefined,{timeZone:zone,weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"short"}).format(utc)+'</small></div></div>').join("");return '<article class="note-card"><h3>'+esc(x.title)+'</h3><p class="hint">Base: '+esc(x.baseZone)+' · '+esc(x.localDateTime.replace("T"," "))+'</p><div style="margin-top:10px">'+conversions+'</div><footer><span>UTC: '+utc.toISOString()+'</span><button class="btn danger" data-zone-del="'+esc(x.id)+'">Delete</button></footer></article>';}).join("")||'<div class="empty">No meeting time plans yet.</div>';
 $("timezone-add").onclick=()=>{const title=prompt("Meeting title:");if(!title?.trim())return;const localDateTime=prompt("Date and time in the selected base timezone (YYYY-MM-DDTHH:mm):");if(!localDateTime||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}$/.test(localDateTime))return alert("Use YYYY-MM-DDTHH:mm format.");const baseZone=prompt("Base timezone (e.g. Asia/Manila):","Asia/Manila")||"Asia/Manila";const zones=(prompt("Compare timezones, separated by commas:", "America/New_York, America/Los_Angeles, Europe/London")||"").split(",").map(x=>x.trim()).filter(Boolean).slice(0,8);try{zonedDateToUtc(localDateTime,baseZone);zones.forEach(z=>new Intl.DateTimeFormat("en-US",{timeZone:z}).format(new Date()));}catch(error){alert("Invalid timezone or date/time: "+error.message);return;}a.unshift({id:crypto.randomUUID(),type:"timezone",title:title.trim(),localDateTime,baseZone,zones,updated:today()});save();renderTimezone();};
 $("timezone-grid").querySelectorAll("[data-zone-del]").forEach(b=>b.onclick=()=>{if(confirm("Delete this timezone plan?")){d.notes=a.filter(x=>x.id!==b.dataset.zoneDel);save();renderTimezone();}});
}
function renderReports(){
 const d=data(),a=d.notes||(d.notes=[]),reports=a.filter(x=>x.type==="report"),root=$("extra-reports");
 root.innerHTML='<div class="extra-toolbar"><button class="btn primary" id="report-eod">Generate EOD</button><button class="btn soft" id="report-week">Generate weekly</button><button class="btn soft" id="report-month">Generate monthly</button></div><p class="hint">Create a client-ready summary from the records you track. Choose a client name or leave blank for all clients.</p><div class="notes-grid" id="report-grid"></div>';
 $("report-grid").innerHTML=reports.map(x=>'<article class="note-card"><span class="pill">'+esc(x.period||"Report")+'</span><h3 style="margin-top:8px">'+esc(x.title)+'</h3><p>'+esc(x.body)+'</p><footer><span>'+esc(x.updated||"")+'</span><span><button class="btn soft" data-report-copy="'+esc(x.id)+'">Copy</button> <button class="btn danger" data-report-del="'+esc(x.id)+'">Delete</button></span></footer></article>').join("")||'<div class="empty">No reports generated yet.</div>';
 const create=period=>{
  const client=(prompt("Client name (leave blank for all clients):")||"").trim(),now=new Date(),end=new Date(now),start=new Date(now);
  if(period==="Weekly")start.setDate(start.getDate()-6);
  if(period==="Monthly")start.setDate(1);
  const fmt=x=>x.toISOString().slice(0,10),from=fmt(start),to=fmt(end),match=x=>!client||String(x.client||x.company||x.clientName||"").toLowerCase().includes(client.toLowerCase());
  const tasks=(d.tasks||[]).filter(x=>match(x)&&x.due&&x.due>=from&&x.due<=to),completed=tasks.filter(x=>x.status==="Completed"),open=tasks.filter(x=>x.status!=="Completed");
  const leads=(d.leads||[]).filter(match),time=(d.timeEntries||[]).filter(x=>x.date>=from&&x.date<=to&&match(x)),hours=time.reduce((n,x)=>n+(Number(x.durationSeconds)||0),0)/3600;
  const tx=(d.transactions||[]).filter(x=>x.date>=from&&x.date<=to&&match(x)),income=tx.filter(x=>x.type!=="expense"&&x.type!=="invoice"&&x.status==="Paid").reduce((n,x)=>n+(Number(x.amount)||0),0),expenses=tx.filter(x=>x.type==="expense").reduce((n,x)=>n+(Number(x.amount)||0),0),invoices=(d.transactions||[]).filter(x=>x.type==="invoice"&&match(x)&&!["Paid","Cancelled"].includes(x.status));
  const lines=[period+" Client Report",client?"Client: "+client:"Client: All tracked clients","Period: "+from+" to "+to,"","WORK SUMMARY","Tasks completed: "+completed.length,"Open / due tasks: "+open.length,"Tracked time: "+hours.toFixed(2)+" hours","Leads / prospects on file: "+leads.length,"","FINANCIAL SUMMARY","Payments received: "+money(income),"Recorded expenses: "+money(expenses),"Net recorded: "+money(income-expenses),"Outstanding invoices: "+invoices.length+" ("+money(invoices.reduce((n,x)=>n+(Number(x.amount)||0),0))+")","","NEXT ACTIONS",...open.slice(0,10).map(x=>"- "+x.title+" ("+x.due+")"),...invoices.slice(0,10).map(x=>"- Follow up invoice "+(x.invoiceNo||"")+" for "+x.client)];
  const body=lines.join("\n");
  a.unshift({id:crypto.randomUUID(),type:"report",period,title:period+" report · "+(client||"All clients"),body,updated:today(),from,to,client});
  save();renderReports();
 };
 $("report-eod").onclick=()=>create("EOD");$("report-week").onclick=()=>create("Weekly");$("report-month").onclick=()=>create("Monthly");
 $("report-grid").onclick=async ev=>{const copy=ev.target.closest("[data-report-copy]"),del=ev.target.closest("[data-report-del]");if(copy){const x=reports.find(v=>v.id===copy.dataset.reportCopy);if(x){try{await navigator.clipboard.writeText(x.body);copy.textContent="Copied";}catch{alert("Clipboard access unavailable.");}}}if(del&&confirm("Delete this report?")){d.notes=a.filter(x=>x.id!==del.dataset.reportDel);save();renderReports();}};
}
let focusTick=null;
function focusState(){try{return JSON.parse(localStorage.getItem("rw_focus_timer")||"null");}catch{return null;}}
function focusRemaining(st){if(!st)return 25*60*1000;return Math.max(0,(Number(st.remainingMs)||0)-(st.startedAt?Date.now()-st.startedAt:0));}
function renderFocus(){
 const d=data(),a=d.notes||(d.notes=[]),habits=a.filter(x=>x.type==="habit"),goals=a.filter(x=>x.type==="goal"),state=focusState(),remaining=focusRemaining(state),root=$("extra-focus");
 root.innerHTML='<div class="extra-grid"><div class="extra-card"><small>Focus timer</small><strong id="focus-clock">'+formatDuration(Math.ceil(remaining/1000))+'</strong></div><div class="extra-card"><small>Habits</small><strong>'+habits.length+'</strong></div><div class="extra-card"><small>Active goals</small><strong>'+goals.filter(x=>x.progress<x.target).length+'</strong></div></div><div class="extra-card" style="margin-bottom:14px"><h3 style="font:800 .9rem Manrope;margin:0 0 10px">Focus session · 25 minutes</h3><div class="extra-toolbar"><button class="btn primary" id="focus-start">'+(state?.startedAt?"Running":"Start / Resume")+'</button><button class="btn soft" id="focus-pause">Pause</button><button class="btn soft" id="focus-reset">Reset</button></div><p class="hint">The timer runs on this device. Completed sessions are saved to your private Workstation notes.</p></div><div class="grid2"><div class="extra-card"><div class="panel-head"><h2>Daily habits</h2><button class="btn primary" id="habit-add">＋ Habit</button></div><div id="habit-list"></div></div><div class="extra-card"><div class="panel-head"><h2>Goals</h2><button class="btn primary" id="goal-add">＋ Goal</button></div><div id="goal-list"></div></div></div>';
 const date=today();
 $("habit-list").innerHTML=habits.map(x=>'<label class="event" style="justify-content:flex-start;margin:6px 0"><input type="checkbox" data-habit="'+esc(x.id)+'" '+((x.checks||[]).includes(date)?"checked":"")+'> <span style="flex:1">'+esc(x.title)+'</span><button class="btn danger" type="button" data-habit-del="'+esc(x.id)+'">×</button></label>').join("")||'<div class="empty">Add a habit to start tracking.</div>';
 $("goal-list").innerHTML=goals.map(x=>'<div class="event" style="display:block;margin:6px 0"><div style="display:flex;justify-content:space-between;gap:8px"><strong>'+esc(x.title)+'</strong><span class="pill">'+(Number(x.progress)||0)+'/'+(Number(x.target)||1)+'</span></div><div style="height:7px;background:#e8edf6;border-radius:99px;margin:9px 0;overflow:hidden"><div style="height:100%;width:'+Math.min(100,((Number(x.progress)||0)/(Number(x.target)||1))*100)+'%;background:#9bb7ec"></div></div><div class="extra-actions"><button data-goal-progress="'+esc(x.id)+'">＋ Progress</button><button class="remove" data-goal-del="'+esc(x.id)+'">Delete</button></div>'+(x.due?'<small class="hint">Target date: '+esc(x.due)+'</small>':"")+'</div>').join("")||'<div class="empty">Add a goal and track progress.</div>';
 $("habit-add").onclick=()=>{const title=prompt("Habit name:");if(!title?.trim())return;a.unshift({id:crypto.randomUUID(),type:"habit",title:title.trim(),checks:[],updated:date});save();renderFocus();};
 $("habit-list").querySelectorAll("[data-habit]").forEach(c=>c.onchange=()=>{const x=habits.find(v=>v.id===c.dataset.habit);if(!x)return;x.checks=Array.isArray(x.checks)?x.checks:[];x.checks=c.checked?[...new Set([...x.checks,date])]:x.checks.filter(v=>v!==date);save();renderFocus();});
 $("habit-list").querySelectorAll("[data-habit-del]").forEach(b=>b.onclick=()=>{if(confirm("Delete this habit?")){d.notes=a.filter(x=>x.id!==b.dataset.habitDel);save();renderFocus();}});
 $("goal-add").onclick=()=>{const title=prompt("Goal name:");if(!title?.trim())return;const target=Number(prompt("Target number / milestone count:","10"));if(!Number.isFinite(target)||target<=0)return alert("Enter a target greater than zero.");const due=prompt("Target date YYYY-MM-DD (optional):")||"";a.unshift({id:crypto.randomUUID(),type:"goal",title:title.trim(),target,progress:0,due,updated:date});save();renderFocus();};
 $("goal-list").querySelectorAll("[data-goal-progress]").forEach(b=>b.onclick=()=>{const x=goals.find(v=>v.id===b.dataset.goalProgress);if(x){x.progress=Math.min(Number(x.target)||1,(Number(x.progress)||0)+1);save();renderFocus();}});
 $("goal-list").querySelectorAll("[data-goal-del]").forEach(b=>b.onclick=()=>{if(confirm("Delete this goal?")){d.notes=a.filter(x=>x.id!==b.dataset.goalDel);save();renderFocus();}});
 $("focus-start").onclick=()=>{let st=focusState()||{remainingMs:25*60*1000};if(!st.startedAt)st.startedAt=Date.now();localStorage.setItem("rw_focus_timer",JSON.stringify(st));renderFocus();};
 $("focus-pause").onclick=()=>{const st=focusState();if(!st)return;st.remainingMs=focusRemaining(st);st.startedAt=null;localStorage.setItem("rw_focus_timer",JSON.stringify(st));renderFocus();};
 $("focus-reset").onclick=()=>{localStorage.removeItem("rw_focus_timer");renderFocus();};
 if(focusTick)clearInterval(focusTick);
 focusTick=setInterval(()=>{
  const st=focusState();if(!st?.startedAt)return;
  const left=focusRemaining(st),clock=$("focus-clock");if(clock)clock.textContent=formatDuration(Math.ceil(left/1000));
  if(left<=0){localStorage.removeItem("rw_focus_timer");a.unshift({id:crypto.randomUUID(),type:"focus",title:"25-minute focus session",body:"Completed on "+date,updated:date});save();renderFocus();alert("Focus session complete. Take a short break.");}
 },1000);
}
let assistantHistory=[];
function renderAssistant(){
 const root=$("extra-assistant");
 root.innerHTML='<div class="panel" style="padding:15px"><div class="panel-head"><div><h2>Private AI Assistant</h2><p>Writing, planning, summaries, coding help, and VA workflows.</p></div><button class="btn soft" id="assistant-clear">Clear chat</button></div><div id="assistant-chat" style="display:grid;gap:10px;max-height:420px;overflow:auto;margin-bottom:12px"></div><textarea class="field" id="assistant-prompt" rows="3" placeholder="Ask your private AI Assistant…"></textarea><div class="extra-toolbar" style="margin-top:8px"><button class="btn primary" id="assistant-send">Send message</button><span class="hint">Owner login required. Chat history stays in this page session.</span></div><p class="hint" id="assistant-status"></p></div>';
 const draw=()=>{$("assistant-chat").innerHTML=assistantHistory.map(x=>'<div class="event" style="display:block"><b>'+esc(x.role==="user"?"You":"Assistant")+'</b><p style="white-space:pre-wrap;margin:5px 0 0">'+esc(x.text)+'</p></div>').join("")||'<div class="empty">Your private assistant is ready. Ask your first question.</div>';};
 draw();
 $("assistant-clear").onclick=()=>{assistantHistory=[];draw();};
 const send=async()=>{
  const input=$("assistant-prompt"),promptText=input.value.trim();if(!promptText)return;
  assistantHistory.push({role:"user",text:promptText});input.value="";draw();
  const button=$("assistant-send"),status=$("assistant-status");button.disabled=true;status.textContent="Thinking…";
  try{
   const context=assistantHistory.slice(-8).map(x=>(x.role==="user"?"User: ":"Assistant: ")+x.text).join("\n\n");
   const result=await window.RW.api("/api/assistant",{method:"POST",body:JSON.stringify({prompt:context})});
   assistantHistory.push({role:"assistant",text:result.reply});status.textContent="✓ Response received.";
  }catch(error){assistantHistory.push({role:"assistant",text:"I couldn't complete that request: "+error.message});status.textContent="Request failed.";}
  finally{button.disabled=false;draw();$("assistant-prompt").focus();}
 };
 $("assistant-send").onclick=send;
 $("assistant-prompt").onkeydown=event=>{if(event.key==="Enter"&&(event.metaKey||event.ctrlKey)){event.preventDefault();send();}};
}
function renderBriefing(){const d=data(),apps=d.applications||[],due=apps.filter(x=>x.follow&&x.follow<=today()&&!["Hired","Rejected"].includes(x.status)).length,taskDue=(d.tasks||[]).filter(x=>x.status!=="Completed"&&x.due&&x.due<=today()).length,follow=(d.leads||[]).filter(x=>x.follow&&x.follow<=today()&&!["Client","Lost"].includes(x.status)).length,pending=(d.transactions||[]).filter(x=>x.status!=="Paid").length;$("brief-date").textContent=new Date().toLocaleDateString();$("briefing-stats").innerHTML=[[taskDue,"Tasks due"],[follow+due,"Follow-ups due"],[apps.filter(x=>x.status==="Interview").length,"Interviews"],[pending,"Pending payments"]].map(([n,l])=>'<div><b>'+n+'</b><span>'+l+'</span></div>').join("");$("briefing-tip").textContent=taskDue||follow||due?"Start with overdue tasks and follow-ups, then update your application statuses.":"You're clear on tracked deadlines. Add your next priority to keep momentum.";}
function csv(name,heads,rows){const text=[heads,...rows].map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\r\n"),url=URL.createObjectURL(new Blob([text],{type:"text/csv;charset=utf-8"})),a=document.createElement("a");a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);}
window.renderWorkstationExtras=()=>{if(!window.RW)return;renderApplications();renderClients();renderIncome();renderTimeTracker();renderPipeline();renderLibrary();renderMeetings();renderContentCalendar();renderTimezone();renderReports();renderFocus();renderAssistant();renderBriefing();};
const wait=setInterval(()=>{if(window.RW){clearInterval(wait);window.renderWorkstationExtras();}},100);
})();