(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const data = () => window.RW?.getData?.() || {};
  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  const today = () => { const d=new Date(); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); };
  const nav = (key) => {
    const aliases={overview:"dashboard",leads:"work-leads",tasks:"more-tasks",notes:"more-notes",calendar:"more-calendar",applications:"more-applications",clients:"clients",today:"more-today",planner:"more-planner",schedule:"more-schedule",finance:"more-finance",writing:"more-writing",toolbox:"more-toolbox",growth:"more-growth",trash:"more-trash"};
    const btn=document.querySelector('.ws-nav .tab[data-wskey="'+(aliases[key]||"more-"+key)+'"]');
    if(btn){btn.click();return;}
    if(window.RW?.tab) window.RW.tab(key);
  };
  function buildShell(){
    const app=$("app-view");
    if(!app||$("ws-shell"))return;
    const login=$("login-view");
    const oldNav=app.querySelector(".tabs");
    if(!oldNav)return;
    const shell=document.createElement("div");
    shell.className="ws-shell";
    shell.id="ws-shell";
    const side=document.createElement("aside");
    side.className="ws-sidebar";
    side.id="ws-sidebar";
    side.innerHTML='<div class="ws-side-brand"><div class="ws-side-mark">R</div><div><b>RENZERA WORKSPACE</b><small>Personal command center</small></div></div><div id="ws-primary-nav" class="ws-nav"></div><div id="ws-more-nav" class="ws-nav"></div><div class="ws-side-footer">Private workspace · Your data stays yours</div>';
    const main=document.createElement("div");
    main.className="ws-main";
    const keyMap={overview:"dashboard",tasks:"more-tasks",leads:"work-leads",notes:"more-notes",calendar:"more-calendar",applications:"more-applications",clients:"clients",income:"more-income"};
    oldNav.id="ws-primary-nav";
    oldNav.className="ws-nav";
    oldNav.querySelectorAll(".tab").forEach(button=>{button.dataset.wskey=keyMap[button.dataset.tab]||button.dataset.tab;});
    side.querySelector("#ws-primary-nav").replaceWith(oldNav);
    const extra=document.createElement("div");
    extra.id="ws-more-nav";
    extra.className="ws-nav";
    side.append(extra);
    const nodes=[...app.children].filter(node=>node!==login&&node!==oldNav);
    nodes.forEach(node=>main.append(node));
    shell.append(side,main);
    app.append(shell);
    const backdrop=document.createElement("div");
    backdrop.id="ws-backdrop";
    backdrop.className="ws-backdrop";
    document.body.append(backdrop);
    backdrop.addEventListener("click",()=>{side.classList.remove("open");backdrop.classList.remove("show");});
  }
  function makeTopbar(){
    const main=document.querySelector(".ws-main");
    if(!main||$("ws-topbar"))return;
    const bar=document.createElement("section");bar.className="ws-topbar";bar.id="ws-topbar";
    bar.innerHTML='<div class="ws-topbar-left"><div class="ws-search-wrap"><input class="field ws-top-search" id="ws-global-search" type="search" autocomplete="off" placeholder="Search tasks, leads, clients, notes…"><div class="ws-search-results" id="ws-search-results" hidden></div></div></div><div class="ws-topbar-right"><button class="ws-top-action" id="ws-collapse" type="button" title="Collapse sidebar" aria-label="Collapse sidebar">☰</button><div class="ws-create-wrap"><button class="ws-top-action primary" id="ws-create-toggle" type="button">＋ Create New</button><div class="ws-popover" id="ws-create-menu" hidden><p class="ws-popover-title">Create something</p><button class="ws-search-result" data-create="task">New task<small>Add to your task board</small></button><button class="ws-search-result" data-create="lead">New lead<small>Add a Work or Website lead</small></button><button class="ws-search-result" data-create="note">New note<small>Save a quick note</small></button></div></div><div class="ws-notify-wrap"><button class="ws-top-action ws-icon-action" id="ws-notify-toggle" type="button" aria-label="Notifications" title="Notifications">♧<span id="ws-notify-count"></span></button><div class="ws-popover" id="ws-notify-menu" hidden><p class="ws-popover-title">Needs your attention</p><div id="ws-notify-items"></div></div></div><button class="ws-top-action ws-icon-action" id="ws-theme-toggle" type="button" aria-label="Toggle dark mode" title="Toggle appearance">◐</button><button class="ws-profile" id="ws-profile" type="button" title="Sign out"><span class="ws-avatar">R</span><span>Owner</span></button></div>';
    main.insertBefore(bar,main.firstChild);
    const shell=document.querySelector(".ws-shell");
    $("ws-collapse").addEventListener("click",()=>{if(window.matchMedia("(max-width:700px)").matches){$("ws-sidebar")?.classList.toggle("open");$("ws-backdrop")?.classList.toggle("show");}else shell?.classList.toggle("ws-sidebar-collapsed");});
    $("ws-create-toggle").addEventListener("click",()=>{$("ws-create-menu").hidden=!$("ws-create-menu").hidden;$("ws-notify-menu").hidden=true;});
    $("ws-notify-toggle").addEventListener("click",()=>{$("ws-notify-menu").hidden=!$("ws-notify-menu").hidden;$("ws-create-menu").hidden=true;refreshNotifications();});
    $("ws-profile").addEventListener("click",()=>{if($("logout")&&!$("logout").classList.contains("hidden"))$("logout").click();});
    $("ws-theme-toggle").addEventListener("click",toggleTheme);
    document.addEventListener("click",e=>{if(!e.target.closest(".ws-create-wrap"))$("ws-create-menu").hidden=true;if(!e.target.closest(".ws-notify-wrap"))$("ws-notify-menu").hidden=true;if(!e.target.closest(".ws-search-wrap"))$("ws-search-results").hidden=true;});
    $("ws-create-menu").addEventListener("click",e=>{const b=e.target.closest("[data-create]");if(!b)return;$("ws-create-menu").hidden=true;const action=b.dataset.create;if(action==="task"){$("add-task")?.click();nav("tasks");}if(action==="lead"){$("lead-v2-add")?.click();nav("leads");}if(action==="note"){$("add-note")?.click();nav("notes");}});
    $("ws-global-search").addEventListener("input",renderSearch);
    $("ws-global-search").addEventListener("keydown",e=>{if(e.key==="Enter"){const first=$("ws-search-results").querySelector("button");if(first)first.click();}});
    $("ws-search-results").addEventListener("click",e=>{const b=e.target.closest("[data-search-kind]");if(!b)return;nav(b.dataset.search-kind);$("ws-global-search").value="";$("ws-search-results").hidden=true;});
    const bottom=document.createElement("nav");bottom.className="ws-bottom-nav";bottom.id="ws-bottom-nav";
    bottom.innerHTML='<button data-mobile-nav="overview" class="active">⌂<br>Home</button><button data-mobile-nav="tasks">✓<br>Tasks</button><button data-mobile-nav="leads">◎<br>Leads</button><button data-mobile-nav="menu">☰<br>More</button>';
    document.body.append(bottom);
    bottom.addEventListener("click",e=>{const b=e.target.closest("[data-mobile-nav]");if(!b)return;bottom.querySelectorAll("button").forEach(x=>x.classList.toggle("active",x===b));if(b.dataset.mobileNav==="menu"){$("ws-sidebar")?.classList.toggle("open");$("ws-backdrop")?.classList.toggle("show");}else nav(b.dataset.mobileNav);});
    const stored=localStorage.getItem("renzera-workstation-theme");
    if(stored==="dark")document.documentElement.dataset.wsTheme="dark";
    else document.documentElement.dataset.wsTheme="light";
    $("ws-theme-toggle").textContent=stored==="dark"?"☀":"◐";
  }
  function toggleTheme(){
    const next=document.documentElement.dataset.wsTheme==="dark"?"light":"dark";
    document.documentElement.dataset.wsTheme=next;localStorage.setItem("renzera-workstation-theme",next);
    $("ws-theme-toggle").textContent=next==="dark"?"☀":"◐";
  }
  function renderSearch(){
    const q=$("ws-global-search").value.trim().toLowerCase(),root=$("ws-search-results");
    if(!q){root.hidden=true;root.innerHTML="";return;}
    const d=data(),rows=[];
    const add=(kind,arr,label,detail)=>{(Array.isArray(arr)?arr:[]).forEach(x=>{const title=label(x),sub=detail(x);if((title+" "+sub).toLowerCase().includes(q))rows.push({kind,title,sub});});};
    add("tasks",d.tasks,x=>x.title,x=>x.description||x.status||"Task");
    add("leads",d.leads,x=>x.company||x.name,x=>[x.name,x.email,x.position,x.status].filter(Boolean).join(" · "));
    add("business-reviews",(d.leads||[]).filter(x=>x.source==="Public Website Audit Form"||x.sourceName==="Public Website Audit Form"),x=>x.company||x.name,x=>["Business review request",x.email,x.website,x.businessType,x.auditStatus||"New"].filter(Boolean).join(" · "));
    add("applications",d.applications,x=>x.company||x.role,x=>[x.role,x.status].filter(Boolean).join(" · "));
    add("clients",d.clients,x=>x.name,x=>[x.email,x.project,x.service].filter(Boolean).join(" · "));
    add("notes",d.notes,x=>x.title,x=>x.body||"Note");
    add("growth",d.suite?.testimonials,x=>x.client,x=>x.quote||"Testimonial");
    add("growth",d.suite?.certificates,x=>x.title,x=>x.provider||"Certificate");
    add("growth",d.suite?.training,x=>x.title,x=>[x.provider,x.status].filter(Boolean).join(" · "));
    add("finance",d.suite?.invoices,x=>x.client,x=>["Invoice",x.number,x.status].filter(Boolean).join(" · "));
    root.innerHTML=rows.slice(0,12).map(x=>'<button class="ws-search-result" data-search-kind="'+escapeHtml(x.kind)+'">'+escapeHtml(x.title)+'<small>'+escapeHtml(x.sub)+'</small></button>').join("")||'<div class="ws-dashboard-empty">No matching records found.</div>';
    root.hidden=false;
  }
  function refreshNotifications(){
    const d=data(),date=today(),items=[];
    (d.tasks||[]).filter(x=>x.status!=="Completed"&&x.due&&x.due<date).forEach(x=>items.push({kind:"tasks",title:x.title,detail:"Overdue task · "+x.due,urgent:true}));
    (d.suite?.notifications||[]).filter(x=>!x.read).forEach(x=>items.push({kind:x.type==="public-audit-lead"?"business-reviews":"clientops",title:x.title||"Client request",detail:x.detail||"New client notification",urgent:true}));
    [...(d.leads||[]),...(d.applications||[])].filter(x=>x.follow&&!x.followDone&&x.follow<=date).forEach(x=>items.push({kind:"leads",title:x.company||x.name||x.role||"Follow-up",detail:"Follow-up due · "+x.follow,urgent:x.follow<date}));
    $("ws-notify-count").textContent=items.length?String(Math.min(items.length,99)):"";
    $("ws-notify-items").innerHTML=items.slice(0,10).map(x=>'<button class="ws-search-result" data-search-kind="'+x.kind+'">'+escapeHtml(x.title)+'<small class="'+(x.urgent?"ws-overdue":"")+'">'+escapeHtml(x.detail)+'</small></button>').join("")||'<div class="ws-dashboard-empty">You are all caught up.</div>';
  }
  function renderDashboard(){
    const root=$("page-overview"),d=data();if(!root||!d.tasks)return;
    let box=$("ws-dashboard-detail");if(!box){box=document.createElement("div");box.id="ws-dashboard-detail";box.className="ws-dashboard-grid";root.append(box);}
    const date=today(),tasks=d.tasks||[],leads=d.leads||[],clients=d.clients||[],time=d.timeEntries||[];
    const done=tasks.filter(x=>x.status==="Completed").length,active=tasks.filter(x=>x.status!=="Completed").length,total=tasks.length;
    const dueToday=tasks.filter(x=>x.status!=="Completed"&&x.due===date),overdue=tasks.filter(x=>x.status!=="Completed"&&x.due&&x.due<date);
    const projects=clients.filter(c=>Number(c.projectFee)>0).slice(0,6);
    const progress=projects.map(c=>{const fee=Number(c.projectFee)||0,paid=Number(c.paidAmount)||0;return {name:c.name||"Client",pct:Math.max(0,Math.min(100,Math.round(paid/fee*100))),paid,fee};});
    const activity=[...(d.tasks||[]),...(d.leads||[]),...(d.applications||[]),...(d.notes||[]),...(d.clients||[])].map(x=>({title:x.title||x.company||x.name||x.role||"Record",date:x.updatedAt||x.createdAt||x.updated||null,kind:x.title?"Task / note":x.company?"Lead":"Record"})).filter(x=>x.date&&Number.isFinite(Date.parse(x.date))).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)).slice(0,5);
    const clientHours={};time.filter(x=>x.endedAt).forEach(x=>{const k=x.project||"General";clientHours[k]=(clientHours[k]||0)+(Number(x.durationMs)||0);});
    const hours=Object.entries(clientHours).sort((a,b)=>b[1]-a[1]).slice(0,5);
    const angle=total?Math.round(done/total*360):0,activeAngle=total?Math.round((done+active)/total*360):360;
    box.innerHTML=
      '<article class="ws-dashboard-card"><h3>Project payment progress</h3>'+(progress.map(p=>'<div class="ws-dashboard-line"><div><b>'+escapeHtml(p.name)+'</b><small>₱'+p.paid.toLocaleString("en-PH")+' of ₱'+p.fee.toLocaleString("en-PH")+'</small><div class="ws-progress-track"><div class="ws-progress-fill" style="width:'+p.pct+'%"></div></div></div><b>'+p.pct+'%</b></div>').join("")||'<div class="ws-dashboard-empty">No client project fees recorded yet.</div>')+'</article>'+
      '<article class="ws-dashboard-card"><h3>Today’s tasks</h3>'+(dueToday.map(t=>'<div class="ws-dashboard-line"><span>'+escapeHtml(t.title)+'</span><b class="'+(t.priority==="High"?"ws-overdue":"")+'">'+escapeHtml(t.priority||t.status||"Open")+'</b></div>').join("")||'<div class="ws-dashboard-empty">No tasks due today.</div>')+(overdue.length?'<div class="ws-dashboard-line"><b class="ws-overdue">'+overdue.length+' overdue task(s)</b><small>Review your task board.</small></div>':"")+'</article>'+
      '<article class="ws-dashboard-card"><h3>Recent activity</h3>'+(activity.map(a=>'<div class="ws-dashboard-line"><span>'+escapeHtml(a.title)+'<small>'+escapeHtml(a.kind)+'</small></span><small>'+escapeHtml(new Date(a.date).toLocaleString())+'</small></div>').join("")||'<div class="ws-dashboard-empty">No dated activity records available yet. New activity history is not generated from old records.</div>')+'</article>'+
      '<article class="ws-dashboard-card"><h3>Client hours</h3>'+(hours.map(([name,ms])=>'<div class="ws-dashboard-line"><span>'+escapeHtml(name)+'</span><b>'+Math.floor(ms/3600000)+'h '+Math.floor(ms%3600000/60000)+'m</b></div>').join("")||'<div class="ws-dashboard-empty">No completed time sessions yet.</div>')+'</article>'+
      '<article class="ws-dashboard-card"><h3>Task status</h3><div class="ws-chart-layout"><div class="ws-donut" data-total="'+total+'" style="--ws-done-angle:'+angle+'deg;--ws-active-angle:'+activeAngle+'deg"></div><div class="ws-chart-legend"><span><i class="ws-legend-dot" style="background:#0F9D8A"></i>Completed · '+done+'</span><span><i class="ws-legend-dot" style="background:#2563EB"></i>Open · '+active+'</span><span><i class="ws-legend-dot" style="background:#E2E8F0"></i>Total · '+total+'</span></div></div></article>';
    refreshNotifications();
  }
  function init(){
    buildShell();
    makeTopbar();
    const render=()=>{renderDashboard();refreshNotifications();};
    render();
    if(window.RW?.save&&!window.RW.save.__wsRefreshWrapped){
      const originalSave=window.RW.save;
      const wrappedSave=function(...args){const result=originalSave.apply(this,args);queueMicrotask(render);return result;};
      wrappedSave.__wsRefreshWrapped=true;window.RW.save=wrappedSave;
    }
    document.querySelectorAll(".ws-nav .tab").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll(".ws-bottom-nav button").forEach(x=>x.classList.toggle("active",x.dataset.mobileNav===(b.dataset.wskey==="dashboard"?"overview":b.dataset.wskey==="more-tasks"?"tasks":b.dataset.wskey==="work-leads"?"leads":"")));}));
    const syncStatus=$("sync-status");
    if(syncStatus)new MutationObserver(render).observe(syncStatus,{childList:true,characterData:true,subtree:true});
    window.addEventListener("focus",render);
  }
  document.addEventListener("DOMContentLoaded",init);
})();