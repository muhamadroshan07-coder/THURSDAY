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

The AI provider keys supported by the hosted gateway are:

- `GROQ_API_KEY`
- `NVIDIA_API_KEY`
- `OPENROUTER_API_KEY`
- `XAI_API_KEY`
- `ZAI_API_KEY` — Z.AI GLM API
- `COHERE_API_KEY` — Cohere Chat API v2

Add provider keys under **Settings → Secrets and variables → Actions → Repository secrets**. The deployment workflow copies any configured provider keys into Supabase Edge Function Secrets without printing their values.

Never put provider keys, Supabase access tokens, service-role keys or other private credentials in browser JavaScript or committed files.

### Deploy the AI gateway

1. Create a scoped Supabase personal access token at [Supabase Account Tokens](https://supabase.com/dashboard/account/tokens). Scope it to the THURSDAY project only and grant Edge Functions read/write and Edge Function Secrets read/write permissions.
2. Add it to [THURSDAY GitHub Actions secrets](https://github.com/muhamadroshan07-coder/THURSDAY/settings/secrets/actions) under the exact name `SUPABASE_ACCESS_TOKEN`.
3. Open [THURSDAY GitHub Actions](https://github.com/muhamadroshan07-coder/THURSDAY/actions).
4. Select **Deploy THURSDAY AI gateway** and choose **Run workflow**.

The workflow securely transfers the provider keys from GitHub Actions into the THURSDAY Supabase Edge Function Secrets, then deploys `thursday-ai` with JWT verification enabled. It does not print key values in its logs.

### Creator, study and chat history

The THURSDAY floating workspace includes a Creator workbench with interactive Three.js components and shapes, Study Mode lesson tracking, a mini calendar view, and a private chat-history panel. Creator projects and study lessons use the per-user `thursday_workspace` table. Chat history uses dedicated `thursday_chat_sessions` and `thursday_chat_messages` tables and is read through the password-verified Edge Function. Apply `supabase/migrations/20261204190000_thursday_chat_history.sql` to the dedicated THURSDAY project before enabling cloud history. The laptop view is an interactive 3D display, not a physical hologram projector.

### Canvas Studio

The floating workspace now includes a unified Canvas for editable documents, code, Mermaid diagrams and project briefs. Canvas can draft content through the existing THURSDAY AI gateway, polish/shorten/expand text, review or fix code, explain selected text, and create a safe educational 3D concept plan for the existing Creator. Drafts autosave locally; manual snapshots support version restore; files can be imported/exported; private cloud documents use the existing per-user `thursday_workspace` table under `canvas-doc:` keys. Cloud sync is user-triggered. Canvas does not execute code automatically: it can transfer code to Data Laboratory for a separate review/run step. AI quality depends on the provider and model configured for the user's THURSDAY session. Canvas also includes a dedicated 360° Viewer: load a local 2:1 equirectangular panorama and look around the full scene, or load a GLB model and orbit it in 3D with optional auto-rotation and full-screen viewing. This is a local-file viewer; it does not fetch Google Street View or create a panorama from an ordinary photograph.

## Cloud calendar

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



## THURSDAY local face welcome screen

The site opens to a webcam face-match screen. On first use, allow camera access and select **Register my face on this device**. THURSDAY saves a face descriptor (not a photograph) to this browser's IndexedDB. On later visits, the camera checks the live face against that locally saved descriptor and then opens the assistant with **Access granted — Welcome home, Boss**.

- Camera frames are processed in the browser and are not sent to Supabase or THURSDAY's AI gateway.
- The face descriptor stays in this browser profile. Clearing site data or using another browser/device means enrolling again.
- This is a convenience gate only, not Apple Face ID or strong authentication. A photograph/video may fool basic webcam matching. Do not use it to protect sensitive information or rely on it as a secure account login.
- A browser camera prompt may appear the first time. Camera access requires the HTTPS GitHub Pages site and the user's permission.
- Supabase continues to use the existing anonymous session for cloud features; no email address or passkey is requested by this face screen.

The THURSDAY website does not enrol or recognise any other family member in this version.


## Spotify account connection (optional)

THURSDAY connects to Spotify with Authorization Code with PKCE. The website never asks for a Spotify password or uses a client secret. The public Spotify Client ID is included in the static site configuration, as expected for a browser-based PKCE client. OAuth tokens stay in the current browser tab's session storage and can be cleared with **DISCONNECT**.

### One-time setup

1. Have a parent or guardian manage the Spotify Developer app and review Spotify's developer terms.
2. Create a Spotify Developer app with the Web API and register this exact redirect URI: `https://muhamadroshan07-coder.github.io/THURSDAY/`.
3. In GitHub, open **Settings → Secrets and variables → Actions → Variables** and create `SPOTIFY_CLIENT_ID` with the app's public Client ID. Do not add a Spotify client secret.
4. Ensure the Spotify account being connected is permitted in the app's user access settings.
5. After the Pages deployment finishes, reload THURSDAY, click **CONNECT SPOTIFY**, and approve playlist and playback permissions.
6. Select your default playlist in the Spotify Music selector. Then say “THURSDAY, play my playlist”.

Spotify's current Development Mode requires the app owner to have Premium and limits a new app to five users. Playback-control endpoints also require Premium on the playback account and an available Spotify device. These app-owner and user-access rules are controlled by Spotify. This is a private personal integration, not a public streaming service.

Disconnecting in THURSDAY clears the session from this browser tab. To revoke permission completely, also remove THURSDAY from the account's connected apps in Spotify.
