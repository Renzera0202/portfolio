# Renzera CRM + ChatdollKit

## Status

- The CRM currently has a login-gated launcher for the upstream public WebGL demo.
- This folder contains the source bridge and setup notes for a future private Unity WebGL build.
- No private Unity WebGL build is committed yet. The public demo remains the fallback until a real build is produced and tested.

## Pinned upstream version

Use ChatdollKit v0.8.16 (the current upstream release checked for this integration). Import the Unity package from the official repository/release; do not copy the SDK's C# files into the website.

## Unity project setup

Use a Unity 3D Built-in Render Pipeline project. Do not choose URP or HDRP: the upstream setup warns that UniVRM does not support Scriptable Render Pipeline.

Import dependencies before ChatdollKit:
- Unity Burst via Package Manager.
- UniTask 2.5.4 (upstream tested version).
- uLipSync 3.1.0 (upstream tested version).
- UniVRM 0.127.2.
- JSON.NET package `com.unity.nuget.newtonsoft-json` if not already present.
- ChatdollKit v0.8.16 Unity package and VRM extension.

Add the `AIAvatarVRM` prefab, a properly licensed VRM avatar, `DialogPriorityManager`, `ModelRequestBroker`, and `JavaScriptMessageHandler` to the AIAvatar GameObject. Use the supplied `RenzeraWebGLBridge.cs` on the same GameObject. Configure an LLM and speech-to-text/text-to-speech provider in the Unity Inspector. Provider API keys must be entered only into Unity/server-side configuration and must never be committed or embedded in public client code.

## WebGL-specific requirements

- Use ChatdollKit's WebGL-compatible microphone implementation (`ChatdollMicrophone`).
- Set microphone sample rate to 44100.
- Use WAV audio for speech synthesis; compressed MP3 playback is not supported in WebGL.
- Use uLipSync rather than OVRLipSync.
- Use UniTask; the upstream warns standard async/await can stall in WebGL.
- Configure CORS for any API endpoint called by the build.
- If using AIAvatarKitStreamSpeechListener, add NativeWebSocket via `https://github.com/endel/NativeWebSocket.git#upm`; Unity's built-in `System.Net.WebSockets` is not supported in WebGL.

## Parent page bridge

`renzera-crm-bridge.js` is a small same-origin bridge. It only sends user-entered text prompts to the Unity iframe using the official `SendMessageToChatdollKit` JavaScript hook. It refuses cross-origin frames and does not pass CRM records, owner tokens, API keys, or other secrets.

Before enabling it, publish the Unity WebGL build at `/chatdollkit/Build/` on the same origin as `crm.html`, add `id="chatdoll-frame"` to the iframe, and load this bridge script from the CRM page. Do not switch the current iframe to this path until the build files exist and microphone/voice tests pass.

## Device and resource note

Unity WebGL builds are large and upstream notes that builds take several minutes even on capable machines. Build and test on a computer that meets the current Unity Editor requirements; an older 4 GB RAM MacBook is not a suitable build machine. The CRM website can still host and serve the finished WebGL build.

## Security boundary

The avatar is not allowed to execute CRM actions in this starter integration. Do not expose customer lists, call records, the owner session token, Google Drive contents, or provider credentials to the iframe. Any future CRM tool actions must go through authenticated server endpoints with explicit confirmation and per-action authorization.

## Official references

- ChatdollKit source and setup: https://github.com/uezo/ChatdollKit
- Releases: https://github.com/uezo/ChatdollKit/releases
- Live public demo: https://unagiken.blob.core.windows.net/chatdollkit/ChatdollKitDemoWebGL/index.html