# Contributing

Run `npm ci` and `npm run dev`. Before opening a pull request, run
`npm test` and `npm run build`. For SDK changes, run `npm run build:sdk`.
See the [testing guide](TESTING.md) for browser checks.

Keep pull requests focused and list the checks you ran. Follow the
[Code of Conduct](CODE_OF_CONDUCT.md). Report security issues
[privately](SECURITY.md).

## Editor conventions

- Update both dictionaries when changing interface text.
- Use PDF points for document geometry.
- Keep editor state and undo history in Zustand.
- Access storage through `DocumentStorage`. Add a Dexie migration and a
  test when changing the database.
- Bump `schema_version` and add a migration when changing the template format.

## Sample and icons

```bash
node scripts/make-sample-form.mjs
npx playwright install chromium
node scripts/build-icons.mjs
```

The icon builder uses `public/favicon.svg`. Keep generated builds, weights,
workspace data, and credentials out of Git.
