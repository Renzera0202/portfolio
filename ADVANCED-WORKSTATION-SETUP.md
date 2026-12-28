# Renzera Workstation — Advanced Client & Finance Features

This release adds advanced workflows to the existing HTML/JavaScript + Express + Google Drive JSON application. Existing modules and data storage remain in place.

## Contact details
- Email: robert.corpuzpup@gmail.com
- Viber / phone: 09922880302 (international format: +639922880302)
- Public discovery-call links open Gmail compose. Cal.com is not used.

## Data structures

### Client profile
```json
{
  "id": "uuid",
  "name": "Client name",
  "email": "client@example.com",
  "phone": "",
  "status": "Active",
  "profile": {
    "timezone": "America/New_York",
    "currency": "USD",
    "accessDirectory": [
      {
        "id": "uuid",
        "toolName": "Notion",
        "loginUrl": "https://www.notion.so/login",
        "assignedEmail": "team@example.com",
        "username": "",
        "role": "Editor",
        "twoFAOwner": "Client",
        "vaultLink": "https://vault.example.com/item",
        "billingDate": "2027-01-15",
        "revoked": false
      }
    ]
  },
  "portal": {
    "email": "client@example.com",
    "passwordHash": "$2b$12$...",
    "mustChangePassword": true,
    "slug": "random-client-slug",
    "inviteTokenHash": "sha256-hex",
    "inviteExpiresAt": "ISO-8601"
  }
}
```

Portal passwords use bcryptjs cost 12. Existing scrypt hashes remain supported for backward compatibility. Raw invitation tokens are only returned once; only SHA-256 token hashes are stored. Client access-directory fields are metadata only and reject credential-like values. Use Bitwarden/1Password vault links for credentials.

### Contract / proposal
```json
{
  "id": "uuid",
  "clientId": "uuid",
  "clientName": "Client name",
  "title": "Service Agreement",
  "type": "Contract",
  "status": "Draft",
  "body": "Agreement text",
  "currency": "USD",
  "amount": 0,
  "locked": false,
  "signature": null
}
```

After signing, `signature` contains signer name, Base64 PNG, UTC timestamp, IP address and user agent. The record is locked server-side. The server preserves locked contracts/proposals during normal Workstation data saves. Signing links expire after 14 days and are single-use.

### Portal token
```json
{
  "id": "uuid",
  "contractId": "uuid",
  "documentType": "contract",
  "tokenHash": "sha256-hex",
  "createdAt": "ISO-8601",
  "expiresAt": "ISO-8601",
  "revoked": false
}
```

### Multi-currency invoice
```json
{
  "id": "uuid",
  "clientId": "uuid",
  "currency": "USD",
  "amount": 100,
  "exchangeRate": 56.8,
  "amountPHP": 5680,
  "exchangeRateAtPayment": 57.1,
  "amountPHPAtPayment": 5710,
  "status": "Paid",
  "paidAt": "ISO-8601",
  "paymentLinks": {
    "wise": "https://...",
    "paypal": "https://...",
    "localBank": "Bank / QR instructions"
  }
}
```

Supported currencies: PHP, USD, AUD, GBP and EUR. Rates are fetched from the free open.er-api.com endpoint and cached in memory for up to 24 hours; if the rate service is unavailable, enter a manual PHP conversion rate. A payment-date rate is confirmed when marking a foreign-currency invoice paid.

## Backend routes

| Route | Access | Purpose |
|---|---|---|
| `POST /api/leads/:id/onboard` | Owner JWT | Convert Won/accepted lead to client, contract, invoice, hashed portal access and welcome email draft |
| `POST /api/public/client-invite/:token` | One-time invite token | Client sets their own portal password |
| `POST /api/workstation/contracts/:id/signing-link` | Owner JWT | Create one-time signing URL for a contract or proposal |
| `GET /api/public/sign/:token` | Signing token | Review document |
| `POST /api/public/sign/:token` | Signing token | Save signature and lock document |
| `GET /api/workstation/reports/weekly` | Owner JWT | Aggregate client hours, completed tasks, meeting decisions and next actions |
| `GET /api/workstation/finance/rates` | Owner JWT | Fetch/cache FX rates |
| `PUT /api/workstation/clients/:id/access-directory` | Owner JWT | Validate and save access metadata |
| `POST /api/workstation/email/send` | Owner JWT | Send email through configured Resend account, log it and create a 3-day follow-up task |

## Render environment setup

The following values remain server-side. Never put them in frontend JavaScript or commit actual secrets.

Existing required settings remain unchanged:
- `OWNER_PASSWORD`
- `JWT_SECRET`
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `GOOGLE_OAUTH_REDIRECT_URI`
- `GOOGLE_ALLOWED_EMAIL`
- `GOOGLE_REFRESH_TOKEN`

Optional direct sending via Resend:
- `RESEND_API_KEY` — API key from your Resend account.
- `RESEND_FROM_EMAIL` — sender identity verified in Resend, for example `Renzera Workstation <hello@renzeracorpuz.site>`.

To enable sending:
1. Verify `renzeracorpuz.site` as a sending domain in Resend and add the DNS records Resend provides in GoDaddy.
2. Create a Resend API key.
3. Add both variables under Render → portfolio service → Environment.
4. Redeploy the Render service.
5. Test with your own email first.

If Resend is not configured, the Workstation keeps email drafts and offers the browser's email compose link. Direct public contact links open Gmail compose.

## Rollout notes and safeguards
- Google Drive JSON remains the source of truth; no Supabase or paid database was added.
- Signature PNG payloads are limited to 128 KB to protect the existing 500 KB Workstation JSON limit.
- The signed PDF is generated in the client's browser with the free pdf-lib browser build and embeds the saved PNG signature.
- Weekly report PDF export uses the browser print dialog (choose Save as PDF).
- The PH 8% set-aside widget is an estimate based on annual paid gross receipts above PHP 250,000, less recorded expenses for the net estimate. It does not determine eligibility or replace BIR/tax-professional advice.
- Email delivery is optional until Resend environment variables and a verified sender are configured.
- The Render service must successfully deploy the backend changes before API features are available. GitHub Actions validates JavaScript syntax and runs the existing backend tests.
