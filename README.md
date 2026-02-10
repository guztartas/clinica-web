# Quick Schedule

Multi-tenant appointment scheduling SaaS for clinics and service businesses. Includes daily operations dashboard, public booking page, automated WhatsApp reminders, and follow-up workflow.

## Tech Stack
- Next.js 15 + React 19 (App Router)
- TypeScript
- Tailwind CSS v4 + shadcn/ui
- NextAuth (Credentials)
- TanStack Query
- React Hook Form + Zod
- Prisma + PostgreSQL
- BullMQ + Redis (reminders)

## Getting Started

First run (only once):
1) Install dependencies
```bash
pnpm install
```

2) Start Postgres + Redis
```bash
docker-compose up -d
```

3) Configure environment
```bash
cp .env.example .env
```
Update `NEXTAUTH_SECRET` with a long random value.
You can also use `AUTH_SECRET` (fallback alias) if preferred.
The scripts load environment variables from the root `.env` file.
Set `PUBLIC_LINK_SECRET` (or reuse the same value as `NEXTAUTH_SECRET`) to secure public management links.

4) Run migrations + seed
```bash
pnpm db:migrate
pnpm db:seed
```

5) Start the apps
```bash
pnpm dev
pnpm dev:worker
```

After the first run, you can use a single command:
```bash
pnpm dev:all
```

Note: `pnpm dev:all` re-runs migrations and re-seeds demo data on every run.

If you want to keep data without reseeding, use:
```bash
pnpm dev
pnpm dev:worker
```

Open http://localhost:3000

### Demo login
- Email: `admin@demo.com`
- Password: `admin123`
- Public booking: `http://localhost:3000/book/demo`
- Manage appointment: sent via WhatsApp reminder link (cancel/reschedule)

## Usuários e permissões
- Perfis: `ADMIN` e `STAFF`
- Apenas `ADMIN` acessa `/users` (gestão de usuários) e `/settings`
- `ADMIN` cria contas `STAFF` pelo painel

## Branding (colors + icons)
Edit `apps/web/config/brand.ts` to change:
- Primary/accent colors
- Logo label
- Navigation icons

The values are injected as CSS variables in `apps/web/app/layout.tsx`.

## Provision clinic + admin
Create a new clinic and admin user without touching the DB directly:
```bash
pnpm provision --clinic-name "Clinic Name" --clinic-slug "clinic" --timezone "America/Sao_Paulo" \
  --admin-email "admin@clinic.com" --admin-name "Admin" --admin-password "strongpass"
```

Optional demo data:
```bash
pnpm provision --clinic-name "Clinic Name" --clinic-slug "clinic" --timezone "America/Sao_Paulo" \
  --admin-email "admin@clinic.com" --with-demo
```

You can also set env vars: `CLINIC_NAME`, `CLINIC_SLUG`, `CLINIC_TIMEZONE`, `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`.

## WhatsApp (opcional)
By default, reminders are logged to the console. To send real WhatsApp messages via Cloud API:
1) Set `WHATSAPP_ACCESS_TOKEN` and `WHATSAPP_PHONE_NUMBER_ID` in `.env`
2) (Optional) override `WHATSAPP_API_BASE_URL`

Template mode (recommended for outbound reminders):
- Set `WHATSAPP_TEMPLATE_NAME_H24` and `WHATSAPP_TEMPLATE_NAME_H6`
- Set `WHATSAPP_TEMPLATE_LANGUAGE` (default `pt_BR`)
- Set parameter order with `WHATSAPP_TEMPLATE_PARAMS_H24` and `WHATSAPP_TEMPLATE_PARAMS_H6`
  (values: `patientName`, `clinicName`, `dateLocal`, `timeLocal`, `professionalName`, `serviceName`, `manageUrl`)
  If omitted, defaults are:
  - H24: `patientName,clinicName,dateLocal,timeLocal,professionalName,manageUrl`
  - H6: `patientName,clinicName,professionalName,timeLocal,manageUrl`

Patient phone numbers should be stored in E.164 format (ex: `+5511999998888`).

Public management link:
- Reminders include a secure link: `/book/[clinicSlug]/manage?token=...`
- Patients can cancel (até 18h antes) or reschedule through this link.

## Scripts
- `pnpm dev` - Next.js app
- `pnpm dev:all` - Start Postgres + Redis, migrate, seed, web + worker
- `pnpm dev:worker` - BullMQ worker
- `pnpm down` - Stop Postgres + Redis
- `pnpm test:smoke` - Run basic public booking/cancel/reschedule smoke test
- `pnpm db:migrate` - Prisma migrate
- `pnpm db:seed` - Seed demo data
- `pnpm db:deploy` - Prisma migrate deploy (prod)
- `pnpm db:generate` - Prisma generate
- `pnpm provision` - Create clinic + admin
- `pnpm lint` - ESLint
- `pnpm build` - Production build

## Notes
- Appointments are stored in UTC and converted to the clinic timezone for display.
- Public booking uses `/book/[clinicSlug]` (seed uses `demo`).
- Reminders are logged in `ReminderLog` and processed by the worker.
- Public booking validates CPF and reuses patients by document/phone/email.

### Smoke test
The smoke test requires the web server to be running and looks for available slots within a date range.
If no reschedule slot is found, it skips the reschedule step and still validates cancellation.
