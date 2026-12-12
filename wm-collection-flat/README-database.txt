============================================================
WM COLLECTIONS - DATABASE SETUP (Supabase, free)
============================================================

WHAT THIS IS
------------
The website files work right now with a simple data file
(islamic-decor-lamps.js). That is the easy way to
add products: edit that ONE file, save, and the product
appears on the homepage, category page and in search.

For the LIVE store, orders, customer records, contact
messages and newsletter signups need a real database so
you actually RECEIVE them. We will use Supabase
(free PostgreSQL database). This folder contains the
complete ready-made database structure:

  schema.sql   <- run this once in Supabase

No fake keys are included anywhere. The site will be
connected using YOUR OWN Supabase project URL and anon
(public) key when we go live.

STEP-BY-STEP: CREATE YOUR FREE SUPABASE PROJECT
----------------------------------------------
1. Go to https://supabase.com and sign up (free).
2. Click "New project". Give it a name, e.g.
   "wm-collection", set a strong database password
   (save it somewhere safe), choose the region closest
   to Pakistan, and create the project.
3. Wait about a minute for the project to be ready.
4. In the left menu open "SQL Editor" -> "New query".
5. Open schema.sql from this folder, copy ALL
   of it, paste it into the SQL Editor, and click "Run".
   This creates all tables:
     categories, products, articles, customers,
     orders, order_items, contact_messages,
     newsletter_subscribers
   It also adds the Islamic Decor Lamps category, the
   place_order() function checkout uses to save an order
   and its items together, and the track_order() function
   used by the customer tracking page (Order ID + phone).
6. No admin user to create here. Your admin password is
   set by YOU on first visit to admin.html on the live
   site ("New Password" + "Retype New Password"); only a
   bcrypt hash is stored (admin_credentials table).
7. In the left menu open "Project Settings" -> "API".
   Copy these two values:
     - Project URL        (looks like
       https://xxxxxxxx.supabase.co)
     - anon public key    (a long key, safe for the
       website frontend - row level security in
       schema.sql protects the data)
   NEVER share or publish the "service_role" key.
   That key is secret and must never go in website code.

CONNECTING THE WEBSITE (2 minutes, do it before live)
------------------------------------------------------
1. Open supabase-config.js in the website folder.
2. Paste your Project URL and anon public key there.
3. Save and re-upload/redeploy the site. Done - the
   site is now in LIVE MODE:
- Every checkout order is saved in orders + order_items
  with status "pending" and appears in admin.html
  (click "Admin" in the site menu; first visit sets your
  password, then log in with it) with a red new-order
  badge. You confirm / dispatch / deliver from
  admin.html; the customer sees each step live on
  track-order.html (Order ID + phone).
- Keep admin.html open with alerts enabled: it checks
  every 30 seconds, beeps and notifies on new orders.
- ORDER EMAIL to wmcollectionsfsd@gmail.com (full order
  details): code is in supabase/functions/order-email/
  but it sends NOTHING until you activate it once -
  Resend account + deploy function + set secrets +
  Database Webhook on INSERT into orders. Exact steps
  are in README.txt, section "ORDER EMAIL ALERTS".
  Do a test order after activating and check the inbox.

Until supabase-config.js is filled, the site is in
LOCAL TEST MODE: orders save only in the visitor's own
browser, so admin/tracking work only on that same
browser. Do not take real orders in test mode - the
customer's WhatsApp order message is then your only
alert.

ADDING PRODUCTS LATER
---------------------
Edit islamic-decor-lamps.js (name, price, image,
details) and put the picture (WebP) in . It then
appears on the homepage, category page and search.
