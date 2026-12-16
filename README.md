# GamePriceMonitor

A small app that watches Steam game prices and sends you a Discord DM when a game hits the price you set.

## What it does

- Searches Steam by name and previews a game before adding it.
- Stores price observations over time, so you get a history instead of a single snapshot.
- Shows the current price, discount, historic low/high, and a simple `BUY?` hint on each game page.
- Lets you set a target price per game. When a refresh or the collector sees a price at or below that target, the alert triggers.
- Signs you in with Discord and sends a DM with every target that was hit. One message per user, not one per alert.

## Running locally

You need Node.js and PostgreSQL. The repo is two separate npm packages — there is no workspace at the root — so run commands in each one.

```bash
cp backend/.env.example backend/.env
# fill in DATABASE_URL and the Discord/JWT values in backend/.env

npm --prefix backend install
npm --prefix frontend install

npm --prefix backend run db:migrate
npm --prefix backend run db:seed        # optional: loads 35 popular Steam games

npm --prefix backend run dev            # API on :5000
npm --prefix frontend run dev           # UI on :5173
```

Run the migrations before starting the API. Without them the tables do not exist and requests will fail. The frontend proxies `/api` and `/health` to `http://localhost:5000`, so keep the backend running while you use the UI.

## Configuration

| Variable | What it does |
| --- | --- |
| `PORT` | Backend port. Defaults to `5000`. |
| `DATABASE_URL` | PostgreSQL connection string. Required — the app fails fast if it is missing. |
| `DISCORD_CLIENT_ID` | OAuth application ID from the Discord Developer Portal. |
| `DISCORD_CLIENT_SECRET` | OAuth application secret. |
| `DISCORD_REDIRECT_URI` | Callback URL registered in the Discord app. |
| `DISCORD_BOT_TOKEN` | Bot token used to send DMs. The old `BOT_TOKEN` is ignored. |
| `JWT_SECRET` | Secret used to sign session tokens. |
| `FRONTEND_URL` | Where the auth callback redirects after login. |
| `CORS_ORIGIN` | Exact frontend origin allowed to send credentials. |
| `NODE_ENV` | Set to `production` to mark the session cookie as `Secure`. |

Secrets stay in `.env`, which is gitignored. Do not put them in the frontend.

## Routes

Public:

- `GET /health`
- `GET /api/games/search?q=...`
- `GET /api/games/steam/:appId`
- `GET /api/games`
- `GET /api/games/:id`
- `GET /api/prices/:gameId`
- `GET /api/auth/discord` and `GET /api/auth/discord/callback`

Require a session:

- `POST /api/games`
- `DELETE /api/games/:id`
- `POST /api/prices/:gameId/refresh`
- `POST /api/alerts`
- `GET /api/alerts/game/:gameId`
- `DELETE /api/alerts/:id`
- `GET /api/auth/me`
- `POST /api/auth/logout`

Anything that writes to the catalog, forces a Steam request, or touches your alerts needs a session. Browsing games and price history stays public.

## Tests

```bash
npm --prefix backend run test
npm --prefix backend run test -- tests/unit/steam.mapper.test.ts
npm --prefix backend run typecheck
npm --prefix frontend run build
```

There are 70 unit tests in the backend. The frontend has no automated tests yet.

## Technical decisions

The backend uses plain SQL with `pg` and its own migration runner. No ORM. Each place that talks to an external store lives under `src/integrations/`, where Steam's payload is mapped to the app's own types before anything else sees it.

`games` is store-agnostic. The Steam app ID lives in `game_stores`, so another store can be added later without changing the games table. Price rows in `price_history` are never updated — a new observation is always a new row.

Sessions are JWTs signed with `jose`, stored in an `HttpOnly`, `SameSite=Lax` cookie, and never in `localStorage`. The token carries the internal user ID, not the Discord ID, and the user is read from the database on every request. Discord login uses a random `state` stored in a short-lived cookie and checked at the callback.

Alerts belong to a user. Create, list, and delete all use the ID from the session, so a `userId` in the request body is ignored. Older alerts with no owner still trigger, but they show up in nobody's list.

The collector runs inside the backend process on an interval, with a 1.2s pause between games to stay under Steam's rate limit. It does not run on boot. If the backend is stopped, collection stops too.

## Current state

This works as a local MVP. The collector needs a running backend, and the app has not been deployed yet. The catalog is shared between users, while alerts and sessions are private.
