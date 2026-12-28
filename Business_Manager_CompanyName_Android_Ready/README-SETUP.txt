BUSINESS MANAGER - PHASE 1 / WEB + MOBILE PACKAGE
=================================================

This is a separate Business Manager application. Use a NEW Supabase project.
Do not point it at the existing Dos Electronics Laptop Stock Supabase project.
No existing Dos Electronics application or data is modified by this package.

WEB APP
-------
- Responsive pages for desktop, tablet and mobile.
- PWA manifest, app icons, service worker and install metadata.
- Customers can install the web app from a supported mobile browser after HTTPS
  deployment. Account features and live data require internet access.

PAGES
-----
index.html                 Public landing page
login.html                 Company / admin login
register.html              Business registration request
pending-approval.html      Pending approval screen
company-dashboard.html     Starter company workspace
super-admin.html           Super Admin approval panel
offline.html               Offline fallback
manifest.webmanifest       PWA install metadata
sw.js                      Static-shell service worker
pwa-register.js            Service worker registration
js/config.js               New Supabase project configuration
database/phase1-schema.sql New-project database schema and RLS policies

SUPABASE SETUP
--------------
1. Create a NEW Supabase project specifically for Business Manager.
2. Run database/phase1-schema.sql in that NEW project's SQL Editor.
3. Enable Email in Authentication > Providers.
4. Configure Authentication > URL Configuration with the deployed HTTPS URL.
5. Put the new project URL and publishable/anon key in js/config.js.
6. Create your first user, confirm email if enabled, then add that user to
   public.platform_admins using the SQL instruction in the original setup flow.
7. Never put the service_role key or database password in frontend code.
8. Test two separate companies and confirm they cannot read each other's data.

ANDROID / PLAY STORE
--------------------
See ANDROID-PLAY-STORE-GUIDE.txt. This ZIP is not a signed Android App Bundle.
Use Node.js + Android Studio to generate and sign the .aab. Google Play upload
requires a separate developer account and Play Console submission.

PHASE 1 LIMITATIONS
-------------------
This remains a Phase 1 foundation, not a finished commercial SaaS. Company
registration, approval and basic workspace flows are scaffolded. Full business
modules, team invitations, password reset, account/data deletion, billing,
production audit triggers, rate limiting, monitoring, privacy policy and
production security testing remain before public commercial launch.

PWA OFFLINE BEHAVIOUR
---------------------
The service worker caches only static app-shell files. It never caches Supabase
API/auth/storage responses. Live login and company records need internet access.
