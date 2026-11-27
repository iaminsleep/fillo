# Running Fillo

## Local development

Run `npm ci` and `npm run dev`. Open [localhost:3333](http://localhost:3333).
To run the production build locally, use `npm run build` and `npm start`.

Set `VITE_LOCALE` to `en` or `ru` in `.env` for the default language. Set
`VITE_REPOSITORY_URL` to change the repository link in the app. Otherwise
the build uses the URL from `package.json`.

## Docker

```bash
docker compose up -d --build
```

Set `FILLO_BIND_ADDRESS` and `FILLO_PORT` in `.env` to change the address
for npm and Docker. Compose publishes port 3333 on the host by default.
Nginx listens on port 8080 inside the container, where Docker checks
`/health`. From the host, open [localhost:3333/health](http://localhost:3333/health).

The app mounts the weights read-only. If you use both npm and Docker, create
the model directory before running Compose.

### Model setup

```bash
docker compose run --rm --build model-fetch
```

## Dictation

Run `npm run speech-model` to download or verify Parakeet weights. The
default directory is `.speech-model/`. Set `FILLO_SPEECH_MODEL_DIR` in
`.env` to use a different directory.
Use `npm run speech-model -- --offline` to verify local files.

Reload the app after adding weights. If dictation fails, check microphone
permissions and use HTTPS or localhost. If a request under `/speech-model/`
returns HTML, check the host's fallback rules.

## Static hosting

Serve `dist/` over HTTPS. Use `index.html` for application routes. Serve
the model and worker under `/speech-model/` and return 404 for missing
assets. Configure these headers on the host and any reverse proxy.

```text
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: credentialless
```

## Cloudflare Pages

Connect the repository and select your production branch. Use the repository
root and these settings.

| Setting | Value |
| --- | --- |
| Build command | `npm run build:pages` |
| Output directory | `dist-pages` |
| Build environment | `NODE_VERSION=24` |

The build splits the encoder into parts up to 20 MiB. The browser verifies
the parts and caches the assembled model. Add `-- --offline` to the build
command to use local weights only.

To preview the build, run `npx wrangler@4 pages dev dist-pages`.

## Backups and logs

Use **Settings → Backup** to transfer a workspace. Backups are unencrypted
ZIP files. To report a problem, download a JSON file from **Settings →
Session logs** and review it before sharing.
