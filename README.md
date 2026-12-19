# ScopeSeed

Clarity before creation.

ScopeSeed is an intelligent project brief workspace designed to transform unclear client requests into structured requirements, editable project briefs, actionable deliverables and prioritized clarification questions.

Developed by Team CodeEncoders for the Project Brief Review hackathon challenge.

> ScopeSeed, formerly BriefReady, is the same project developed by Team CodeEncoders. The product was renamed due to a naming conflict.

## Run locally

```sh
npm ci
```

The source API requires Python dependencies. On Windows, create and populate a
project virtual environment before starting the app:

```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

On macOS or Linux, use:

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
```

The development launcher automatically uses `.venv` when it exists. To use a
different Python interpreter, set `PYTHON_EXECUTABLE` to its path. A stale
absolute path falls back to `.venv` or the system Python, with a warning.
Whisper's native audio dependencies and phone-number validation are loaded only
when those features are used, so issues with either do not prevent the rest of
the app from starting.

If an existing virtual environment has a broken pip install or incompatible
native wheels, create a clean one outside the repository in PowerShell:

```powershell
$venv = Join-Path $env:LOCALAPPDATA "ScopeSeed\venv"
$python = Join-Path $venv "Scripts\python.exe"
py -3.11 -m venv $venv
& $python -m pip install --upgrade pip
& $python -m pip install -r .\requirements.txt
$env:PYTHON_EXECUTABLE = $python
```

Request analysis uses Experiential Labs with `gpt-6-luna` by default. Set
`EXPERIENTIAL_LABS_API_KEY` in your Windows user environment or local `.env`
file; the key is only used by the server. Configure the model and endpoint with
`EXPERIENTIAL_LABS_MODEL` and `EXPERIENTIAL_LABS_BASE_URL`. Request analysis
always uses Experiential Labs.

```sh
npm start
```

The local Node server and Vite frontend start together. Use the URL printed by
Vite. The server provides authentication, source-processing, and
Experiential Labs-backed request analysis.

SMS sign-in requires credentials for the selected `OTP_SMS_PROVIDER`. The
default `textbee` provider needs `TEXTBEE_API_KEY` and `TEXTBEE_DEVICE_ID`;
the `httpsms` provider needs `HTTPSMS_API_KEY` and `HTTPSMS_FROM_NUMBER`.
Provider base URLs are optional. Without the selected provider's credentials,
the app still starts, but SMS sign-in is unavailable.

## Run with Docker Compose

Install Docker Desktop and set `EXPERIENTIAL_LABS_API_KEY` in your environment
or local `.env` file. Nginx reads the container's DNS resolver at startup, so the
API service can resolve in Docker and hosted container environments. From the
repository root, start the complete app with:

```sh
docker compose up --build
```

Open `http://localhost:8080`. Compose builds the frontend and starts it with
the application API; only the web service is published, while the API stays on
the internal Docker network. Stop the app with `Ctrl+C` or run `docker compose
down`.

For a public deployment, set `APP_ORIGIN` in `.env` to the exact public origin,
such as `https://your-domain.example`. Set `APP_PORT` to the host port used by
your reverse proxy if it is not `8080`. Terminate HTTPS at your hosting
platform or reverse proxy. Set these values in your environment or optional
`.env` file. The API container receives the Experiential Labs key at runtime; it is
not included in the Docker image.

## Deploy on Render

The default Docker image runs the frontend and application server together in
one Node service. Deploy the root `Dockerfile` with Docker Command left blank.
Set `EXPERIENTIAL_LABS_API_KEY` in the service environment to enable analysis.
Use `/health` as the health check path. The server listens on Render's
`PORT` on `0.0.0.0`.
The allowed origin defaults to `RENDER_EXTERNAL_URL`; for a custom domain,
set `ALLOWED_ORIGIN` to its exact HTTPS origin (without a trailing slash).

The `web` and `api` Docker build targets remain available for Docker Compose.
The `web` target alone requires a separate application API reachable at
`api:3001`.

## Available checks

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm run preview
```

## Architecture

- `src/main.tsx` mounts the app and global providers. `src/app` owns the route map.
- `src/features/public` owns the public shell and pages. The homepage lives in
  `pages/home` with its page-specific components and stylesheet.
- `src/features/auth` owns sign-in, registration, and demo entry pages.
- `src/features/workspace` owns workspace session state, layouts, role views,
  and project tools. The workspace shell loads when a workspace route opens.
- `src/shared` contains UI, styles, data, and utilities used by multiple features.
- `server` contains the application and document-source services. `public`
  contains static and PWA assets. `tests` contains the Node test suite.
- React, TypeScript, Vite, and React Router DOM power the frontend.
- Existing project, preference and appearance contexts for session-only state.
- Predefined example data for frontend demonstrations.
- Authentication and source-processing APIs, plus Experiential Labs-backed
  request analysis.
- Global frontend and API error handlers provide recovery messages without
  exposing unexpected server details.
- Native PWA manifest, icons and a lightweight service worker.

Authenticated homepage prompts and their generated analysis are stored in the
account's prompt history. The dashboard shows each analysis and its
explanations, and the PDF download includes the prompt, output, and an
explanation example. Other project edits remain in active browser session
memory and are not synced across devices. Without PostgreSQL, local auth and
prompt history use process-memory storage and are lost when the server
restarts.

## Privacy

Submitting a request sends its text, including text extracted from PDF or DOCX
files, to TokenRouter through the local Node server; API use may incur charges.
If the first model fails or times out, the request is sent to the second model.
Answers submitted from an AI-mode report are sent with the original prompt for
another analysis. Rules-only reports are reviewed in the browser without an AI
request. Audio uploads are sent to the ScopeSeed server and transcribed there
with Whisper; temporary audio files are deleted after transcription. Saved
report versions are kept in this browser's local storage and
include their request text and answers; remove saved versions you no longer
need. Client-answer links carry only the brief title and questions in the URL
fragment, and response codes are generated locally. Neither is encrypted,
signed, or stored on a ScopeSeed server, so share them only with the intended
people and review imported answers before reanalysis. The API key remains on
the server and is not sent to the browser. The service worker does not cache
project requests or analysis responses.
appearance and preferences may use sessionStorage; project drafts remain in
React state. Submitted homepage prompts and their generated analyses from
signed-in users are stored in the account's prompt history and can be
downloaded from the workspace dashboard as a PDF. Timestamps are stored by the
server and displayed in India Standard Time.
