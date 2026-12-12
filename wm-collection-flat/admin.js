/* WM Collections - admin panel: new-order alerts + status control */
(function(){
"use strict";
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money=n=>"Rs "+Number(n).toLocaleString("en-PK");
let orders=[], filter="all", knownIds=null, pollTimer=null;

function toast(msg){
  let t=$("#toast");
  if(!t){ t=document.createElement("div"); t.id="toast"; t.className="toast"; document.body.appendChild(t); }
  t.textContent=msg; t.classList.add("show");
  setTimeout(()=>t.classList.remove("show"),3200);
}
function beep(){
  try{
    const ctx=new (window.AudioContext||window.webkitAudioContext)();
    const o=ctx.createOscillator(), g=ctx.createGain();
    o.connect(g); g.connect(ctx.destination);
    o.frequency.value=880; g.gain.value=0.12;
    o.start(); o.stop(ctx.currentTime+0.35);
  }catch(e){}
}
function notifyNew(count){
  beep(); toast("🔔 "+count+" new order"+(count===1?"":"s")+" received!");
  if("Notification" in window&&Notification.permission==="granted"){
    try{ new Notification("WM Collections - New Order",{body:count+" new order(s) waiting for confirmation."}); }catch(e){}
  }
}
function pendingCount(){ return orders.filter(o=>o.status==="pending").length; }

function render(){
  const O=window.WMOrders, pc=pendingCount();
  $("#pendingBadge").textContent=pc;
  $("#pendingBadge").style.display=pc?"inline-flex":"none";
  document.title=(pc?"("+pc+" new) ":"")+"Admin Orders | WM Collections";
  const counts={all:orders.length};
  orders.forEach(o=>{ counts[o.status]=(counts[o.status]||0)+1; });
  document.querySelectorAll("[data-filter]").forEach(b=>{
    b.classList.toggle("active",b.dataset.filter===filter);
    const n=counts[b.dataset.filter]||0;
    b.textContent=b.dataset.label+" ("+n+")";
  });
  const list=orders.filter(o=>filter==="all"||o.status===filter);
  const box=$("#adminOrders");
  if(!list.length){
    box.innerHTML='<p class="empty">No orders here yet.'+(filter==="pending"?" New orders will appear here with a red badge count above.":"")+'</p>';
    return;
  }
  box.innerHTML=list.map(o=>{
    const c=o.customer||{};
    const wa="https://wa.me/"+String(c.phone||"").replace(/\D/g,"").replace(/^0/,"92")+
      "?text="+encodeURIComponent("Assalam o Alaikum "+(c.name||"")+", this is WM Collections about your order "+o.id+".");
    const next=O.NEXT_STATUS[o.status];
    return '<article class="admin-order'+(o.status==="pending"?" is-new":"")+'">'+
      '<div class="admin-order-head"><div><b>'+esc(o.id)+'</b> '+
        '<span class="status-pill st-'+esc(o.status)+'">'+esc(O.STATUS_LABEL[o.status]||o.status)+'</span>'+
        '<div class="track-time">'+esc(O.fmtDate(o.date))+'</div></div>'+
        '<b class="admin-total">'+money(o.total)+'</b></div>'+
      '<div class="admin-customer"><b>'+esc(c.name||"")+'</b> &middot; '+
        '<a href="tel:'+esc(c.phone||"")+'">'+esc(c.phone||"")+'</a> '+
        '<a class="admin-wa" href="'+wa+'" target="_blank" rel="noopener">WhatsApp customer</a><br>'+
        esc(c.address||"")+', '+esc(c.city||"Faisalabad")+
        (c.deliveryArea==="uaf"?' <span class="status-pill st-confirmed">UAF - Free Delivery</span>':"")+'<br>'+
        'Payment: <b>'+esc(o.paymentMethod||"Cash on Delivery")+'</b></div>'+
      '<div class="admin-items">'+(o.items||[]).map(i=>
        '<div><span>'+esc(i.name)+' × '+i.qty+'</span><b>'+money(i.price*i.qty)+'</b></div>').join("")+
        '<div><span>Delivery</span><b>'+(o.shipping===0?"FREE":money(o.shipping))+'</b></div></div>'+
      '<div class="admin-actions">'+
        (next?'<button class="btn gold" data-advance="'+esc(o.id)+'">'+esc(O.NEXT_LABEL[o.status])+' →</button>':"")+
        ((o.status==="pending"||o.status==="confirmed")?
          '<button class="btn ghost" data-cancel="'+esc(o.id)+'">Cancel Order</button>':"")+
      '</div></article>';
  }).join("");
  box.querySelectorAll("[data-advance]").forEach(b=>b.onclick=()=>changeStatus(b.dataset.advance));
  box.querySelectorAll("[data-cancel]").forEach(b=>b.onclick=()=>{
    if(confirm("Cancel this order? The customer will see it as Cancelled on the tracking page."))
      changeStatus(b.dataset.cancel,"cancelled");
  });
}
async function changeStatus(id,force){
  const O=window.WMOrders;
  const order=orders.find(o=>o.id===id); if(!order) return;
  const next=force||O.NEXT_STATUS[order.status]; if(!next) return;
  try{
    await O.adminSetStatus(order,next);
    toast(order.id+" → "+O.STATUS_LABEL[next]);
    render();
  }catch(e){ toast("Could not update: "+e.message); }
}
async function refresh(first){
  try{
    const fresh=await window.WMOrders.adminListOrders();
    const ids=new Set(fresh.map(o=>o.id));
    if(knownIds&&!first){
      const newOnes=fresh.filter(o=>!knownIds.has(o.id)&&o.status==="pending");
      if(newOnes.length) notifyNew(newOnes.length);
    }
    knownIds=ids; orders=fresh; render();
    $("#adminUpdated").textContent="Last checked: "+new Date().toLocaleTimeString("en-GB");
  }catch(e){
    $("#adminOrders").innerHTML='<p class="empty">Could not load orders: '+esc(e.message)+'</p>';
  }
}
function showPanel(){
  $("#adminLogin").hidden=true; $("#adminPanel").hidden=false;
  refresh(true);
  clearInterval(pollTimer);
  pollTimer=setInterval(()=>refresh(false),30000); /* auto-check every 30s */
}
document.addEventListener("DOMContentLoaded",async()=>{
  const O=window.WMOrders;
  $("#adminMode").innerHTML=O.supabaseOn
    ? "Database connected: orders from every customer's phone appear here. New-order email alerts need the one-time email setup in README (Supabase Edge Function + Resend) - until then use this panel + WhatsApp alerts."
    : "<b>Local test mode:</b> Supabase is not connected yet, so this panel only shows orders placed in <b>this same browser</b>, and no order email is sent. Connect Supabase + email alerts (see README) before going live so real customer orders reach you here and by email.";
  let setupMode=false;
  try{ setupMode=!(await O.adminPasswordIsSet()); }
  catch(e){ setupMode=false; }
  if(setupMode){
    $("#adminLoginTitle").textContent="Set Admin Username & Password";
    $("#adminLoginNote").textContent="First time here: choose your own username and password. You will log in with these every time you open /admin, until you change the password inside the panel.";
    $("#adminUsernameLabel").textContent="Choose Username";
    $("#adminUsername").placeholder="Choose a username (min. 3 characters)";
    $("#adminPasswordLabel").textContent="New Password";
    $("#adminPassword").placeholder="Choose a password (min. 8 characters)";
    $("#adminPassword").autocomplete="new-password";
    $("#adminRetypeField").hidden=false;
    $("#adminPassword2").required=true;
    $("#adminSetupHint").hidden=false;
    $("#adminSubmit").textContent="Set Username & Password, Open Admin Panel";
  }
  $("#adminLoginForm").addEventListener("submit",async e=>{
    e.preventDefault();
    const username=$("#adminUsername").value.trim();
    const pw=$("#adminPassword").value;
    try{
      if(setupMode){
        if(pw.length<8) throw new Error("Password must be at least 8 characters");
        if(pw!==$("#adminPassword2").value)
          throw new Error("Passwords do not match. Type the same password in both boxes.");
        await O.adminSetupPassword(username,pw);
        toast("Admin username & password set. Remember them - you will log in with them next time!");
      }else{
        await O.adminLogin(username,pw);
      }
      showPanel();
    }catch(err){ toast(err.message||"Login failed"); }
  });
  const cpForm=$("#adminChangePasswordForm");
  if(cpForm) cpForm.addEventListener("submit",async e=>{
    e.preventDefault();
    const cur=$("#adminCurrentPassword").value;
    const np=$("#adminNewPassword").value;
    try{
      if(np.length<8) throw new Error("New password must be at least 8 characters");
      if(np!==$("#adminNewPassword2").value)
        throw new Error("New passwords do not match. Type the same password in both boxes.");
      await O.adminChangePassword(cur,np);
      cpForm.reset();
      toast("Password changed. Use the new password next time you log in.");
    }catch(err){ toast(err.message||"Could not change password"); }
  });
  $("#adminLogout").onclick=async()=>{ await O.adminLogout(); location.reload(); };
  $("#adminRefresh").onclick=()=>refresh(false);
  $("#adminAlerts").onclick=async()=>{
    if("Notification" in window&&Notification.permission!=="granted"){
      await Notification.requestPermission();
    }
    toast("Alerts on: this page checks for new orders every 30 seconds and beeps + shows a badge.");
    beep();
  };
  document.querySelectorAll("[data-filter]").forEach(b=>b.onclick=()=>{ filter=b.dataset.filter; render(); });
  if(O.adminLoggedIn()) showPanel();
});
})();
