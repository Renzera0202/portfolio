# Renzera CRM Full AI Assistant (Groq free tier)

## What this adds
- Replaces the previous scripted-only chat replies with a real AI chat endpoint.
- Uses Groq `openai/gpt-oss-20b` through Groq's OpenAI-compatible Chat Completions API.
- Keeps the animated CSS avatar, typed chat, optional browser speech recognition, and browser speech synthesis.
- Supports local CRM tab navigation for Customers, Before Sales, After Sales, Retargeting, Concerns, and Call History.
- Adds an authenticated backend route: `POST /api/assistant/chat`.

## Required Render environment variable
Add `GROQ_API_KEY` to the existing Render backend service (the `portfolio` service). Create a free Groq account at https://console.groq.com/ and create an API key. Paste the key directly into Render's Environment settings; never commit it to GitHub or put it in browser JavaScript. Redeploy the existing backend after saving the variable.

The integration does not configure a payment method or upgrade the Groq account. Keep the account on the Free plan. Groq's published base Free limits for `openai/gpt-oss-20b` are 10 requests/minute, 100 requests/day, 8,000 tokens/minute, and 200,000 tokens/day; exact account limits can vary and are shown in the Groq console. A 429 response is handled with a friendly rate-limit message.

## Privacy and security
- The route uses the existing owner JWT authentication and API rate limiter.
- The Groq key stays on the Render backend.
- Chat messages are sent to Groq to generate responses. Do not type confidential customer information, passwords, access tokens, or payment details into the assistant.
- The CRM sends only aggregate counts (customer total, calls, concerns, and stage totals) as optional context. It does not send customer names, phone numbers, email addresses, notes, call history details, owner tokens, or Google Drive contents.
- Chat history is held in browser memory only and is not saved to Google Drive.
- The assistant is conversational and can navigate CRM tabs. It does not create/edit/delete CRM records, place calls, send emails, or take actions on the user's behalf.

## Voice behavior
- Speech output uses the browser's SpeechSynthesis.
- Microphone input uses browser Web Speech Recognition when supported. Support varies by browser/OS and recognition may be handled by the browser's speech service. Typed chat remains available.
- This version does not use Groq Whisper or upload audio files.

## Files
- `backend/ai-assistant.js`: authenticated Groq API route.
- `backend/server.js`: registers the route.
- `crm.html`: exposes aggregate-only CRM context.
- `chatdollkit/renzera-lightweight-assistant.js`: AI chat UI and voice behavior.
