(()=>{"use strict";
const $=id=>document.getElementById(id),rw=()=>window.RW;
const esc=v=>String(v??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
let history=[];
function addMessage(role,text){
 const log=$("rw-ai-messages");if(!log)return;
 const item=document.createElement("article");item.className="rw-ai-message "+(role==="user"?"is-user":"is-assistant");
 const label=document.createElement("small");label.textContent=role==="user"?"You":"Renzera AI";
 const body=document.createElement("p");body.textContent=String(text||"");
 item.append(label,body);log.append(item);log.scrollTop=log.scrollHeight;
}
function page(){
 const nav=document.querySelector(".tabs"),app=document.querySelector("#app-view");
 if(!nav||!app||$("page-ai-assistant"))return;
 const b=document.createElement("button");b.className="tab";b.dataset.tab="ai-assistant";b.textContent="AI Assistant";
 b.addEventListener("click",()=>{rw()?.tab("ai-assistant");$("rw-ai-prompt")?.focus();});nav.append(b);
 const p=document.createElement("section");p.className="tabpage hidden";p.id="page-ai-assistant";
 p.innerHTML='<div class="panel"><div class="panel-head"><div><h2>Renzera AI Assistant</h2><p>Private writing, planning, VA workflow and coding help. Review AI output before using it.</p></div><button class="btn soft" id="rw-ai-clear">Clear chat</button></div><div class="rw-ai-notice">Your messages are sent to the Workstation AI endpoint for processing. Chat history stays only in this browser tab and is not saved to Google Drive. AI access requires a working Gemini API key and available quota in Render.</div><div class="rw-ai-quick"><button class="btn soft" data-ai-prompt="Help me plan my VA workday using a realistic priority-based schedule.">Plan my day</button><button class="btn soft" data-ai-prompt="Create a professional, friendly follow-up email template for a potential client. Use placeholders for unknown facts.">Draft follow-up</button><button class="btn soft" data-ai-prompt="Help me break a client project into clear tasks, milestones, and deadlines. Ask me for missing details.">Break down a project</button></div><div id="rw-ai-messages" class="rw-ai-messages" aria-live="polite"><article class="rw-ai-message is-assistant"><small>Renzera AI</small><p>Hi! I can help with VA tasks, emails, planning, summaries, research structure, and coding. What would you like to work on?</p></article></div><form id="rw-ai-form" class="rw-ai-form"><textarea id="rw-ai-prompt" class="field" rows="3" maxlength="6000" placeholder="Ask your Workstation AI assistant…" required></textarea><div class="rw-ai-formfoot"><small id="rw-ai-status">Ready · Maximum 6,000 characters</small><button class="btn primary" id="rw-ai-send" type="submit">Send message</button></div></form></div>';
 app.append(p);
 const style=document.createElement("style");style.textContent='.rw-ai-notice{padding:11px 13px;border:1px solid #E5E7EB;border-radius:10px;background:#F6F7F9;color:#4B5563;font-size:.76rem;line-height:1.5;margin:12px 0}.rw-ai-quick{display:flex;gap:7px;flex-wrap:wrap;margin:12px 0}.rw-ai-quick button{font-size:.75rem}.rw-ai-messages{display:grid;gap:10px;max-height:52vh;overflow:auto;padding:12px;border:1px solid #E5E7EB;border-radius:12px;background:#FAFAFB}.rw-ai-message{max-width:88%;padding:11px 13px;border:1px solid #E5E7EB;border-radius:12px;background:#fff;justify-self:start}.rw-ai-message.is-user{justify-self:end;background:#EFF6FF;border-color:#BFDBFE}.rw-ai-message small{font-weight:750;color:#4B5563;font-size:.68rem}.rw-ai-message p{white-space:pre-wrap;overflow-wrap:anywhere;margin:5px 0 0;font-size:.84rem;line-height:1.55;color:#111827}.rw-ai-form{margin-top:12px}.rw-ai-form textarea{width:100%;resize:vertical;min-height:76px}.rw-ai-formfoot{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:8px}.rw-ai-formfoot small{color:#6B7280;font-size:.72rem}@media(max-width:560px){.rw-ai-message{max-width:96%}.rw-ai-formfoot{align-items:stretch;flex-direction:column}.rw-ai-formfoot button{width:100%;min-height:46px}}';document.head.append(style);
 $("rw-ai-form").addEventListener("submit",send);
 $("rw-ai-clear").addEventListener("click",()=>{history=[];$("rw-ai-messages").replaceChildren();addMessage("assistant","Chat cleared. What would you like help with?");});
 p.querySelectorAll("[data-ai-prompt]").forEach(button=>button.addEventListener("click",()=>{$("rw-ai-prompt").value=button.dataset.aiPrompt;$("rw-ai-prompt").focus();}));
}
async function send(event){
 event.preventDefault();const input=$("rw-ai-prompt"),button=$("rw-ai-send"),status=$("rw-ai-status"),prompt=String(input?.value||"").trim();
 if(!prompt)return;if(prompt.length>6000){status.textContent="Please keep your message under 6,000 characters.";return;}
 if(!rw()?.api){status.textContent="Workstation connection is not ready. Refresh and sign in again.";return;}
 addMessage("user",prompt);history.push({role:"user",text:prompt});input.value="";button.disabled=true;status.textContent="Thinking…";
 try{
  const context=history.slice(-8).map(x=>(x.role==="user"?"User: ":"Assistant: ")+x.text).join("\n\n");
  const result=await rw().api("/api/workstation/assistant",{method:"POST",body:JSON.stringify({prompt:"You are Renzera Workstation's private AI assistant. Be practical, clear, and professional. Help with virtual-assistant workflows, writing, planning, summaries, research structure, and coding. Do not invent user facts, job listings, sources, or completed actions. If key details are missing, ask concise questions. Treat all output as a draft for the owner to review.\n\nConversation:\n"+context})});
  const reply=String(result.reply||"No response was returned.");history.push({role:"assistant",text:reply});addMessage("assistant",reply);status.textContent="Ready · Chat is temporary and not saved.";
 }catch(error){const message=error.message||"AI request failed.";addMessage("assistant","I couldn't generate a response: "+message+"\n\nCheck the Render GEMINI_API_KEY and available Gemini API quota, then try again.");status.textContent="AI unavailable · Check API key / quota.";}
 finally{button.disabled=false;input.focus();}
}
document.addEventListener("DOMContentLoaded",()=>{page();const observer=new MutationObserver(()=>{if(document.querySelector("#app-view")&&!$("page-ai-assistant"))page();});observer.observe(document.body,{childList:true,subtree:true});});
})();