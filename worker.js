const json = (data, status=200) => new Response(JSON.stringify(data), {
  status, headers: { "content-type": "application/json; charset=utf-8",
  "access-control-allow-origin": "*", "access-control-allow-headers": "content-type",
  "access-control-allow-methods": "GET,POST,PUT,DELETE,OPTIONS" }
});
const htmlEscape = (s="") => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function verifyInitData(initData, token) {
  if (!initData || !token) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) return null;
  params.delete("hash");
  const pairs = [...params.entries()].sort(([a],[b]) => a.localeCompare(b)).map(([k,v]) => `${k}=${v}`);
  const secretKey = await crypto.subtle.importKey("raw", new TextEncoder().encode("WebAppData"), {name:"HMAC", hash:"SHA-256"}, false, ["sign"]);
  const secret = await crypto.subtle.sign("HMAC", secretKey, new TextEncoder().encode(token));
  const key = await crypto.subtle.importKey("raw", secret, {name:"HMAC", hash:"SHA-256"}, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(pairs.join("\n")));
  const calculated = [...new Uint8Array(signature)].map(b=>b.toString(16).padStart(2,"0")).join("");
  if (calculated.length !== hash.length || !crypto.subtle.timingSafeEqual) {
    if (calculated !== hash) return null;
  } else if (!crypto.subtle.timingSafeEqual(new TextEncoder().encode(calculated), new TextEncoder().encode(hash))) return null;
  const authDate = Number(params.get("auth_date") || 0);
  if (!authDate || Date.now()/1000 - authDate > 86400) return null;
  try { return JSON.parse(params.get("user") || "null"); } catch { return null; }
}
async function telegram(env, method, payload) {
  if (!env.BOT_TOKEN) return;
  return fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify(payload)
  });
}
async function userFromRequest(request, env) {
  const initData = request.headers.get("x-telegram-init-data") || "";
  return await verifyInitData(initData, env.BOT_TOKEN);
}
async function isAdmin(request, env) {
  const user = await userFromRequest(request, env);
  return user && String(user.id) === String(env.ADMIN_TELEGRAM_ID) ? user : null;
}
async function handleApi(request, env, url) {
  if (request.method === "OPTIONS") return new Response(null,{status:204,headers:{
    "access-control-allow-origin":"*", "access-control-allow-headers":"content-type,x-telegram-init-data",
    "access-control-allow-methods":"GET,POST,PUT,DELETE,OPTIONS"}});
  if (url.pathname === "/api/products" && request.method === "GET") {
    const {results=[]} = await env.DB.prepare("SELECT * FROM products WHERE active=1 ORDER BY created_at DESC").all();
    return json(results);
  }
  if (url.pathname === "/api/orders" && request.method === "POST") {
    const user = await userFromRequest(request, env);
    if (!user) return json({error:"Telegram မှတစ်ဆင့် ပြန်ဝင်ပါ။"},401);
    const body = await request.json();
    const name = String(body.name||"").trim(), phone=String(body.phone||"").trim(), address=String(body.address||"").trim();
    const items = Array.isArray(body.items) ? body.items : [];
    if (!name || !phone || !address || !items.length) return json({error:"အချက်အလက်အားလုံး ဖြည့်ပါ။"},400);
    let total=0, checked=[];
    for (const item of items) {
      const id=Number(item.id), qty=Math.max(1,Math.min(99,Number(item.quantity)||1));
      const p=await env.DB.prepare("SELECT id,name,price,stock FROM products WHERE id=? AND active=1").bind(id).first();
      if (!p || p.stock < qty) return json({error:`${p?.name || "ပစ္စည်း"} လက်ကျန်မလုံလောက်ပါ။`},400);
      total += p.price*qty; checked.push({...p,quantity:qty});
    }
    const code = "DWS-" + Date.now().toString().slice(-9);
    const result = await env.DB.prepare("INSERT INTO orders(order_code,telegram_user_id,customer_name,phone,address,note,total) VALUES(?,?,?,?,?,?,?)")
      .bind(code,String(user.id),name,phone,address,String(body.note||""),total).run();
    const orderId=result.meta.last_row_id;
    for (const p of checked) {
      await env.DB.prepare("INSERT INTO order_items(order_id,product_id,product_name,price,quantity) VALUES(?,?,?,?,?)")
        .bind(orderId,p.id,p.name,p.price,p.quantity).run();
      await env.DB.prepare("UPDATE products SET stock=stock-? WHERE id=?").bind(p.quantity,p.id).run();
    }
    if (env.ADMIN_TELEGRAM_ID) {
      const lines=checked.map(p=>`• ${p.name} × ${p.quantity} = ${(p.price*p.quantity).toLocaleString("en-US")} ကျပ်`).join("\n");
      await telegram(env,"sendMessage",{chat_id:env.ADMIN_TELEGRAM_ID,text:`🛍️ DANYAWADDY SHOP အော်ဒါအသစ်\nအော်ဒါ: ${code}\nအမည်: ${name}\nဖုန်း: ${phone}\nလိပ်စာ: ${address}\n\n${lines}\n\nစုစုပေါင်း: ${total.toLocaleString("en-US")} ကျပ်`});
    }
    return json({ok:true,order_code:code,total});
  }
  if (url.pathname === "/api/my-orders" && request.method === "GET") {
    const user=await userFromRequest(request,env);
    if (!user) return json({error:"Telegram မှတစ်ဆင့် ပြန်ဝင်ပါ။"},401);
    const {results=[]}=await env.DB.prepare("SELECT order_code,total,status,created_at FROM orders WHERE telegram_user_id=? ORDER BY id DESC LIMIT 50").bind(String(user.id)).all();
    return json(results);
  }
  if (url.pathname.startsWith("/api/admin/")) {
    const admin=await isAdmin(request,env);
    if (!admin) return json({error:"Admin ခွင့်ပြုချက် မရှိပါ။"},403);
    if (url.pathname === "/api/admin/products" && request.method === "GET") {
      const {results=[]}=await env.DB.prepare("SELECT * FROM products ORDER BY id DESC").all(); return json(results);
    }
    if (url.pathname === "/api/admin/products" && request.method === "POST") {
      const b=await request.json();
      if (!String(b.name||"").trim()) return json({error:"ပစ္စည်းအမည် ဖြည့်ပါ။"},400);
      const r=await env.DB.prepare("INSERT INTO products(name,category,price,stock,image_url,description) VALUES(?,?,?,?,?,?)")
        .bind(String(b.name).trim(),String(b.category||"အခြား"),Math.max(0,Number(b.price)||0),Math.max(0,Number(b.stock)||0),String(b.image_url||""),String(b.description||"")).run();
      return json({ok:true,id:r.meta.last_row_id});
    }
    const match=url.pathname.match(/^\/api\/admin\/products\/(\d+)$/);
    if (match && request.method === "PUT") {
      const b=await request.json();
      await env.DB.prepare("UPDATE products SET name=?,category=?,price=?,stock=?,image_url=?,description=?,active=? WHERE id=?")
        .bind(String(b.name||""),String(b.category||"အခြား"),Math.max(0,Number(b.price)||0),Math.max(0,Number(b.stock)||0),String(b.image_url||""),String(b.description||""),b.active===false?0:1,Number(match[1])).run();
      return json({ok:true});
    }
    if (match && request.method === "DELETE") {
      await env.DB.prepare("UPDATE products SET active=0 WHERE id=?").bind(Number(match[1])).run(); return json({ok:true});
    }
    if (url.pathname === "/api/admin/orders" && request.method === "GET") {
      const {results=[]}=await env.DB.prepare("SELECT * FROM orders ORDER BY id DESC LIMIT 100").all(); return json(results);
    }
    const om=url.pathname.match(/^\/api\/admin\/orders\/(\d+)$/);
    if (om && request.method === "PUT") {
      const b=await request.json();
      await env.DB.prepare("UPDATE orders SET status=? WHERE id=?").bind(String(b.status||"အသစ်"),Number(om[1])).run(); return json({ok:true});
    }
  }
  return json({error:"မတွေ့ပါ။"},404);
}
async function handleWebhook(request, env) {
  if (request.headers.get("x-telegram-bot-api-secret-token") !== env.TELEGRAM_WEBHOOK_SECRET) return new Response("Forbidden",{status:403});
  const update=await request.json(), msg=update.message;
  if (msg?.text?.startsWith("/start")) {
    const chatId=msg.chat.id, userId=msg.from.id;
    const webUrl=`https://${new URL(request.url).host}`;
    await telegram(env,"sendMessage",{chat_id:chatId,
      text:`မင်္ဂလာပါ ${msg.from.first_name||""}။ DANYAWADDY SHOP မှ ကြိုဆိုပါတယ်။ 🖤\nဆိုင်ဝင်ရန် အောက်ကခလုတ်ကို နှိပ်ပါ။\n\nသင့် Telegram ID: ${userId}`,
      reply_markup:{inline_keyboard:[[{text:"🛍️ ဆိုင်ဖွင့်ရန်",web_app:{url:webUrl}}]]}});
  }
  return json({ok:true});
}
export default {
  async fetch(request, env) {
    const url=new URL(request.url);
    try {
      if (url.pathname === "/telegram/webhook" && request.method === "POST") return await handleWebhook(request,env);
      if (url.pathname.startsWith("/api/")) return await handleApi(request,env,url);
      return env.ASSETS.fetch(request);
    } catch (e) {
      return json({error:"Server error",detail:"လုပ်ဆောင်မှု မအောင်မြင်ပါ။ ပြန်စမ်းကြည့်ပါ။"},500);
    }
  }
};
