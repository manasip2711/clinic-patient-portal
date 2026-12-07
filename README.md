# Clinic Patient & Doctor Portal

A senior-friendly web application for a chiropractic clinic: a public website, a patient portal and a doctor portal that share one database. Patients register, sign their consent forms and describe their pain online from home. The doctor reviews those answers, checks patients in, charts the visit, writes SOAP notes and releases reports.

> **Portfolio version.** This project was built as a university capstone for a real clinic. In this copy every clinic detail is replaced by a fictional **"Demo Chiropractic Clinic"**: names, addresses, phone numbers, links, photos, directories and insurance lists are all sample data. Phone numbers use the reserved 555-01xx range and e-mail addresses use example.com. No real patient or clinic information is included.

## Highlights

- **Built for patients over 80.** Large text, high-contrast colors, and pages that never scroll: a `ViewportPages` component measures the screen and moves content onto Back/Next pages.
- **Four-step sign-up with one signature** for all consent forms (HIPAA, informed consent, telehealth). The exact, versioned wording is stored with each signature.
- **Health inventory with OPQRST pain questions** for each body area the patient wants treated, including a required start date for every chief complaint.
- **Doctor dashboard and check-in.** Patients can be checked in only after both questionnaires are submitted.
- **Nine-item visit chart** (history, consultation, examination, diagnosis, treatment plan, report of findings, clinical services, SOAP note, voice recorder), pre-filled from the patient's own answers.
- **SOAP notes that lock once signed,** plus a consent-gated voice recorder.
- **Insurance list kept in the database**, Acuity Scheduling booking sync, online payment links, and HMAC-signed password reset links.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS |
| Backend | ASP.NET Core Web API (.NET 10) |
| Database | SQL Server with Entity Framework Core migrations |
| Security | JWT with roles (doctor / patient), BCrypt password hashing |
| Testing | ESLint, Playwright, Swagger |

## Project structure

```
ChiroPortal_Frontend/   React website, patient portal and doctor portal
ChiroPortal_Backend/    ASP.NET Core API, EF Core models and migrations
deploy/                 Hosting guide and example settings
tests/                  Console test projects (diagnosis suggestions, SOAP notes)
```

## Running it locally

**Backend**
```bash
cd ChiroPortal_Backend/ChiroPortal_Backend
cp .env.example .env          # then fill in your own values
dotnet ef database update     # creates the database
dotnet run                    # API on http://localhost:5223
```
With `EnableDbSeeder=true` and `SeedDemoData=true`, the first start creates the doctor login and 12 made-up demo patients.

**Frontend**
```bash
cd ChiroPortal_Frontend
npm install
npm run dev                   # http://localhost:3000
```

See `deploy/HOSTING_GUIDE.md` for hosting.

## Team

- **Manasi Paranjape**: public website, sign-up and consent, insurance, health inventory and OPQRST, patient dashboard and booking, payment and deployment scripts
- **Vivek Kumar Akula**: doctor portal: dashboard, check-in, visit chart, examination, diagnosis, treatment plan, report of findings, billing, SOAP notes and voice recorder

Built as a CSCI 6838 capstone project (Fall 2026).
