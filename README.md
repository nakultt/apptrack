# AppTrack: Job & Internship Application Tracker

AppTrack is a full-stack **MERN** application that helps students and job seekers keep track of every job or internship they apply to: where they applied, what stage each one is at, and when to follow up.

![AppTrack landing page](docs/screenshots/hero.png)

## The problem

When you apply to dozens of roles, the details end up spread across emails, spreadsheets and job portals. It becomes easy to forget a follow-up, lose a job link or not know how many applications got a reply. AppTrack keeps all of it in one place, with a pipeline view and follow-up reminders.

## Features

| Area | What it does |
|---|---|
| **Accounts** | Register and log in with email and password. Passwords are hashed with bcrypt and sessions use JWT. The session is restored on reload, and the user is logged out automatically when the token expires. |
| **Applications CRUD** | Add, view, edit and delete applications with company, role, status, location, job URL, stipend/salary, applied date, follow-up date and notes. |
| **Status pipeline** | `Wishlist → Applied → Interview → Offer / Rejected`. Status can be changed straight from the list. The applied date is filled in automatically when an application leaves *Wishlist*. |
| **Search, filter, sort, paginate** | Search by company, role or location (debounced). Filter by status. Sort by last updated, company or follow-up date. Results are paginated server-side. Filters are stored in the URL, so a filtered view can be refreshed or linked to. |
| **Dashboard** | Totals, interviews, offers, response rate (share of submitted applications that got a reply), a per-status pipeline chart, and follow-ups due this week with overdue ones highlighted. Stats are computed with a MongoDB aggregation. |
| **Validation & errors** | Validation runs on both client and server. Server errors come back per field and are shown under the matching input. All API errors use one consistent JSON shape. |
| **Data isolation** | Every query is scoped to the logged-in user. One user can't read, edit or delete another user's data (this is covered by tests). |
| **Responsive UI** | Works on desktop and mobile. On phones the landing form stacks under the hero and the applications table turns into one card per application. |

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

The UI follows a **colour-wheel** rule: one confident page colour, one off-white neutral, and one accent taken from the opposite side of the colour wheel. The page is cool (midnight navy), so the accent is warm (orange). The palette is split roughly 60 / 30 / 10.

| Role | Name | Hex | Share | Used for | Contrast on `#0A1F44` |
|---|---|---|---|---|---|
| Dominant | Midnight Ink | `#0A1F44` | ~60% | Page background (cards are a slightly lighter `#0F2852`) | n/a |
| Neutral | Paper Cream | `#F2EDE4` | ~30% | Text, headline, outlines | 13.9 : 1 |
| Accent | Signal Orange | `#FF7A1A` | ≤10% | The word "OFFER", the plane's rim light, the round badge, primary buttons, the Offers count | 6.2 : 1 |

The accent is rationed on purpose: if everything is orange, nothing stands out. Inside the app, status badges use five separate hues (slate, blue, amber, green, pink-red), each at least 7 : 1 on the card colour. Every badge also has a text label and a dot, so the status never depends on colour alone. Error text uses a pink-red so it can't be confused with the orange accent.

**Fonts** (Google Fonts):

- **Anton**: display face, all caps, line-height 0.85. Used for the landing headline, page titles and big numbers.
- **Playfair Display italic**: the small connector word ("LAND *the* OFFER").
- **Inter**: body text, navigation and form fields (13 to 15px). Micro-labels are 11px uppercase with 0.25em letter-spacing.

**Landing page** (`client/src/pages/AuthPage.jsx`). The login and register pages are a full-screen "word-wall + breakthrough" hero. A giant headline runs across about 90% of the width, and a paper-plane photo flies through it. The layers are stacked like this:

| z-index | Layer |
|---|---|
| 0 | Orange light beam and glow, film grain, drifting paper specks, a small blurred plane further back |
| 1 | Headline "LAND the OFFER" |
| 2 | Hero paper plane with a contact shadow |
| 3 | Micro-labels, the round "START TRACKING" badge, the form card, and a copy of the headline that only shows "the", so the italic word sits in front of the plane |
| 4 | Navigation |

Moving the mouse shifts the layers by different amounts (3-depth parallax), which makes the scene feel deep. Parallax is off on touch screens. Every animation (entrance, specks, badge ring, parallax) is switched off when the system asks for reduced motion (`prefers-reduced-motion`). The form sits in a dark glass card on the right on desktop and stacks under the hero on phones.

**Hero image.** The paper planes were generated on my own GPU with a local text-to-image model (FLUX.3 Image Klein, run through a local OpenAI-compatible model server), not taken from a stock site. Several variants were generated, and the one where the plane fills the frame, the background is plain and the orange rim light is clearly visible was picked. The background was then removed with a small Python script (colour distance from the navy backdrop, holes filled, edges un-mixed from the backdrop). The plane was colour-graded towards the palette (shadows towards navy, highlights towards cream, orange pixels left untouched) and exported as WebP (125 KB). The source PNGs are kept in `client/src/assets/hero/`.

The logged-in screens use the same palette and fonts but stay calm: there's no hero image there, and orange is only used for primary buttons and the Offers number.

## Setup and installation

**Prerequisites:** Node.js 20+ and MongoDB (a local install, Docker, or a free MongoDB Atlas cluster).

```bash
git clone https://github.com/<your-username>/apptrack.git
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

This runs **22 API tests** against a real in-memory MongoDB instance, so no database setup is needed. They cover:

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

<!--
  TODO (Nakul): Fill this in from your OWN use of the Code0 VS Code extension.
  Install it, open this project in VS Code, and actually carry out 3–5 of the
  tasks below (or your own). For each, note what you asked, what Code0 gave you,
  what you checked yourself, and what you kept or changed. Delete this comment
  and any task you didn't do.
-->

_Overall: how Code0 fit into your workflow, what it was good at, and where you had to correct it._

### 1. _Task title, e.g. "Understanding the request flow"_
- **What I asked Code0:**
- **How it helped:**
- **What I verified independently:**
- **Outcome:**

### 2. _Task title_
- **What I asked Code0:**
- **How it helped:**
- **What I verified independently:**
- **Outcome:**

### 3. _Task title_
- **What I asked Code0:**
- **How it helped:**
- **What I verified independently:**
- **Outcome:**

<!--
  Suggested tasks that fit this codebase:
  - Ask Code0 to explain the backend request flow (route → auth → validator → controller → errorHandler).
  - Ask Code0 why pagination needed matchedData() in Express 5, and confirm by logging typeof req.query.page.
  - Ask Code0 to generate extra tests, e.g. PATCH with an invalid status, or sort=followUp order, then run npm test.
  - Ask Code0 to add a feature, e.g. a "priority" field or a CSV export endpoint, and review and test its code.
  - Ask Code0 to review AuthContext / the axios interceptor for bugs or to refactor a component.
-->

## Known limitations

- The JWT is stored in `localStorage`, which keeps the setup simple but is readable by any script on the page if an XSS bug existed. A production version would use an httpOnly cookie with refresh tokens.
- There's no password reset or email verification.
- Search uses a case-insensitive regex. That's fine for one user's data, but it can't use indexes. At larger scale, a MongoDB text index or Atlas Search would be better.
- Follow-up reminders only appear in the dashboard. No email or push notifications are sent.
- Dates are stored as UTC midnight from the date picker, so the "overdue" check can be off by a day near midnight in some time zones.
- The rate limiter keeps counts in memory, so they reset on restart and aren't shared across multiple server instances.
- Fonts are loaded from Google Fonts. Offline, the page falls back to system fonts (Impact / Georgia / system sans), which changes the look but not the layout.
- There are no automated frontend unit tests. The UI was verified with an end-to-end browser script.

## License

MIT
