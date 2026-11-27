# Fillo

English | [Русский](README.ru.md)

[![CI](https://github.com/iaminsleep/fillo/actions/workflows/check.yml/badge.svg)](https://github.com/iaminsleep/fillo/actions/workflows/check.yml)

Create and fill reusable PDF forms. Documents stay in your browser.

[Run locally](#run-locally) · [Documentation](#documentation)

![Completed sample form in the Fillo editor](docs/editor.webp)

## Run locally

Use Node.js 24, 22.13+, or 20.19+.

```bash
npm ci
npm run build
npm start
```

Open [localhost:3333](http://localhost:3333) and select **Open sample**.
Use `npm start` next time. For dictation, run `npm run speech-model`.

For Docker, run `docker compose up -d --build` and open the same address.

## Documentation

- [Self-hosting and troubleshooting](docs/usage.md)
- [SDK](src/sdk/README.md)
- [Development](CONTRIBUTING.md) and [tests](TESTING.md)
- [Security reporting](SECURITY.md)
- [Third-party licenses](THIRD_PARTY_NOTICES.md)

[MIT license](LICENSE)
