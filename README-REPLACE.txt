PALINDROID — CLASSIC STUDIO WEBSITE PACK
========================================

This build uses the classic editorial studio design you uploaded: charcoal and black surfaces, restrained emerald accents, considered typography, spacious layouts, and subtle motion.

FILES IN THIS PACK
- index.html  Main website, sections, dialogs, workspace and AI interface
- style.css   Original uploaded visual style plus the new interface styling
- app.js      Supabase sign-in, Google OAuth, project requests, customer workspace, search and navigation
- agent.js    Palindroid Assist chat and approved project actions
- favicon.svg  Palindroid browser icon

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
2. Copy the four files into your website's root folder.
3. Keep config.js and agent.js beside them.
4. Run a local web server (for example: npx serve .) rather than opening index.html directly, because the JavaScript files use ES modules.

DEPLOY
Commit/push the files to the same GitHub branch connected to Netlify, or deploy the folder with Netlify Drop. No build command is required for this plain HTML/CSS/JavaScript website; publish directory is the repository root (.).

The sample portfolio cards remain labelled concept directions, not completed client projects.
