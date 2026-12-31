# HireIQ on Railway

Deploy the **repository root** as one service. The root [Dockerfile](Dockerfile) builds React and serves it with Flask and Socket.IO on Railway's assigned port. No Firebase setup, custom start command or separate UI deployment is needed.

1. Add MySQL to your Railway project. Start with a fresh database. The app creates tables and can alter older schemas on startup. Back up an existing database first.
2. Create the app service from the repository root. Leave the build and start overrides blank. Set these service variables using Railway's Variables tab. Match the MySQL and Redis service names in the references.
3. Generate a public domain and set the [health check](https://docs.railway.com/deployments/healthchecks) to `/api/health`. Keep one replica because live job scan rooms use process-local state.
4. Deploy and verify that `/api/health` returns JSON and that refreshing `/dashboard` loads React. Test signup, a resume upload, a job scan and an interview with microphone and camera permission.

| Variable | Value |
| --- | --- |
| DATABASE_URL | `${{MySQL.MYSQL_URL}}` using the [Railway MySQL service](https://docs.railway.com/databases/mysql). The app selects PyMySQL automatically. |
| JWT_SECRET_KEY | Required. Generate once with `python -c "import secrets; print(secrets.token_urlsafe(48))"` and store privately. |
| REDIS_URL | Recommended `${{Redis.REDIS_URL}}`. Without Redis, frame analytics and rate limits reset on restart. |
| RESEND_API_KEY and RESEND_SENDER_EMAIL | Required for signup OTP. Use a verified sender. |
| GEMINI_API_KEY | AI feedback, job analysis and roadmaps |
| GROQ_API_KEY | Fast speech transcription. Local Whisper fallback downloads weights on first use. |
| VITE_GOOGLE_CLIENT_ID and GOOGLE_CLIENT_ID | Optional Google login. Set the same public client ID for both, authorize the HTTPS site in Google OAuth and rebuild. |
| ALLOWED_ORIGINS | Optional extra HTTPS origins separated by commas without trailing slashes. The Railway public domain is included automatically. |

Use Railway variables for secrets. Only the public Google client ID goes into the browser build. The image excludes local environment files, caches and uploads. Review historical uploads already tracked in Git before sharing repository access.

## Docker

Build with `docker build -t hireiq:railway .` from the root. For a local smoke test put the variables in a private ignored `.env.local` with a MySQL URL reachable from the container, then run `docker run --rm -p 127.0.0.1:8080:8080 --env-file .env.local hireiq:railway`. Use HTTPS for production cookies. Railway private connection strings only work within its network.

The default build uses existing TF-IDF and keyword scoring fallbacks to avoid downloading PyTorch and sentence embeddings. Set `INCLUDE_EMBEDDINGS=1` as a build variable to bundle MiniLM for semantic scoring. The container runs on CPU. Data written inside the container is ephemeral.
