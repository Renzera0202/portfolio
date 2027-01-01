# Renzera lightweight CRM voice assistant

This browser-native assistant is designed for low-resource computers, including 4 GB RAM systems. It requires no Unity Editor, WebGL build, third-party 3D library, API key, or backend changes.

## Features
- Animated CSS 3D-style avatar.
- Browser speech output through SpeechSynthesis.
- Optional microphone input through Web Speech Recognition where supported.
- Local navigation commands for Customers, Before Sales, After Sales, Retargeting, Concerns, and Call History.
- Typed chat fallback.
- Launcher appears only while the existing owner-authenticated CRM app is visible.

## Limitations
- This is not the ChatdollKit SDK or a generative AI model. It uses local intent matching and predefined help responses.
- Speech recognition support varies by browser and operating system. Use a current Chrome or Edge browser and grant microphone permission where available. If unsupported, type messages.
- It does not read CRM records, call records, owner tokens, API keys, or Google Drive data.
- It does not make calls or create, edit, or delete CRM records.

`crm.html` loads `renzera-lightweight-assistant.js` after the existing CRM code. The CRM API, authentication, storage schema, and call workflow are unchanged.

The former public ChatdollKit demo launcher is hidden by this script. The original ChatdollKit Unity integration notes and bridge remain available if a capable build machine is available later.