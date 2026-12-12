(function(){
"use strict";
var $=function(id){return document.getElementById(id)},timer=null,csrf="";
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function money(n){return "Rs "+Number(n||0).toLocaleString("en-PK")}
async function api(path){var r=await fetch(path,{credentials:"same-origin",cache:"no-store"}),d;try{d=await r.json()}catch(_){d={error:"Unexpected server response."}}if(!r.ok)throw new Error(d.error||"Could not load customers.");return d}
async function loadCustomers(){
 var body=$("customerRows");body.innerHTML='<tr><td colspan="6" class="empty">Loading customers…</td></tr>';
 try{var q=$("customerSearch").value.trim(),p=new URLSearchParams({limit:"200"});if(q)p.set("q",q);var d=await api("/api/admin/customers?"+p.toString()),rows=d.customers||[];body.innerHTML="";
 if(!rows.length){body.innerHTML='<tr><td colspan="6" class="empty">No customers found.</td></tr>';return}
 rows.forEach(function(c){var tr=document.createElement("tr");tr.innerHTML='<td><strong>'+esc(c.customer_name)+'</strong></td><td>'+esc(c.phone)+'</td><td>'+Number(c.order_count||0)+'</td><td>'+money(c.lifetime_spend_pkr)+'</td><td>'+esc(c.last_order_at)+'</td><td><button class="rowbtn" type="button">View</button></td>';tr.querySelector("button").onclick=function(){loadDetail(c.phone)};body.appendChild(tr)});
 }catch(e){body.innerHTML='<tr><td colspan="6" class="empty">'+esc(e.message)+'</td></tr>'}
}
async function loadDetail(phone){
 var box=$("customerDetail");box.innerHTML='<p class="empty">Loading customer profile…</p>';
 try{var d=await api("/api/admin/customers/"+encodeURIComponent(phone)),c=d.customer;
 var addresses=(d.addresses||[]).map(function(x){return '<div class="customer-address"><strong>'+esc(x.area)+', '+esc(x.city)+'</strong><span>'+esc(x.address)+'</span><span>Used '+Number(x.uses||0)+' time(s) · Last used '+esc(x.last_used)+'</span></div>'}).join("");
 var itemsByOrder=new Map((d.items||[]).map(function(x){return [Number(x.order_id),x.items||[]]}));
 var orders=(d.orders||[]).map(function(o){var lines=itemsByOrder.get(Number(o.id))||[];return '<article class="customer-order"><div class="customer-order-head"><span>'+esc(o.order_number)+' · '+esc(o.status)+'</span><span>'+money(o.total_pkr)+'</span></div><small>'+esc(o.created_at)+' · '+esc(o.city)+' / '+esc(o.area)+'</small><ul>'+lines.map(function(i){return '<li>'+esc(i.product_name)+' · '+esc(i.size_ml)+' ml × '+Number(i.quantity)+' — '+money(i.line_total_pkr)+'</li>'}).join("")+'</ul></article>'}).join("");
 box.innerHTML='<h3>'+esc(c.customer_name)+'</h3><div class="detailgrid"><p><b>Phone:</b> '+esc(c.phone)+'</p><p><b>Total orders:</b> '+(d.orders||[]).length+'</p></div><h3>Previously used delivery addresses</h3><div class="customer-addresses">'+(addresses||'<p class="empty">No saved addresses yet.</p>')+'</div><h3>Order history</h3>'+(orders||'<p class="empty">No orders found.</p>');
 }catch(e){box.innerHTML='<p class="empty">'+esc(e.message)+'</p>'}
}
function init(){if(!$("customersPanel"))return;$("refreshCustomers").onclick=loadCustomers;$("customerSearch").oninput=function(){clearTimeout(timer);timer=setTimeout(loadCustomers,250)};document.addEventListener("avz:session",function(){loadCustomers()})}
document.addEventListener("DOMContentLoaded",init);
})();