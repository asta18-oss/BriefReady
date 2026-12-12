# BriefReady

Turn unclear client requests into clear development briefs.
Frontend: your original HTML/CSS/JS (design unchanged). Backend: Node.js + Express + MongoDB.

```
BriefReady/
├── frontend/            Your pages, CSS and JS (served by Express)
├── backend/
│   ├── server.js        Entry point
│   ├── .env.example     Copy to .env
│   ├── src/
│   │   ├── routes/      auth, users, projects, misc (health, activity, dashboard)
│   │   ├── models/      User, Project (items, brief, checklist), Activity
│   │   └── services/    analyzer (rules), ai (optional), builders (brief/checklist/questions)
│   └── test/            Analysis engine tests
└── package.json         Shortcut scripts
```

## Run it

You need **Node.js 18+** and **MongoDB** (local, or a free MongoDB Atlas cluster).

```bash
cd backend
npm install
cp .env.example .env        # Windows: copy .env.example .env
# edit .env: set MONGODB_URI and JWT_SECRET
npm start
```

Open **http://localhost:5000**. Sign up, or use "Continue as demo user Alex".

Generate a `JWT_SECRET`:
`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

Local MongoDB quick start (Docker): `docker run -d -p 27017:27017 --name mongo mongo:7`

Other commands: `npm run dev` (auto-restart), `npm test` (analysis engine tests).
From the project root you can also run `npm run install:all` and `npm start`.

## Analysis engine

- **No API key (default):** built-in rule-based analysis. It finds stated requirements (Confirmed), vague wording such as "modern", "ASAP", "easy to use" (Unclear, with a question), missing information (Missing), and conflicts (for example urgency vs no deadline, two different budgets).
- **With a key:** set `ANTHROPIC_API_KEY` or `OPENAI_API_KEY` in `.env`. The AI result is checked: every quoted phrase must appear in the original request, and any failure falls back to the rules automatically. Optional: `AI_PROVIDER`, `AI_MODEL`.

## What is stored in MongoDB

Users (bcrypt password hash), projects (original text, classified items, conflicts, saved brief, checklist, pending items) and an activity log. Every project query is scoped to the logged-in user. The browser keeps only the login token, cached profile, current project id, the draft text and "remember me".

## API

All `/api` routes except `auth/*` and `health` need `Authorization: Bearer <token>`.

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/auth/signup` · `/login` · `/demo` | Create account, log in, demo user |
| GET | `/api/auth/me` | Current user |
| PUT | `/api/users/me` | Update name, email, account type |
| PUT | `/api/users/me/password` | Change password |
| PUT | `/api/users/me/prefs` | Animations, notifications, sidebar |
| DELETE | `/api/users/me/data` · `/api/users/me` | Delete all projects · delete account |
| GET | `/api/projects?q=&status=&sort=` | List projects (search, filter, sort) |
| POST | `/api/projects` | Analyse a request and save it `{ text }` |
| POST | `/api/projects/seed` | Add two sample projects |
| GET · PATCH · DELETE | `/api/projects/:id` | Read, rename `{ name }`, delete |
| POST | `/api/projects/:id/reanalyse` | Re-run the analysis |
| POST | `/api/projects/:id/items` | Add a requirement item |
| PATCH · DELETE | `/api/projects/:id/items/:itemId` | Edit description, review flag, question, priority, decision, addressed |
| GET | `/api/projects/:id/questions` | Questions grouped Critical/Important/Optional + copy text |
| GET · PUT · DELETE | `/api/projects/:id/brief` | Generated or saved brief; DELETE resets |
| GET · PUT · DELETE | `/api/projects/:id/checklist` | Deliverables checklist |
| POST · DELETE | `/api/projects/:id/pending[/:index]` | Pending confirmation items |
| GET | `/api/dashboard` · `/api/activity` · `/api/health` | Dashboard stats, notifications, status |

## Notes

- Your project was plain HTML/CSS/JS rather than React, so it was kept that way. Layout and CSS are unchanged. Only a few lines of copy that described the old browser-only demo were reworded (login, signup, settings, profile, analysis notice).
- If the frontend is hosted on a different origin, set `CLIENT_ORIGIN` in `.env` and run `localStorage.setItem('br_api','"http://localhost:5000/api"')` in the browser console.
- Production: set `NODE_ENV=production` and a strong `JWT_SECRET` (the server refuses to start without one), and serve over HTTPS.
