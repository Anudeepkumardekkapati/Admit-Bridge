# AdmitBridge — Local Setup Guide

No database server is needed: the backend stores everything in the JSON file
`server/data/db.json`.

## Option 1: Docker (Recommended — Easiest)

### Prerequisites
- [Docker Desktop](https://docs.docker.com/get-docker/) installed

### Steps
1. Open terminal in this folder
2. Seed the JSON database once (so the container starts with demo data):
   ```bash
   cd server && npm install && npm run seed && cd ..
   ```
3. Run the setup script:
   ```bash
   chmod +x setup.sh
   ./setup.sh
   ```
4. Open http://localhost:5173 in your browser
5. Use the demo login buttons to log in as Student/Consultant/Admin

### Manual Docker Commands
```bash
# Build and start all services
docker compose up --build -d

# View logs
docker compose logs -f

# Stop all services
docker compose down

# Stop and remove all data (fresh start — re-run `npm run seed` afterwards)
docker compose down -v
```

---

## Option 2: Without Docker (Manual Setup)

### Prerequisites
- [Node.js](https://nodejs.org/) v18+ installed
- [Python](https://python.org/) 3.10+ installed

### Steps

#### 1. Install dependencies
```bash
cd server && npm install && cd ..
cd client && npm install && cd ..
cd ml
python3 -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
cd ..
```

#### 2. Configure environment
```bash
cp server/.env.example server/.env
# Edit server/.env and set JWT_SECRET to a long random string
```

#### 3. Seed the JSON database
```bash
cd server && npm run seed && cd ..
```

#### 4. Start all three services
```bash
./start.sh
```

Or start them individually:

```bash
# ML service (port 8000)
cd ml && ./venv/bin/uvicorn app:app --port 8000

# Backend server (port 5001)
cd server && PORT=5001 node server.js

# Frontend (port 5173)
cd client && npm run dev
```

#### 5. Open http://localhost:5173

---

## Demo Login Credentials

Password for every account is `password123`.

| Role | Email | Password |
|------|-------|----------|
| 🎓 Student | student@admitbridge.com | password123 |
| 💼 Consultant | consultant@admitbridge.com | password123 |
| 🛡️ Admin | admin@admitbridge.com | password123 |

A second demo student is also seeded: `anudeep@example.com` / `password123`.

---

## Troubleshooting

### "Port already in use"
Another service is using the port. Stop it (`./stop.sh`) or change the port.

### "Module not found"
Run `npm install` in the respective folder.

### The data looks wrong or stale
Delete `server/data/db.json` and re-seed:
```bash
cd server && npm run seed
```

### Docker issues
Try `docker compose down -v && docker compose up --build`, then re-seed with
`cd server && npm install && npm run seed`.
