# ScopeSeed

> **Clarity before creation.** ScopeSeed turns an unclear project request into an editable brief, actionable deliverables, and questions that help clarify the work.

Built by **Team CodeEncoders** for the Project Brief Review hackathon challenge. ScopeSeed was previously called BriefReady.

## 🚀 Get started

### What you need

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) or Docker Engine with the Compose plugin
- Git
- Internet access for the first build

### Setup in 3 steps

1. **Clone the project and open its folder:**

   ```sh
   git clone https://github.com/jagritiverma-dev/ScopeSeed.git
   cd ScopeSeed
   ```

2. **Build and start the app:**

   ```sh
   docker compose up --build
   ```

3. **Open ScopeSeed** at [http://localhost:8080](http://localhost:8080).

The first build may take a few minutes. Leave the terminal running while testing; press **Ctrl+C** to stop the app. No `.env` file or API key is needed for the app to start.

> 💡 AI request analysis requires an Experiential Labs API key. To enable it, copy `.env.example` to `.env` and set `EXPERIENTIAL_LABS_API_KEY`. Keep your key private.

## 🧪 Tester guide

### Demo accounts

Use password `DemoPass123!` for either account:

| Account | Email | Role |
| --- | --- | --- |
| Freelancer demo | `demo@scopeseed.com` | Freelancer / developer |
| Client demo | `client@scopeseed.com` | Client |

### Suggested checks

1. Load the home page and navigate through the public pages.
2. Sign in with each demo account and inspect the role-specific workspace.
3. Try the brief workflow, including adding or editing requirements and deliverables.
4. Try request analysis with an API key configured. Without a key, the app still starts, but provider-backed analysis is unavailable.
5. Try source import, document handling, and voice transcription if those are in scope for your test run.

Demo accounts and application data use in-memory storage unless a PostgreSQL `DATABASE_URL` is configured. In-memory data is lost when the API container restarts.

## 🐳 Docker services

Compose builds and starts two services:

- **`api`**: Node application API and Python source-processing service; listens on port `3001` inside the Compose network.
- **`web`**: Nginx serving the built frontend and proxying API requests; available on host port `8080` by default.

The web service waits for the API health check before starting. The API health endpoint is `http://localhost:3001/health` from inside the container network; only the web service is published to the host by default.

Useful commands (run from the project folder):

```sh
docker compose logs -f       # Follow service logs
docker compose ps            # Check service status
docker compose down          # Stop and remove containers and network
docker compose build --no-cache  # Rebuild images from scratch
```

To use a different host port, set `APP_PORT` in `.env` (for example, `APP_PORT=8081`) and visit the corresponding localhost port. `APP_ORIGIN` should match that origin when changing the port.

## 🔌 Optional integrations

- **AI request analysis:** set `EXPERIENTIAL_LABS_API_KEY`. The model and endpoint can be configured with `EXPERIENTIAL_LABS_MODEL` and `EXPERIENTIAL_LABS_BASE_URL`.
- **Persistent accounts and prompt history:** configure `DATABASE_URL` with a reachable PostgreSQL connection string. Without it, the app uses in-memory storage.
- **SMS sign-in:** configure credentials for the selected `OTP_SMS_PROVIDER` (`textbee` or `httpsms`). Without provider credentials, SMS sign-in is unavailable.
- **Password reset email:** configure `RESEND_API_KEY` and `AUTH_EMAIL_FROM`.

These integrations are not required to build or open the application.

## 🛠️ Local development and checks

Docker is the recommended tester setup. For development without Docker, install Node.js 24 or later and Python 3, then install dependencies and start the development server:

```sh
npm ci
python -m venv .venv
```

Activate `.venv`, install Python dependencies with `python -m pip install -r requirements.txt`, and run `npm start`. On Windows, invoke the venv interpreter directly with `\.venv\Scripts\python.exe -m pip install -r requirements.txt` if needed. The app is served at the URL printed by the development server.

Available project checks:

```sh
npm run typecheck
npm run lint
npm test
npm run build
```

## 📁 Project layout

- `src/` — React, TypeScript, and Vite frontend
- `server/` — Node API and Python source-processing API
- `docker/` — Nginx configuration and container entrypoint
- `tests/` — Node test suite
- `compose.yaml` — local multi-service Docker setup
- `Dockerfile` — frontend build, API, web, and single-container production targets

## 🔒 Privacy and test data

AI analysis sends submitted request text to Experiential Labs through the server when a key is configured. Imported document text is part of that request. Voice recordings are sent to the local Python transcription service. Use synthetic or approved test data; avoid entering real client secrets or personal information. The API key stays server-side.

The API key stays server-side. Never add real credentials to this README or commit them to the repository.
