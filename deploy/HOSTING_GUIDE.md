# Hosting the clinic portal for testing

Three parts: **database** (SQL Server), **API** (ASP.NET Core .NET 10) and **website** (React, static files).
Everything here uses made-up demo patients only. Never put real patient data on a test server.

## What is in this folder
| File | What it is |
|---|---|
| `../ChiroPortal_Backend/ChiroPortal_Backend/.env.example` | Every setting the API needs, without secrets |
| `frontend.env.production.example` | The one setting the website needs (where the API is) |

## 1. Database
1. Create an empty SQL Server database on the host (e.g. Azure SQL, or SQL Server on the server). Name it e.g. `ChiroPortalTest`.
2. Set `DefaultConnection` to it and run `dotnet ef database update` in `ChiroPortal_Backend/ChiroPortal_Backend`
   (or create a SQL script with `dotnet ef migrations script --idempotent` and run it on the server).

**Starter data (no SQL needed):** the API fills the database itself the first time it starts:
- `EnableDbSeeder=true` → roles, services, clinic hours and the doctor login (`SeedAdminEmail` / `SeedAdminPassword`)
- `SeedDemoData=true` → 12 made-up patients, appointments, insurance, consents and questionnaires
  (only when the database has no patients yet; demo patients sign in as `demo.rose.miller@example.com` etc. with `SeedDemoPatientPassword`)

## 2. API (backend)
1. Publish: in `ChiroPortal_Backend/ChiroPortal_Backend` run `dotnet publish -c Release -o publish`
   (or publish from Visual Studio / the host's GitHub deployment).
2. Settings: fill in every line of `.env.example`, as a `.env` file next to the published app
   **or** (better) as environment variables / "Application settings" in the hosting dashboard.
   - `FrontendUrls` = the website's hosted address, otherwise the browser blocks the website's calls (CORS).
   - `JwtSecretKey` = a NEW long random secret for this server.
3. Start it and open `https://<api-address>/swagger` to check it runs. The first start creates the starter data.
4. The app saves uploaded card photos and recordings in its `App_Data` folder: the host must allow writing there and keep it between restarts.

## 3. Website (frontend)
1. Copy `frontend.env.production.example` to `ChiroPortal_Frontend/.env.production` and set
   `VITE_API_URL=https://<api-address>` (no `/api`, no trailing slash).
2. In `ChiroPortal_Frontend` run `npm ci` then `npm run build`. The site is the `dist` folder.
3. Upload `dist` to any static host (Azure Static Web Apps, Netlify, Vercel, IIS…).
   It is a single-page app: set the host to send unknown paths to `index.html`
   (e.g. Netlify `_redirects`: `/* /index.html 200`).

## 4. Check
- Website opens, sign in as the doctor and as `demo.rose.miller@example.com`.
- Doctor dashboard shows today's demo visits (demo "today" = the day the API first started on that database).

## Security reminders
- Real `.env` / passwords / keys: never in git, never in the guide. Share them privately.
- Use HTTPS addresses for both the website and the API.
- Demo data only on test servers.
