# Hearth Phase 2 — Go Live on Both Android Phones & Windows ($0/month)

Everything for real-time family sync, 1-tap invite links, and background Android push notifications is already built into Hearth! Follow these 4 short steps to publish it for free.

---

## Step 1: Create Your Free Supabase Database (2 minutes)
1. Go to [supabase.com](https://supabase.com) and create a free account + click **New Project** (name it `hearth`).
2. In the left sidebar, open **SQL Editor** → **New query**.
3. Copy and paste the entire contents of `supabase/schema.sql` and click **Run**.
4. Go to **Project Settings → API** and copy two values:
   - **Project URL** (`https://xxxx.supabase.co`)
   - **anon public key**

---

## Step 2: Generate Web Push Keys & Enable Background Android Notifications (2 minutes)
1. Run this command inside `c:\projects\hearth`:
   ```bash
   node scripts/generate-vapid-keys.mjs
   ```
   It prints a **VAPID Public Key** and a **VAPID Private Key**.
2. Deploy the two Edge Functions in `supabase/functions/`:
   - `send-reminders` (checks upcoming events, timed tasks & due dog health care every 5 minutes)
   - `send-test-push` (lets you click **"Send Live Push Test to Phones"** right inside Hearth!)
   ```bash
   supabase login
   supabase link --project-ref YOUR_PROJECT_REF
   supabase secrets set VAPID_PUBLIC_KEY="..." VAPID_PRIVATE_KEY="..." VAPID_SUBJECT="mailto:you@example.com"
   supabase functions deploy send-reminders --no-verify-jwt
   supabase functions deploy send-test-push --no-verify-jwt
   ```
3. In **Supabase Dashboard → Database → Extensions**, enable **`pg_cron`** and **`pg_net`**, then run the uncommented `cron.schedule(...)` block at the bottom of `supabase/schema.sql` so reminders run automatically every 5 minutes!

---

## Step 3: Publish to Free Vercel Hosting (1 minute)
1. Push `c:\projects\hearth` to a private GitHub repo (or deploy directly with Vercel).
2. In [vercel.com](https://vercel.com), click **Add New → Project** and select your repo.
3. Add these **3 Environment Variables**:
   - `VITE_SUPABASE_URL` = your Supabase Project URL
   - `VITE_SUPABASE_ANON_KEY` = your Supabase anon public key
   - `VITE_VAPID_PUBLIC_KEY` = your generated VAPID Public Key
4. Click **Deploy** — you’ll get your permanent HTTPS link (e.g., `https://hearth-family.vercel.app`)!

---

## Step 4: Connect Your Windows PC & Both Android Phones (30 seconds!)
1. Open your Vercel link on **Windows** (Chrome or Edge):
   - Click **Settings → Cloud & Phones → Create Family Home Code**.
   - Click **Install App** in the header (or the install icon in the address bar) to pin Hearth to your Windows taskbar!
2. Tap **Share Wife’s Invite Link** and text it to your wife (and open it on your own Android phone too):
   - When she taps the link in **Chrome on Android**, Hearth automatically connects to your family calendar and asks **"Tap your name"** (`Wife`) + **"Turn On Phone Reminders"**!
   - In Android Chrome, tap the **⋮ menu → Add to Home screen → Install**.

That’s it! Zero passwords, real-time sync between Windows & both Android phones, and real Android push notifications even when the app is closed.
