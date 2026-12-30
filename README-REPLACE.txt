PALINDROID — CLASSIC STUDIO WEBSITE PACK
========================================

This build keeps the classic editorial studio look and adds a full interaction layer inspired by modern interactive website builders. The main page and the separate Assist page each have their own animated 3D object. Sections, cards, concept previews, process steps, pricing cards, and navigation react to pointer movement or clicks. It remains a lightweight HTML/CSS/JavaScript site; no 3D library or build step is required.

FILES IN THIS PACK
- index.html  Main website, sections, dialogs, workspace and AI interface
- style.css   Original uploaded visual style plus the new interface styling
- app.js      Supabase sign-in, Google OAuth, project requests, customer workspace, search and navigation
- agent.js    Palindroid Assist chat and approved project actions
- favicon.svg  Palindroid browser icon
- hero-motion.js Hero sculpture pointer depth and scroll reveals
- experience.js Per-section 3D objects, cursor tilt, clickable concept previews, expandable process steps, pricing-card actions, navigation tracking, and Assist idea-orbit interactions
- assist.html / assist.css / assist-ui.js  Standalone Palindroid Assist page with its own interactive planning object

IMPORTANT — KEEP YOUR EXISTING BACKEND FILES
Place these files in the same website root folder as your existing config.js (it must contain your current SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY exports). The included agent.js replaces the old assistant bridge.

Do not replace config.js with a placeholder and never put a Supabase service-role key in browser code.

BACKEND NOTES
- Signed-in project requests are inserted into public.project_requests and appear in the customer's workspace.
- Guest project requests are sent to the existing palindroid-agent Edge Function using its execute action. For guest submissions to reach the function, its Supabase Edge Function setting must be verify_jwt=false; the function itself validates any supplied user session before owner/customer-only actions. This setting is required because the function has its own authorization logic and must accept guest enquiries.
- Palindroid Assist uses the existing agent.js + palindroid-agent function. Confirm that your existing NVIDIA_API_KEY secret remains configured.
- Google sign-in requires Google provider credentials in Supabase Authentication and the deployed site URL in Supabase's allowed redirect URLs.
- The website's enquiry form stores the contact name and email inside the request details because the current project_requests schema has no separate contact_name/contact_email columns.
- The four displayed starting estimates are ₹20, ₹50, ₹100 and ₹200 as previously specified. They are estimates, not online payments or final quotations.

LOCAL PREVIEW
1. Extract the ZIP.
2. Replace the matching website files with the complete contents of this folder, including hero-motion.js and the Assist files.
3. Keep your real config.js beside app.js and agent.js. Do not replace config.js with a placeholder.
4. Run a local web server (for example: npx serve .) rather than opening index.html directly, because the JavaScript files use ES modules.

DEPLOY
Commit/push the files to the same GitHub branch connected to Netlify, or deploy the folder with Netlify Drop. No build command is required for this plain HTML/CSS/JavaScript website; publish directory is the repository root (.).

The sample portfolio cards remain labelled concept directions, not completed client projects.
