# ScopeSeed

Clarity before creation.

ScopeSeed is an intelligent project brief workspace designed to transform unclear client requests into structured requirements, editable project briefs, actionable deliverables and prioritized clarification questions.

Developed by Team CodeEncoders for the Project Brief Review hackathon challenge.

> ScopeSeed, formerly BriefReady, is the same project developed by Team CodeEncoders. The product was renamed due to a naming conflict.

## Run locally

```sh
npm ci
python -m venv .venv
```

Install the Python dependencies into the virtual environment:

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

On macOS or Linux, use `.venv/bin/python -m pip install -r requirements.txt`.
The development launcher automatically uses this virtual environment. Set
`PYTHON_EXECUTABLE` only if you want to use a different Python interpreter.

Set `OPENAI_API_KEY` and `GEMINI_API_KEY` in your Windows user environment
variables, then open a new terminal. Alternatively, set them in the local
`.env` file for development. Analysis tries `OPENAI_PRIMARY_MODEL` first, then
`OPENAI_FALLBACK_MODEL` if the first request fails or times out, and finally
Gemini if both OpenAI attempts fail. OpenAI models default to
`gpt-6.1-terra` and `gpt-6-luna`; set those variables to the API model IDs
available to your account. Each OpenAI request times out after 100 seconds by
default; override with `OPENAI_REQUEST_TIMEOUT_MS`. Gemini defaults to
`gemini-flash-latest`; set `GEMINI_MODEL` to override it. For hosted
deployments, set the keys and optional model settings in the API service's
environment.
Start the app:

```sh
npm start
```

The local Node API and Vite frontend start together. Use the URL printed by
Vite. API keys are read only by the server; do not put them in frontend code or
commit them.

SMS sign-in requires credentials for the selected `OTP_SMS_PROVIDER`. The
default `textbee` provider needs `TEXTBEE_API_KEY` and `TEXTBEE_DEVICE_ID`;
the `httpsms` provider needs `HTTPSMS_API_KEY` and `HTTPSMS_FROM_NUMBER`.
Provider base URLs are optional. Without the selected provider's credentials,
the app still starts, but SMS sign-in is unavailable.

## Run with Docker Compose

Install Docker Desktop and set `OPENAI_API_KEY` and `GEMINI_API_KEY` in your
Windows user environment variables, then open a new terminal. A local `.env`
file is optional. Nginx reads the container's DNS resolver at startup, so the
API service can resolve in Docker and hosted container environments. From the
repository root, start the complete app with:

```sh
docker compose up --build
```

Open `http://localhost:8080`. Compose builds the frontend and starts it with
the analysis APIs; only the web service is published, while the API stays on
the internal Docker network. Stop the app with `Ctrl+C` or run `docker compose
down`.

For a public deployment, set `APP_ORIGIN` in `.env` to the exact public origin,
such as `https://your-domain.example`. Set `APP_PORT` to the host port used by
your reverse proxy if it is not `8080`. Terminate HTTPS at your hosting
platform or reverse proxy. Set these values in your environment or optional
`.env` file. The key is passed to the API container at runtime and is not
included in the Docker image.

## Deploy on Render

The default Docker image runs the frontend and analysis API together in one
Node service. Deploy the root `Dockerfile` with Docker Command left blank.
Set `OPENAI_API_KEY` and `GEMINI_API_KEY` in the Render service's environment
and use `/health` as the health check path. The server listens on Render's
`PORT` on `0.0.0.0`.
The allowed origin defaults to `RENDER_EXTERNAL_URL`; for a custom domain,
set `ALLOWED_ORIGIN` to its exact HTTPS origin (without a trailing slash).

The `web` and `api` Docker build targets remain available for Docker Compose.
The `web` target alone requires a separate API reachable at `api:3001`.

## Available checks

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm run preview
```

## Architecture

- Source code is grouped into `src/app`, `src/features/{auth,public,workspace}`,
  and `src/shared`.
- React, TypeScript and Vite for the frontend.
- React Router DOM for public and workspace routes.
- Existing project, preference and appearance contexts for session-only state.
- Predefined example data for frontend demonstrations.
- A local Node API that sends prompt analysis requests to the Gemini API.
- Native PWA manifest, icons and a lightweight service worker.

Backend persistence and cross-device synchronization are not implemented.
Project requests and edited documents remain in active browser session memory.

## Privacy

Submitting a prompt sends its text, including text extracted from PDF or DOCX
files, to Gemini through the local Node server; API use may incur
charges. If you submit answers to the report's suggested questions, the
original prompt, questions, and answers are sent for a second analysis. The
form does not include earlier chat history. Links are saved as references and
their contents are not fetched. The service worker does not cache project
requests or analysis responses. Appearance and preferences may use
sessionStorage; project drafts remain in React state.
