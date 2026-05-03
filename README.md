# Drive Life Manager

Drive Life Manager is a Manifest V3 browser extension for Chrome and Firefox that opens Google Drive frontend pages on user request, attempts safe in-browser automation, and tracks retention metadata locally. It does not use OAuth or the Google Drive API yet.

## Features

- Compact popup for creating Google Docs, Sheets, Slides, and folders
- Frontend-assisted Google creation and deletion flow with user confirmation
- Editable retention rule settings for every importance level
- Filename template settings for generated names such as `[IMP-8] Quarterly Plan`
- Background automation jobs injected only after popup or dashboard actions
- Local dashboard for browsing tracked records, filtering, sorting, reviewing, searching, and deletion requests
- Storage-backed retention rules and managed file records
- Cross-browser wrapper that prefers `browser.*` and falls back to `chrome.*`
- No always-running content script and no automatic Drive page overlays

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
  automation/
  pages/
  services/
  types/
  utils/
  background.ts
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

## Current behavior

- The popup starts a create job, opens Google's official page, and the background worker injects automation only for that matching tab.
- Docs, Sheets, and Slides attempt automatic rename to the generated filename.
- Folder creation attempts `New -> Folder` in Drive and falls back to a manual name prompt if that fails.
- Delete requests open Drive search, require explicit confirmation, and only attempt Trash when one exact filename match can be identified.
- `driveFileId` and `webViewLink` remain `null` until a real Drive API integration exists.

## Future integration points

- Add verified file linking with explicit user consent
- Replace frontend automation with Drive API operations where reliability matters
- Add richer job status feedback after the popup closes

## Notes on browser support

- The extension uses Manifest V3 structure for both Chrome and Firefox.
- Storage is implemented through a lightweight wrapper that works with `browser.storage.local` and `chrome.storage.local`.
- Firefox MV3 support continues to evolve, so packaging may require checking the latest Mozilla extension notes for tab and popup behavior.
