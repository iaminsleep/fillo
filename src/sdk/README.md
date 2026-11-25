# Fillo SDK

Embed Fillo in a React app.

## Build and install

Run these commands from a Fillo checkout.

```bash
npm ci
npm run build:sdk
npm pack ./dist-sdk
```

Install the resulting archive in your React app with `npm install <archive>`.

```tsx
import { createFillo, FilloProvider, FilloWorkspace } from "@fillo/editor";
import "@fillo/editor/fonts.css";

const client = createFillo();

export function Documents() {
  return (
    <FilloProvider client={client}>
      <div style={{ height: "100vh" }}>
        <FilloWorkspace />
      </div>
    </FilloProvider>
  );
}
```

## Assets and dictation

Run `npx fillo-assets public/fillo` in the host app to copy the assets and
download the speech model. Use `--no-model` to skip the download.

To use these files, set `assetsBaseUrl` and `speech.localModelBaseUrl` to
`/fillo`. If you configure `pdfWorkerSrc`, use `/fillo/pdf.worker.min.js`.
Serve the files from the same origin as the host app and call
`client.checkSetup()` to verify them. Use the
[isolation headers](../../docs/usage.md#static-hosting) for threaded dictation.

## Options

| Option | Purpose |
| --- | --- |
| `workspace` | IndexedDB database name |
| `storage` | Custom `DocumentStorage` adapter |
| `locale`, `translations` | Language and text overrides |
| `context` | Host records for field binding |

Fillo uses IndexedDB by default. If you supply a storage adapter, it controls
where documents are saved.
