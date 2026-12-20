# ScopeSeed

ScopeSeed turns an unclear project request into an editable brief, actionable deliverables, and questions that help clarify the work. This repository contains the application developed by Team CodeEncoders for the Project Brief Review hackathon challenge. The project was previously called BriefReady.

## Quick start for testers

### Requirements

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (or Docker Engine with the Compose plugin)
- Git
- An internet connection for the first build, which downloads the application dependencies and container images

### Start the application

Clone the repository, enter its directory, and run this one command:

```sh
docker compose up --build
```

The first run builds the frontend and API images and may take several minutes. When the `web` service is ready, open **http://localhost:8080**. Keep the command running while you test. Stop the application with **Ctrl+C**.

To run it in the background instead, use `docker compose up --build -d`; then stop it with `docker compose down`.

No environment file or API key is needed to start the application. AI request analysis needs an Experiential Labs API key. To enable it, create a local `.env` file from the supplied example, set `EXPERIENTIAL_LABS_API_KEY`, then run the Compose command above. Keep credentials private and do not commit `.env`.

```sh
cp .env.example .env
```

On Windows PowerShell, use `Copy-Item .env.example .env` instead. The API key is passed to the API container at runtime and is not built into the image.

## Test accounts and first checks

The server creates two demo accounts on startup. Use the password `DemoPass123!` for either account:

| Account | Email | Role |
| --- | --- | --- |
| Freelancer demo | `demo@scopeseed.com` | Freelancer / developer |
| Client demo | `client@scopeseed.com` | Client |

Suggested smoke checks:

1. Load the home page and navigate through the public pages.
2. Sign in with each demo account and inspect the role-specific workspace.
3. Try the brief workflow, including adding or editing requirements and deliverables.
4. Try request analysis with an API key configured. Without a key, the app still starts, but provider-backed analysis is unavailable.
5. Try source import, document handling, and voice transcription if those are in scope for your test run.

Demo accounts and application data use in-memory storage unless a PostgreSQL `DATABASE_URL` is configured. In-memory data is lost when the API container restarts.

## Docker services

Compose builds and starts two services:

- **`api`**: Node application API and Python source-processing service; listens on port `3001` inside the Compose network.
- **`web`**: Nginx serving the built frontend and proxying API requests; available on host port `8080` by default.

The web service waits for the API health check before starting. The API health endpoint is `http://localhost:3001/health` from inside the container network; only the web service is published to the host by default.

Useful commands from the repository root:

```sh
docker compose logs -f       # Follow service logs
docker compose ps            # Check service status
docker compose down          # Stop and remove containers and network
docker compose build --no-cache  # Rebuild images from scratch
```

To use a different host port, set `APP_PORT` in `.env` (for example, `APP_PORT=8081`) and visit the corresponding localhost port. `APP_ORIGIN` should match that origin when changing the port.

## Optional integrations

- **AI request analysis:** set `EXPERIENTIAL_LABS_API_KEY`. The model and endpoint can be configured with `EXPERIENTIAL_LABS_MODEL` and `EXPERIENTIAL_LABS_BASE_URL`.
- **Persistent accounts and prompt history:** configure `DATABASE_URL` with a reachable PostgreSQL connection string. Without it, the app uses in-memory storage.
- **SMS sign-in:** configure credentials for the selected `OTP_SMS_PROVIDER` (`textbee` or `httpsms`). Without provider credentials, SMS sign-in is unavailable.
- **Password reset email:** configure `RESEND_API_KEY` and `AUTH_EMAIL_FROM`.

These integrations are not required to build or open the application.

## Run checks locally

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

## Project layout

- `src/` — React, TypeScript, and Vite frontend
- `server/` — Node API and Python source-processing API
- `docker/` — Nginx configuration and container entrypoint
- `tests/` — Node test suite
- `compose.yaml` — local multi-service Docker setup
- `Dockerfile` — frontend build, API, web, and single-container production targets

## Privacy and test data

AI analysis sends submitted request text to Experiential Labs through the server when a key is configured. Imported document text is part of that request. Voice recordings are sent to the local Python transcription service. Use synthetic or approved test data; avoid entering real client secrets or personal information. The API key stays server-side.
