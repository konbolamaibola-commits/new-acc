# Palindroid Assist — GitHub import package

This package implements the editable desktop/mobile Assist page based on the Figma prototype:

https://www.figma.com/design/sZprYIVukWYG5zU0mNynkl

Target repository:
https://github.com/konbolamaibola-commits/new-acc

## Included
- `assist.html` — full-page Assist UI, reusing the repository's `style.css` and `agent.js`.
- `assist.css` — responsive emerald/black design, conversation layout, sticky composer, and mobile styling.
- `assist-ui.js` — quick-start prompt buttons and new-conversation reset.
- `apply-assist-patch.ps1` — safely changes the existing AI navigation in `app.js` to open `assist.html`.

## Install locally (Windows PowerShell 5.1)
1. Download and extract this ZIP.
2. Copy `assist.html`, `assist.css`, and `assist-ui.js` into the root of your `new-acc` repository (the same folder that contains `index.html`, `app.js`, `agent.js`, and `style.css`).
3. Copy `apply-assist-patch.ps1` into that same repository root.
4. Open PowerShell in that repository folder and run:

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\apply-assist-patch.ps1
   ```

5. Open `assist.html` in your local site preview and test the chat.

## GitHub upload
Commit/upload these four changed files to the repository's `main` branch:
- new: `assist.html`
- new: `assist.css`
- new: `assist-ui.js`
- modified: `app.js`

Do not upload `README-IMPORT.md` or the patch script unless you want them stored in the repository.

## Existing integrations
The page deliberately reuses the current `agent.js` and `config.js`. It calls the existing `palindroid-agent` Supabase Edge Function through the existing agent bridge. It does not include or expose any secret key. The current website's service catalogue, account dialogs, project requests, and dashboard code are not replaced.

## Important
The Figma prototype is visual; this import implements the Assist page as editable HTML/CSS and keeps the real agent bridge. The chat requires the existing deployed Supabase agent function and valid browser-safe Supabase configuration.
