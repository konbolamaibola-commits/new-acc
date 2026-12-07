# Palindroid Client Portal — Setup Guide

This pack contains the website front end, Supabase database setup, and a secure AI assistant function.

## 1. Preview the website first

1. Extract the ZIP.
2. Open the extracted `Palindroid-Client-Portal` folder.
3. Double-click `index.html`.

The website design, service search, filters, navigation, FAQ dropdowns, and visual interface work in preview mode. Sign-in, saving project requests, the private workspace, and AI replies need your own Supabase configuration.

## 2. Connect your Supabase project

You mentioned that you already connected Supabase to your site. Use that existing project if it is the one you want Palindroid to use.

1. Open your Supabase project dashboard.
2. Find the project URL and the **publishable** API key in the Connect / API Keys area.
3. Open `config.js` in a text editor.
4. Replace these two placeholders:

```js
export const SUPABASE_URL = "https://YOUR_PROJECT_REF.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "YOUR_SUPABASE_PUBLISHABLE_KEY";
```

Use the URL and publishable key from your own project. The publishable key is intended for browser apps when Row Level Security (RLS) is enabled. **Never put a Supabase secret/service-role key or an OpenAI API key in `config.js`.**

Reference: https://supabase.com/docs/guides/getting-started/api-keys

## 3. Create the project requests table

1. In Supabase, open **SQL Editor**.
2. Choose **New query**.
3. Open `supabase/schema.sql` from this ZIP.
4. Copy all of its contents into the SQL Editor.
5. Click **Run**.

This creates `project_requests` and adds Row Level Security policies so signed-in users can create and view only their own requests. Do not remove the RLS policies.

## 4. Set up email sign-in

In Supabase, open **Authentication → URL Configuration** and add your deployed website URL to the allowed redirect/site URLs when required. For local testing, the local file URL may not be accepted by all auth flows; use a local static server or your deployed HTTPS URL.

Email confirmation may be enabled. If it is, a new account must confirm its email before it can sign in.

## 5. Turn on the AI project guide securely

The AI key must stay on the server. This pack includes a Supabase Edge Function at:

`supabase/functions/ai-assistant/index.ts`

Recommended setup using the Supabase CLI:

1. Install the Supabase CLI using the official instructions: https://supabase.com/docs/guides/cli
2. Open a terminal in the extracted `Palindroid-Client-Portal` folder.
3. Sign in and link the folder to your existing Supabase project:

```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
```

4. Add your OpenAI API key as a Supabase function secret. Do not paste it into website JavaScript or commit it to GitHub:

```bash
supabase secrets set OPENAI_API_KEY=your_actual_key
supabase secrets set OPENAI_MODEL=gpt-6.2-astra
```

5. Deploy the function:

```bash
supabase functions deploy ai-assistant
```

The function verifies that the request is signed in and calls the OpenAI Responses API from the server. If your API account does not have access to the default model, change `OPENAI_MODEL` to a model available to your API account.

Official references:
- OpenAI API key safety: https://developers.openai.com/api/docs/quickstart
- OpenAI Responses API: https://developers.openai.com/api/docs/guides/text
- Supabase Edge Functions: https://supabase.com/docs/guides/functions
- Supabase Edge Function secrets: https://supabase.com/docs/guides/functions/secrets

An API key may incur usage charges depending on the account and provider terms. Follow the provider's account and age requirements; have a parent or guardian manage any account or billing step that requires an adult.

## 6. Publish with Netlify

For this static site, the `netlify.toml` file already sets the publish directory to the repository root.

1. Put all files and folders from this pack in the root of your GitHub repository.
2. Commit and push the files.
3. In Netlify, import that GitHub repository.
4. Deploy. The `index.html` file is at the repository root.

## 7. Publish with Cloudflare Pages

1. Put all files and folders from this pack in the root of your GitHub repository.
2. Connect the repository to Cloudflare Pages.
3. Choose **None** as the framework preset, leave the build command blank, and set the output directory to `.`.
4. Deploy.

## What is included and what is not

Included:
- Emerald/black Palindroid website
- Searchable and filterable service catalogue
- Three-dot menu with shortcuts to Workspace, AI guide, FAQ, About, and Contact
- Supabase email/password sign-up and sign-in
- Project request form that saves to Supabase
- Private workspace that lists the signed-in user's requests
- AI project planning chat through a Supabase Edge Function
- Responsive mobile layout

Not included / needs a later setup:
- Admin dashboard for managing every client's project
- Email notifications
- Payment processing
- File uploads
- Live project messaging
- Production rate limiting / abuse monitoring for the AI endpoint
- A public privacy policy and terms written for your actual business

The service examples and plan descriptions are illustrative. Confirm your actual scope, prices, timelines, policies, privacy notice, and contact details before accepting real customer requests.
