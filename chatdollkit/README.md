# ChatdollKit integration for Renzera CRM

## Current state

The CRM includes a 3D Voice Assistant launcher that opens the official ChatdollKit WebGL demo in a modal. The preview is intentionally isolated: it does not receive CRM customer records, call history, owner tokens, or Google Drive data.

Official project: https://github.com/uezo/ChatdollKit
Official live WebGL demo: https://unagiken.blob.core.windows.net/chatdollkit/ChatdollKitDemoWebGL/index.html

## Production integration still required

ChatdollKit is a Unity SDK, not a browser JavaScript package. The upstream setup requires a Unity project, a VRM avatar, dependencies (Burst, UniTask, uLipSync, UniVRM, and JSON.NET where needed), configured speech/LLM services, and a WebGL build. Do not copy Unity C# sources directly into the CRM website.

1. Install Unity Hub and a Unity Editor version compatible with the ChatdollKit release.
2. Create a 3D Built-in Render Pipeline project (do not use URP/HDRP; UniVRM does not support SRP).
3. Import the required dependencies and the official ChatdollKit unitypackage.
4. Add the AIAvatarVRM prefab, a licensed VRM model, speech listener/synthesizer, and an LLM service.
5. Configure microphone input for WebGL and use the WebGL-compatible audio/lip-sync components described in the upstream README.
6. Build for WebGL and publish the generated build assets under a dedicated path such as /chatdollkit/Build/.
7. Replace the demo iframe URL in crm.html with the deployed build URL. Keep the Unity build on the same trusted origin where possible.
8. Add a narrowly scoped JavaScript message bridge only after the Unity scene's JavaScriptMessageHandler contract is implemented and tested. Never pass owner tokens, API keys, or full customer records to the Unity iframe.

## Security and privacy

- Never put provider API keys in crm.html or any public WebGL build.
- Use a server-side proxy for any secret-bearing provider integration.
- Do not let voice commands trigger CRM mutations, calls, or customer exports until explicit confirmation and authorization checks are implemented.
- The preview iframe is third-party content. The browser may ask for microphone permission.
- The demo preview is not the user's private, customized assistant and may use its own configured services.

## Upstream references

- Setup and WebGL notes: https://github.com/uezo/ChatdollKit
- Latest release: https://github.com/uezo/ChatdollKit/releases