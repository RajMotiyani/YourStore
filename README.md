# DukaanBot (YourStore)

An AI sales assistant that runs a small shop's WhatsApp number. It replies to customers in their own language, shows the catalogue, takes orders, sends a UPI payment link and reminds people who left items in their cart. The shop owner manages everything from a web dashboard.

Built only on free tiers: **Next.js on Vercel**, **Supabase**, **WhatsApp Cloud API**, **Gemini or Groq**, **Razorpay test mode**.

## What's in the MVP

| Area | Where |
| --- | --- |
| WhatsApp webhook (receive messages, reply) | `app/api/whatsapp/webhook/route.ts` |
| AI agent with tools (cart, delivery details, place order, hand over to owner) | `lib/agent.ts` |
| AI provider (Gemini first, Groq as backup) | `lib/ai.ts` |
| Razorpay payment links and paid webhook | `lib/payments.ts`, `app/api/razorpay/webhook/route.ts` |
| Abandoned cart reminders | `app/api/cron/reminders/route.ts` |
| Owner dashboard: orders, catalogue, chats, **test chat**, settings | `app/dashboard/*` |
| Database tables and security rules | `supabase/schema.sql` |

The **Test the bot** page lets you chat with your bot in the browser, so you can try everything before touching WhatsApp.

---

## Setup, step by step

You'll create 4 free accounts and copy some keys into a file called `.env.local`. Budget about an hour the first time. Do the steps in order.

### 0. On your computer

1. Install [Node.js 22 LTS](https://nodejs.org) and [Git](https://git-scm.com).
2. Clone and install:
   ```bash
   git clone https://github.com/RajMotiyani/YourStore.git
   cd YourStore
   npm install
   cp .env.example .env.local
   ```
3. Open `.env.local` in an editor. You'll fill it in as you go.

### 1. Supabase (database and login), about 10 minutes

1. Sign up at [supabase.com](https://supabase.com) and click **New project**. Pick the Mumbai (ap-south-1) region. Save the database password somewhere safe.
2. When it's ready, open **SQL Editor**, click **New query**, paste the whole of `supabase/schema.sql`, and click **Run**. You should see "Success". (If you set up your database earlier, also run `supabase/002_product_photos.sql`, `003_stock_and_options.sql`, `004_shop_types.sql`, `005_payment_qr.sql`, `006_quick_menu.sql`, `007_storefront.sql` `008_order_tracking.sql`, `009_theme.sql`, `010_welcome.sql` and `011_cart_links.sql` once each, in that order.)
3. Open **Project Settings > API** (or **API Keys**) and copy into `.env.local`:
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon` `public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY` (**secret**: never share it or commit it)
4. For easy testing, open **Authentication > Sign In / Providers > Email** and turn off **Confirm email**. (Turn it back on before real launch.)

> Free Supabase projects pause after about a week with no activity. If the dashboard stops loading, open Supabase and click **Restore**.

### 2. AI keys, about 5 minutes each (at least one, ideally two or three)

The bot tries free models in this order and moves to the next one when a model is busy, rate-limited, slow (over 25 seconds) or retired. A model that failed is skipped for a while (1 minute if busy, 30 minutes if retired), so customers don't wait for it.

| Provider | Get a free key | Put it in `.env.local` as |
| --- | --- | --- |
| Google Gemini | [aistudio.google.com/apikey](https://aistudio.google.com/apikey) > Create API key | `GEMINI_API_KEY` |
| Groq | [console.groq.com/keys](https://console.groq.com/keys) > Create API Key | `GROQ_API_KEY` |
| Cerebras | [cloud.cerebras.ai](https://cloud.cerebras.ai) > API Keys | `CEREBRAS_API_KEY` |
| Mistral | [console.mistral.ai](https://console.mistral.ai) > API Keys (free "Experiment" plan) | `MISTRAL_API_KEY` |
| OpenRouter | [openrouter.ai/keys](https://openrouter.ai/keys) (uses its `:free` models) | `OPENROUTER_API_KEY` |

Providers rename models often. If the Command Prompt shows `[ai] ... failed: 404`, that model is retired; the bot will use the next one, and you can set the provider's current model name with `GEMINI_MODELS`, `GROQ_MODELS` and so on (see `.env.example`). The log line `[ai] answered by ...` shows which model replied.

### 3. Try it locally (no WhatsApp yet)

```bash
npm run dev
```

1. Open <http://localhost:3000/login>, enter an email and password, click **Create account**.
2. **Settings:** fill in shop name, city, delivery fee and your UPI ID. Save.
3. **Catalogue:** add a few products (or paste a list into Bulk add).
4. **Test the bot:** type `Hi, chocolate cake ka price kya hai?` and try to place an order. The order appears on **Orders**.

If this works, the AI side is done. Next, connect WhatsApp.

### 4. Deploy to Vercel, about 10 minutes

WhatsApp needs a public `https` URL, so deploy now.

1. Sign up at [vercel.com](https://vercel.com) with your GitHub account.
2. **Add New > Project**, import `YourStore`, and before clicking Deploy open **Environment Variables** and add every line from your `.env.local`.
3. Click **Deploy**. Note your URL, e.g. `https://yourstore.vercel.app`.
4. Set `NEXT_PUBLIC_APP_URL` to that URL in Vercel's environment variables and redeploy.
5. In Supabase **Authentication > URL Configuration**, set **Site URL** to the same URL.

> Vercel's free Hobby plan is for non-commercial use. It's fine for building and the pilot; move to Pro (or another host) when shops start paying.

### 5. WhatsApp Cloud API, about 20 minutes

1. Go to [developers.facebook.com](https://developers.facebook.com), log in, click **My Apps > Create App**. Choose the **Business** type (or "Other" then "Business"), and add the **WhatsApp** product.
2. Open **WhatsApp > API Setup**. Meta gives you a free **test phone number**. Copy:
   - **Phone number ID** → you'll paste this in the dashboard's Settings page.
   - **Temporary access token** → also for the dashboard (it expires in 24 hours; see step 7 for a permanent one).
3. Under **To**, add your own phone number as a test recipient and verify it with the code Meta sends.
4. In **App settings > Basic**, copy the **App secret** into Vercel as `WHATSAPP_APP_SECRET`.
5. Pick any long random string for `WHATSAPP_VERIFY_TOKEN` and add it in Vercel. Redeploy.
6. Open **WhatsApp > Configuration > Webhook > Edit**:
   - Callback URL: `https://YOUR-APP.vercel.app/api/whatsapp/webhook`
   - Verify token: the same string as `WHATSAPP_VERIFY_TOKEN`
   - Click **Verify and save**, then under **Webhook fields** subscribe to **messages**.
7. Permanent token: in [business.facebook.com](https://business.facebook.com) open **Settings > Users > System users**, add a system user (Admin), click **Add assets** and give it your app, then **Generate new token** with the `whatsapp_business_messaging` and `whatsapp_business_management` permissions. Use this instead of the temporary token.
8. In your dashboard **Settings**, paste the **Phone number ID** and **Access token**, and your own WhatsApp number (with 91, e.g. `919876543210`) for order alerts. Save.
9. From your phone, send "Hi" to Meta's test number. The bot should reply within a few seconds.

**Order alerts to you:** WhatsApp only lets a business message someone who messaged it in the last 24 hours. So send "hi" from your owner number to the shop number each morning to receive alerts that day. (A later version will use approved templates so this isn't needed.)

**Going live with a real number:** add a real phone number in **WhatsApp > API Setup**, complete Meta **Business Verification**, and add a payment method in Meta (needed only for paid marketing templates; replies to customers are free).

### 6. Razorpay payment links (optional), about 10 minutes

Without Razorpay, the bot asks customers to pay your UPI ID and send a screenshot, and you mark the order Paid in the dashboard. With Razorpay, customers get a payment link and orders are marked paid automatically.

1. Sign up at [dashboard.razorpay.com](https://dashboard.razorpay.com) and stay in **Test Mode** (toggle at the top).
2. **Account & Settings > API Keys > Generate test key.** Copy Key ID → `RAZORPAY_KEY_ID`, Key Secret → `RAZORPAY_KEY_SECRET`.
3. **Account & Settings > Webhooks > Add new webhook:**
   - URL: `https://YOUR-APP.vercel.app/api/razorpay/webhook`
   - Secret: any random string, also saved as `RAZORPAY_WEBHOOK_SECRET`
   - Active event: `payment_link.paid`
4. Add the three variables in Vercel and redeploy.
5. In test mode, pay with Razorpay's test UPI ID `success@razorpay`.

Going live needs Razorpay KYC and live keys (about 2% fee per payment).

### 7. Cart reminders

`vercel.json` runs `/api/cron/reminders` once a day (the free-plan limit). For proper reminders (2 hours and 20 hours after a cart is left), create a free job at [cron-job.org](https://cron-job.org):

- URL: `https://YOUR-APP.vercel.app/api/cron/reminders`
- Every 30 minutes
- Header: `Authorization: Bearer YOUR_CRON_SECRET`

---

## How payment and confirmation work

1. The customer confirms the cart. The bot creates the order as **Awaiting payment** and sends the payment details: a Razorpay link if Razorpay is set up, otherwise a **UPI QR code** with the exact amount (or the shop's own QR uploaded in Settings) plus the UPI ID.
2. The bot never says "order confirmed" before payment.
3. Payment is checked:
   - **Razorpay:** automatic. The paid webhook marks the order Paid.
   - **UPI QR / UPI ID:** the customer sends a screenshot, the bot thanks them and alerts the owner. The owner checks their UPI app and clicks **Mark paid and confirm** on the Orders page.
4. Only then does the customer get "✅ Payment received. Your order #N is confirmed!"

Note: WhatsApp can only show the generated QR when the app is deployed (it needs a public URL, `NEXT_PUBLIC_APP_URL`). On your own computer, the QR shows in **Test the bot**.

## Shop types

In **Settings**, pick what kind of shop it is: bakery, clothing, grocery, laundry, restaurant or other. The catalogue form and the bot change to match:

| Shop type | Catalogue shows | Bot also asks for |
| --- | --- | --- |
| Bakery and cakes | Sizes/weights with their own price; stock optional (made to order) | Size, eggless, message on cake, delivery date and time |
| Clothing and boutique | Colours/sizes, each with stock and photo | Colour and size |
| Grocery / kirana | Unit (per kg, per packet), pack sizes with price, stock | Quantities, delivery slot |
| Laundry and dry cleaning | Service types (wash and iron, dry clean) with price, unit; no stock | Garments and count, pickup date, pickup address |
| Restaurant / tiffin | Half/full portions with price; On/Paused for today | Portion, spice level, delivery time |

To add a new kind of business, add an entry in `lib/businessTypes.ts`.

## Stock and options

- **Stock quantity:** leave empty for unlimited (made-to-order items). Stock goes down only when an order is **paid** (Razorpay, or you mark it Paid). Items sitting in a cart or in an unpaid order don't hold stock. If two people pay for the last piece, the second payment warns you so you can offer another option or a refund. At 0 the item shows as sold out and the bot stops selling it.
- **Options (colour, size, weight, service type):** rows in the product form, each with optional stock and price. Each option can have its own photo after you save the product once.
- **Cancelling a paid order** in the dashboard puts its items back in stock.

## How the bot stays accurate

- The AI only sees the shop's own catalogue and rules.
- Cart, prices and totals are computed by our code from the database; the AI never does maths.
- The payment link or UPI text is added by code if the AI forgets to include it.
- Complaints, refunds and custom requests are handed to the owner, and the bot pauses in that chat. The owner can hand it back from **Chats**.
- Customers can reply `STOP` to opt out of offers.

## Not built yet (see the PRD)

Offers broadcast to past buyers (needs Meta-approved templates), Embedded Signup (one-click WhatsApp connect), list menus in chat, voice notes, khata, delivery booking.

## Keeping the app awake (health check)

`/api/health` checks that the database answers, at least one AI key is set and the WhatsApp token still works. It shows only yes/no answers and a list of `problems`, never keys or shop data. Open it in a browser any time.

`.github/workflows/health.yml` calls it at 7 AM and 7 PM IST every day. That keeps the free Supabase project from pausing, and if anything is wrong the run fails and GitHub emails you. To check right now: GitHub > **Actions** > **App health check** > **Run workflow**. If your app is not at `your-store-eta.vercel.app`, add a repository variable `APP_URL` (Settings > Secrets and variables > Actions > Variables).

## Troubleshooting

| Problem | Check |
| --- | --- |
| Meta says "callback URL couldn't be validated" | `WHATSAPP_VERIFY_TOKEN` in Vercel matches exactly, and you redeployed after adding it |
| Bot doesn't reply on WhatsApp | Vercel **Logs** for errors; Phone number ID saved in Settings; webhook subscribed to **messages**; token not expired |
| Bot replies "I'm having trouble" | Every AI model failed. Check the logs for `[ai] ... failed` lines: 401/403 = wrong key, 404 = retired model name, 429 = free limit used up. Add another provider's key |
| Webhook returns 401 | `WHATSAPP_APP_SECRET` is wrong |
| "Photo upload failed" | Run `supabase/002_product_photos.sql` in the Supabase SQL Editor |
| Bot says "not enough stock" for everything | Run `supabase/003_stock_and_options.sql` |
| Dashboard redirects to login forever | Supabase URL/keys wrong, or email not confirmed |

## Customer menu

When a customer starts a chat (first message, or first after 12 quiet hours) or types **menu**, the bot adds tappable options:
See items in stock, Offers, Call the shop, Instagram page. On WhatsApp they appear under a **Menu** button; in Test the bot they are buttons under the reply.
Fill in the shop phone, Instagram and offers in **Settings > Customer menu**; a button only shows once its box is filled. The answers come straight from your settings and catalogue, so they're instant and don't use the AI.

## Shop page (catalogue with photos and filters)

Every shop gets a public page at `/shop/<shop id>` (open it from **Your shop page ↗** in the dashboard). Customers see product photos in a grid, search, filter by category, colour/size and price, sort, open a product to pick an option, and add to a cart. **Order on WhatsApp** opens WhatsApp with the cart typed in; the bot then takes the address and payment as usual.
The bot links to this page from **See items in stock** and whenever a customer wants to browse. Set `NEXT_PUBLIC_APP_URL` to your real Vercel URL so the link works on customers' phones, and fill in **Settings > WhatsApp number customers message**.

## Demo shops and sample products

- Five sample shop pages work straight away, no setup: `/shop/demo-clothing`, `/shop/demo-bakery`, `/shop/demo-grocery`, `/shop/demo-restaurant`, `/shop/demo-laundry` (also linked from the home page). Ordering is turned off on them.
- To try the bot with real-looking products, add the 9 sample clothing products (with photos, colours, sizes and stock) to your own shop: `npm run demo:add`. Remove them again with `npm run demo:remove` (only the samples are removed).
- The sample photos are drawings in `public/demo/`. Replace them with real photos from the Catalogue page any time.
- Options written as `Colour / Size` (for example `Red / M`) show as two pickers on the shop page: colour first, then size.

## Track my order

- **📦 Track my order** is in the customer menu. Customers can also type "track", "where is my order" or "mera order kahan hai". The bot shows the latest order with a step-by-step timeline (Ordered, Paid, Preparing, Out for delivery, Delivered), older orders in one line each, and the pay QR again if it's still unpaid.
- Every order has a tracking page at `/track/<order id>` with the timeline, item photos, total, delivery address, a pay button if unpaid, and WhatsApp/call buttons. The link is sent with the payment request, the confirmation and each status update. Owners can open it from **Tracking page ↗** on the Orders page.
- Run `supabase/008_order_tracking.sql` once so the timeline shows the time of each step.

## Order updates after 24 hours (WhatsApp template)

WhatsApp only lets a business send normal messages within 24 hours of the customer's last message. Order updates (Paid, Preparing, Out for delivery, Delivered, Cancelled) are sent like this:

- **Customer wrote in the last 24 hours:** the full normal message.
- **Older than that:** the approved template `order_update`, which is allowed any time. Utility templates for order updates are free inside a customer service window and low cost outside it in India; check Meta's current pricing.

Create the template once in **WhatsApp Manager → Message templates → Create template**:

| Field | Value |
|---|---|
| Category | **Utility** |
| Name | `order_update` |
| Language | **English** (code `en`) |
| Variable type | Number |
| Body | `Update on your order #{{1}}: {{2}}. Track your order here: {{3}} Thank you for shopping with us!` |
| Samples | {{1}} `1024`, {{2}} `Your order is out for delivery`, {{3}} `https://your-store-eta.vercel.app/track/123` |

Approval usually takes minutes to a few hours. If you choose another name or language, set `WHATSAPP_ORDER_TEMPLATE` / `WHATSAPP_ORDER_TEMPLATE_LANG` in Vercel (Config) and redeploy.

If an update can't be delivered, the Orders page shows a yellow note saying why. Replies you type in **Chats** still follow the 24-hour rule; the chat page tells you when the window is closed.

## Dashboard on your phone, and your brand colour

The dashboard works like an app on a phone: tabs at the bottom (Orders, Catalogue, Chats, Test bot, Settings). On a computer the same tabs are on the left.

- **Orders** opens with today's sales, the last 7 days, what needs doing (waiting for payment, to pack, to deliver), items running low, and a button to share your shop link on WhatsApp.
- Each order is a card with **one button for the next step** (Mark paid → Start preparing → Out for delivery → Mark delivered), plus Call and WhatsApp buttons for the customer. Other status changes and the tracking link are under **More**.
- Search orders by name, phone or order number.
- **Settings → Look and feel:** pick a brand colour (used on the dashboard, your shop page and the tracking page) and Light, Dark or "Same as my phone". Needs `supabase/009_theme.sql` run once.

## Welcome message

**Settings → Welcome message**: write what customers get when they say Hi, Hello or Namaste. Tap one of the ready-made examples (they use your shop name, city and type of shop), then change it as you like. `{name}` becomes the customer's first name and `*stars*` make text bold. The menu buttons are added below it. If it is empty, the first example is used. Needs `supabase/010_welcome.sql` run once.

## Use your existing WhatsApp number (no new SIM)

Shop owners keep their current number and keep using the **WhatsApp Business** app on their phone.
The bot answers customers on that same number, day and night. This is Meta's "WhatsApp Business app
coexistence". The owner sets it up with one button: **Settings → 💬 WhatsApp connection → Connect my WhatsApp number**.

How it behaves:

- A customer sends "Hi" to the shop's normal number. The bot greets them, shows the menu and the catalogue, takes the order and details, and sends the UPI QR or payment link.
- The owner sees every chat in their WhatsApp Business app as usual, and in the dashboard.
- If the owner replies from their phone, the bot steps back for that customer. After 2 quiet minutes it takes over again.
- Order alerts go to the dashboard. To also get them on WhatsApp, put a *different* number in "Number for order alerts".

Owner's phone needs: the WhatsApp Business app (not normal WhatsApp), updated to the latest version, on an Indian number that has been used in the app for a while.

### One-time setup for the app owner (you), in Meta

1. **Business verification**: business.facebook.com → Settings → Business info → Start verification (needs shop/GST documents). Takes a few days.
2. **App type and permissions**: developers.facebook.com → your app → App review → request *whatsapp_business_management* and *whatsapp_business_messaging* (advanced access), and become a **Tech Provider** (WhatsApp → Overview shows the steps).
3. **Facebook Login for Business**: add the product to your app, then Configurations → Create configuration → choose *WhatsApp Embedded Signup*, permissions *whatsapp_business_management* and *whatsapp_business_messaging*. Copy the **Configuration ID**.
4. In Facebook Login for Business → Settings, add your site (`your-store-eta.vercel.app`) to **Allowed domains for the JavaScript SDK** and turn on *Login with the JavaScript SDK*.
5. **Webhook fields**: WhatsApp → Configuration → Webhook fields → subscribe to `messages` and `smb_message_echoes` (the second one tells the bot when the owner replied from the phone).
6. **Vercel env vars** (type Config, not secret): `NEXT_PUBLIC_META_APP_ID` = your App ID (App settings → Basic), `NEXT_PUBLIC_META_SIGNUP_CONFIG_ID` = the Configuration ID. `WHATSAPP_APP_SECRET` must already be set. Redeploy.

Meta may not let the business that owns the app connect *its own* number through this button. If that happens with your own shop, test with a friend's shop number first.
Coexistence limits (from Meta): no WhatsApp groups or broadcast lists through the bot, and the WhatsApp Business app catalogue isn't used (the bot uses your shop page instead).

## Order on WhatsApp: one tap

When a customer taps **Order on WhatsApp** on the shop page, the cart is saved and WhatsApp opens with a short
message like `🛒 Order JVS-48213`. The customer only taps Send (WhatsApp never lets a website send for them).
The bot reads the full cart from the code and carries on: confirm, details, payment. Needs `supabase/011_cart_links.sql`
run once; until then the old full-list message is used.

"See items in stock" shows a generic banner for the kind of business (`public/banners/<type>.jpg`).
