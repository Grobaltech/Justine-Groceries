# Justine’s Groceries

A Luganda-first, phone-first grocery shop app built with React, Vite and Supabase.

## Cloudflare Pages deployment

Connect this GitHub repository to Cloudflare Pages:

- Framework preset: **Vite**
- Build command: **npm run build**
- Build output directory: **dist**
- Production branch: **main**

Add these environment variables in Cloudflare Pages → Settings → Environment variables (Production and Preview as needed):

- VITE_SUPABASE_URL = https://tkhavvmijmwajtcyqklm.supabase.co
- VITE_SUPABASE_ANON_KEY = the Chef Godwin project's public anon/publishable key.

Never put a Supabase service-role or secret key in this browser application.

## Shared Chef Godwin database

This app must use the existing **Chef Godwin** Supabase project, ref **tkhavvmijmwajtcyqklm**. Do not create another Supabase project. The app uses grocery-prefixed tables and functions so it does not collide with the existing Chef Godwin website/CRM tables such as customers, payments and staff_profiles.

1. Open the Chef Godwin Supabase SQL Editor and review/run supabase/schema.sql. It is additive and only creates grocery_* objects.
2. Create Justine's login under Supabase Authentication. Keep public sign-ups disabled.
3. Provision her grocery role profile (replace the email):

   `insert into public.grocery_profiles(id,name,role) select id,'Justine','owner' from auth.users where email='JUSTINE_AUTH_EMAIL' on conflict(id) do update set name=excluded.name,role=excluded.role;`

4. Add the Cloudflare environment variables above and deploy.

Only Auth users with a grocery_profiles row can access the grocery application data.

## Local development

```bash
cp .env.example .env
npm install
npm run dev
```

Cloudflare Pages SPA routing is configured in public/_redirects. Luganda speech recognition/synthesis depends on the actual phone and browser; touch controls remain available.

