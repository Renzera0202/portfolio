(() => {
"use strict";
const API_BASE="https://portfolio-8d8g.onrender.com";
// Discovery calls are coordinated directly by email; no external booking service is used.
const CAL_BOOKING_URL="";
const CONTACT_EMAIL="robert.corpuzpup@gmail.com";
const form=document.getElementById("auditLeadForm");
if(!form)return;
const message=document.getElementById("auditMessage"),submit=document.getElementById("auditSubmit"),tz=document.getElementById("auditTimezone");
if(tz&&!tz.value)tz.value=Intl.DateTimeFormat().resolvedOptions().timeZone||"Asia/Manila";
form.addEventListener("submit",async e=>{
 e.preventDefault();if(!form.reportValidity())return;
 const f=new FormData(form);
 if(String(f.get("websiteConfirm")||"").trim()){form.reset();return;}
 const payload={name:String(f.get("name")||"").trim(),email:String(f.get("email")||"").trim(),website:String(f.get("website")||"").trim(),serviceNeeded:String(f.get("serviceNeeded")||"").trim(),bottleneck:String(f.get("bottleneck")||"").trim(),timezone:String(f.get("timezone")||"").trim(),websiteConfirm:"",consent:f.get("consent")==="on"};
 submit.disabled=true;submit.textContent="Submitting request…";message.textContent="Sending your request…";
 try{
  const r=await fetch(API_BASE+"/api/public/audit-lead",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
  const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"Unable to submit. Please try again.");
  message.textContent="Thank you! Your audit request has been received.";message.style.color="#24734e";form.reset();
  if(tz)tz.value=Intl.DateTimeFormat().resolvedOptions().timeZone||"Asia/Manila";
 }catch(err){message.textContent=err.message||"Something went wrong. Please try again.";message.style.color="#a16207";}
 finally{submit.disabled=false;submit.textContent="Request My Free Audit →";}
});
const modal=document.getElementById("auditBookingModal"),open=document.getElementById("auditBookCall"),close=document.getElementById("auditBookingClose"),frame=document.getElementById("auditBookingFrame"),fallback=document.getElementById("auditBookingFallback");
if(frame)frame.hidden=true;if(fallback){fallback.hidden=false;const link=fallback.querySelector("a");if(link){link.href="https://mail.google.com/mail/?view=cm&fs=1&to="+encodeURIComponent(CONTACT_EMAIL)+"&su=Discovery%20Call%20Request&body=Hello%20Robert%2C%0A%0APreferred%20date%3A%20%0APreferred%20time%3A%20%0ATimezone%3A%20%0A%0AThank%20you.";link.textContent="Email Robert to arrange a call →";}}
function show(){modal?.classList.add("is-open");modal?.setAttribute("aria-hidden","false");document.body.style.overflow="hidden";close?.focus();}
function hide(){modal?.classList.remove("is-open");modal?.setAttribute("aria-hidden","true");document.body.style.overflow="";open?.focus();}
open?.addEventListener("click",show);close?.addEventListener("click",hide);modal?.addEventListener("click",e=>{if(e.target===modal)hide();});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&modal?.classList.contains("is-open"))hide();});
})();