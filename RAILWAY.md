# HireIQ on Railway

Deploy the **repository root** as one service. The root [Dockerfile](Dockerfile) builds React and serves it with Flask and Socket.IO on Railway's assigned port. No Firebase setup, custom start command or separate UI deployment is needed.

1. In the app service settings, clear Root Directory (repository root, not `/BACKEND`). Use the root `Dockerfile`. Confirm the log shows Docker building the Node and Python stages. If the log says Railpack detected Python, check the service root and builder. The backend Python pin is a safeguard for backend-only builds. Leave the build and start overrides blank. Use one replica.
2. Attach a [Railway volume](https://docs.railway.com/volumes) to the app at `/data` before creating accounts. Leave `DATABASE_URL` and `MYSQL_URL` unset for SQLite. The app creates `/data/hireiq/hireiq.sqlite` and its tables automatically. Without a volume, replacing the container loses local data and generated signing keys. Existing MySQL data is not copied. Back up the volume and protect access to it.
3. Generate a public domain and set the [health check](https://docs.railway.com/deployments/healthchecks) to `/api/health`. Keep one replica because live job scan rooms use process-local state.
4. Deploy and verify that `/api/health` returns JSON and that refreshing `/dashboard` loads React. Test signup, a resume upload, a job scan and an interview with microphone and camera permission.

| Variable | Value |
| --- | --- |
| DATABASE_URL or MYSQL_URL | Leave both unset to use SQLite. An explicit external URL takes priority. |
| JWT_SECRET_KEY | With automatic SQLite, leave unset to generate a private signing key in the volume or set a strong secret of at least 32 characters. The SQLite launcher ignores short placeholder values and generates a strong key instead. An external database requires an explicit key. |
| REDIS_URL | Recommended `${{Redis.REDIS_URL}}`. Without Redis, frame analytics and rate limits reset on restart. |
| RESEND_API_KEY and RESEND_SENDER_EMAIL | Required for signup OTP. Use a verified sender. |
| GEMINI_API_KEY | AI feedback, job analysis and roadmaps |
| GROQ_API_KEY | Fast speech transcription. Local Whisper fallback downloads weights on first use. |
| VITE_GOOGLE_CLIENT_ID and GOOGLE_CLIENT_ID | Optional Google login. Set the same public client ID for both, authorize the HTTPS site in Google OAuth and rebuild. |
| ALLOWED_ORIGINS | Optional extra HTTPS origins separated by commas without trailing slashes. The Railway public domain is included automatically. |

Use Railway variables for secrets. Only the public Google client ID goes into the browser build. The image excludes local environment files, caches and uploads. Review historical uploads already tracked in Git before sharing repository access.

## Docker

Build with `docker build -t hireiq:railway .`. Start with `docker run --rm -p 127.0.0.1:8080:8080 -v hireiq-data:/data hireiq:railway`. The entrypoint prepares the private data directory then drops privileges before launching Flask. Use HTTPS for production cookies. Do not mount the data directory inside the public frontend.

The default build uses existing TF-IDF and keyword scoring fallbacks to avoid downloading PyTorch and sentence embeddings. Set `INCLUDE_EMBEDDINGS=1` as a build variable to bundle MiniLM for semantic scoring. The container runs on CPU. Only files on the mounted volume persist through redeploys.
