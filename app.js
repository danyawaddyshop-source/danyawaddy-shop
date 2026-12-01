const tg = window.Telegram?.WebApp;
if (tg) { tg.ready(); tg.expand(); }
const initData = tg?.initData || "";
const headers = {"content-type":"application/json","x-telegram-init-data":initData};
const $ = s => document.querySelector(s);
let products=[], cart=[], category="အားလုံး";
const money = n => Number(n||0).toLocaleString("en-US")+" ကျပ်";
const toast = msg => {const el=$("#toast");el.textContent=msg;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2600)};
async function api(path, options={}) {
  const res=await fetch(path,{...options,headers:{...headers,...options.headers}});
  const data=await res.json().catch(()=>({}));
  if(!res.ok) throw new Error(data.error||"လုပ်ဆောင်မှု မအောင်မြင်ပါ။");
  return data;
}
function renderProducts(){
  const q=$("#search").value.trim().toLowerCase();
  const list=products.filter(p=>(category==="အားလုံး"||p.category===category)&&(!q||p.name.toLowerCase().includes(q)));
  $("#productCount").textContent=`${list.length} ITEMS`;
  $("#productGrid").innerHTML=list.length?list.map(p=>`<article class="product-card">
    <img src="${safeUrl(p.image_url)}" alt="" onerror="this.src='data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22200%22 height=%22200%22%3E%3Crect width=%22100%25%22 height=%22100%25%22 fill=%22%2329231c%22/%3E%3Ctext x=%2250%25%22 y=%2252%25%22 fill=%22%23d5b779%22 text-anchor=%22middle%22 font-size=%2240%22%3ED%3C/text%3E%3C/svg%3E'">
    <div class="product-info"><span class="product-category">${esc(p.category)}</span><div class="product-name">${esc(p.name)}</div><div class="product-price">${money(p.price)}</div><div class="product-stock">${p.stock>0?`လက်ကျန် ${p.stock}`:"ပစ္စည်းပြတ်နေသည်"}</div><button class="gold-btn" ${p.stock<=0?"disabled":""} onclick="addCart(${p.id})">ဈေးခြင်းထဲထည့်</button></div></article>`).join(""):'<div class="empty">လောလောဆယ် ပစ္စည်းမရှိသေးပါ။ ဆိုင်ရှင်မှ ပစ္စည်းများ ထည့်သွင်းပေးပါမည်။</div>';
}
function esc(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function safeUrl(u=""){try{const x=new URL(u);return x.protocol==="https:"?x.href:"";}catch{return "";}}
async function load(){try{products=await api("/api/products");renderProducts();const user=await verifyAdmin();if(user){$("#adminBtn").classList.remove("hidden");}}catch(e){$("#productGrid").innerHTML='<div class="empty">ဆိုင်သို့ ချိတ်ဆက်မရသေးပါ။ ခဏအကြာ ပြန်ကြိုးစားပါ။</div>';}}
async function verifyAdmin(){try{const a=await api("/api/admin/products");$("#adminPanel").classList.remove("hidden");renderAdminOrders();return a;}catch{return null;}}
window.addCart=id=>{const p=products.find(x=>x.id===id);if(!p)return;const item=cart.find(x=>x.id===id);if(item){if(item.quantity>=p.stock)return toast("လက်ကျန်မလုံလောက်ပါ။");item.quantity++;}else cart.push({id,quantity:1});renderCart();toast("ဈေးခြင်းထဲ ထည့်ပြီးပါပြီ။");};
function renderCart(){const count=cart.reduce((a,b)=>a+b.quantity,0);$("#cartCount").textContent=count;$("#cartItems").innerHTML=cart.length?cart.map(i=>{const p=products.find(x=>x.id===i.id);return p?`<div class="cart-row"><img src="${safeUrl(p.image_url)}"><div><strong>${esc(p.name)}</strong><small>${money(p.price)}</small></div><div class="qty"><button onclick="changeQty(${p.id},-1)">−</button>${i.quantity}<button onclick="changeQty(${p.id},1)">+</button></div></div>`:""}).join(""):'<div class="empty">ဈေးခြင်းထဲမှာ ပစ္စည်းမရှိသေးပါ။</div>';const total=cart.reduce((s,i)=>s+(products.find(p=>p.id===i.id)?.price||0)*i.quantity,0);$("#cartTotal").textContent=money(total);}
window.changeQty=(id,d)=>{const i=cart.find(x=>x.id===id),p=products.find(x=>x.id===id);if(!i)return;i.quantity+=d;if(i.quantity<=0)cart=cart.filter(x=>x.id!==id);if(p&&i.quantity>p.stock)i.quantity=p.stock;renderCart();};
function openCart(){ $("#drawerBackdrop").classList.remove("hidden");$("#cartDrawer").classList.add("open");}
function closeCart(){ $("#cartDrawer").classList.remove("open");$("#drawerBackdrop").classList.add("hidden");}
$("#cartBtn").onclick=openCart;$("#closeCart").onclick=closeCart;$("#drawerBackdrop").onclick=closeCart;
$("#checkoutBtn").onclick=()=>{if(!cart.length)return toast("ပစ္စည်းအရင်ရွေးပါ။");if(!initData)return toast("အော်ဒါတင်ရန် Telegram App မှ ဖွင့်ပါ။");$("#checkoutModal").classList.remove("hidden");};
$("#closeCheckout").onclick=()=>$("#checkoutModal").classList.add("hidden");
$("#checkoutForm").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);try{const result=await api("/api/orders",{method:"POST",body:JSON.stringify({name:f.get("name"),phone:f.get("phone"),address:f.get("address"),note:f.get("note"),items:cart})});cart=[];renderCart();$("#checkoutModal").classList.add("hidden");closeCart();e.target.reset();toast(`အော်ဒါတင်ပြီးပါပြီ။ နံပါတ် ${result.order_code}`);await load();}catch(err){toast(err.message);}};
$("#search").oninput=renderProducts;
$("#categories").onclick=e=>{const b=e.target.closest("button[data-category]");if(!b)return;category=b.dataset.category;document.querySelectorAll(".category").forEach(x=>x.classList.toggle("active",x===b));renderProducts();};
$("#adminBtn").onclick=()=>$("#adminPanel").scrollIntoView({behavior:"smooth"});
$("#productForm").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);try{await api("/api/admin/products",{method:"POST",body:JSON.stringify(Object.fromEntries(f.entries()))});e.target.reset();toast("ပစ္စည်းထည့်ပြီးပါပြီ။");await load();}catch(err){toast(err.message);}};
async function renderAdminOrders(){try{const orders=await api("/api/admin/orders");$("#adminOrders").innerHTML=orders.map(o=>`<div class="order-card"><select onchange="updateStatus(${o.id},this.value)"><option ${o.status==="အသစ်"?"selected":""}>အသစ်</option><option ${o.status==="လက်ခံပြီး"?"selected":""}>လက်ခံပြီး</option><option ${o.status==="ပို့ဆောင်နေ"?"selected":""}>ပို့ဆောင်နေ</option><option ${o.status==="ပြီးဆုံး"?"selected":""}>ပြီးဆုံး</option><option ${o.status==="ပယ်ဖျက်"?"selected":""}>ပယ်ဖျက်</option></select><b>${esc(o.order_code)}</b><br>${esc(o.customer_name)} · ${esc(o.phone)}<br>${esc(o.address)}<br><strong>${money(o.total)}</strong></div>`).join("")||'<div class="empty">အော်ဒါမရှိသေးပါ။</div>';}catch{}}
window.updateStatus=async(id,status)=>{try{await api(`/api/admin/orders/${id}`,{method:"PUT",body:JSON.stringify({status})});toast("အော်ဒါအခြေအနေ ပြင်ပြီးပါပြီ။");}catch(e){toast(e.message);}};
$("#ordersBtn").onclick=async()=>{if(!initData)return toast("Telegram App မှ ဖွင့်ပါ။");try{const orders=await api("/api/my-orders");toast(orders.length?orders.map(o=>`${o.order_code}: ${o.status}`).join(" | "):"အော်ဒါမရှိသေးပါ။");}catch(e){toast(e.message);}};
load();renderCart();
