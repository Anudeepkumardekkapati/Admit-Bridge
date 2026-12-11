# AdmitBridge Server

REST API backend for AdmitBridge, built with Node.js + Express.

## Setup

```bash
cd server
npm install
cp .env.example .env   # set JWT_SECRET to a long random string
```

## Run

```bash
npm run dev    # development (auto-restart with nodemon)
npm start      # production
```

Server starts at `http://localhost:5001` (or the `PORT` in `.env`).

> Note: port 5000 is reserved by macOS AirPlay Receiver, so 5001 is the default.

## Test the health endpoint

```bash
curl http://localhost:5001/api/health
# -> {"status":"ok","service":"admitbridge-server"}
```

## Folder structure

```
server/
├── server.js              # entry point, loads the JSON database and starts the app
├── data/
│   └── db.json            # the database (created/seeded by `npm run seed`)
└── src/
    ├── app.js             # Express app: middleware + route mounting
    ├── config/            # env loading + the JSON database (db.js)
    ├── routes/            # URL -> controller mapping
    ├── controllers/       # request handling
    ├── models/            # one repository per collection (validation + persistence)
    ├── middleware/        # auth (JWT) and role checks
    └── utils/             # populate/select helpers shared by controllers
```

## Database

There is no MongoDB and no `MONGODB_URI`. Data is a single JSON file at
`data/db.json` with six arrays: `users`, `universities`, `studentProfiles`,
`consultantProfiles`, `applications`, `predictions`. Writes are serialized and
committed atomically, and passwords are bcrypt-hashed before they reach disk.

```bash
npm run seed    # wipe and re-populate data/db.json with demo data
```
