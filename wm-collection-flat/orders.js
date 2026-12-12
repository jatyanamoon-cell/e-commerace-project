/* ============================================================
   WM COLLECTIONS - orders.js
   Order storage + status flow + tracking + admin data layer.

   Status flow (admin moves it forward step by step):
     pending -> confirmed -> out_for_delivery -> delivered
     (admin can also cancel a pending/confirmed order)

   Two modes:
   1) Supabase connected (supabase-config.js filled):
      orders are saved in the real database, so the customer
      (any phone) and the admin (any device) see the SAME
      orders and statuses. This is the mode for going live.
   2) Local test mode (config empty):
      orders are saved in this browser's localStorage only.
      Admin panel + tracking work on the SAME browser/device
      for testing. A customer's order will NOT appear on the
      admin's phone in this mode.
   ============================================================ */
(function(){
"use strict";

const STATUSES=["pending","confirmed","out_for_delivery","delivered"];
const STATUS_LABEL={
  pending:"Order Placed (Pending)",
  confirmed:"Confirmed",
  out_for_delivery:"Out for Delivery",
  delivered:"Delivered",
  cancelled:"Cancelled"
};
const NEXT_STATUS={pending:"confirmed",confirmed:"out_for_delivery",out_for_delivery:"delivered"};
const NEXT_LABEL={pending:"Confirm Order",confirmed:"Mark Out for Delivery",out_for_delivery:"Mark Delivered"};

const cfg=window.WM_SUPABASE||{};
const sbUrl=(cfg.url||"").replace(/\/+$/,"");
const sbKey=cfg.anonKey||"";
const supabaseOn=!!(sbUrl&&sbKey);

const ORDERS_KEY="wm_orders";
const ADMIN_TOKEN_KEY="wm_admin_token";

function normPhone(p){ const d=String(p||"").replace(/\D/g,""); return d.length>10?d.slice(-10):d; }
function newOrderId(){
  const t=Date.now().toString(36).toUpperCase().slice(-6);
  const r=Math.random().toString(36).toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,4);
  return "WM-"+t+r;
}
function fmtDate(iso){
  if(!iso) return "";
  const d=new Date(iso); if(isNaN(d)) return "";
  return d.toLocaleString("en-GB",{day:"numeric",month:"short",year:"numeric",hour:"numeric",minute:"2-digit",hour12:true});
}

/* ---------- local storage ---------- */
function localOrders(){
  try{ return JSON.parse(localStorage.getItem(ORDERS_KEY))||[]; }catch(e){ return []; }
}
function saveLocalOrders(list){ localStorage.setItem(ORDERS_KEY,JSON.stringify(list)); }

/* ---------- Supabase REST helpers ---------- */
function sbHeaders(token,extra){
  return Object.assign({
    "apikey":sbKey,
    "Authorization":"Bearer "+(token||sbKey),
    "Content-Type":"application/json"
  },extra||{});
}
async function sbFetch(path,opts){
  const res=await fetch(sbUrl+path,opts);
  const text=await res.text();
  let data=null; try{ data=text?JSON.parse(text):null; }catch(e){}
  if(!res.ok){
    throw new Error((data&&data.message)||("Database error ("+res.status+")"));
  }
  return data;
}
function rowToOrder(r){
  const c=r.customer||{};
  return {
    id:r.order_code, dbId:r.id, date:r.created_at, status:r.status,
    history:r.status_history||[{status:"pending",at:r.created_at}],
    customer:{name:r.customer_name,phone:r.customer_phone,city:r.customer_city,
              address:r.customer_address,deliveryArea:r.delivery_area||""},
    paymentMethod:r.payment_method,
    items:(r.order_items||[]).map(i=>({name:i.product_name,price:Number(i.unit_price),qty:i.quantity})),
    subtotal:Number(r.subtotal), shipping:Number(r.shipping), total:Number(r.total)
  };
}

/* ---------- public API ---------- */
async function placeOrder(order){
  order.id=order.id||newOrderId();
  order.date=order.date||new Date().toISOString();
  order.status="pending";
  order.history=[{status:"pending",at:order.date}];
  if(supabaseOn){
    /* One atomic RPC: the orders table has no public SELECT
       policy, so a direct insert with return=representation
       would be rejected by row-level security, and separate
       order/item inserts could leave an order with no items.
       place_order() (schema.sql) inserts both in a
       single transaction and forces status "pending". */
    await sbFetch("/rest/v1/rpc/place_order",{method:"POST",
      headers:sbHeaders(null),
      body:JSON.stringify({
        p_order:{
          order_code:order.id,
          customer_name:order.customer.name||"",
          customer_phone:order.customer.phone||"",
          customer_city:order.customer.city||"Faisalabad",
          customer_address:order.customer.address||"",
          delivery_area:order.customer.deliveryArea||"",
          payment_method:order.paymentMethod||"Cash on Delivery"
        },
        p_items:(order.items||[]).map(i=>({
          product_name:i.name, unit_price:i.price, quantity:i.qty
        }))
      })});
  }else{
    const list=localOrders(); list.unshift(order); saveLocalOrders(list);
  }
  try{ localStorage.setItem("wm_last_order",JSON.stringify(order)); }catch(e){}
  return order;
}

async function trackOrder(orderId,phone){
  const id=String(orderId||"").trim().toUpperCase();
  const ph=normPhone(phone);
  if(!id||ph.length<10) return null;
  if(supabaseOn){
    const rows=await sbFetch("/rest/v1/rpc/track_order",{method:"POST",
      headers:sbHeaders(null),
      body:JSON.stringify({p_order_code:id,p_phone:ph})});
    if(!rows||!rows.length) return null;
    return rowToOrder(rows[0]);
  }
  const o=localOrders().find(x=>x.id.toUpperCase()===id&&normPhone(x.customer&&x.customer.phone)===ph);
  return o||null;
}

/* ---------- admin ---------- */
/* Hidden admin: NO admin link anywhere on the public site.
   Owner opens /admin directly (www.wmcollections.store/admin).
   First visit: he chooses his own username + New Password +
   Retype. Live mode: password stored ONLY as a bcrypt hash in
   Supabase (admin_credentials, see schema.sql) via
   admin_setup_credentials(); login (username + password)
   returns a random session token (only its SHA-256 hash is
   stored server-side, 12-hour expiry). Local test mode:
   username + SHA-256 password hash in this browser only. */
async function adminPasswordIsSet(){
  if(supabaseOn){
    const v=await sbFetch("/rest/v1/rpc/admin_password_is_set",
      {method:"POST",headers:sbHeaders(null),body:"{}"});
    return !!v;
  }
  return !!(localStorage.getItem("wm_admin_username")&&localStorage.getItem("wm_admin_pass_hash"));
}
async function adminSetupPassword(username,password){
  username=String(username||"").trim();
  if(username.length<3) throw new Error("Username must be at least 3 characters");
  if(!password||password.length<8)
    throw new Error("Password must be at least 8 characters");
  if(supabaseOn){
    const token=await sbFetch("/rest/v1/rpc/admin_setup_credentials",
      {method:"POST",headers:sbHeaders(null),
       body:JSON.stringify({p_username:username,p_password:password})});
    if(!token) throw new Error("Admin setup failed");
    sessionStorage.setItem(ADMIN_TOKEN_KEY,token);
    return true;
  }
  if(localStorage.getItem("wm_admin_username"))
    throw new Error("Admin username is already set. Please log in.");
  localStorage.setItem("wm_admin_username",username);
  localStorage.setItem("wm_admin_pass_hash",await sha256(password));
  sessionStorage.setItem(ADMIN_TOKEN_KEY,"local");
  return true;
}
async function adminLogin(username,password){
  username=String(username||"").trim();
  if(supabaseOn){
    const token=await sbFetch("/rest/v1/rpc/admin_login_credentials",
      {method:"POST",headers:sbHeaders(null),
       body:JSON.stringify({p_username:username,p_password:password})});
    if(!token) throw new Error("Wrong username or password");
    sessionStorage.setItem(ADMIN_TOKEN_KEY,token);
    return true;
  }
  const savedUser=localStorage.getItem("wm_admin_username");
  const saved=localStorage.getItem("wm_admin_pass_hash");
  if(!savedUser||!saved) throw new Error("Set your admin username and password first");
  if(savedUser!==username||saved!==await sha256(password))
    throw new Error("Wrong username or password");
  sessionStorage.setItem(ADMIN_TOKEN_KEY,"local");
  return true;
}
async function adminChangePassword(currentPassword,newPassword){
  if(!newPassword||newPassword.length<8)
    throw new Error("New password must be at least 8 characters");
  if(supabaseOn){
    const token=sessionStorage.getItem(ADMIN_TOKEN_KEY);
    await sbFetch("/rest/v1/rpc/admin_change_password",
      {method:"POST",headers:sbHeaders(null),
       body:JSON.stringify({p_token:token,p_current_password:currentPassword,
         p_new_password:newPassword})});
    return true;
  }
  const saved=localStorage.getItem("wm_admin_pass_hash");
  if(!saved||saved!==await sha256(currentPassword))
    throw new Error("Current password is wrong");
  localStorage.setItem("wm_admin_pass_hash",await sha256(newPassword));
  return true;
}
function adminLoggedIn(){ return !!sessionStorage.getItem(ADMIN_TOKEN_KEY); }
async function adminLogout(){
  const token=sessionStorage.getItem(ADMIN_TOKEN_KEY);
  sessionStorage.removeItem(ADMIN_TOKEN_KEY);
  if(supabaseOn&&token){
    try{ await sbFetch("/rest/v1/rpc/admin_logout",{method:"POST",
      headers:sbHeaders(null),body:JSON.stringify({p_token:token})}); }catch(e){}
  }
}
async function sha256(text){
  if(window.crypto&&crypto.subtle){
    const buf=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,"0")).join("");
  }
  let h=0; for(let i=0;i<text.length;i++){ h=(h<<5)-h+text.charCodeAt(i); h|=0; }
  return "fallback-"+h;
}

async function adminListOrders(){
  if(supabaseOn){
    const token=sessionStorage.getItem(ADMIN_TOKEN_KEY);
    const rows=await sbFetch("/rest/v1/rpc/admin_list_orders",
      {method:"POST",headers:sbHeaders(null),
       body:JSON.stringify({p_token:token})});
    return (rows||[]).map(r=>rowToOrder(Object.assign({},r,
      {order_items:r.order_items||[]})));
  }
  return localOrders();
}

async function adminSetStatus(order,newStatus){
  const at=new Date().toISOString();
  const history=(order.history||[]).concat([{status:newStatus,at:at}]);
  if(supabaseOn){
    const token=sessionStorage.getItem(ADMIN_TOKEN_KEY);
    await sbFetch("/rest/v1/rpc/admin_update_order_status",
      {method:"POST",headers:sbHeaders(null),
       body:JSON.stringify({p_token:token,p_order_code:order.id,
         p_status:newStatus})});
  }else{
    const list=localOrders();
    const o=list.find(x=>x.id===order.id);
    if(o){ o.status=newStatus; o.history=history; saveLocalOrders(list); }
  }
  order.status=newStatus; order.history=history;
  return order;
}

window.WMOrders={
  STATUSES,STATUS_LABEL,NEXT_STATUS,NEXT_LABEL,
  supabaseOn,normPhone,newOrderId,fmtDate,
  placeOrder,trackOrder,
  adminLogin,adminSetupPassword,adminChangePassword,adminLoggedIn,adminLogout,adminPasswordIsSet,
  adminListOrders,adminSetStatus
};
})();
