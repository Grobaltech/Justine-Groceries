# Fresh stall
1. Create a Supabase project. Run `supabase/schema.sql` in the SQL editor.
2. Authentication: turn off new sign-ups, then add a user for each sister.
3. Make the owner: `update profiles set role='owner' where id=(select id from auth.users where email='OWNER_EMAIL');`
4. Copy `.env.example` to `.env` and add your project URL and anon key.
5. `npm install`, then `npm run dev`.
6. Cloudflare Pages: connect the GitHub repo, build command `npm run build`, output `dist`, and add the two VITE_ variables.
