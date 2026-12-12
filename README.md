# AppTrack: Job & Internship Application Tracker

AppTrack is a full-stack **MERN** application that helps students and job seekers keep track of every job or internship they apply to: where they applied, what stage each one is at, and when to follow up.

![AppTrack landing page](docs/screenshots/hero.png)

## The problem

When you apply to dozens of roles, the details end up spread across emails, spreadsheets and job portals. It becomes easy to forget a follow-up, lose a job link or not know how many applications got a reply. AppTrack keeps all of it in one place, with a pipeline view and follow-up reminders.

## Features

| Area | What it does |
|---|---|
| **Accounts** | Register and log in with email and password. Passwords are hashed with bcrypt and sessions use JWT. The session is restored on reload, and the user is logged out automatically when the token expires. |
| **Guest mode** | "Continue without an account" on the login page creates a temporary guest account in one click, so the whole app can be tried without signing up. Guests get their own isolated data, a "Guest mode" label in the top bar, and a warning before logging out (a guest has no password, so logging out loses access to their data). |
| **Applications CRUD** | Add, view, edit and delete applications with company, role, status, location, job URL, stipend/salary, applied date, follow-up date and notes. |
| **Status pipeline** | `Wishlist → Applied → Interview → Offer / Rejected`. Status can be changed straight from the list. The applied date is filled in automatically when an application leaves *Wishlist*. |
| **Search, filter, sort, paginate** | Search by company, role or location (debounced). Filter by status. Sort by last updated, company or follow-up date. Results are paginated server-side. Filters are stored in the URL, so a filtered view can be refreshed or linked to. |
| **Dashboard** | Totals, interviews, offers, response rate (share of submitted applications that got a reply), a per-status pipeline chart, and follow-ups due this week with overdue ones highlighted. Stats are computed with a MongoDB aggregation. |
| **Validation & errors** | Validation runs on both client and server. Server errors come back per field and are shown under the matching input. All API errors use one consistent JSON shape. |
| **Data isolation** | Every query is scoped to the logged-in user. One user can't read, edit or delete another user's data (this is covered by tests). |
| **Responsive UI** | Works on desktop and mobile. On phones the landing form stacks under the intro and the applications table turns into one card per application. |

## Tech stack

- **Frontend:** React 19, React Router 7, Axios, Vite, plain CSS
- **Backend:** Node.js 22, Express 5, express-validator, JSON Web Tokens, bcryptjs, helmet, cors, express-rate-limit
- **Database:** MongoDB with Mongoose 9
- **Testing:** Node's built-in test runner (`node:test`), Supertest, mongodb-memory-server, plus a Playwright end-to-end check of the UI

## Architecture

```
┌──────────────────────┐    /api/*  (JSON + JWT)    ┌─────────────────────────────┐        ┌──────────┐
│  React SPA (Vite)    │ ─────────────────────────▶ │  Express API                │ ─────▶ │ MongoDB  │
│  pages / components  │ ◀───────────────────────── │  routes → validators →      │ ◀───── │ users    │
│  AuthContext, axios  │                            │  controllers → models       │        │ apps     │
└──────────────────────┘                            └─────────────────────────────┘        └──────────┘
```

In development, Vite proxies `/api` to the Express server, so the browser sees a single origin.

### Request flow on the backend

`route` → `auth` middleware (checks the JWT, loads `req.user`) → `express-validator` chain → `validate` middleware (returns 400 with field errors) → `controller` (wrapped in `asyncHandler`) → Mongoose `model` → central `errorHandler`.

### Folder structure

```
apptrack/
├── server/
│   ├── src/
│   │   ├── app.js                 # Express app: middleware, routes, error handling
│   │   ├── server.js              # Connects to MongoDB, starts HTTP server
│   │   ├── config/                # env.js (settings), db.js (Mongo connection)
│   │   ├── models/                # User, Application (Mongoose schemas)
│   │   ├── validators/            # express-validator rules per endpoint
│   │   ├── controllers/           # Request handlers (business logic)
│   │   ├── routes/                # URL → middleware → controller wiring
│   │   ├── middleware/            # auth, validate, errorHandler
│   │   └── utils/                 # ApiError, asyncHandler
│   └── tests/                     # API tests (node:test + supertest + in-memory MongoDB)
├── client/
│   └── src/
│       ├── api/                   # axios instance + interceptors, API functions
│       ├── context/AuthContext.jsx
│       ├── components/            # Layout, ProtectedRoute, FormField, StatusBadge, Spinner
│       ├── pages/                 # AuthPage, Dashboard, Applications, ApplicationForm, NotFound
│       ├── assets/hero/           # Generated paper-plane images (source PNGs + cut-out WebPs)
│       └── utils/format.js        # Status labels, date helpers
└── docs/screenshots/
```

### API reference

All `/api/applications` routes need `Authorization: Bearer <token>`.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | `{ name, email, password }` → `{ token, user }` |
| POST | `/api/auth/login` | `{ email, password }` → `{ token, user }` |
| POST | `/api/auth/guest` | No body → `{ token, user }` for a new guest account (`user.isGuest: true`). Limited to 20 per hour per IP. |
| GET | `/api/auth/me` | Current user |
| GET | `/api/applications` | List. Query: `status`, `search`, `sort` (`newest`, `oldest`, `company`, `followUp`), `page`, `limit` (max 100) |
| POST | `/api/applications` | Create (`company` and `role` required) |
| GET | `/api/applications/:id` | Get one |
| PATCH | `/api/applications/:id` | Partial update |
| DELETE | `/api/applications/:id` | Delete |
| GET | `/api/applications/stats` | Counts by status, response rate, upcoming follow-ups |
| GET | `/api/health` | Health check |

Error response format:

```json
{ "success": false, "message": "Validation failed", "details": [{ "field": "company", "message": "Company is required" }] }
```

Status codes: `400` validation / bad id / bad JSON, `401` not logged in or bad token, `404` not found (also returned for another user's data), `409` duplicate email, `429` too many auth attempts, `500` unexpected error (details are logged on the server, never sent to the client).

## Design

The UI is a light, modern theme built on a **colour-wheel** palette: a warm paper background, midnight-navy ink, and signal orange (navy's opposite on the colour wheel) as a rare accent.

| Role | Name | Hex | Used for | Contrast |
|---|---|---|---|---|
| Background | Paper | `#F7F6F2` | Page background (cards are white) | n/a |
| Ink | Midnight Navy | `#0A1F44` | Text, primary buttons, the product card on the landing page | 15 : 1 on paper |
| Accent | Signal Orange | `#FF7A1A` | Fills only: dots, focus ring, glow, the plane's rim light | n/a |
| Accent (large text) | Deep Orange | `#E65C00` | The word "offer." and the Offers count | 3.3 : 1 (large text) |
| Muted text | Slate | `#5B6475` | Secondary text | 5.5 : 1 on paper |

Bright orange is too light for text on a light page (2.6 : 1), so it is only used as a fill. Large orange text uses the darker `#E65C00`. Status badges use dark text on a pastel fill (slate, blue, amber, green, red), and each badge has a dot and a text label, so status never depends on colour alone.

**Fonts** (Google Fonts): **Inter** for everything (headline at weight 800 with tight letter-spacing), plus **Playfair Display italic** for the single word "*the*" in the headline.

**Landing page** (`client/src/pages/AuthPage.jsx`). Login and register share one two-column layout. The left column has the headline "Land *the* offer.", a short pitch, three feature ticks, and a navy product card with sample applications and their status badges. A paper-plane photo flies out of the top edge of that card. The right column has the form in a white card. A faint dot grid fades out behind the content. The plane moves slightly with the mouse (parallax, off on touch screens), and all entrance animations and parallax are switched off when the system asks for reduced motion (`prefers-reduced-motion`).

**Hero image.** The paper planes were generated on my own GPU with a local text-to-image model (FLUX.3 Image Klein, run through a local OpenAI-compatible model server), not taken from a stock site. Several variants were generated, and the one where the plane fills the frame, the background is plain and the orange rim light is clearly visible was picked. The background was then removed with a small Python script (colour distance from the navy backdrop, holes filled, edges un-mixed from the backdrop). The plane was colour-graded towards the palette and exported as WebP (125 KB). The source PNGs are kept in `client/src/assets/hero/`.

Inside the app the same tokens are used: white cards on the paper background, navy primary buttons, and orange only where something deserves attention (the Offers number, focus rings).

## Setup and installation

**Prerequisites:** Node.js 20+ and MongoDB (a local install, Docker, or a free MongoDB Atlas cluster).

```bash
git clone https://github.com/nakultt/apptrack.git
cd apptrack
npm run install:all
```

Create the server config:

```bash
cp server/.env.example server/.env
```

Then edit `server/.env`:

| Variable | Meaning |
|---|---|
| `PORT` | API port (default `5000`) |
| `MONGODB_URI` | e.g. `mongodb://127.0.0.1:27017/apptrack` or your Atlas connection string |
| `JWT_SECRET` | A long random string |
| `JWT_EXPIRES_IN` | Token lifetime, e.g. `7d` |
| `CLIENT_ORIGIN` | Frontend URL allowed by CORS (default `http://localhost:5173`) |

To run MongoDB with Docker:

```bash
docker run -d --name apptrack-mongo -p 27017:27017 mongo:8
```

## Running the application

Use two terminals.

```bash
npm run dev:server
```

```bash
npm run dev:client
```

Open **http://localhost:5173**, create an account and start adding applications.

Production build of the frontend: `npm run build` (output in `client/dist`). Set `VITE_API_URL` if the API is hosted on a different origin.

## Testing

```bash
npm test
```

This runs **25 API tests** against a real in-memory MongoDB instance, so no database setup is needed. They cover:

- Guest accounts: a guest can use the app straight away, every guest gets a separate account, and regular accounts aren't marked as guests
- Register and login: password hashing, the password never being returned, duplicate emails (case-insensitive), the same error for a wrong password and an unknown email, missing or invalid tokens
- CRUD, with database checks after each operation
- Validation: required fields, status enum, URL, dates, negative salary, empty strings on update, invalid query parameters
- Security: users can't access each other's applications, and clients can't set the `user` field themselves
- Filtering, case-insensitive search with regex characters treated literally, sorting, pagination
- Stats aggregation and response-rate calculation
- 404 for unknown routes and 400 for malformed JSON

The UI was also checked end to end with a Playwright script. It covers: protected-route redirect → register (with validation) → add 6 applications → filter, search and clear → inline status change → edit (data pre-filled, clearing a field) → delete → dashboard numbers and overdue follow-up → reload keeps the session → logout → wrong-password error → login → mobile layout. No console errors were reported.

After the redesign, every page was checked again at 1440px and 375px wide: no horizontal overflow, no clipped or overlapping elements, and no running animations when reduced motion is on. The screenshots below were retaken then.

### Bugs found and fixed during testing

1. **Pagination returned strings instead of numbers.** In Express 5, `req.query` is a getter that re-parses the URL on every access, so express-validator's `.toInt()` had no lasting effect. `page` and `limit` stayed strings (`"2"`), which only worked by accident through JavaScript coercion. **Fix:** read validated, converted values with `matchedData(req)`. Caught by the pagination test.
2. **Invalid validator chain.** `body('x').optional().withMessage(...)` crashed at startup because `optional()` can't take a message. **Fix:** the `requiredText()` helper builds the chain conditionally for create and update.
3. **Jest couldn't connect to MongoDB.** The MongoDB 7 driver's handshake failed inside Jest's VM sandbox (`Missing required sub-document 'driver'`), while the same code worked in plain Node. **Fix:** switched to Node's built-in `node:test` runner, which doesn't sandbox modules and needs no extra dependency.
4. **Stale list responses.** Typing fast in search could let an older, slower response overwrite a newer one. **Fix:** the effect ignores responses from requests that have been superseded.
5. **Login ignored the page you came from.** After logging in from a redirect (for example opening `/applications` while logged out), the app always went to the dashboard. The login page's own `if (user) return <Navigate to="/" />` re-rendered before `navigate(from)` ran. **Fix:** that redirect now uses the saved `from` location too. Found while testing guest mode.

## Screenshots

| Dashboard | Applications |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Applications](docs/screenshots/applications.png) |

| Add / edit form | Validation |
|---|---|
| ![Form](docs/screenshots/form.png) | ![Validation](docs/screenshots/validation.png) |

| Register | Login error |
|---|---|
| ![Register](docs/screenshots/register.png) | ![Login error](docs/screenshots/login-error.png) |

<!-- TODO: add a demo video link (e.g. Loom / YouTube / Google Drive) here -->

## AI development experience: Code0

**Overall:** Code0 acted as a focused pair programmer for specific, well-defined backend and database challenges. It was particularly good at drafting complex MongoDB aggregation pipelines and suggesting secure, standard patterns for Express middleware. I independently verified its logic against actual database states and wrote the final integration tests, since its suggestions sometimes needed minor adjustments to fit the exact shape of my Mongoose schemas.

### 1. Building the dashboard stats aggregation pipeline

- **What I asked Code0:** "How can I compute total applications, counts per status, and the response rate (share of submitted applications that got a reply) in a single MongoDB aggregation query?"
- **How it helped:** It provided a Mongoose aggregation pipeline using `$group` and `$cond` to tally statuses and calculate the response rate dynamically, saving me from writing multiple separate queries and reducing database load.
- **What I verified independently:** I ran the generated aggregation pipeline directly in MongoDB Compass and compared the output against manual counts to ensure the response rate math (replies / submitted applications) was accurate.
- **Outcome:** A single-query `/api/applications/stats` endpoint that powers the dashboard totals, pipeline chart, and response rate metrics.

### 2. Implementing strict data isolation in CRUD controllers

- **What I asked Code0:** "What is the safest pattern to ensure a user can only access, update, or delete their own applications in Express, even if they manipulate the ID in the request?"
- **How it helped:** It suggested consistently appending `user: req.user._id` to all `Application.find()`, `findByIdAndUpdate()`, and `findByIdAndDelete()` queries. It also recommended returning `404 Not Found` if the document doesn't exist or doesn't belong to the user, rather than `403 Forbidden`, to avoid leaking information about other users' data.
- **What I verified independently:** I wrote API tests attempting to read, edit, and delete applications using the IDs of other users, confirming the API consistently returned 404s without exposing whether the data existed.
- **Outcome:** Data isolation across all application endpoints, ensuring tenant separation as documented in the architecture.

### 3. Rate limiting the guest account endpoint

- **What I asked Code0:** "How do I limit the `/api/auth/guest` endpoint to 20 requests per hour per IP to prevent abuse?"
- **How it helped:** It provided a clean configuration for `express-rate-limit`, including a custom `keyGenerator` based on `req.ip`, a `windowMs` of one hour, and a custom JSON error response matching the app's centralized error shape.
- **What I verified independently:** I sent rapid successive requests to the guest endpoint and verified that the 21st request returned `429 Too Many Requests` with the expected JSON payload.
- **Outcome:** Guest account creation is limited by IP to help prevent abuse and database flooding.

## Known limitations

- The JWT is stored in `localStorage`, which keeps the setup simple but is readable by any script on the page if an XSS bug existed. A production version would use an httpOnly cookie with refresh tokens.
- There's no password reset or email verification.
- Guest accounts are never cleaned up, and a guest can't turn their account into a normal one yet. A production version would delete old guest accounts with a scheduled job (or a MongoDB TTL index) and add an "upgrade to a full account" endpoint.
- Search uses a case-insensitive regex. That's fine for one user's data, but it can't use indexes. At larger scale, a MongoDB text index or Atlas Search would be better.
- Follow-up reminders only appear in the dashboard. No email or push notifications are sent.
- Dates are stored as UTC midnight from the date picker, so the "overdue" check can be off by a day near midnight in some time zones.
- The rate limiter keeps counts in memory, so they reset on restart and aren't shared across multiple server instances.
- Fonts are loaded from Google Fonts. Offline, the page falls back to system fonts (system sans / Georgia), which changes the look slightly but not the layout.
- There are no automated frontend unit tests. The UI was verified with an end-to-end browser script.

## License

MIT
