# HRMS — Human Resource Management System (MERN)

A full-stack web app to manage employees, departments, attendance, leave and payroll, with JWT authentication and role-based access for **Admin/HR**, **Manager** and **Employee**.

**Tech:** MongoDB · Express.js · React (Vite) · Node.js · Mongoose · JWT · bcrypt · Tailwind CSS · Axios · React Router · Chart.js · ExcelJS

> Live demo: _add your deployed URL here_

## Features

| Module | What it does |
|---|---|
| Authentication | Register and log in, JWT tokens, bcrypt password hashing, role-based routes and navigation, change password, forgot/reset password (bonus) |
| Employees | Add, edit, view and delete. Search, filter by department/status, sort, paginate. Active/inactive status, department and designation, optional login account with a role. **Export to Excel** (bonus) |
| Departments | Create, edit and delete. Assign a manager (who automatically gets the Manager role). View employees by department |
| Attendance | Check in / check out with a live timer. Working hours calculated automatically, half-day detection. History by month, daily team view, monthly report (present / half day / on leave / absent / hours) |
| Leave | Apply for Casual, Sick or Earned leave. Working-day count, balance check, overlap check, cancel. Manager/HR approve or reject with a comment. Balances update automatically |
| Payroll | Monthly basic salary per employee. HRA, DA, PF, professional tax and loss-of-pay calculated automatically, with a live preview. Generate one slip or all at once, mark as paid, printable salary slip (save as PDF) |
| Dashboard | Role-aware dashboards: totals, department-wise count, present/absent today, pending leave, monthly payroll summary, Chart.js charts |
| Notifications | In-app notifications for leave requests, decisions and salary slips |

### What each role can do

| | Admin / HR | Manager | Employee |
|---|---|---|---|
| Manage employees and departments | ✅ | view team | — |
| Mark own attendance | ✅ | ✅ | ✅ |
| View attendance reports | everyone | team | own |
| Apply for leave | ✅ | ✅ | ✅ |
| Approve / reject leave | everyone | team | — |
| Generate payroll | ✅ | — | — |
| View salary slips | everyone | own | own |

## Project structure

```
hrms/
├── backend/
│   ├── server.js                # starts the server
│   └── src/
│       ├── app.js               # Express app, middleware, routes
│       ├── config/db.js         # MongoDB connection
│       ├── models/              # Mongoose schemas (7 collections)
│       ├── controllers/         # request handlers / business logic
│       ├── routes/              # URL → controller, with auth + validation
│       ├── middleware/          # protect (JWT), authorize (roles), validate, errors
│       ├── validators/          # express-validator rules
│       ├── utils/               # helpers, role-based access, employee ID generator
│       └── seed.js              # demo data
├── frontend/
│   └── src/
│       ├── api/axios.js         # Axios instance with JWT interceptor
│       ├── context/AuthContext  # login state for the whole app
│       ├── components/          # Layout, ProtectedRoute, charts, UI kit
│       └── pages/               # one file per screen
└── docs/
    ├── API.md                   # API documentation
    └── DATABASE.md              # schema + ER diagram
```

## Running it locally

**Requirements:** Node.js 18+, and MongoDB (install [MongoDB Community Server](https://www.mongodb.com/try/download/community) locally, or create a free cluster on [MongoDB Atlas](https://www.mongodb.com/atlas)).

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env        # on Windows: copy .env.example .env
# open .env and set MONGO_URI and JWT_SECRET
npm run seed                # optional: loads demo data (deletes existing data!)
npm run dev                 # API on http://localhost:5000
```

### 2. Frontend (in a second terminal)

```bash
cd frontend
npm install
npm run dev                 # app on http://localhost:5173
```

### Demo logins (after `npm run seed`)

Password for all: `password123`

| Role | Email |
|---|---|
| Admin / HR | anita@hrms.com |
| Manager (Engineering) | rohit@hrms.com |
| Manager (Sales) | priya@hrms.com |
| Employee | rahul@hrms.com |

Without seeding, the **first account you register becomes the admin**.

## Deployment

1. **Database:** create a free MongoDB Atlas cluster. Add a database user and allow network access from `0.0.0.0/0`, then copy the connection string.
2. **Backend → Render** (New → Web Service, root directory `backend`)
   - Build command: `npm install` · Start command: `npm start`
   - Environment: `MONGO_URI`, `JWT_SECRET`, `NODE_ENV=production`, `CLIENT_URL=https://<your-frontend>.vercel.app`
3. **Frontend → Vercel** (import the repo, root directory `frontend`, framework Vite)
   - Environment: `VITE_API_URL=https://<your-backend>.onrender.com/api`
   - `vercel.json` already handles page refreshes on React routes.
4. To load demo data into Atlas, run `npm run seed` locally with `MONGO_URI` pointing to Atlas.

## Security

- Passwords are hashed with bcrypt and never returned by the API (`select: false`)
- JWT is checked on every protected route. Roles are checked on the server, not only in the UI
- Every write is validated on the server with express-validator. Mongoose schema validation runs as well
- Helmet security headers, CORS limited to the frontend URL, rate limiting on auth routes
- Search input is regex-escaped. Only whitelisted fields can be updated
- Reset tokens are stored as SHA-256 hashes and expire after 15 minutes

## Documentation

- [API documentation](docs/API.md)
- [Database schema and ER diagram](docs/DATABASE.md)
