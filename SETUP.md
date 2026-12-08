PALINDROID — UPDATED PACKAGE
===========================

This package includes the complete static website and the Supabase migration.

IMPORTANT: Your project URL is already included in config.js, but your previous
configuration did not include the Supabase publishable key. Until you add it,
the site preview and menus work, but live enquiry saving and accounts cannot connect.

1. CONFIGURE SUPABASE KEY
   - Open Supabase Dashboard -> your Palindroid project.
   - Open Project Settings -> API Keys (or API).
   - Copy the publishable key (or legacy anon public key).
   - Open config.js in this package.
   - Replace PASTE_YOUR_SUPABASE_PUBLISHABLE_KEY_HERE with that key.
   - Never use the service_role/secret key in config.js.

2. RUN DATABASE SETUP
   - Open Supabase -> SQL Editor -> New query.
   - Paste and run the entire supabase/schema.sql file.
   - This preserves existing requests, allows guest enquiries, applies RLS,
     creates private receipt storage and enforces prices in the database.

3. AUTHENTICATION
   - Email/password sign-in uses Supabase Auth.
   - For Google sign-in, open Authentication -> Sign In / Providers -> Google,
     enable Google and enter Google OAuth Client ID and Secret.
   - In Authentication -> URL Configuration, set Site URL to
     https://palindroid.netlify.app and add https://palindroid.netlify.app/**
     to Redirect URLs. Add your local development URL too if you test locally.

4. DEPLOY
   - Upload the contents of this folder to the root of your Netlify site/repository.
   - Ensure index.html, app.js, config.js, style.css and favicon.svg are at the root.
   - Deploy and open the site. The hero status line should say:
     “Enquiry service connected · Guest enquiries welcome”.

PRICING
-------
- Information-only one-page website, with no advanced feature: Rs 20
- Basic, up to 3 pages: Rs 50
- Standard, 4–6 pages: Rs 100
- Premium, 7+ pages or any selected advanced feature: Rs 200

The form calculates the estimate automatically. A database trigger recalculates
the saved quote so users cannot change the stored price by editing the page.
The form does NOT charge customers. They can optionally attach a payment receipt.
Receipt files are stored in a private Supabase Storage bucket.

WHAT WORKS WITHOUT SUPABASE
---------------------------
- Website navigation and responsive mobile menu
- Right-edge vertical three-dot menu and sliding panel
- Service search and category filters
- Enquiry form display and live price estimate

WHAT NEEDS THE SUPABASE KEY + SQL MIGRATION
-------------------------------------------
- Saving enquiries from guests
- Account sign-up, sign-in, password reset and workspace
- Private receipt upload

WHAT NEEDS EXTRA PROVIDER SETUP
-------------------------------
- Google sign-in requires Google OAuth credentials in Supabase.
- AI project guide requires deployment of your existing ai-assistant Edge Function
  and its server-side API secret. No AI secret belongs in config.js.

SECURITY NOTES
--------------
- The publishable/anon key is intended for browser use when RLS is enabled.
- Never expose service_role/secret keys or AI API keys in website files.
- Guest enquiries are insert-only; anonymous visitors cannot read the enquiry table.
- Signed-in users can read only their own account-linked requests.
