(() => {
  'use strict';
  const app = document.getElementById('app');
  if (!app) return;
  const oldButton = document.getElementById('chatdoll-open');
  const oldModal = document.getElementById('chatdoll-modal');
  if (oldButton) oldButton.style.display = 'none';
  if (oldModal) oldModal.style.display = 'none';

  const css = [
    '.rz-fab{position:fixed;right:20px;bottom:20px;z-index:30;border:0;border-radius:999px;padding:13px 18px;background:#172554;color:#fff;font:700 13px Inter,system-ui,sans-serif;box-shadow:0 12px 34px #11182735;display:none;align-items:center;gap:9px}',
    '.rz-overlay{position:fixed;inset:0;z-index:80;background:#0b1220a8;display:none;align-items:center;justify-content:center;padding:16px}.rz-overlay.open{display:flex}',
    '.rz-panel{width:min(600px,100%);height:min(790px,94dvh);overflow:hidden;background:#fff;border:1px solid #e5e7eb;border-radius:22px;box-shadow:0 30px 90px #0005;display:flex;flex-direction:column;color:#111827;font:14px/1.5 Inter,system-ui,sans-serif}',
    '.rz-head{display:flex;align-items:center;justify-content:space-between;padding:14px 17px;border-bottom:1px solid #e5e7eb}.rz-head small{display:block;color:#667085;font-size:11px}.rz-close{border:1px solid #e5e7eb;border-radius:9px;background:#fff;padding:7px 10px;font-weight:700}',
    '.rz-stage{padding:12px;text-align:center;background:radial-gradient(ellipse at 50% 42%,#dbeafe,#f5f3ff 48%,#fff 80%)}',
    '.rz-avatar{width:104px;height:104px;margin:0 auto 7px;position:relative;border-radius:50%;background:radial-gradient(circle at 32% 25%,#fff 0 3%,#c7d2fe 8%,#818cf8 30%,#4f46e5 58%,#312e81 82%);box-shadow:inset -14px -18px 30px #1e1b4b66,inset 10px 10px 25px #fff9,0 15px 38px #4f46e544;animation:rzfloat 4s ease-in-out infinite}',
    '.rz-avatar:before{content:"";position:absolute;inset:10px;border-radius:50%;border:1px solid #ffffff70;box-shadow:0 0 22px #fff8,inset 0 0 20px #fff4}',
    '.rz-face{position:absolute;inset:0;display:flex;justify-content:center;align-items:center;gap:19px}.rz-eye{width:9px;height:14px;border-radius:50%;background:#172554;box-shadow:0 0 0 4px #fff9}.rz-mouth{position:absolute;left:calc(50% - 9px);top:63px;width:18px;height:6px;border-radius:0 0 14px 14px;border-bottom:3px solid #172554}',
    '.rz-avatar.talking .rz-mouth{height:14px;width:13px;left:calc(50% - 6px);border:3px solid #172554;border-radius:50%;background:#312e81;animation:rztalk .18s infinite alternate}.rz-avatar.listening{animation:rzfloat 2s ease-in-out infinite,rzglow 1.1s ease-in-out infinite}',
    '.rz-state{font-size:12px;color:#475467;font-weight:650;min-height:18px}.rz-note{font-size:10px;color:#667085;margin-top:2px}',
    '.rz-log{padding:14px;overflow:auto;flex:1;min-height:120px;display:flex;flex-direction:column;gap:9px;background:#fff}.rz-msg{max-width:90%;padding:10px 12px;border-radius:13px;background:#f2f4f7;color:#344054;white-space:pre-wrap;overflow-wrap:anywhere}.rz-msg.user{align-self:flex-end;background:#dbeafe;color:#1e3a8a}.rz-msg.error{background:#fff1f2;color:#9f1239}',
    '.rz-form{padding:12px 14px;border-top:1px solid #e5e7eb;display:flex;gap:8px}.rz-input{min-width:0;flex:1;border:1px solid #d0d5dd;border-radius:11px;padding:11px 12px;font:inherit}.rz-send,.rz-mic{border:0;border-radius:11px;padding:0 14px;background:#1d4ed8;color:#fff;font-weight:750}.rz-send:disabled,.rz-mic:disabled{opacity:.55}.rz-mic{background:#111827;min-width:46px;font-size:17px}.rz-mic.listening{background:#b91c1c;animation:rzpulse 1s infinite}',
    '.rz-foot{padding:0 15px 12px;color:#667085;font-size:10px}.rz-new{margin:0 14px 10px;align-self:flex-start;border:1px solid #e5e7eb;background:#fff;border-radius:9px;padding:6px 9px;color:#475467;font-size:11px}',
    '@keyframes rzfloat{0%,100%{transform:translateY(0) rotateY(-7deg)}50%{transform:translateY(-6px) rotateY(7deg)}}@keyframes rzglow{50%{box-shadow:0 0 0 12px #818cf833,0 15px 38px #4f46e544}}@keyframes rztalk{from{transform:scaleY(.7)}to{transform:scaleY(1.2)}}@keyframes rzpulse{50%{box-shadow:0 0 0 7px #ef444433}}',
    '@media(max-width:560px){.rz-fab{right:13px;bottom:13px}.rz-overlay{padding:0}.rz-panel{height:100dvh;max-height:100dvh;border-radius:0}.rz-log{max-height:none}.rz-head{padding:12px}}'
  ].join('');
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  const root = document.createElement('div');
  root.innerHTML = '<button class="rz-fab" type="button">✦ Renzera AI Assistant</button>' +
    '<div class="rz-overlay" role="dialog" aria-modal="true" aria-label="Renzera AI Assistant"><section class="rz-panel">' +
    '<header class="rz-head"><div><strong>Renzera AI Assistant</strong><small>Full AI chat · Groq free tier</small></div><button class="rz-close" type="button">Close ✕</button></header>' +
    '<div class="rz-stage"><div class="rz-avatar"><div class="rz-face"><i class="rz-eye"></i><i class="rz-eye"></i></div><div class="rz-mouth"></div></div><div class="rz-state" aria-live="polite">Ready when you are</div><div class="rz-note">Ask questions, draft replies, or request CRM guidance.</div></div>' +
    '<div class="rz-log" aria-live="polite"><div class="rz-msg">Hi! I’m Renzera AI. I can help with VA work, customer service, sales calls, follow-ups, writing, and using your CRM. What can I help you with?</div></div>' +
    '<button class="rz-new" type="button">＋ New conversation</button>' +
    '<form class="rz-form"><input class="rz-input" maxlength="2000" placeholder="Message Renzera AI…" aria-label="Message"><button class="rz-mic" type="button" aria-label="Start voice input">🎙</button><button class="rz-send" type="submit">Send</button></form>' +
    '<div class="rz-foot">AI requests are sent securely through your private backend to Groq. Only chat messages and CRM totals (no customer names, phone numbers, emails, or notes) are shared. Voice input depends on browser support.</div></section></div>';
  document.body.appendChild(root);

  const fab=root.querySelector('.rz-fab'), overlay=root.querySelector('.rz-overlay'), close=root.querySelector('.rz-close');
  const form=root.querySelector('.rz-form'), input=root.querySelector('.rz-input'), mic=root.querySelector('.rz-mic'), send=root.querySelector('.rz-send');
  const log=root.querySelector('.rz-log'), state=root.querySelector('.rz-state'), avatar=root.querySelector('.rz-avatar');
  const newChat=root.querySelector('.rz-new');
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  let recognition=null, listening=false, busy=false;
  let history=[];

  function status(s){state.textContent=s;}
  function message(s,who='assistant'){const d=document.createElement('div');d.className='rz-msg'+(who==='user'?' user':who==='error'?' error':'');d.textContent=s;log.appendChild(d);log.scrollTop=log.scrollHeight;}
  function speak(s){
    if(!('speechSynthesis' in window))return;
    window.speechSynthesis.cancel();
    const u=new SpeechSynthesisUtterance(s);u.rate=1;u.pitch=1.02;
    const voices=window.speechSynthesis.getVoices();
    const preferred=voices.find(v=>/^en-PH$/i.test(v.lang))||voices.find(v=>/^en-/i.test(v.lang));
    if(preferred)u.voice=preferred;
    u.onstart=()=>{avatar.classList.add('talking');status('Speaking…');};
    u.onend=u.onerror=()=>{avatar.classList.remove('talking');status('Ready when you are');};
    window.speechSynthesis.speak(u);
  }
  function localNavigation(text){
    const q=text.toLowerCase();
    const rules=[
      [/call history|call logs|show calls|open calls/, 'history','Opening Call History.'],
      [/concerns|complaints|customer issues|open issues/, 'concerns','Opening Customer Concerns.'],
      [/before sales|prospects/, 'before','Opening Before Sales.'],
      [/after sales/, 'after','Opening After Sales.'],
      [/retargeting|retarget|follow.?ups/, 'retarget','Opening Retargeting.'],
      [/customers|customer directory|contacts|open customer/, 'customers','Opening Customers.']
    ];
    const found=rules.find(x=>x[0].test(q));
    if(!found)return false;
    document.querySelector('[data-view="'+found[1]+'"]')?.click();
    message(found[2]);
    return true;
  }
  async function ask(text){
    if(busy)return;
    busy=true;send.disabled=true;mic.disabled=true;status('Thinking…');
    const item={role:'user',content:text};
    history.push(item);
    history=history.slice(-10);
    const token=sessionStorage.getItem('rw_owner_token')||'';
    if(!token){message('Your CRM session has expired. Please sign in again.','error');busy=false;send.disabled=false;mic.disabled=false;return;}
    try{
      const summary=typeof window.RenzeraCRMContext==='function'?window.RenzeraCRMContext():{};
      const response=await fetch('https://portfolio-8d8g.onrender.com/api/assistant/chat',{
        method:'POST',
        headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},
        body:JSON.stringify({messages:history,crmSummary:summary})
      });
      const payload=await response.json().catch(()=>({}));
      if(response.status===401){throw new Error('Your CRM session expired. Sign in again, then reopen the assistant.');}
      if(!response.ok)throw new Error(payload.error||'AI request failed. Please try again.');
      const answer=String(payload.answer||'').trim();
      if(!answer)throw new Error('The AI returned an empty response.');
      history.push({role:'assistant',content:answer});history=history.slice(-10);
      message(answer);speak(answer);
    }catch(e){message(e.message||'Could not connect to the AI assistant.','error');status('Connection issue');}
    finally{busy=false;send.disabled=false;mic.disabled=false;if(!avatar.classList.contains('talking'))status('Ready when you are');}
  }
  function open(){overlay.classList.add('open');document.body.style.overflow='hidden';input.focus();}
  function stop(){if(recognition&&listening)recognition.stop();listening=false;mic.classList.remove('listening');avatar.classList.remove('listening');}
  function shut(){stop();overlay.classList.remove('open');document.body.style.overflow='';if('speechSynthesis'in window)window.speechSynthesis.cancel();avatar.classList.remove('talking');status('Ready when you are');}
  fab.addEventListener('click',open);close.addEventListener('click',shut);
  overlay.addEventListener('click',e=>{if(e.target===overlay)shut();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&overlay.classList.contains('open'))shut();});
  form.addEventListener('submit',e=>{e.preventDefault();const v=input.value.trim();if(!v||busy)return;message(v,'user');input.value='';localNavigation(v);ask(v);});
  newChat.addEventListener('click',()=>{history=[];log.innerHTML='';message('New conversation started. What would you like help with?');if('speechSynthesis'in window)window.speechSynthesis.cancel();status('Ready when you are');});
  mic.addEventListener('click',()=>{
    if(!SR){status('Voice input is unavailable in this browser.');message('Voice recognition is not supported here. Please type your message, or try a supported browser on your computer.','error');return;}
    if(listening){stop();status('Microphone stopped');return;}
    recognition=new SR();recognition.lang='en-PH';recognition.interimResults=false;recognition.maxAlternatives=1;
    recognition.onstart=()=>{listening=true;mic.classList.add('listening');avatar.classList.add('listening');status('Listening… speak now');};
    recognition.onresult=e=>{const t=e.results&&e.results[0]&&e.results[0][0]?e.results[0][0].transcript:'';if(t){message(t,'user');localNavigation(t);ask(t);}};
    recognition.onerror=e=>status(e.error==='not-allowed'?'Microphone permission denied':'Voice input error: '+e.error);
    recognition.onend=()=>{listening=false;mic.classList.remove('listening');avatar.classList.remove('listening');if(!avatar.classList.contains('talking'))status('Ready when you are');};
    try{recognition.start();}catch(e){status('Could not start microphone. Try again.');}
  });
  function update(){const ok=!app.classList.contains('hidden');fab.style.display=ok?'flex':'none';if(!ok&&overlay.classList.contains('open'))shut();}
  new MutationObserver(update).observe(app,{attributes:true,attributeFilter:['class']});update();
})();
