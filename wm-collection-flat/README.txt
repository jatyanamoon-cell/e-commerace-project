============================================================
WM COLLECTIONS - ISLAMIC DECOR LAMPS (Static HTML/CSS/JS)
============================================================

This is the FINAL, complete, self-contained website.
One category only: Islamic Decor Lamps (15 designs,
Rs 1,499 per piece). Delivery Rs 200 in Faisalabad,
free within University of Agriculture Faisalabad (UAF).
Contact: wmcollectionsfsd@gmail.com
Phone / WhatsApp / JazzCash / Easypaisa: +92 3296036186

HOW TO RUN IN VS CODE (local check)
-----------------------------------
1. Put this whole folder in VS Code (File > Open Folder).
2. Install the "Live Server" extension.
3. Right-click index.html > "Open with Live Server".
   (Opening index.html directly in the browser also works.)

HOW TO TAKE IT LIVE YOURSELF (free hosting)
-------------------------------------------
Option A - Netlify (easiest):
1. Go to app.netlify.com and sign up (free).
2. Drag and drop this whole folder onto the Netlify
   dashboard ("Sites" > drop zone). Site goes live in
   under a minute with a free netlify.app link.
3. To use your own domain: Site settings > Domain
   management > Add custom domain, then follow the
   DNS steps shown (add the records at your domain
   registrar). HTTPS is automatic and free.

Option B - Vercel:
1. Go to vercel.com, sign up, "Add New > Project".
2. Upload/import this folder (or push it to GitHub
   first and import the repo). Framework preset:
   "Other". Deploy. vercel.json in this folder already
   routes /admin to the admin panel, so
   your-project.vercel.app/admin works immediately.
3. Add www.wmcollections.store in Settings > Domains
   and add the DNS records Vercel shows at your domain
   registrar. After that your admin address is
   https://www.wmcollections.store/admin

Option C - GitHub Pages:
1. Create a GitHub repo, upload all files in this
   folder to it.
2. Repo Settings > Pages > deploy from main branch.
3. Add your custom domain there if you want.

IMPORTANT BEFORE GOING LIVE
---------------------------
1. Domain: SEO tags and sitemap.xml already use your
   domain https://www.wmcollections.store/ - no change
   needed. Just point that domain to your hosting
   (Vercel/Netlify domain settings + DNS at registrar).
2. Orders + tracking + admin (see next section):
   payment is Cash on Delivery or JazzCash/Easypaisa
   transfer to +92 3296036186 with screenshot on WhatsApp.
   For REAL orders from customers' phones to reach you,
   connect the free Supabase database - follow
   README-database.txt, then paste the Project
   URL + anon key into supabase-config.js.
3. Test one full order yourself after going live:
   place it, confirm it at /admin (see below), and track it on
   track-order.html.

ORDER TRACKING + ADMIN PANEL (how you know an order came)
---------------------------------------------------------
Customer side:
- Checkout creates a unique Order ID (e.g. WM-ABC1234)
  with status "Order Placed (Pending)".
- Confirmation page shows the Order ID big, a Track
  button, and a "Send Order on WhatsApp" button that
  sends you the full order details on +92 3296036186.
- track-order.html: customer enters Order ID + phone
  and sees the live timeline with dates/times:
  Order Placed -> Confirmed -> Out for Delivery ->
  Delivered.

Admin side - HIDDEN, direct URL only:
- There is NO admin link/button anywhere on the public
  site (not in the header, sidebar, mobile menu or
  footer). Customers cannot see or click their way in.
- To open it, type your site address + /admin, e.g.
  https://www.wmcollections.store/admin
  (On the free Vercel/Netlify link it is the same:
  your-link.vercel.app/admin .)
  Routing is already configured: vercel.json (Vercel),
  _redirects (Netlify/Cloudflare Pages) and .htaccess
  (Apache/LiteSpeed) all send /admin to admin.html.
  Locally in VS Code Live Server, open admin.html
  directly (Live Server has no /admin rewrite).
- FIRST TIME at /admin: setup form asks you to choose
  your own USERNAME, then New Password + Retype New
  Password. You set these yourself, once. The password
  is stored hashed (bcrypt in Supabase live mode,
  SHA-256 hash in local test mode) - never plain text.
- AFTER THAT: every visit to /admin asks for that same
  username + password. They stay valid until you change
  the password inside the panel ("Change Password"
  section: current password + new password + retype).
- Forgot username/password? In Supabase SQL Editor run:
  delete from public.admin_credentials;
  then /admin shows the first-time setup form again.
- New orders show at the top with a red badge count of
  pending orders, full customer name/phone/address/
  items/total/payment, and a WhatsApp-the-customer button.
- Buttons move each order forward: Confirm Order ->
  Mark Out for Delivery -> Mark Delivered (or Cancel).
  The customer sees every change on the tracking page.
- Keep the /admin page open and tap "Enable New-Order
  Alerts": it checks every 30 seconds, beeps, shows a
  browser notification and updates the badge/title.

IMPORTANT - local test mode vs live mode:
- As delivered, supabase-config.js is EMPTY, so the
  site runs in LOCAL TEST MODE: orders save only in the
  browser where they were placed. Admin panel and
  tracking then work only on that same browser/device -
  a real customer's order will NOT appear on your phone.
  The WhatsApp button on the confirmation page is the
  instant alert in this mode.
- LIVE MODE: create the free Supabase project, run
  schema.sql, and put the Project URL + anon key
  in supabase-config.js (steps in
  README-database.txt). No Supabase Auth user is
  needed - your admin username + password are set by
  you on first visit to /admin (above). After that, every
  customer's order appears in your admin panel on any
  device, and tracking works from any phone.

ORDER EMAIL ALERTS (one-time activation by YOU)
------------------------------------------------
When a customer places an order, you want an email at
wmcollectionsfsd@gmail.com with the full details:
articles bought, payment total + method, customer name,
phone/WhatsApp and complete address. The code for this
is ready (supabase/functions/order-email/index.ts) but
EMAIL DOES NOT SEND BY ITSELF. A static website cannot
send email alone - it needs an email service. Activate
once, free tier is enough:
1. Create a free account at resend.com. Verify your
   sending domain there (DNS records they show you), or
   use their test sender while testing. Create an API key.
2. Install the Supabase CLI (supabase.com/docs/guides/cli),
   log in, and from this folder run:
     supabase functions deploy order-email --no-verify-jwt
     supabase secrets set RESEND_API_KEY=re_your_key
     supabase secrets set ORDER_NOTIFY_EMAIL=wmcollectionsfsd@gmail.com
     supabase secrets set ORDER_FROM_EMAIL="WM Collections <orders@your-domain>"
     supabase secrets set WEBHOOK_SECRET=pick-a-long-random-string
3. Supabase Dashboard -> Database -> Webhooks -> Create:
   table = orders, event = INSERT, type = HTTP Request,
   URL = your function URL
   (https://YOUR-PROJECT.supabase.co/functions/v1/order-email),
   add header: x-webhook-secret = the same random string.
4. Place a test order on the live site. The email should
   arrive at wmcollectionsfsd@gmail.com within a minute.
   If not: Supabase Dashboard -> Edge Functions ->
   order-email -> Logs shows the exact error.
Until this is activated, NO order email is sent - your
alerts are the admin panel badge/beep (keep it open) and
the customer's "Send Order on WhatsApp" button.

FOLDER STRUCTURE
----------------
index.html                  Homepage (featured + shop + articles)
islamic-decor-lamps.html    Islamic Decor Lamps category page
articles.html               All articles page
contact.html                Contact page
order-confirmation.html     Shown after placing an order
track-order.html            Customer live order tracking
admin.html                  ADMIN ONLY: orders + status control
privacy-policy.html         Legal pages (linked in footer)
cookie-policy.html
terms-and-conditions.html
disclaimer.html
refund-return-policy.html
shipping-delivery-policy.html
robots.txt                  SEO: tells Google what to index
sitemap.xml                 SEO: list of all pages for Google
style.css               All design / animation styles
main.js                  Cart, search, animations, checkout
orders.js                Order saving, status flow, tracking
supabase-config.js       <-- Paste Supabase URL + anon key here
track.js / admin.js   Tracking page / admin panel logic
islamic-decor-lamps.js <-- Lamp products (edit here)
articles.js            <-- Articles (edit daily)
schema.sql         Database structure (Supabase)
supabase/functions/order-email/  Order email alert code
                            (deploy + activate, see above)
README-database.txt How to set up free database
                     Logo, category + product pictures (WebP)

HOW TO ADD / CHANGE A LAMP (only edit ONE file)
-----------------------------------------------
Edit islamic-decor-lamps.js:
1. Copy a product block, paste at the TOP of the list.
2. Change id, name, price, image and details.
3. Put the product picture (WebP) in .
Save - it automatically appears on the homepage,
category page and search. No other file needs editing.

PRICES & DELIVERY (already set in the site)
-------------------------------------------
Lamp price: Rs 1,499 per piece.
Delivery: Rs 200 in Faisalabad; FREE within
University of Agriculture Faisalabad (UAF).
Delivery is currently only in Faisalabad.

SEO + ADVERTISING / CSP (added 2026-12-12)
------------------------------------------
SEO: titles/descriptions/keywords/Open Graph on every page,
schema.org Store + Product list + FAQ on home & category
pages, sitemap.xml, robots.txt, keyword alt text, internal
links. Domain placeholder https://www.wmcollections.store/
must still be find-and-replaced with the real domain in all
.html files, sitemap.xml and robots.txt before going live.
Target keywords: Islamic decor lamps Pakistan, Islamic
calligraphy LED lamp, Bismillah/Allah/Ayat ul Kursi lamp,
Ramadan & Eid gift lamp, decorative lamp Faisalabad,
cash on delivery. (Chosen from competitor listings -
kaisz.pk, pkmall.pk - traffic volumes not verified.)

AD NETWORKS / ANALYTICS / CSP:
- Apache/LiteSpeed hosting: .htaccess sets the CSP +
  security headers. Netlify/Cloudflare Pages: _headers does
  the same. GitHub Pages ignores both files.
- Pre-allowed trusted domains: Google AdSense/Ad Manager
  (googlesyndication, doubleclick, googleadservices),
  Google Analytics + Tag Manager, Google Fonts, jsDelivr,
  unpkg, cdnjs, Cloudflare challenge, Supabase, WhatsApp.
  Supports banner, native, pop-up, interstitial and iframe
  ads from those networks.
- ADDING A NEW AD NETWORK: open .htaccess (and _headers),
  find the CSP line, add the provider's domains to
  script-src (their JS), frame-src (iframe ads) and
  connect-src (their tracking calls). Upload, hard-refresh,
  check browser console (F12) for "Refused to load" errors
  and add only the exact domains named there. Do NOT set
  default-src * and do not delete the CSP.
- ads.txt: replace the placeholder with your real AdSense
  publisher line when approved.
- CLOUDFLARE: turn OFF Rocket Loader and Auto Minify for
  JavaScript (Speed > Optimization), or exclude ad scripts;
  site scripts already carry data-cfasync="false" so Rocket
  Loader leaves them alone. If ads break behind Cloudflare,
  disable Rocket Loader first, then check CSP console errors.
- ANALYTICS: paste your GA4/GTM tag in <head> of each page;
  googletagmanager/google-analytics are already allowed.
