# Testet online – vendosja

1. Supabase: projekt i ri > SQL Editor: ekzekuto `supabase/schema.sql`, pastaj `supabase/seed_testet.sql`.
2. Shto veten mësues: `insert into admins values ('email@yt.com');` dhe krijo përdoruesin te Authentication > Users (çaktivizo "Allow new users to sign up").
3. Kodet e grupeve (aktualisht NDRYSHO-A/B/C): `update groups set code_hash=encode(digest(upper('KODI-IM-A'),'sha256'),'hex') where id='A';`
4. Funksioni: `supabase functions deploy test-api --no-verify-jwt`
5. `config.js`: shto URL dhe anon key. Kopjo `testi.html`, `admin-testet.html`, `testet.css`, `config.js` në rrënjën e repos GitHub.
6. Te `index.html` shto lidhjet (shih mesazhin).
