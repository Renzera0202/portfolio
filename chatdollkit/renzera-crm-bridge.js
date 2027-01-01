/* Renzera CRM -> ChatdollKit WebGL bridge.
 * Load only after the Unity build is deployed on the SAME origin as the CRM.
 * Never send CRM records, owner tokens, API keys, or other secrets through this bridge. */
(function (global) {
  'use strict';
  function getUnityFrame() {
    var frame = document.getElementById('chatdoll-frame');
    if (!frame || !frame.contentWindow) throw new Error('ChatdollKit frame is not ready.');
    var frameUrl = new URL(frame.src, global.location.href);
    if (frameUrl.origin !== global.location.origin) throw new Error('ChatdollKit must be hosted on the same origin as the CRM.');
    return frame;
  }
  function sendPrompt(text) {
    var prompt = String(text || '').trim();
    if (!prompt || prompt.length > 500) throw new Error('Enter a prompt between 1 and 500 characters.');
    var frame = getUnityFrame();
    var bridge = frame.contentWindow.SendMessageToChatdollKit;
    if (typeof bridge !== 'function') throw new Error('The Unity assistant is still loading or its JavaScript bridge is unavailable.');
    bridge(JSON.stringify({ Endpoint: 'dialog', Operation: 'start', Priority: 0, Text: prompt, Payloads: null }));
    return true;
  }
  global.RenzeraChatdollKit = Object.freeze({ sendPrompt: sendPrompt });
})(window);