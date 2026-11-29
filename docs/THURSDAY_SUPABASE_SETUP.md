# THURSDAY Supabase + voice setup

THURSDAY uses a dedicated Supabase project. **Do not point it at FORECASTRA's project.** The workspace table is protected by owner-based Row Level Security (RLS).

## GitHub repository secrets

Open the THURSDAY repository → Settings → Secrets and variables → Actions → New repository secret.

Add these values after creating a separate THURSDAY Supabase project:

| Secret | What it is |
|---|---|
| `SUPABASE_ACCESS_TOKEN` | Supabase personal access token used by the deployment workflow |
| `SUPABASE_PROJECT_REF` | Project reference for the THURSDAY project |
| `SUPABASE_DB_PASSWORD` | Database password for that project |
| `SUPABASE_URL` | Project API URL, e.g. `https://<project-ref>.supabase.co` |
| `SUPABASE_PUBLISHABLE_KEY` | Public publishable key (safe for browser use with RLS) |
| `OPENAI_API_KEY` | OpenAI API key for realtime voice; stored only in Supabase Function secrets by the workflow |
| `THURSDAY_VOICE_ACCESS_CODE` | A private access phrase, at least 8 characters; enter it in THURSDAY's voice-code field when starting voice |

Never add a Supabase service-role/secret key to GitHub Pages, `config.js`, or any browser code. The publishable key is designed for browser clients; RLS protects user data.

## Deploy

1. In the new THURSDAY Supabase project, enable **Anonymous Sign-Ins** in Authentication settings.
2. Add the repository secrets above.
3. In GitHub → Actions, run **Configure THURSDAY Supabase backend** manually.
4. The workflow applies the workspace migration, stores the OpenAI key and private voice code as Supabase Edge Function secrets, and deploys `thursday-voice`.
5. Push any commit to `main` or run **Deploy THURSDAY website** manually. The Pages workflow writes the public Supabase URL and publishable key into the generated `static/config.js`.

## Voice and cost

Live voice uses the OpenAI Realtime API. It is an API service and may incur usage charges; set a usage budget/limit in the OpenAI platform before testing. The temporary browser session token expires, and the long-lived OpenAI key never enters the webpage. The access code is checked by the Edge Function and should not be committed or placed in public source.

The requested polished British-English delivery is an original voice style, not a copy of a film character or actor. Browser microphone permission is required.

## Text AI

Text chat continues to use the existing Render backend and Groq/OpenRouter/NVIDIA provider setup. Those provider keys must be configured in the Render service environment, not copied into the static website. GitHub Actions secrets do not automatically become Render runtime environment variables.
