/* ============================================================
   WM COLLECTIONS - Supabase connection (fill these 2 values)
   ------------------------------------------------------------
   After creating your free Supabase project and running
   schema.sql, paste here:
     url     = Project URL   (https://xxxxxxxx.supabase.co)
     anonKey = anon public key (safe for frontend; row-level
               security in schema.sql protects the data)
   NEVER put the service_role key here - it is secret.

   Leave both empty ("") to run in local test mode:
   orders are then saved only in the visitor's own browser
   (localStorage) - fine for testing, NOT for real orders.
   See README.txt / README-database.txt.
   ============================================================ */
window.WM_SUPABASE = {
  url: "",
  anonKey: ""
};
