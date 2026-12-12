/* ============================================================
   WM COLLECTIONS - main.js
   Products come from *.js (one file per category).
   Articles come from articles.js.
   To add a product/article, edit only that data file.
   ============================================================ */
(function(){
"use strict";
const $=(s,c=document)=>c.querySelector(s);
const $$=(s,c=document)=>[...c.querySelectorAll(s)];
const CATS=["islamic-decor-lamps"];
const CAT_LABEL={"islamic-decor-lamps":"Islamic Decor Lamps"};
const ALL=[];
CATS.forEach(cat=>{((window.WM_PRODUCTS||{})[cat]||[]).forEach(p=>ALL.push(p));});
const ARTICLES=window.WM_ARTICLES||[];
const money=n=>"Rs "+Number(n).toLocaleString("en-PK");
const stars=r=>{const f=Math.round(r);return "★".repeat(f)+"☆".repeat(5-f);};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

/* ---------- scroll reveal: random direction + replay every time ---------- */
const ANIMS=["up","left","right","zoom"];
function setupReveal(scope=document){
  const els=$$(".reveal:not([data-anim])",scope);
  els.forEach((el,i)=>{ el.dataset.anim=ANIMS[Math.floor(Math.random()*ANIMS.length)];
    el.style.transitionDelay=((i%4)*90)+"ms"; });
  if(!("IntersectionObserver" in window)){ $$(".reveal",scope).forEach(e=>e.classList.add("in")); return; }
  const io=new IntersectionObserver(entries=>{
    entries.forEach(en=>{
      if(en.isIntersecting){ en.target.classList.add("in"); }
      else { en.target.classList.remove("in"); } /* replay on next scroll */
    });
  },{threshold:0.12,rootMargin:"0px 0px -40px 0px"});
  $$(".reveal",scope).forEach(e=>io.observe(e));
}

/* ---------- toast ---------- */
let toastTimer;
function toast(msg){
  let t=$("#toast");
  if(!t){ t=document.createElement("div"); t.id="toast"; t.className="toast"; document.body.appendChild(t); }
  t.textContent=msg; t.classList.add("show");
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>t.classList.remove("show"),2600);
}

/* ---------- cart (localStorage) ---------- */
const CART_KEY="wm_cart";
const getCart=()=>{ try{return JSON.parse(localStorage.getItem(CART_KEY))||[];}catch(e){return[];} };
const setCart=c=>{ localStorage.setItem(CART_KEY,JSON.stringify(c)); renderCart(); };
function addToCart(id){
  const p=ALL.find(x=>x.id===id); if(!p) return;
  const cart=getCart(); const line=cart.find(x=>x.id===id);
  if(line) line.qty++; else cart.push({id,qty:1});
  setCart(cart); toast(p.name+" added to cart");
}
function cartTotals(){
  let count=0,total=0;
  getCart().forEach(l=>{ const p=ALL.find(x=>x.id===l.id); if(p){count+=l.qty; total+=p.price*l.qty;} });
  return {count,total};
}
function renderCart(){
  const {count,total}=cartTotals();
  $$(".cart-count").forEach(el=>el.textContent=count);
  const box=$("#cartItems"); if(!box) return;
  const cart=getCart();
  if(!cart.length){ box.innerHTML='<p class="empty">Your cart is empty.<br>Browse the categories and add something you like.</p>'; }
  else box.innerHTML=cart.map(l=>{
    const p=ALL.find(x=>x.id===l.id); if(!p) return "";
    return `<div class="cart-item">
      <img src="${esc(p.image)}" alt="${esc(p.name)} - Islamic calligraphy decor lamp Pakistan, WM Collections" loading="lazy">
      <div style="flex:1"><h4>${esc(p.name)}</h4>
        <div>${money(p.price)}</div>
        <span class="qty"><button data-dec="${p.id}" aria-label="Decrease">−</button>${l.qty}
        <button data-inc="${p.id}" aria-label="Increase">+</button></span>
        <div><button class="remove" data-remove="${p.id}">Remove</button></div>
      </div><b>${money(p.price*l.qty)}</b></div>`;
  }).join("");
  const sub=$("#cartSubtotal"); if(sub) sub.textContent=money(total);
  const ship=$("#cartShipping");
  const area=document.querySelector("#deliveryArea")?.value; const shipping= total===0?0:(area==="uaf"?0:200);
  if(ship) ship.textContent= shipping===0&&total>0 ? "FREE" : money(shipping);
  const tot=$("#cartTotal"); if(tot) tot.textContent=money(total+shipping);
  box.querySelectorAll("[data-inc]").forEach(b=>b.onclick=()=>{const c=getCart();c.find(x=>x.id===b.dataset.inc).qty++;setCart(c);});
  box.querySelectorAll("[data-dec]").forEach(b=>b.onclick=()=>{let c=getCart();const l=c.find(x=>x.id===b.dataset.dec);l.qty--;if(l.qty<1)c=c.filter(x=>x.id!==l.id);setCart(c);});
  box.querySelectorAll("[data-remove]").forEach(b=>b.onclick=()=>setCart(getCart().filter(x=>x.id!==b.dataset.remove)));
}
function openCart(){ $("#cartDrawer")?.classList.add("show"); $("#overlay")?.classList.add("show"); }
function closeCart(){ $("#cartDrawer")?.classList.remove("show"); $("#overlay")?.classList.remove("show"); }

/* ---------- product cards / modal ---------- */
function cardHTML(p){
  return `<article class="card reveal">
    <div class="thumb" data-open="${p.id}">
      <img src="${esc(p.image)}" alt="${esc(p.name)} - Islamic calligraphy decor lamp Pakistan, WM Collections" loading="lazy">
      ${p.badge?`<span class="badge">${esc(p.badge)}</span>`:""}
    </div>
    <div class="body">
      <span class="cat">${esc(CAT_LABEL[p.category]||p.category)}</span>
      <h3 data-open="${p.id}">${esc(p.name)}</h3>
      <div class="stars" title="${p.rating} / 5">${stars(p.rating)} <span style="color:var(--soft);letter-spacing:0">${p.rating}</span></div>
      <div class="price-row"><span class="price">${money(p.price)}</span>
      ${p.oldPrice?`<span class="old">${money(p.oldPrice)}</span>`:""}</div>
      <button class="btn" data-add="${p.id}">Add to Cart</button>
    </div></article>`;
}
function bindCards(scope=document){
  $$("[data-add]",scope).forEach(b=>b.onclick=e=>{e.stopPropagation();addToCart(b.dataset.add);});
  $$("[data-open]",scope).forEach(el=>el.onclick=()=>openProduct(el.dataset.open));
}
function openProduct(id){
  const p=ALL.find(x=>x.id===id); if(!p) return;
  const m=$("#productModal"); if(!m) return;
  $("#modalImg").src=p.image; $("#modalImg").alt=p.name+" - Islamic calligraphy decor lamp Pakistan, WM Collections";
  $("#modalCat").textContent=CAT_LABEL[p.category]||p.category;
  $("#modalName").textContent=p.name;
  $("#modalStars").innerHTML=stars(p.rating)+' <span style="color:var(--soft);letter-spacing:0">'+p.rating+" / 5</span>";
  $("#modalDetails").textContent=p.details||"";
  $("#modalPrice").innerHTML=money(p.price)+(p.oldPrice?` <span class="old">${money(p.oldPrice)}</span>`:"");
  const btn=$("#modalAdd"); btn.onclick=()=>{addToCart(p.id);};
  m.classList.add("show"); $("#overlay")?.classList.add("show");
}
function closeModal(){ $("#productModal")?.classList.remove("show"); $("#articleModal")?.classList.remove("show");
  if(!$("#cartDrawer")?.classList.contains("show")) $("#overlay")?.classList.remove("show"); }

function renderGrid(el,items,emptyMsg){
  if(!el) return;
  el.innerHTML= items.length? items.map(cardHTML).join("")
    : '<div class="empty-state reveal"><div class="empty-icon">✦</div>'
      +'<h3>New products coming soon</h3>'
      +'<p>'+(emptyMsg||"We are preparing this collection. Please check back soon, InshaAllah.")+'</p></div>';
  bindCards(el); setupReveal(el);
}
function sortItems(items,mode){
  const a=[...items];
  if(mode==="price-low") a.sort((x,y)=>x.price-y.price);
  else if(mode==="price-high") a.sort((x,y)=>y.price-x.price);
  else if(mode==="rating") a.sort((x,y)=>y.rating-x.rating);
  else if(mode==="name") a.sort((x,y)=>x.name.localeCompare(y.name));
  return a; /* "newest" = data file order, newest first */
}

/* ---------- homepage ---------- */
function initHome(){
  const featured=$("#featuredGrid");
  if(featured){
    /* Featured Products: 4 items so the section looks full.
       Newest products auto-pulled from the category data files
       (up to 4 per category, 4 shown in total). Add a product
       at the top of its category file and it appears here. */
    const latest=[];
    CATS.forEach(cat=>latest.push(...(((window.WM_PRODUCTS||{})[cat]||[]).slice(0,4))));
    renderGrid(featured,latest.slice(0,4),"Our newest arrivals will appear here as soon as they are added. Please check back soon, InshaAllah.");
  }
  CATS.forEach(cat=>{
    const el=document.querySelector(`[data-cat-count="${cat}"]`);
    if(el){ const n=((window.WM_PRODUCTS||{})[cat]||[]).length; el.textContent=n? n+" product"+(n===1?"":"s") : "Coming soon"; }
  });
  const shop=$("#shopGrid");
  if(shop){
    let activeCat="all";
    const apply=()=>{
      const q=($("#shopSearch")?.value||"").toLowerCase().trim();
      const mode=$("#shopSort")?.value||"newest";
      let items=ALL.filter(p=>(activeCat==="all"||p.category===activeCat) &&
        (!q||p.name.toLowerCase().includes(q)||p.details.toLowerCase().includes(q)));
      renderGrid(shop,sortItems(items,mode), ALL.length? "No products match your search. Try a different word." : "Our full collection is being prepared. New products coming soon, InshaAllah.");
    };
    $$("[data-filter]").forEach(ch=>ch.onclick=()=>{
      $$("[data-filter]").forEach(c=>c.classList.remove("active")); ch.classList.add("active");
      activeCat=ch.dataset.filter; apply();
    });
    $("#shopSearch")?.addEventListener("input",apply);
    $("#shopSort")?.addEventListener("change",apply);
    apply();
  }
  const art=$("#articlesPreview");
  if(art) renderArticles(art,ARTICLES.slice(0,3));
  initCountdown();
}
function initCountdown(){
  const el=$("#countdown"); if(!el) return;
  /* Deal ends at midnight, 3 days from first visit (stored) */
  let end=Number(localStorage.getItem("wm_deal_end")||0);
  if(!end||end<Date.now()){ end=Date.now()+3*24*60*60*1000; localStorage.setItem("wm_deal_end",end); }
  const pad=n=>String(n).padStart(2,"0");
  const tick=()=>{
    let s=Math.max(0,Math.floor((end-Date.now())/1000));
    const d=Math.floor(s/86400); s%=86400;
    const h=Math.floor(s/3600), m=Math.floor(s%3600/60), sec=s%60;
    el.innerHTML=[[d,"Days"],[h,"Hours"],[m,"Minutes"],[sec,"Seconds"]]
      .map(([v,l])=>`<div><b>${pad(v)}</b><span>${l}</span></div>`).join("");
  };
  tick(); setInterval(tick,1000);
}

/* ---------- category page ---------- */
function initCategory(){
  const cat=document.body.dataset.category; if(!cat) return;
  const grid=$("#categoryGrid"); if(!grid) return;
  const base=((window.WM_PRODUCTS||{})[cat]||[]);
  const apply=()=>{
    const q=($("#catSearch")?.value||"").toLowerCase().trim();
    const mode=$("#catSort")?.value||"newest";
    const items=base.filter(p=>!q||p.name.toLowerCase().includes(q)||p.details.toLowerCase().includes(q));
    renderGrid(grid,sortItems(items,mode), base.length? "No products match your search. Try a different word." : "This category is being prepared. New products coming soon, InshaAllah.");
    const c=$("#catCount"); if(c) c.textContent=items.length+" product"+(items.length===1?"":"s");
  };
  $("#catSearch")?.addEventListener("input",apply);
  $("#catSort")?.addEventListener("change",apply);
  apply();
  const rel=$("#relatedGrid");
  if(rel) renderGrid(rel,ALL.filter(p=>p.category!==cat).slice(0,4),"More collections are on the way. Please check back soon, InshaAllah.");
}

/* ---------- articles ---------- */
function articleCard(a){
  const date=new Date(a.date+"T00:00:00").toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"});
  return `<article class="article-card reveal">
    <img src="${esc(a.image)}" alt="${esc(a.title)}" loading="lazy">
    <div class="body"><span class="meta">${esc(a.category)} · ${date}</span>
    <h3>${esc(a.title)}</h3><p>${esc(a.excerpt)}</p>
    <button class="read-more" data-article="${a.id}">Read more →</button></div></article>`;
}
function renderArticles(el,items){
  el.innerHTML=items.length?items.map(articleCard).join(""):'<p class="empty">No articles yet.</p>';
  $$("[data-article]",el).forEach(b=>b.onclick=()=>openArticle(b.dataset.article));
  setupReveal(el);
}
function openArticle(id){
  const a=ARTICLES.find(x=>x.id===id); if(!a) return;
  const m=$("#articleModal"); if(!m) return;
  $("#articleImg").src=a.image; $("#articleImg").alt=a.title;
  $("#articleMeta").textContent=a.category+" · "+a.date;
  $("#articleTitle").textContent=a.title;
  $("#articleBody").textContent=a.body;
  m.classList.add("show"); $("#overlay")?.classList.add("show");
}
function initArticles(){
  const grid=$("#articlesGrid"); if(grid) renderArticles(grid,ARTICLES);
}

/* ---------- checkout / order confirmation ---------- */
function initCheckout(){
  const form=$("#checkoutForm"); if(!form) return;
  $("#deliveryArea")?.addEventListener("change",renderCart);
  const payment=$("#paymentMethod"), instructions=$("#paymentInstructions");
  const updatePaymentInstructions=()=>{
    if(!payment||!instructions) return;
    const online=payment.value==="JazzCash Online Transfer"||payment.value==="Easypaisa Online Transfer";
    instructions.hidden=!online;
    const title=$("#paymentInstructionTitle");
    if(title) title.textContent=online ? payment.value+" payment" : "Online payment";
  };
  form.querySelectorAll("input,select").forEach(el=>
    el.addEventListener("input",()=>el.classList.remove("invalid")));
  payment?.addEventListener("change",updatePaymentInstructions);
  updatePaymentInstructions();
  form.addEventListener("submit",async e=>{
    e.preventDefault();
    /* Compulsory fields: name, phone, city, complete address
       and payment method. Order does NOT place without them. */
    const fd=new FormData(form);
    const required=[["name","Full name"],["phone","Phone / WhatsApp"],
      ["city","City"],["address","Complete address"],["payment","Payment method"]];
    let firstBad=null;
    required.forEach(([key,label])=>{
      const input=form.elements[key];
      const val=String(fd.get(key)||"").trim();
      let bad=!val;
      if(key==="phone"&&val.replace(/\D/g,"").length<10) bad=true;
      if(input) input.classList.toggle("invalid",bad);
      if(bad&&!firstBad) firstBad={input,label};
    });
    if(firstBad){
      toast("Please fill: "+firstBad.label+" (compulsory)");
      if(firstBad.input){ firstBad.input.focus();
        firstBad.input.scrollIntoView({behavior:"smooth",block:"center"}); }
      return;
    }
    const cart=getCart();
    if(!cart.length){ toast("Your cart is empty"); return; }
    const {total}=cartTotals();
    const shipping=(new FormData(form).get("deliveryArea")==="uaf")?0:200;
    const order={
      customer:Object.fromEntries(new FormData(form).entries()),
      paymentMethod:new FormData(form).get("payment")||"Cash on Delivery",
      items:cart.map(l=>{const p=ALL.find(x=>x.id===l.id);
        return {name:p?p.name:l.id,price:p?p.price:0,qty:l.qty};}),
      subtotal:total,shipping,total:total+shipping
    };
    const btn=form.querySelector('button[type="submit"]');
    if(btn){ btn.disabled=true; btn.textContent="Placing your order…"; }
    try{
      /* Saved with status "pending" (Order Placed). Admin sees it in
         admin.html and confirms it there; customer tracks it on
         track-order.html with Order ID + phone number. */
      await window.WMOrders.placeOrder(order);
      localStorage.removeItem(CART_KEY);
      window.location.href="order-confirmation.html";
    }catch(err){
      if(btn){ btn.disabled=false; btn.textContent="Place Order"; }
      toast("Order could not be placed. Please try again or WhatsApp us at +92 3296036186.");
    }
  });
}
function initConfirmation(){
  const box=$("#orderBox"); if(!box) return;
  let order=null;
  try{ order=JSON.parse(localStorage.getItem("wm_last_order")); }catch(e){}
  if(!order){ box.innerHTML='<p class="empty">No recent order found on this device.<br><a class="btn" href="index.html" style="margin-top:16px">Continue Shopping</a></p>'; return; }
  const c=order.customer||{};
  const paymentMethod=c.payment||order.paymentMethod||"Cash on Delivery";
  const onlinePayment=paymentMethod==="JazzCash Online Transfer"||paymentMethod==="Easypaisa Online Transfer";
  const paymentInstructions=onlinePayment ? `
    <div class="payment-instructions" style="margin:18px 0">
      <b>${esc(paymentMethod)} payment instructions</b>
      <p>Please send <b>${money(order.total)}</b> to <a href="tel:+923296036186"><b>+92 3296036186</b></a>, then share the payment screenshot on WhatsApp so we can confirm your order.</p>
      <a class="payment-whatsapp" href="https://wa.me/923296036186" target="_blank" rel="noopener">Share screenshot on WhatsApp</a>
    </div>` : "";
  box.innerHTML=`
    <div style="text-align:center;font-size:3rem">✅</div>
    <h2 style="text-align:center">Thank you, ${esc(c.name||"Customer")}!</h2>
    <p style="text-align:center;color:var(--soft)">Your order has been placed successfully. Status: <b>Order Placed (Pending)</b> — we will confirm it shortly.</p>
    <div class="order-id-box"><span>Your Order ID</span><b>${esc(order.id)}</b>
    <small>Save this ID. Track your order anytime with this ID + your phone number.</small></div>
    <p style="text-align:center;margin:14px 0">
    <b>Payment:</b> ${esc(paymentMethod)}<br>
    <b>Delivery to:</b> ${esc(c.address||"")}, ${esc(c.city||"")}<br>
    <b>Phone:</b> ${esc(c.phone||"")}</p>
    <div>${order.items.map(i=>`<div style="display:flex;justify-content:space-between;padding:9px 0;border-bottom:1px solid var(--muted)">
      <span>${esc(i.name)} × ${i.qty}</span><b>${money(i.price*i.qty)}</b></div>`).join("")}</div>
    <div style="display:flex;justify-content:space-between;padding:9px 0"><span>Subtotal</span><span>${money(order.subtotal)}</span></div>
    <div style="display:flex;justify-content:space-between;padding:9px 0"><span>Shipping</span><span>${order.shipping===0?"FREE":money(order.shipping)}</span></div>
    <div style="display:flex;justify-content:space-between;padding:12px 0;font-size:1.15rem"><b>Total to pay</b><b>${money(order.total)}</b></div>
    ${paymentInstructions}
    <p style="color:var(--soft)">We will call you to confirm before dispatch. Delivery is currently only in Faisalabad, and free inside University of Agriculture Faisalabad. Delivery usually takes 2–4 working days.</p>
    <div class="payment-instructions" style="margin:18px 0">
      <b>Track your order</b>
      <p>See your live status — Order Placed → Confirmed → Out for Delivery → Delivered — on the tracking page.</p>
      <a class="payment-whatsapp" href="track-order.html?id=${encodeURIComponent(order.id)}&phone=${encodeURIComponent(c.phone||"")}">Track Order ${esc(order.id)}</a>
    </div>
    <div class="payment-instructions" style="margin:18px 0">
      <b>Send your order to us on WhatsApp</b>
      <p>Tap below so WM Collections gets your order details instantly on WhatsApp and confirms it faster.</p>
      <a class="payment-whatsapp" target="_blank" rel="noopener" href="https://wa.me/923296036186?text=${encodeURIComponent("Assalam o Alaikum WM Collections, I just placed an order.\nOrder ID: "+order.id+"\nName: "+(c.name||"")+"\nPhone: "+(c.phone||"")+"\nAddress: "+(c.address||"")+", "+(c.city||"Faisalabad")+"\nItems: "+order.items.map(i=>i.name+" x"+i.qty).join(", ")+"\nTotal: "+money(order.total)+"\nPayment: "+paymentMethod)}">Send Order on WhatsApp</a>
    </div>
    <p style="text-align:center;margin-top:22px"><a class="btn gold" href="index.html">Continue Shopping</a></p>`;
}

/* ---------- contact / newsletter ---------- */
function initForms(){
  $("#contactForm")?.addEventListener("submit",e=>{
    e.preventDefault();
    const msgs=JSON.parse(localStorage.getItem("wm_messages")||"[]");
    msgs.push({...Object.fromEntries(new FormData(e.target).entries()),date:new Date().toISOString()});
    localStorage.setItem("wm_messages",JSON.stringify(msgs));
    e.target.reset(); toast("Message sent. We will reply soon, InshaAllah.");
  });
  $$(".newsletter").forEach(f=>f.addEventListener("submit",e=>{
    e.preventDefault(); toast("Subscribed! Welcome to WM Collections."); e.target.reset();
  }));
}

/* ---------- cookie banner ---------- */
function initCookie(){
  const bar=$("#cookieBar"); if(!bar) return;
  if(!localStorage.getItem("wm_cookie_choice")) setTimeout(()=>bar.classList.add("show"),700);
  $("#cookieAccept")?.addEventListener("click",()=>{localStorage.setItem("wm_cookie_choice","accepted");bar.classList.remove("show");});
  $("#cookieReject")?.addEventListener("click",()=>{localStorage.setItem("wm_cookie_choice","rejected");bar.classList.remove("show");});
}


/* ---------- back to top ---------- */
function initBackToTop(){
  const btn=$("#backToTop"); if(!btn) return;
  const toggle=()=>btn.classList.toggle("show",window.scrollY>400);
  window.addEventListener("scroll",toggle,{passive:true});
  toggle();
  btn.addEventListener("click",()=>{
    const reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({top:0,behavior:reduce?"auto":"smooth"});
  });
}

/* ---------- init ---------- */
document.addEventListener("DOMContentLoaded",()=>{
  const yr=$("#year"); if(yr) yr.textContent=new Date().getFullYear();
  $("#burger")?.addEventListener("click",()=>$("#navLinks")?.classList.toggle("open"));
  $$("#navLinks a").forEach(a=>a.addEventListener("click",()=>$("#navLinks")?.classList.remove("open")));
  $$("[data-cart-open]").forEach(b=>b.addEventListener("click",openCart));
  $("#cartClose")?.addEventListener("click",closeCart);
  $("#overlay")?.addEventListener("click",()=>{closeCart();closeModal();});
  $$(".modal-close").forEach(b=>b.addEventListener("click",closeModal));
  $$(".modal").forEach(m=>m.addEventListener("click",e=>{if(e.target===m)closeModal();}));
  document.addEventListener("keydown",e=>{if(e.key==="Escape"){closeCart();closeModal();}});
  renderCart(); initHome(); initCategory(); initArticles();
  initCheckout(); initConfirmation(); initForms(); initCookie(); initBackToTop();
  setupReveal(document);
});
})();
