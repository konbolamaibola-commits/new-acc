PALINDROID — UPDATED WEBSITE + PALINDROID ASSIST
================================================

This package contains the static website, guest enquiry form, Supabase database
migration, and the actual AI chat Edge Function. Read this file before deploying.

1. CONNECT THE WEBSITE TO SUPABASE
----------------------------------
The project URL is already in config.js:
https://inprhkfhhjqykelrrbnb.supabase.co

You must still add the public browser key:
1) Open Supabase Dashboard -> Project Settings -> API Keys.
2) Copy the Publishable key (or legacy anon public key).
3) Open config.js and replace PASTE_YOUR_SUPABASE_PUBLISHABLE_KEY_HERE.
4) Never use a service_role/secret key in config.js.

2. SET UP ENQUIRIES AND RECEIPTS
--------------------------------
1) Open Supabase -> SQL Editor -> New query.
2) Paste and run the entire supabase/schema.sql file.
3) This migration preserves existing project_requests rows, makes user_id nullable
   for guest enquiries, calculates the price in the database and creates a private
   payment-receipts storage bucket.

3. TURN ON PALINDROID ASSIST (AI)
---------------------------------
The website includes a guest chat button and the real server function at:
supabase/functions/ai-assistant/index.ts

Create an OpenAI API key at https://platform.openai.com/api-keys . You need an OpenAI API key. API usage is billed by OpenAI separately from ChatGPT.
Never put the OpenAI key in app.js, config.js, HTML, Netlify environment variables
used by the browser, or a public GitHub repository. Do not send it in chat messages.

A) Save the AI key securely:
   - Open Supabase Dashboard -> Edge Functions -> Secrets.
   - Add a secret with name OPENAI_API_KEY and value your OpenAI API key.
   - Optional: add OPENAI_MODEL with value gpt-6-luna. If your API account does not
     have access to that model, set OPENAI_MODEL to a model available to your account.

B) Deploy the Edge Function from a terminal in this extracted project folder:
   - Install the Supabase CLI if it is not already installed:
     https://supabase.com/docs/guides/cli
   - Run these commands one at a time:

     supabase login
     supabase link --project-ref inprhkfhhjqykelrrbnb
     supabase functions deploy ai-assistant

   The included supabase/config.toml sets verify_jwt = false for this one function,
   because guest visitors are allowed to use the chat without signing in. The
   function validates message size, limits recent conversation history, applies
   best-effort per-runtime throttling and keeps OPENAI_API_KEY on the server.

C) Test it:
   - Open the deployed Palindroid website.
   - Click Ask Palindroid AI at the bottom-right.
   - Choose “Plan my pages” or type a question.
   - It should reply without asking you to sign in.

IMPORTANT AI COST AND SAFETY NOTES
----------------------------------
- Each AI message uses your OpenAI API account and may incur charges. Set a usage
  limit/budget in your OpenAI Platform account and review usage regularly.
- The included in-memory rate limiter is best-effort only; edge instances can scale
  separately. Before advertising the assistant to large public traffic, add a
  persistent rate limit / abuse-control layer and monitor usage.
- Chat is guest-accessible and its short conversation history stays in the browser
  tab. It is not saved to the customer's Palindroid account or database.
- Do not ask visitors for passwords, payment-card data, API keys or secrets.

4. OPTIONAL GOOGLE SIGN-IN
--------------------------
Email/password authentication is available after the Supabase key is configured.
For Google sign-in, open Authentication -> Sign In / Providers -> Google, enable
Google and enter OAuth Client ID and Secret. In Authentication -> URL Configuration,
set Site URL to https://palindroid.netlify.app and add
https://palindroid.netlify.app/** to Redirect URLs.

5. DEPLOY THE WEBSITE TO NETLIFY
-------------------------------
Upload the contents of this folder to the root of the Netlify site/repository.
Keep index.html, app.js, config.js, style.css and favicon.svg together at the root.
The supabase folder is needed for the Edge Function deployment, although it is not
served as website files by Netlify.

6. PRICING RULES
----------------
- ₹20: one simple information-only page with no advanced features.
- ₹50: Basic website, up to 3 pages.
- ₹100: Standard website, 4–6 pages.
- ₹200: Premium website, 7+ pages or an advanced feature such as store, accounts,
  booking, online payments, database or integrations.

The enquiry form calculates an estimate. The database trigger recalculates the
saved quote. The form does not charge a customer. A receipt upload is optional.

7. WHAT WORKS WHERE
-------------------
Without Supabase configuration:
- Website navigation, service search, pricing estimate and side menu.
- AI chat window opens, but AI replies need the Supabase key and deployed function.

After Supabase publishable key + SQL migration:
- Guest enquiries, optional accounts/workspace and private receipt uploads.

After OpenAI API key + Edge Function deployment:
- Real Palindroid Assist AI replies for guests and signed-in users.

SECURITY
--------
- Browser publishable/anon key is designed for browser use with RLS enabled.
- Never expose service_role/secret keys or OPENAI_API_KEY in frontend files.
- Anonymous visitors can insert enquiries, but cannot read enquiry records or receipts.
- Signed-in users can read only enquiries linked to their account.
