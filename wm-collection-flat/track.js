/* WM Collections - customer order tracking page */
(function(){
"use strict";
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money=n=>"Rs "+Number(n).toLocaleString("en-PK");
const STEP_TEXT={
  pending:"We have received your order. We will call you to confirm it.",
  confirmed:"Your order is confirmed by WM Collections and is being prepared.",
  out_for_delivery:"Your order is on its way to you.",
  delivered:"Your order has been delivered. Thank you for shopping with us!"
};
function timelineHTML(order){
  const O=window.WMOrders;
  if(order.status==="cancelled"){
    const h=(order.history||[]).find(x=>x.status==="cancelled");
    return '<div class="track-cancelled">This order was cancelled'+(h?" on "+esc(O.fmtDate(h.at)):"")+
      '. If this is a mistake, please contact us on WhatsApp <a href="https://wa.me/923296036186" target="_blank" rel="noopener">+92 3296036186</a>.</div>';
  }
  const reached=O.STATUSES.indexOf(order.status);
  const times={};
  (order.history||[]).forEach(h=>{ times[h.status]=h.at; });
  return '<ol class="track-steps">'+O.STATUSES.map((st,i)=>{
    const done=i<reached, current=i===reached;
    return '<li class="'+(done?"done":current?"current":"todo")+'">'+
      '<span class="track-dot">'+(done?"✓":String(i+1))+'</span>'+
      '<div><b>'+esc(O.STATUS_LABEL[st])+'</b>'+
      (times[st]?'<div class="track-time">'+esc(O.fmtDate(times[st]))+'</div>':"")+
      (current?'<p>'+esc(STEP_TEXT[st])+'</p>':"")+
      '</div></li>';
  }).join("")+"</ol>";
}
async function lookup(id,phone){
  const box=$("#trackResult");
  box.innerHTML='<p class="empty">Checking your order…</p>';
  try{
    const order=await window.WMOrders.trackOrder(id,phone);
    if(!order){
      box.innerHTML='<div class="track-cancelled">No order found with this Order ID and phone number. '+
        'Please check both and try again, or contact us on WhatsApp '+
        '<a href="https://wa.me/923296036186" target="_blank" rel="noopener">+92 3296036186</a>.</div>';
      return;
    }
    const O=window.WMOrders;
    box.innerHTML=
      '<h2 style="text-align:center;margin-bottom:4px">Order '+esc(order.id)+'</h2>'+
      '<p style="text-align:center;margin-bottom:18px"><span class="status-pill st-'+esc(order.status)+'">'+
        esc(O.STATUS_LABEL[order.status]||order.status)+'</span></p>'+
      timelineHTML(order)+
      '<div style="margin-top:20px">'+(order.items||[]).map(i=>
        '<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--muted)">'+
        '<span>'+esc(i.name)+' × '+i.qty+'</span><b>'+money(i.price*i.qty)+'</b></div>').join("")+
      '<div style="display:flex;justify-content:space-between;padding:8px 0"><span>Delivery</span><b>'+
        (order.shipping===0?"FREE":money(order.shipping))+'</b></div>'+
      '<div style="display:flex;justify-content:space-between;padding:10px 0;font-size:1.1rem"><b>Total</b><b>'+
        money(order.total)+'</b></div>'+
      '<p style="color:var(--soft)">Payment: '+esc(order.paymentMethod||"Cash on Delivery")+
      ' &middot; Delivery to: '+esc((order.customer||{}).address||"")+', '+esc((order.customer||{}).city||"Faisalabad")+'</p></div>';
  }catch(e){
    box.innerHTML='<div class="track-cancelled">Could not check right now. Please try again in a moment, '+
      'or contact us on WhatsApp <a href="https://wa.me/923296036186" target="_blank" rel="noopener">+92 3296036186</a>.</div>';
  }
}
document.addEventListener("DOMContentLoaded",()=>{
  const form=$("#trackForm"); if(!form) return;
  const params=new URLSearchParams(location.search);
  if(params.get("id")) $("#trackId").value=params.get("id");
  if(params.get("phone")) $("#trackPhone").value=params.get("phone");
  form.addEventListener("submit",e=>{
    e.preventDefault();
    lookup($("#trackId").value,$("#trackPhone").value);
  });
  if(params.get("id")&&params.get("phone")) lookup(params.get("id"),params.get("phone"));
});
})();
