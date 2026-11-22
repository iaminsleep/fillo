# Testing

## Unit and build checks

Unit tests live beside the code they cover. The application and SDK bundles omit them.

```bash
npm run build
npm run build:sdk
npm test
```

## Browser tests

```bash
npx playwright install chromium
npx playwright test
```

Playwright starts Vite and uses a fresh browser workspace. The fixtures in
`e2e/` generate test PDFs in memory and exercise the SDK from a host page.

## Dictation

Install the model with `npm run speech-model`. Open the sample and dictate
into two fields. Stop dictation and check that both values remain.
Speech diagnostics start hidden. In development, press **Ctrl+Shift+D** in
the desktop filling editor to toggle them. Reloading the page hides them.

## Docker smoke test

- Open the dashboard and an editor URL directly.
- Check that [localhost:3333/health](http://localhost:3333/health) returns `ok`.
  Docker checks the same endpoint on port 8080 inside the container.
- Request `/speech-model/parakeet.worker.js` and check its content type.
- Check COOP and COEP headers and watch for requests to other origins.
- Render a PDF, reload, and import a workspace backup.
