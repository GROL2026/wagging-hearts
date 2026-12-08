# Wagging Hearts Club: setup notes

## Done
Supabase project, closed signups, admin users, database tables and photo storage, and the keys in `js/config.js`.

## Still to do
1. **GoatCounter:** create a site for the club, then put its code in `js/config.js` as `GOATCOUNTER_CODE`.
2. **Contact form (optional, free):** get an access key at web3forms.com. Put it in `js/config.js` as `WEB3FORMS_KEY`, and set `CONTACT_EMAIL`.
3. **GitHub Pages:** repo Settings > Pages, source `main` and `/ (root)`, custom domain `wagginghearts.fairclouds.com`, then Enforce HTTPS.
4. **Keep-awake ping:** repo Settings > Secrets and variables > Actions, add `SUPABASE_URL` and `SUPABASE_ANON_KEY` (the publishable key). A daily job keeps the free Supabase project from pausing.
5. **GoDaddy DNS:** CNAME record, name `wagginghearts`, value `grol2026.github.io`.

## Using it
Admin page: https://wagginghearts.fairclouds.com/admin/
Sign in, add teams on the Teams tab, upload photos on the Photos tab. Changes show on the public site right away.
