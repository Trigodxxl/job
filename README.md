# Job & Visa Application Portal

A self-hosted portal on Cloudflare Pages where people can apply for a role
(uploading resume, ID, and income proof), you review and accept/reject them
from an admin dashboard, and accepted applicants can track their visa
progress on a status page.

- **Public apply form** — `/` — collects name, email, phone, age, role,
  desired salary, resume, ID card, and income proof documents.
- **Applicant status page** — `/status.html` — applicants check progress
  with their email + a reference code (no account/password needed).
- **Admin dashboard** — `/admin.html` (behind `/admin-login.html`) — see all
  applications, open uploaded documents, accept/reject, and post visa-stage
  updates that show up on the applicant's status page.

Built on: **Cloudflare Pages** (static hosting + Functions for the API),
**D1** (SQLite database), **R2** (private file storage), and **Resend**
(email sending).

---

## 1. Prerequisites

- A free [Cloudflare account](https://dash.cloudflare.com/sign-up)
- Node.js installed locally
- A free [Resend](https://resend.com) account (for sending emails)

Install the Cloudflare CLI and log in:

```bash
npm install -g wrangler
wrangler login
```

## 2. Create the database and storage bucket

```bash
cd job-portal
wrangler d1 create job-portal-db
```

This prints a `database_id`. Copy it into `wrangler.toml`, replacing
`REPLACE_WITH_YOUR_DATABASE_ID`.

Then load the schema:

```bash
wrangler d1 execute job-portal-db --remote --file=./schema.sql
```

Create the R2 bucket for uploaded documents:

```bash
wrangler r2 bucket create job-portal-files
```

## 3. Set secrets

These are never committed to code — Cloudflare stores them securely.

```bash
wrangler pages secret put ADMIN_PASSWORD
wrangler pages secret put SESSION_SECRET
wrangler pages secret put RESEND_API_KEY
wrangler pages secret put ADMIN_EMAIL
wrangler pages secret put FROM_EMAIL
```

- `ADMIN_PASSWORD` — the password you'll use to log into `/admin-login.html`.
  Pick something strong; this is the only thing standing between the public
  and your applicants' documents.
- `SESSION_SECRET` — any long random string (e.g. run `openssl rand -hex 32`).
  Used to sign the admin login cookie.
- `RESEND_API_KEY` — from your Resend dashboard, after verifying a sending
  domain (or use their shared test domain while you try things out).
- `ADMIN_EMAIL` — your email, so you get notified when someone applies.
- `FROM_EMAIL` — the "from" address for outgoing emails, e.g.
  `applications@yourdomain.com` (must be on a domain verified in Resend).

Note: the first time you deploy, `wrangler pages secret put` may ask you to
create the Pages project first — if so, run step 4 once, then come back and
set the secrets.

## 4. Deploy

```bash
npm install
wrangler pages deploy public --project-name=job-portal
```

Wrangler will print a `*.pages.dev` URL — that's your live site. Cloudflare
Pages will pick up the `wrangler.toml` bindings (D1 + R2) automatically.

To use your own domain instead of `*.pages.dev`, add it under
**Workers & Pages → job-portal → Custom domains** in the Cloudflare
dashboard.

### Local development

```bash
npm run dev
```

This runs everything locally (with a local D1/R2 emulation) at
`http://localhost:8788`.

## 5. Using it day to day

1. Share the site's home page (`/`) as your application link.
2. New applications land in `/admin.html` (log in via `/admin-login.html`
   with the `ADMIN_PASSWORD` you set). You also get an email per
   application.
3. Click a row to see details and open uploaded documents (resume, ID,
   income proof) — these open in a new tab and are **not** publicly
   accessible; only a logged-in admin can view them.
4. Click **Accept** or **Reject**. The applicant is emailed automatically.
5. For accepted applicants, use the visa-stage box to mark **In progress**
   or **Approved** and leave a note — this appears on their status page
   and triggers an email.
6. Applicants check progress anytime at `/status.html` using their email
   and the reference code they were emailed at signup.

## Data & privacy notes

This app stores sensitive personal data — identity documents, income
proof, salary expectations. A few things worth doing before you go live:

- **Write a short privacy notice** on the apply page explaining what you
  collect and why, and how long you keep it.
- **Check local law** on handling ID documents and financial records —
  requirements vary a lot by country (and by the applicants' countries).
- **Rotate `ADMIN_PASSWORD`** periodically and don't share it over
  insecure channels.
- Files are stored in a **private R2 bucket** and only served through the
  authenticated `/api/admin/file/...` route — there is no public URL to
  any uploaded document.
- Consider adding a data-deletion process for rejected applicants if your
  policy or local law requires it (a simple D1 `DELETE` + R2 object
  deletion by key).

## Project structure

```
job-portal/
├── wrangler.toml          # Cloudflare Pages config (D1 + R2 bindings)
├── schema.sql             # D1 database schema
├── public/                # Static frontend
│   ├── index.html         # Apply form
│   ├── status.html        # Applicant status check
│   ├── admin-login.html
│   ├── admin.html         # Admin dashboard
│   └── styles.css
└── functions/             # Cloudflare Pages Functions (API)
    ├── api/apply.js
    ├── api/status.js
    └── api/admin/
        ├── login.js
        ├── logout.js
        ├── applications/index.js       # list
        ├── applications/[id].js        # detail + accept/reject/stage
        └── file/[id]/[kind].js         # serve a document (admin only)
```
