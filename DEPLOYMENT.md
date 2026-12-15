# 🚀 Deploying Traffic Twin (free) — step by step

This puts your project online with a public link. Three free services:

| Part | Service | Why |
|------|---------|-----|
| Database | **MongoDB Atlas** | free cloud database |
| Backend (server + simulation) | **Render** | runs always-on + real-time (Vercel can't) |
| Frontend (the website) | **Vercel** | perfect for React |

All the code is already set up for this. You just click through the signups below.
Do the steps **in this order**. Total time ≈ 20 minutes.

---

## STEP 1 — Database (MongoDB Atlas)  ~6 min

1. Go to **https://www.mongodb.com/atlas** → sign up (free).
2. Create a **free M0 cluster** (any cloud/region is fine). Wait for it to finish.
3. Left menu → **Database Access** → **Add New Database User**.
   - Username: `traffictwin` &nbsp; Password: choose one (write it down, avoid symbols like `@`).
   - Click **Add User**.
4. Left menu → **Network Access** → **Add IP Address** → **Allow Access from Anywhere** (`0.0.0.0/0`) → Confirm.
   *(This lets Render connect.)*
5. Left menu → **Database** → **Connect** → **Drivers** → copy the connection string. It looks like:
   ```
   mongodb+srv://traffictwin:<password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
   ```
6. In that string, replace `<password>` with your real password, and add the database name
   `traffic_twin` right before the `?`, like this:
   ```
   mongodb+srv://traffictwin:YOURPASSWORD@cluster0.xxxxx.mongodb.net/traffic_twin?retryWrites=true&w=majority
   ```
   **Keep this string — it's your `MONGODB_URI`.**

---

## STEP 2 — Backend (Render)  ~7 min

1. Go to **https://render.com** → **Sign up with GitHub** (allow access to your repos).
2. Click **New +** (top right) → **Blueprint**.
3. Pick your **`traffic-twin`** repository. Render reads the `render.yaml` file and shows a service
   called **traffic-twin-api**.
4. It will ask you to fill in two values:
   - **MONGODB_URI** → paste the Atlas string from Step 1.
   - **CLIENT_ORIGIN** → for now type a placeholder: `https://placeholder.vercel.app`
     *(you'll fix this in Step 4)*.
   *(JWT_SECRET is generated automatically — leave it.)*
5. Click **Apply** / **Create**. Wait for the build to go **Live** (a few minutes).
6. Copy your backend URL from the top of the page — it looks like:
   ```
   https://traffic-twin-api.onrender.com
   ```
7. **Test it:** open `https://traffic-twin-api.onrender.com/api/health` in your browser.
   You should see `{"ok":true,...}`. ✅  **Keep this URL.**

---

## STEP 3 — Frontend (Vercel)  ~5 min

1. Go to **https://vercel.com** → **Sign up with GitHub**.
2. **Add New…** → **Project** → import your **`traffic-twin`** repo.
3. **IMPORTANT — set the Root Directory:** click **Edit** next to "Root Directory" and choose the
   **`client`** folder. (Framework should auto-detect **Vite**.)
4. Open **Environment Variables** and add one:
   - **Name:** `VITE_API_URL`
   - **Value:** your Render backend URL from Step 2 (no slash at the end), e.g.
     `https://traffic-twin-api.onrender.com`
5. Click **Deploy**. When it finishes, copy your site URL, e.g.
   ```
   https://traffic-twin.vercel.app
   ```

---

## STEP 4 — Connect the two  ~2 min

1. Go back to **Render** → your service → **Environment** (left menu).
2. Edit **CLIENT_ORIGIN** → set it to your **Vercel URL** from Step 3 (e.g. `https://traffic-twin.vercel.app`) → **Save Changes**.
   *(Render redeploys automatically — wait a minute.)*
3. Open your **Vercel URL**. 🎉 Your site is live! Use **Continue as guest** or create an account.

---

## Good to know
- **First load can be slow (~50 sec).** Render's free server "sleeps" after 15 minutes of no use and
  takes a moment to wake up. After that it's fast. (For a demo, open it a minute before you present.)
- When the server sleeps and wakes, the simulation **restarts from scratch** — that's normal on the free plan.
- If the live data doesn't show: double-check `VITE_API_URL` (Vercel) and `CLIENT_ORIGIN` (Render) are the
  exact URLs with **no trailing slash**, and that Atlas Network Access allows `0.0.0.0/0`.
- Every time you `git push`, both Vercel and Render redeploy automatically.

---

### Quick reference — the environment variables
| Where | Variable | Value |
|-------|----------|-------|
| Render | `MONGODB_URI` | your Atlas connection string |
| Render | `CLIENT_ORIGIN` | your Vercel URL |
| Render | `NODE_ENV` | `production` (already set) |
| Render | `USE_MEMORY_DB` | `false` (already set) |
| Render | `JWT_SECRET` | auto-generated |
| Vercel | `VITE_API_URL` | your Render URL |
