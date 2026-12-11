# Deploying AdmitBridge (Full Stack)

This guide deploys the **whole project** so anyone with the link can use it:

| Piece | Tech | Where it runs |
|---|---|---|
| Frontend (React) | Vite | **Vercel** (free) |
| Backend (Express API) | Node | **Render** (free) |
| ML prediction service | FastAPI | **Render** (free) |
| Database | JSON file (`server/data/db.json`) | ships with the backend — **no database service** |

The repo already contains `render.yaml` (one-click Render Blueprint) and
`vercel.json` (tells Vercel the frontend is in `client/`).

> **No MongoDB Atlas step exists any more.** The backend reads and writes
> `server/data/db.json` directly, so the only secret you must provide is
> `JWT_SECRET`.

---

## Step 1 — Backend + ML on Render (free, ~10 min)

Option A — **One click with the Blueprint** (recommended):
1. Go to <https://render.com> → sign up with GitHub → **New** → **Blueprint**.
2. Select the **Admit-Bridge** repo → Render reads `render.yaml` and creates **two services**:
   - `admitbridge-server` (Express API)
   - `admitbridge-ml` (FastAPI)
3. For `admitbridge-server`, Render will ask for the env var marked as a secret:
   - `JWT_SECRET` → any long random string (e.g. a password-manager generated value)
4. Click **Apply** → wait ~3–5 min for both services to build.
5. Note the two URLs you get:
   - API: `https://admitbridge-server.onrender.com`
   - ML: `https://admitbridge-ml.onrender.com`
   (The API is already wired to call the ML service automatically.)

Option B — **Manual** (same result, more clicks):
- Create two Web Services on Render, exactly as in the Blueprint:
  - API: root dir `server`, build `npm install`, start `node server.js`, env `JWT_SECRET` + `ML_SERVICE_URL=https://admitbridge-ml.onrender.com`, health check path `/api/health`.
  - ML: root dir `ml`, build `pip install -r requirements.txt`, start `uvicorn app:app --host 0.0.0.0 --port $PORT`.

## Step 2 — Seed the database (one command, ~1 min)

The JSON file starts empty on a fresh deploy — no users exist yet. From your
machine, pointed at the deployed API:

```bash
cd server
ML_SERVICE_URL=https://admitbridge-ml.onrender.com npm run seed
```

You should see `Universities seeded: 13`, `Users seeded: 4`, etc.
(If you later reset the DB, just run this again — it wipes and re-seeds.)

> **Persistence caveat:** Render's free tier disk is **ephemeral** — every
> re-deploy or restart restores the version of `db.json` that was committed to
> the repo. Commit `server/data/db.json` after seeding if you want the demo data
> to survive deploys. For durable data, move the store to a persistent disk or a
> hosted database later; only `src/config/db.js` would change.

## Step 3 — Frontend on Vercel (free, ~3 min) ← the link you share

1. Go to <https://vercel.com> → sign up with GitHub → **Add New Project**.
2. Import the **Admit-Bridge** repo. Vercel reads `vercel.json` and automatically
   uses `client/` as the root and `npm run build` as the build command.
3. Add one **Environment Variable**:
   - `VITE_API_URL` = `https://admitbridge-server.onrender.com/api`
4. Click **Deploy** → in ~1 min you get your shareable link:
   `https://admitbridge.vercel.app`

## Step 4 — Share it

```text
Check out AdmitBridge 👉 https://admitbridge.vercel.app

Logins (password for all: password123):
  Student    student@admitbridge.com
  Student    anudeep@example.com
  Consultant consultant@admitbridge.com
  Admin      admin@admitbridge.com
```

---

## Notes

- **Free-tier cold starts:** Render free services sleep after ~15 min idle and
  wake on the first request (can take ~30–60 s). If the first prediction is slow,
  the API automatically falls back to its built-in heuristic and returns instantly —
  predictions always work.
- **Google sign-in** on the login page stays as a placeholder until you add a real
  `VITE_GOOGLE_CLIENT_ID` (email/password login works regardless).
- **Local development is unaffected** — the client still falls back to
  `http://localhost:5001/api` when `VITE_API_URL` is unset.
