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
    '.rz-panel{width:min(560px,100%);max-height:min(780px,94dvh);overflow:hidden;background:#fff;border:1px solid #e5e7eb;border-radius:22px;box-shadow:0 30px 90px #0005;display:flex;flex-direction:column;color:#111827;font:14px/1.5 Inter,system-ui,sans-serif}',
    '.rz-head{display:flex;align-items:center;justify-content:space-between;padding:14px 17px;border-bottom:1px solid #e5e7eb}.rz-head small{display:block;color:#667085;font-size:11px}.rz-close{border:1px solid #e5e7eb;border-radius:9px;background:#fff;padding:7px 10px;font-weight:700}',
    '.rz-stage{padding:18px;text-align:center;background:radial-gradient(ellipse at 50% 42%,#dbeafe,#f5f3ff 48%,#fff 80%)}',
    '.rz-avatar{width:150px;height:150px;margin:0 auto 10px;position:relative;border-radius:50%;background:radial-gradient(circle at 32% 25%,#fff 0 3%,#c7d2fe 8%,#818cf8 30%,#4f46e5 58%,#312e81 82%);box-shadow:inset -14px -18px 30px #1e1b4b66,inset 10px 10px 25px #fff9,0 15px 38px #4f46e544;animation:rzfloat 4s ease-in-out infinite}',
    '.rz-avatar:before{content:"";position:absolute;inset:13px;border-radius:50%;border:1px solid #ffffff70;box-shadow:0 0 22px #fff8,inset 0 0 20px #fff4}',
    '.rz-face{position:absolute;inset:0;display:flex;justify-content:center;align-items:center;gap:23px}.rz-eye{width:11px;height:17px;border-radius:50%;background:#172554;box-shadow:0 0 0 4px #fff9}.rz-mouth{position:absolute;left:calc(50% - 11px);top:91px;width:22px;height:7px;border-radius:0 0 14px 14px;border-bottom:3px solid #172554}',
    '.rz-avatar.talking .rz-mouth{height:17px;width:15px;left:calc(50% - 7px);border:3px solid #172554;border-radius:50%;background:#312e81;animation:rztalk .18s infinite alternate}.rz-avatar.listening{animation:rzfloat 2s ease-in-out infinite,rzglow 1.1s ease-in-out infinite}',
    '.rz-state{font-size:12px;color:#475467;font-weight:650;min-height:20px}.rz-note{font-size:11px;color:#667085;margin-top:3px}',
    '.rz-log{padding:13px 15px;overflow:auto;min-height:120px;max-height:230px;display:flex;flex-direction:column;gap:9px}.rz-msg{max-width:88%;padding:9px 12px;border-radius:13px;background:#f2f4f7;color:#344054;white-space:pre-wrap;overflow-wrap:anywhere}.rz-msg.user{align-self:flex-end;background:#dbeafe;color:#1e3a8a}',
    '.rz-form{padding:12px 14px;border-top:1px solid #e5e7eb;display:flex;gap:8px}.rz-input{min-width:0;flex:1;border:1px solid #d0d5dd;border-radius:11px;padding:11px 12px;font:inherit}.rz-send,.rz-mic{border:0;border-radius:11px;padding:0 14px;background:#1d4ed8;color:#fff;font-weight:750}.rz-mic{background:#111827;min-width:46px;font-size:17px}.rz-mic.listening{background:#b91c1c;animation:rzpulse 1s infinite}',
    '.rz-foot{padding:0 15px 13px;color:#667085;font-size:10px}@keyframes rzfloat{0%,100%{transform:translateY(0) rotateY(-7deg)}50%{transform:translateY(-7px) rotateY(7deg)}}@keyframes rzglow{50%{box-shadow:0 0 0 12px #818cf833,0 15px 38px #4f46e544}}@keyframes rztalk{from{transform:scaleY(.7)}to{transform:scaleY(1.2)}}@keyframes rzpulse{50%{box-shadow:0 0 0 7px #ef444433}}',
    '@media(max-width:560px){.rz-fab{right:13px;bottom:13px}.rz-overlay{padding:0}.rz-panel{height:100dvh;max-height:100dvh;border-radius:0}.rz-log{max-height:none;flex:1}}'
  ].join('');
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  const root = document.createElement('div');
  root.innerHTML = '<button class="rz-fab" type="button">✦ Renzera Voice Assistant</button>' +
    '<div class="rz-overlay" role="dialog" aria-modal="true" aria-label="Renzera Voice Assistant"><section class="rz-panel">' +
    '<header class="rz-head"><div><strong>Renzera Voice Assistant</strong><small>Lightweight browser assistant · no API key</small></div><button class="rz-close" type="button">Close ✕</button></header>' +
    '<div class="rz-stage"><div class="rz-avatar"><div class="rz-face"><i class="rz-eye"></i><i class="rz-eye"></i></div><div class="rz-mouth"></div></div><div class="rz-state" aria-live="polite">Ready when you are</div><div class="rz-note">Tap the microphone or type a message below.</div></div>' +
    '<div class="rz-log" aria-live="polite"><div class="rz-msg">Hi! I can help you navigate your CRM. Try “open call history” or ask “what can you do?”</div></div>' +
    '<form class="rz-form"><input class="rz-input" maxlength="300" placeholder="Type a message…" aria-label="Message"><button class="rz-mic" type="button" aria-label="Start voice input">🎙</button><button class="rz-send" type="submit">Send</button></form>' +
    '<div class="rz-foot">Privacy: speech is processed by your browser. This assistant does not read customer records or send CRM data to an AI service. Voice input depends on browser support and permission.</div></section></div>';
  document.body.appendChild(root);

  const fab=root.querySelector('.rz-fab'), overlay=root.querySelector('.rz-overlay'), close=root.querySelector('.rz-close');
  const form=root.querySelector('.rz-form'), input=root.querySelector('.rz-input'), mic=root.querySelector('.rz-mic');
  const log=root.querySelector('.rz-log'), state=root.querySelector('.rz-state'), avatar=root.querySelector('.rz-avatar');
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  let recognition=null, listening=false;

  function status(s){state.textContent=s;}
  function message(s,who){const d=document.createElement('div');d.className='rz-msg'+(who==='user'?' user':'');d.textContent=s;log.appendChild(d);log.scrollTop=log.scrollHeight;}
  function speak(s){
    if(!('speechSynthesis' in window))return;
    window.speechSynthesis.cancel();
    const u=new SpeechSynthesisUtterance(s);u.rate=1;u.pitch=1.03;
    u.onstart=()=>{avatar.classList.add('talking');status('Speaking…');};
    u.onend=u.onerror=()=>{avatar.classList.remove('talking');status('Ready when you are');};
    window.speechSynthesis.speak(u);
  }
  function respond(raw){
    const q=raw.toLowerCase();let a='I can help you move around the CRM. Try “open customers”, “open call history”, “open concerns”, or ask me what I can do.';
    if(/hello|hi|hey|good morning|good afternoon|good evening/.test(q))a='Hello! I am your Renzera CRM assistant. What would you like to open?';
    else if(/what can you do|help|commands|how can you help/.test(q))a='I can open Customers, Before Sales, After Sales, Retargeting, Concerns, and Call History. I can also explain how to use the CRM. I do not access customer data or place calls for you.';
    else if(/call history|calls|call logs/.test(q)){document.querySelector('[data-view="history"]')?.click();a='Opening Call History.';}
    else if(/concern|complaint|issue|support/.test(q)){document.querySelector('[data-view="concerns"]')?.click();a='Opening Customer Concerns.';}
    else if(/before sales|prospect/.test(q)){document.querySelector('[data-view="before"]')?.click();a='Opening Before Sales.';}
    else if(/after sales|existing customer/.test(q)){document.querySelector('[data-view="after"]')?.click();a='Opening After Sales.';}
    else if(/retarget|follow.?up/.test(q)){document.querySelector('[data-view="retarget"]')?.click();a='Opening Retargeting.';}
    else if(/customer|directory|contacts|open crm/.test(q)){document.querySelector('[data-view="customers"]')?.click();a='Opening the Customer Directory.';}
    else if(/thank you|thanks/.test(q))a='You are welcome! Let me know if you need help navigating your CRM.';
    else if(/who are you|your name/.test(q))a='I am the Renzera Voice Assistant, a lightweight helper built into your CRM.';
    message(a,'assistant');speak(a);
  }
  function open(){overlay.classList.add('open');document.body.style.overflow='hidden';input.focus();}
  function stop(){if(recognition&&listening)recognition.stop();listening=false;mic.classList.remove('listening');avatar.classList.remove('listening');}
  function shut(){stop();overlay.classList.remove('open');document.body.style.overflow='';if('speechSynthesis'in window)window.speechSynthesis.cancel();avatar.classList.remove('talking');status('Ready when you are');}
  fab.addEventListener('click',open);close.addEventListener('click',shut);
  overlay.addEventListener('click',e=>{if(e.target===overlay)shut();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&overlay.classList.contains('open'))shut();});
  form.addEventListener('submit',e=>{e.preventDefault();const v=input.value.trim();if(!v)return;message(v,'user');input.value='';respond(v);});
  mic.addEventListener('click',()=>{
    if(!SR){status('Voice input is not supported here. Please type instead.');message('Voice recognition is unavailable in this browser. Try current Chrome or Edge on your computer, or type your message.','assistant');return;}
    if(listening){stop();status('Microphone stopped');return;}
    recognition=new SR();recognition.lang='en-PH';recognition.interimResults=false;recognition.maxAlternatives=1;
    recognition.onstart=()=>{listening=true;mic.classList.add('listening');avatar.classList.add('listening');status('Listening… speak now');};
    recognition.onresult=e=>{const t=e.results&&e.results[0]&&e.results[0][0]?e.results[0][0].transcript:'';if(t){message(t,'user');respond(t);}};
    recognition.onerror=e=>status(e.error==='not-allowed'?'Microphone permission denied':'Voice input error: '+e.error);
    recognition.onend=()=>{listening=false;mic.classList.remove('listening');avatar.classList.remove('listening');if(!avatar.classList.contains('talking'))status('Ready when you are');};
    try{recognition.start();}catch(e){status('Could not start microphone. Try again.');}
  });
  function update(){const ok=!app.classList.contains('hidden');fab.style.display=ok?'flex':'none';if(!ok&&overlay.classList.contains('open'))shut();}
  new MutationObserver(update).observe(app,{attributes:true,attributeFilter:['class']});update();
})();