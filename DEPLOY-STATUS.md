# AdmitBridge — Deployment Status (save point)

Updated: Nov 3, 2026

## Current state — MongoDB removed

The backend no longer uses MongoDB/Mongoose anywhere. All data lives in
`server/data/db.json`, so there is **no Atlas cluster, no connection string and
no IP-whitelist step**. The old blocker documented below this section ("IP that
isn't whitelisted") is obsolete and can be ignored.

## ✅ Done

- Mongoose and the `mongodb` driver removed from `server/package.json`.
- `src/config/db.js` is now a JSON store: in-memory reads, serialized atomic
  writes (temp file → rename), 24-hex id generation.
- Every model in `src/models/` rewritten as a repository over that store;
  every controller, route and middleware ported off Mongoose.
- Passwords still bcrypt-hashed; JWT auth and all API routes unchanged.
- `MONGODB_URI` removed from `.env`, `.env.example`, `render.yaml`,
  `docker-compose.yml` and `setup.sh`.
- `npm run seed` populates the JSON file (13 universities, 4 users, 2 student
  profiles, 1 consultant profile, 5 applications, 8 predictions).
- Docs rewritten: `README.md`, `SETUP.md`, `DEPLOY.md`, `ARCHITECTURE.md`.

## Verification (local, all passing)

| Check | Result |
|---|---|
| `GET /api/health` | `{"status":"ok","service":"admitbridge-server"}` |
| `GET :8000/health` | `{"status":"ok","service":"admitbridge-ml"}` |
| Client on `:5173` | HTTP 200, React mount point present |
| Student / consultant / admin login | all return JWTs with correct roles |
| Student registration | creates account, password stored as bcrypt hash |
| Admin → assign students to consultant | persists; consultant sees them |
| Consultant dashboard | assigned students + their applications |
| `POST /api/prediction/generate` | `usedML=true`, 13 predictions |
| Client lint / build | 0 errors, build succeeds |

## ⏭️ Remaining deploy steps

1. **Render** → New → Blueprint → import the repo (`render.yaml` creates
   `admitbridge-server` + `admitbridge-ml`). Provide `JWT_SECRET` only.
2. **Seed the deployed API** — `cd server && npm run seed` with
   `ML_SERVICE_URL` pointing at the deployed ML service, then commit
   `server/data/db.json` so the demo data survives Render's ephemeral restarts.
3. **Vercel** → import repo (auto-detects `client/` via `vercel.json`) → set
   `VITE_API_URL=https://admitbridge-server.onrender.com/api` → Deploy.

## 📝 Notes / gotchas

- Render free instances **spin down after ~15 min idle** and can take ~50 s to wake.
- `server/data/db.json` is the whole database. Delete it and run
  `cd server && npm run seed` for a clean reset.
- Demo logins (password `password123` for all): `student@admitbridge.com`,
  `anudeep@example.com`, `consultant@admitbridge.com`, `admin@admitbridge.com`
- `JWT_SECRET` lives in `server/.env` (gitignored) and Render's env settings —
  never commit it.
