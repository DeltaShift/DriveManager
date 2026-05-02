# Drive Life Manager

Drive Life Manager is a Manifest V3 browser extension for Chrome and Firefox that helps users create Google Drive file records with an importance score and a retention timeline. This version is intentionally safe: it does not search Drive, does not delete Drive files, and does not implement OAuth yet.

## Features

- Modern popup for creating tracked Google Docs, Sheets, Slides, and folders
- Three-step creation flow with importance scoring from 1 to 10
- Editable retention rule settings for every importance level
- Local dashboard for browsing tracked records, filtering, sorting, reviewing, and deleting local metadata
- Storage-backed retention rules and managed file records
- Cross-browser wrapper that prefers `browser.*` and falls back to `chrome.*`
- Placeholder Drive API service for future OAuth and Google Drive integration

## Stack

- Manifest V3
- TypeScript
- React
- Vite
- Tailwind CSS

## Project structure

```text
src/
  components/
  pages/
  services/
  types/
  utils/
  background.ts
  contentScript.ts
  index.css
  main.tsx
public/
  manifest.json
  icons/
```

## Setup

1. Install dependencies:

```bash
npm install
```

2. Build the extension:

```bash
npm run build
```

3. Load the built extension in Chrome:

- Open `chrome://extensions`
- Enable Developer mode
- Click `Load unpacked`
- Select the `dist` directory

4. Load the built extension in Firefox:

- Open `about:debugging#/runtime/this-firefox`
- Click `Load Temporary Add-on...`
- Select `dist/manifest.json`

## Development

Run the Vite dev server:

```bash
npm run dev
```

For extension testing, use a production build and load `dist` as described above.

## Safe mode

This project currently tracks retention dates only.

- No Google OAuth yet
- No Google Drive search yet
- No automatic deletion yet
- No real Drive file deletion yet

The placeholder integration layer is in `src/services/driveApiPlaceholder.ts`.

## Future integration points

- Add Google OAuth flow
- Replace placeholder create functions with real Drive API calls
- Add real Drive file IDs to created records
- Implement review and deletion workflows with explicit user consent
- Add Drive search and sync

## Notes on browser support

- The extension uses Manifest V3 structure for both Chrome and Firefox.
- Storage is implemented through a lightweight wrapper that works with `browser.storage.local` and `chrome.storage.local`.
- Firefox MV3 support continues to evolve, so packaging may require checking the latest Mozilla extension notes when real OAuth and Drive APIs are added.
