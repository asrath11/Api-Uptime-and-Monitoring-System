# API Uptime & Monitoring System

A full-stack uptime monitoring dashboard for creating HTTP monitors, scheduling recurring checks, tracking availability, and visualizing response-time history.

Built with React, Vite, Express, MongoDB/Mongoose, and Zod.

## Features

- User registration and login with bcrypt password hashing
- JWT authentication stored in an `httpOnly` cookie
- Protected dashboard and monitor routes
- Create, edit, pause, resume, refresh, and delete monitors
- Manual and scheduled API checks
- Configurable HTTP method, interval, timeout, and expected status code
- `UP`, `DOWN`, `UNKNOWN`, and `RATE_LIMITED` monitor states
- 24-hour, 7-day, and 30-day analytics ranges
- Response-time averages and min/max values
- Historical response and uptime trend charts
- Light and dark interface themes

## Tech Stack

| Area | Technology |
| --- | --- |
| Web UI | React 19, TypeScript, Vite 8 |
| Styling | Tailwind CSS 4, shadcn-style UI components |
| Client validation | Zod, React Hook Form |
| Charts | Recharts |
| API server | Express 5, TypeScript |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcrypt, `httpOnly` cookies |
| Scheduling | node-cron |
| HTTP checks | Axios |
| Server validation | Zod |

## Architecture

```text
                         ┌─────────────────────────┐
                         │  React + Vite Client   │
                         │  Dashboard / Analytics │
                         └────────────┬────────────┘
                                      │ HTTP + credentials
                                      ▼
                         ┌─────────────────────────┐
                         │   Express API Server    │
                         │ Auth / Monitors / Checks│
                         └──────┬───────────┬──────┘
                                │           │
                     JWT auth    │           │ Axios
                     validation  │           ▼
                                │   External target API
                                ▼
                         ┌─────────────────────────┐
                         │ MongoDB via Mongoose    │
                         │ Users / Monitors / Checks│
                         └─────────────────────────┘
                                      ▲
                                      │
                         ┌────────────┴────────────┐
                         │ node-cron Scheduler     │
                         │ Every minute, due checks│
                         └─────────────────────────┘
```

### Request flow

1. The client calls an API route and includes browser credentials.
2. Express authenticates protected requests through the `jwt` cookie.
3. Zod middleware validates monitor and authentication input.
4. Controllers query MongoDB or invoke the HTTP check service.
5. The scheduler runs once per minute and checks monitors whose intervals are due.
6. Check results are stored and used to update the monitor's current status.
7. The analytics endpoint aggregates MongoDB check history into response and uptime metrics.

### Project structure

```text
Api-Uptime-and-Monitoring-System/
├── client/
│   └── src/
│       ├── features/
│       │   ├── auth/       # Login, signup, auth context and API
│       │   └── monitors/   # Dashboard, details, analytics and API
│       ├── components/ui/  # Reusable interface components
│       ├── context/        # Theme state
│       └── App.tsx         # Public and protected routes
└── server/
    └── src/
        ├── features/
        │   ├── auth/       # Users, JWT routes and validation
        │   ├── monitors/   # Monitor CRUD and analytics
        │   └── checks/     # Check execution and history
        ├── jobs/           # node-cron monitor scheduler
        ├── middleware/    # Auth, validation and errors
        ├── config/         # Database and environment constants
        └── utils/          # JWT and async helpers
```

## Data model

### User

- Name and unique email
- bcrypt password hash
- Password excluded from normal queries

### Monitor

| Field | Purpose |
| --- | --- |
| `userId` | Owner of the monitor |
| `name` | Display name |
| `url` | Target HTTP endpoint |
| `method` | `GET`, `POST`, `PUT`, or `DELETE` |
| `intervalSeconds` | Minimum time between automatic checks |
| `timeoutSeconds` | Request timeout |
| `expectedStatusCode` | Status considered healthy |
| `isPaused` | Suspends scheduled checks |
| `currentStatus` | `UP`, `DOWN`, or `UNKNOWN` |
| `lastCheckedAt` | Last successful check-processing time |

### Check result

Every manual or scheduled check records:

- Monitor and user IDs
- `UP`, `DOWN`, or `RATE_LIMITED`
- HTTP status code
- Response time in milliseconds
- Error or timeout description
- Check timestamp

## API Reference

All routes return JSON. Protected routes require a valid `jwt` cookie.

### Authentication

| Method | Route | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register a user |
| `POST` | `/api/auth/login` | Public | Sign in |
| `POST` | `/api/auth/logout` | Public | Clear the authentication cookie |
| `GET` | `/api/auth/me` | Protected | Get the current user |

### Monitors

| Method | Route | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/monitors` | Protected | List owned monitors |
| `POST` | `/api/monitors` | Protected | Create a monitor |
| `GET` | `/api/monitors/:id` | Protected | Get one monitor |
| `PATCH` | `/api/monitors/:id` | Protected | Update or pause a monitor |
| `DELETE` | `/api/monitors/:id` | Protected | Delete a monitor |
| `GET` | `/api/monitors/:id/analytics?range=24h` | Protected | Get analytics for `24h`, `7d`, or `30d` |

### Checks and health

| Method | Route | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | API process health |
| `POST` | `/api/monitors/:monitorId/checks` | Protected | Run a monitor check immediately |

## Getting Started

### Prerequisites

- Node.js 20 or newer
- pnpm
- MongoDB local instance or MongoDB Atlas

### 1. Configure the server

Create `server/.env`:

```dotenv
PORT=3000
MONGO_URI=mongodb://127.0.0.1:27017/api-monitor
JWT_SECRET=replace-with-a-long-random-secret
JWT_EXPIRES_IN=15d
CLIENT_ORIGIN=http://localhost:5173
```

Use a strong, unique `JWT_SECRET` outside local development.

### 2. Install dependencies

```powershell
cd server
pnpm install

cd ..\client
pnpm install
```

### 3. Start MongoDB

Start a local MongoDB service or configure `MONGO_URI` for MongoDB Atlas.

### 4. Start the API

```powershell
cd server
pnpm dev
```

The API runs at `http://localhost:3000`.

### 5. Start the client

```powershell
cd client
pnpm dev
```

The dashboard runs at `http://localhost:5173`. Vite proxies `/api` requests to the API during development.

## Client Configuration

For a deployed API on a different origin, set `client/.env`:

```dotenv
VITE_API_BASE_URL=https://api.example.com/api
```

Set `CLIENT_ORIGIN` on the API to the exact deployed client origin. Both origins must use an arrangement compatible with the current `Strict` SameSite cookie behavior.

## Production Builds

Build the API:

```powershell
cd server
pnpm build
pnpm start
```

Build and preview the client:

```powershell
cd client
pnpm build
pnpm preview
```

The client build is written to `client/dist`; it can be hosted by a static host or reverse proxy.

## Scheduler Behavior

The scheduler starts after MongoDB connects and runs every minute. It:

- Ignores paused monitors
- Checks monitors with no previous check
- Checks monitors when `lastCheckedAt + intervalSeconds` is due
- Prevents overlapping scheduler runs
- Stores each result in MongoDB
- Updates `currentStatus` unless the result is `RATE_LIMITED`
- Records `lastCheckedAt`

## Remaining Work

The following items are not implemented or are not production-ready yet:

### Reliability and monitoring

- [ ] Incident state and consecutive-failure detection
- [ ] Retries and configurable retry policies
- [ ] Headers, request bodies, and authentication for monitored endpoints
- [ ] DNS, TCP, SSL certificate, and keyword-content checks
- [ ] Distributed locking or a dedicated job queue for multiple API instances
- [ ] Check-result retention and aggregation policies
- [ ] Graceful cancellation and scheduler shutdown

### Notifications

- [ ] Email alerts
- [ ] Slack, Discord, Teams, or webhook alerts
- [ ] Alert escalation and recovery notifications
- [ ] Per-monitor notification preferences
- [ ] Alert deduplication and snooze controls

### User and team features

- [ ] Password reset and email verification
- [ ] Account and session management
- [ ] Role-based access and team workspaces
- [ ] Invite members and share monitors
- [ ] Audit history

### Product and operations

- [ ] Public status pages
- [ ] Maintenance windows
- [ ] API rate limiting
- [ ] Security headers and request limits
- [ ] Structured logging and metrics
- [ ] Docker and Docker Compose configuration
- [ ] CI/CD pipeline
- [ ] Automated unit, integration, and end-to-end tests
- [ ] Automated database backup and restore procedures
- [ ] API documentation or OpenAPI specification

### Production hardening

- [ ] Replace the fallback JWT secret with mandatory configuration
- [ ] Set secure and environment-aware cookie options
- [ ] Support cross-site deployment cookies if the client and API use separate sites
- [ ] Add deployment health/readiness checks
- [ ] Add observability for scheduler and downstream API failures
- [ ] Review SSRF and target URL policy for user-provided URLs

## Development Notes

- Monitor owner checks are enforced on CRUD and analytics queries.
- Deleting a monitor also deletes its associated check records.
- Analytics response data is limited to the latest 5,000 check rows in the selected range.
- There is no test suite or CI workflow in the repository yet.
- There is no root package script; start and build the `client` and `server` separately.

## License

Add a license that matches the intended distribution and reuse policy for this project.
