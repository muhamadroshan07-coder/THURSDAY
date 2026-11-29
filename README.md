# THURSDAY — Personal Intelligence

THURSDAY is a personal AI assistant with a GitHub Pages interface, Supabase cloud services, a private AI gateway and a local Python development runtime.

## Website

https://muhamadroshan07-coder.github.io/THURSDAY/

The website is a static GitHub Pages app. It uses Supabase Auth for a private anonymous workspace, Supabase Postgres for calendar storage, and a JWT-protected Supabase Edge Function for hosted AI chat. Provider API keys are stored as Edge Function secrets and are never placed in public browser JavaScript.

## Dedicated cloud project

THURSDAY uses its own Supabase project:

- Project ref: `uvggaaxpqispqfcwukmr`
- Project URL: `https://uvggaaxpqispqfcwukmr.supabase.co`

Do not point THURSDAY at the FORECASTRA Supabase project.

### Supabase Authentication

Enable anonymous sign-ins in the THURSDAY Supabase dashboard:

1. Open [THURSDAY Authentication Providers](https://supabase.com/dashboard/project/uvggaaxpqispqfcwukmr/auth/providers).
2. Find the Anonymous sign-in option and enable it.
3. Save the setting.

The website then creates a Supabase anonymous session. No email registration screen is required. The workspace and calendar are protected by the existing row-level security policies.

### GitHub Actions secrets

The Pages deployment uses these repository secrets:

- `SUPABASE_URL` — must be `https://uvggaaxpqispqfcwukmr.supabase.co`
- `SUPABASE_PUBLISHABLE_KEY` — the THURSDAY project's publishable key

The AI gateway deployment workflow additionally needs:

- `SUPABASE_ACCESS_TOKEN` — a scoped Supabase personal access token

The AI provider keys already expected in GitHub Actions are:

- `GROQ_API_KEY`
- `NVIDIA_API_KEY`
- `OPENROUTER_API_KEY`

Never put provider keys, Supabase access tokens, service-role keys or other private credentials in browser JavaScript or committed files.

### Deploy the AI gateway

1. Create a scoped Supabase personal access token at [Supabase Account Tokens](https://supabase.com/dashboard/account/tokens). Scope it to the THURSDAY project only and grant Edge Functions read/write and Edge Function Secrets read/write permissions.
2. Add it to [THURSDAY GitHub Actions secrets](https://github.com/muhamadroshan07-coder/THURSDAY/settings/secrets/actions) under the exact name `SUPABASE_ACCESS_TOKEN`.
3. Open [THURSDAY GitHub Actions](https://github.com/muhamadroshan07-coder/THURSDAY/actions).
4. Select **Deploy THURSDAY AI gateway** and choose **Run workflow**.

The workflow securely transfers the provider keys from GitHub Actions into the THURSDAY Supabase Edge Function Secrets, then deploys `thursday-ai` with JWT verification enabled. It does not print key values in its logs.

### Cloud calendar

The calendar uses the existing `calendar_events` table directly through Supabase Data API. Each record is owned by the current Supabase user and is protected by row-level security. Local browser storage remains an offline fallback.

Browser reminders work while THURSDAY is open and browser notifications are permitted; they are not a guaranteed background notification service.

## Voice

Browser voice uses the browser's speech recognition and speech synthesis APIs. Start a voice session and allow microphone access. Hosted AI responses use the same Supabase AI gateway. Ollama remains a local-only option and is not available to the hosted site without a private Mac bridge.

## Local Python development

The Python FastAPI backend remains available for local development on your Mac:

1. Run `./setup.sh`.
2. Keep provider credentials in `backend/.env`.
3. Run `./run.sh`.
4. Open http://127.0.0.1:8000.

GitHub Pages does not run the Python server. The hosted website uses the Supabase Edge Function instead.

## Security notes

- Use a project-scoped Supabase access token for deployment.
- Use a Supabase publishable key in the browser, never a service-role or secret key.
- Rotate credentials if they may have been exposed.
- The old private voice-access-code feature has been removed and is not required by the current hosted voice flow.


## Secure THURSDAY access (passkeys)

The first page now opens with an identity gate. THURSDAY uses a **WebAuthn passkey** for the unlock step instead of matching a face from the webcam. The operating system may use Face ID, Touch ID, a fingerprint, a device PIN, or a hardware security key. The biometric template and private credential stay with the device/authenticator; the website receives only the signed WebAuthn result.

### One-time Supabase configuration

Open [THURSDAY Authentication settings](https://supabase.com/dashboard/project/uvggaaxpqispqfcwukmr/auth/providers) and:

1. Enable **Anonymous sign-ins** (needed to preserve the current anonymous workspace while it is being upgraded).
2. Enable **Manual identity linking**.
3. Make sure email confirmation is enabled and email delivery works.
4. Add this exact GitHub Pages URL to the allowed redirect URLs: `https://muhamadroshan07-coder.github.io/THURSDAY/`.

Then open [Authentication → Passkeys](https://supabase.com/dashboard/project/uvggaaxpqispqfcwukmr/auth/passkeys), enable passkey authentication, and configure:

- Relying Party display name: `THURSDAY`
- Relying Party ID: `muhamadroshan07-coder.github.io`
- Relying Party origins: `https://muhamadroshan07-coder.github.io`

Keep the RP ID stable after enrolling devices. Changing it invalidates previously registered passkeys.

### First-time setup

1. Open the THURSDAY website and enter a display name and email address.
2. Verify the email using the message Supabase sends. Return to the same THURSDAY browser tab/device.
3. Select **Register this device** and complete the system passkey prompt.
4. THURSDAY will show **Access granted — Welcome home, [display name]**. Future visits require the passkey.

### Another family member

Choose **Set up another family member** and let that person enter their own display name and email, verify their own email, and register their own passkey. Your father should complete this himself and consent to using his account/device. A separate Supabase account gives each person a distinct identity; THURSDAY does not identify people by webcam.

**Recovery:** If a device is lost, use another device where the passkey is synced, or the account's normal Supabase recovery process and enrol a replacement passkey. Do not share passkeys or email verification links.
