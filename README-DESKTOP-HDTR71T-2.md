# ScopeSeed

Clarity before creation.

ScopeSeed is an intelligent project brief workspace designed to transform unclear client requests into structured requirements, editable project briefs, actionable deliverables and prioritized clarification questions.

Developed by Team CodeEncoders for the Project Brief Review hackathon challenge.

> ScopeSeed, formerly BriefReady, is the same project developed by Team CodeEncoders. The product was renamed due to a naming conflict.

## Run locally

```sh
npm ci
```

Request analysis uses TokenRouter. Set `TOKENROUTER_API_KEY` in your Windows
user environment or local `.env` file. The app tries
`openai/gpt-6.3-astra` first, then `google/gemini-4-neon` if the first model
fails or does not respond within 60 seconds. Configure the order with
`TOKENROUTER_MODELS` and the timeout with `TOKENROUTER_REQUEST_TIMEOUT_MS`.
The key is only used by the server.

```sh
npm start
```

The local Node server and Vite frontend start together. Use the URL printed by
Vite. The server provides authentication, source-processing, and
TokenRouter-backed request analysis.

SMS sign-in requires credentials for the selected `OTP_SMS_PROVIDER`. The
default `textbee` provider needs `TEXTBEE_API_KEY` and `TEXTBEE_DEVICE_ID`;
the `httpsms` provider needs `HTTPSMS_API_KEY` and `HTTPSMS_FROM_NUMBER`.
Provider base URLs are optional. Without the selected provider's credentials,
the app still starts, but SMS sign-in is unavailable.

Password recovery uses Resend. Set `RESEND_API_KEY` and `AUTH_EMAIL_FROM` in
the server environment, and set `APP_ORIGIN` to the website's public origin.
Resend's `onboarding@resend.dev` sender is for testing to your own Resend
account email; sending reset links to other users requires a verified sending
domain. Never commit the API key.

## Run with Docker Compose

Install Docker Desktop and set `TOKENROUTER_API_KEY` in your environment or
local `.env` file. Nginx reads the container's DNS resolver at startup, so the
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
`.env` file. The API container receives the TokenRouter key at runtime; it is
not included in the Docker image.

## Deploy on Render

The default Docker image runs the frontend and application server together in
one Node service. Deploy the root `Dockerfile` with Docker Command left blank.
Set `TOKENROUTER_API_KEY` in the service environment to enable analysis. The
first model is tried for up to 60 seconds before the second is used.
Use `/health` as the health check path. The server listens on Render's
`PORT` on `0.0.0.0`.
The allowed origin defaults to `RENDER_EXTERNAL_URL`; for a custom domain,
set `ALLOWED_ORIGIN` to its exact HTTPS origin (without a trailing slash).

## Search engine metadata

Public pages have route-specific titles, descriptions, canonical URLs, and
social-sharing metadata. Sign-in, registration, password-reset, workspace, and
generated report routes are marked `noindex`. The production build writes
`robots.txt`; set `VITE_SITE_URL` to the exact public origin to also generate a
sitemap containing only the public informational pages. If the site URL is
provided by Render, `RENDER_EXTERNAL_URL` is used as a fallback.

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
- Authentication and source-processing APIs, plus TokenRouter-backed request
  analysis with ordered model fallback.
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
Answers submitted from a report are sent with the original prompt for another
analysis. The API key remains on the server and is not sent to the browser. The
service worker does not cache project requests or analysis responses.
appearance and preferences may use sessionStorage; project drafts remain in
React state. Submitted homepage prompts and their generated analyses from
signed-in users are stored in the account's prompt history and can be
downloaded from the workspace dashboard as a PDF. Timestamps are stored by the
server and displayed in India Standard Time.
