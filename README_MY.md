# DANYAWADDY SHOP — Telegram Mini App

ဒီ Project က Telegram Bot နဲ့ဖွင့်နိုင်တဲ့ Online Shop ဖြစ်ပါတယ်။ Frontend ကို Cloudflare Worker Static Assets၊ Database ကို Cloudflare D1 သုံးထားပါတယ်။ Free plan ကန့်သတ်ချက်များ ရှိနိုင်ပါတယ်။

## ပါဝင်သောအရာများ
- မြန်မာဘာသာ UI၊ MMK ဈေးနှုန်း
- ပစ္စည်းအမျိုးအစား၊ ရှာဖွေမှု၊ ပစ္စည်းအသေးစိတ်
- Shopping Cart နှင့် Checkout
- Customer အော်ဒါမှတ်တမ်း
- Telegram Bot မှ Mini App ဖွင့်ရန် ခလုတ်
- Telegram အတွင်း Admin အဖြစ် အသုံးပြုနိုင်သော Product Management
- အော်ဒါအသစ်ရောက်လျှင် Admin Telegram သို့ အသိပေးချက်
- Telegram `initData` ကို server ဘက်တွင် စစ်ဆေးခြင်း

## လိုအပ်မည့်အရာ
1. Cloudflare account
2. Telegram Bot အသစ် (BotFather မှ Token)
3. Admin အဖြစ်သုံးမည့် Telegram account
4. Node.js နှင့် Wrangler CLI (သို့မဟုတ် Cloudflare Dashboard မှ deploy လုပ်နိုင်သူ)

> လုံခြုံရေး: အရင်က Chat ထဲပို့ခဲ့သော Bot Token ကို မသုံးပါနှင့်။ BotFather တွင် `/revoke` ဖြင့် revoke လုပ်ပြီး Token အသစ်ထုတ်ပါ။ Token အသစ်ကို လူသိရှင်ကြား မပို့ပါနှင့်။ ဒီ Project ထဲက source code တွင်လည်း မထည့်ပါနှင့်။

## ၁။ Cloudflare D1 Database ဖန်တီးခြင်း

Terminal တွင် Project folder ထဲဝင်ပြီး -

```bash
npm install
npx wrangler login
npx wrangler d1 create danyawaddy-shop
```

ထွက်လာသော `database_id` ကို `wrangler.toml` ထဲရှိ `REPLACE_WITH_DATABASE_ID` နေရာတွင် အစားထိုးပါ။

ပြီးရင် schema ကို တင်ပါ -

```bash
npx wrangler d1 execute danyawaddy-shop --remote --file=./schema.sql
```

## ၂။ Telegram Admin ID ရယူခြင်း

Bot ကို Telegram မှာဖွင့်ပြီး `/start` ပို့ပါ။ Bot က သင့် Telegram User ID ကို ပြန်ပို့ပါမယ်။ အဲဒီနံပါတ်ကို သိမ်းထားပါ။

## ၃။ Secrets тохируулах

```bash
npx wrangler secret put BOT_TOKEN
npx wrangler secret put ADMIN_TELEGRAM_ID
npx wrangler secret put TELEGRAM_WEBHOOK_SECRET
```

- `BOT_TOKEN` = BotFather မှ Token အသစ်
- `ADMIN_TELEGRAM_ID` = အထက်ပါ `/start` မှရသော ကိုယ့် Telegram ID
- `TELEGRAM_WEBHOOK_SECRET` = ကိုယ်တိုင်ရွေးသော ရှည်လျားပြီး ခန့်မှန်းရခက်သော စာလုံး/နံပါတ်

## ၄။ Deploy လုပ်ခြင်း

```bash
npx wrangler deploy
```

Deploy ပြီးလျှင် `https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev` ပုံစံ URL ရပါမယ်။

## ၅။ Bot Webhook ချိတ်ခြင်း

အောက်ပါ command ကို ကိုယ့်အချက်အလက်နဲ့ အစားထိုးပြီး run ပါ -

```bash
curl -X POST "https://api.telegram.org/botYOUR_BOT_TOKEN/setWebhook" \
  -d "url=https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev/telegram/webhook" \
  -d "secret_token=YOUR_TELEGRAM_WEBHOOK_SECRET"
```

## ၆။ Mini App Domain သတ်မှတ်ခြင်း

BotFather ကိုဖွင့်ပြီး `/setdomain` ကိုရွေးပါ။ Deploy ရထားသော domain ကိုထည့်ပါ (ဥပမာ `YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev`)။

Bot ကို `/start` ပို့ပါ။ “ဆိုင်ဖွင့်ရန်” ခလုတ်ကိုနှိပ်ပါ။

## ၇။ Admin အသုံးပြုပုံ

Telegram အတွင်း Bot မှ “ဆိုင်ဖွင့်ရန်” ကိုနှိပ်ပါ။ `ADMIN_TELEGRAM_ID` နဲ့ကိုက်ညီသော Telegram account ဖြစ်ပါက Admin ခလုတ်ပေါ်လာမည်။ Admin မှ ပစ္စည်းအမည်၊ အမျိုးအစား၊ ဈေးနှုန်း၊ လက်ကျန်၊ ပုံ URL နှင့် ဖော်ပြချက် ထည့်နိုင်သည်။

ပုံ URL ထည့်ရာတွင် အများပြည်သူကြည့်နိုင်သော HTTPS image URL ကိုသုံးပါ။

## အရေးကြီးသော မှတ်ချက်များ
- Google Search တွင် တန်းပေါ်မလာပါ။ Search Console၊ sitemap နှင့် indexing လိုအပ်နိုင်သည်။
- Cloudflare Free plan သည် အခမဲ့အသုံးပြုနိုင်သော်လည်း quota နှင့် feature limit ရှိသည်။
- ဤ Project သည် Cash on Delivery ကို အဓိကထားသည်။ အလိုအလျောက်ငွေပေးချေမှု မလုပ်ပါ။
- Deploy မလုပ်မီ `wrangler.toml` ထဲရှိ D1 ID ဖြည့်ရန် မမေ့ပါနှင့်။
- Bot Token ကို ဤ Chat သို့မဟုတ် GitHub public repository ထဲ မထည့်ပါနှင့်။
