# YourStory AI

**Live app: <https://portfolio-ai-psi-eight.vercel.app>** (sign up, upload a resume, publish)

Build a developer portfolio from a resume and GitHub work, then edit it by pointing at any element
and saying what should change.

- Next.js 16, TypeScript, Tailwind 4, Radix primitives, Framer Motion, React Three Fiber
- Supabase for authentication, Postgres with Row Level Security, and file storage, or a built-in
  JSON-file database when you have none
- A GitHub App with read-only access
- Your own model behind an HTTP endpoint ([contract](docs/MODEL_API.md))
- Cloudflare Workers through the OpenNext adapter

## What has and has not been verified

| Verified locally | Not yet verified (needs your accounts) |
| --- | --- |
| Type check, 164 automated tests, production build | Sign up, email links and Google sign-in against a real Supabase project |
| Migrations and RLS rules on an in-process Postgres (PGlite) with stubbed `auth` and `storage` schemas | The same migrations on hosted Supabase |
| Public pages and security headers on the local Workers runtime | A deployment to Cloudflare |
| Sign up, resume upload, review, publish and log in, in a browser on the built-in database | The Cloudflare build since the redesign |
| GitHub key signing and PDF reading inside the Workers runtime | A real GitHub App installation |
| Model client retries, timeouts and validation against fake responses | Your model |

See [Checking real services](#checking-real-services) for the commands that close the right column.

## Templates

| Template | What defines it |
| --- | --- |
| Premium Editorial | Serif masthead, asymmetric grid, space |
| Interactive 3D | One studio-lit laptop beside the name; a still image when 3D is off or unsupported |
| Modern Minimal | Clear hierarchy, project cards, browser frames around project images |
| Creative Showcase | Very large type, a skill strip, project panels that stack while scrolling |
| Dark Technical | Navy, monospace headings, a short shell session built from the portfolio |
| Sidebar Résumé | Identity and section links stay beside the scrolling record |
| Career Timeline | One rail down the page, dates on one side of it and roles on the other |
| Bento Board | Tiles of different widths that wrap without leaving holes |
| Project Index | Very large name, projects as a wide index of rows |
| Image Gallery | Staggered project images with a magnifier; type plates where there is no image |
| Cobalt Poster | One solid colour, very wide type, heavy rules |
| Open Letter | A single serif sheet read top to bottom |
| Full-Screen Chapters | A tall panel per section in navy, white and cobalt |
| Research Paper | Title block, abstract and numbered sections |
| Spec Sheet | Drawing title block and framed parts on a drafting grid |

Sources and licenses of every third-party asset and component are in
[docs/ASSET_CREDITS.md](docs/ASSET_CREDITS.md). Colours: cool mist, navy and cobalt. Highlighter
yellow means one thing only, an AI change or selection.

## Local development

Requires Node 22 or newer.

```bash
npm install
cp .env.example .env.local
npm run dev
```

## Built-in database

With no Supabase variables, `npm run dev` stores accounts, portfolios and uploads in `.data/`
(ignored by git). Sign up and you are signed in at once: no code and no confirmation email. In
production, turn it on with `LOCAL_DATABASE=true`; it also overrides Supabase variables that are set.

Limits: it needs one server process with a disk that survives restarts, so not Vercel or Cloudflare
Workers. There is no password reset and no Google sign-in, and anyone can register any email
address. `LOCAL_DATA_DIR` moves the data folder.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run check` | Type check, tests and production build |
| `npm run test:live` | Checks against your real services (see below) |
| `npm run cf:preview` | Run the Cloudflare build locally |
| `npm run cf:deploy` | Build and deploy |
| `npm run audit:deps` | Production dependency vulnerabilities |
| `npm run seed:accounts` | Create test logins in your Supabase project (passwords go to the ignored `.env.seed.local`) |

## Supabase

1. Create a project. Copy the project URL, the anon (publishable) key and the service role key into
   `.env.local`.
2. Apply the migrations, in order, either in the SQL editor or with the CLI:

   ```bash
   npx supabase link --project-ref YOUR_REF
   npx supabase db push
   ```

   `0001_schema.sql` creates tables, RLS policies and functions. `0002_storage.sql` creates the
   private `resumes` bucket and the public `media` bucket. `0003_template_names.sql` renames the
   templates. `0004_public_lookup_by_address.sql` stops visitors listing published portfolios;
   public pages need it. `0005_ten_more_templates.sql` adds ten templates; a portfolio cannot
   be saved with one of them until it has been applied.
3. **Authentication → URL configuration**: set the Site URL to your app origin and allow
   `https://your-domain/auth/**` (and `http://localhost:3000/auth/**` for development).
4. **Authentication → Providers → Email**: keep email confirmation on and set the minimum password
   length to 10.
5. **Authentication → Email templates**, so links also work when opened on another device:
   - Confirm signup: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup`
   - Reset password: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery`
6. **Google**: create an OAuth client in Google Cloud with the redirect URI
   `https://YOUR_REF.supabase.co/auth/v1/callback`, then paste the client ID and secret into
   Supabase's Google provider. The button stays hidden until you also set `GOOGLE_SIGN_IN=true`
   where the app runs and redeploy.
7. **Authentication → Rate limits**: review them. The app limits its own sign-in forms, but the anon
   key is public, so Supabase's limits are what protect its auth endpoints directly. Enable CAPTCHA
   there if you expect abuse.
8. Configure custom SMTP before real users sign up. The built-in sender is heavily limited.

## GitHub App

Create it under **Settings → Developer settings → GitHub Apps → New GitHub App**.

| Setting | Value |
| --- | --- |
| Callback URL | `https://your-domain/api/github/callback` |
| Expire user authorization tokens | On |
| Request user authorization (OAuth) during installation | On |
| Webhook URL | `https://your-domain/api/github/webhook` |
| Webhook secret | Same value as `GITHUB_APP_WEBHOOK_SECRET` |
| Repository permissions | **Contents: Read-only**, **Metadata: Read-only**, nothing else |
| Organisation and account permissions | None |
| Where can this app be installed | Any account |

GitHub sends the `installation` and `installation_repositories` events to every app automatically.
Then generate a private key and set:

```
GITHUB_APP_ID, GITHUB_APP_SLUG, GITHUB_APP_CLIENT_ID, GITHUB_APP_CLIENT_SECRET,
GITHUB_APP_PRIVATE_KEY, GITHUB_APP_WEBHOOK_SECRET, APP_STATE_SECRET, SUPABASE_SERVICE_ROLE_KEY
```

Generate the state secret with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
Use a separate GitHub App for development, with `http://localhost:3000` callback URLs. GitHub cannot
reach a localhost webhook without a tunnel.

How access works: no GitHub token is stored. The user token from the connect step proves which
installations and repositories that person can see, and is then revoked and discarded. Later reads use
one-hour installation tokens requested with read-only permissions. Organisation access must be
re-confirmed every 24 hours. Disconnecting uninstalls the app from personal accounts; organisation
owners remove organisation installations on GitHub.

Repository ranking weights live in [`src/lib/github/ranking.ts`](src/lib/github/ranking.ts). Change
them to match what you think a recruiter should see.

## AI model

Set `MODEL_PROVIDER` and `MODEL_API_URL` as described in [docs/MODEL_API.md](docs/MODEL_API.md).
With `MODEL_PROVIDER=mock`, development uses a rule-based stand-in that is labelled in the interface.
The mock is refused in production: without a model, AI features say they are unavailable.

## Checking real services

`npm run test:live` reads `.env.local` and runs the checks in [`live/`](live). A group with
missing settings is reported as skipped. Nothing prints keys, repository names or file contents.

| Group | Needs | What it does |
| --- | --- | --- |
| Supabase | The three Supabase variables | Creates throwaway `@example.com` users; checks confirmation and recovery tokens, drafts, RLS between two users, private storage, publishing, unpublishing and account deletion; then removes them. Fails if email confirmation is off or Google is not enabled |
| GitHub App | App ID, slug, private key | Checks the app is read-only. With `LIVE_GITHUB_INSTALLATION_ID` (use your own) it also analyses one repository, private if there is one |
| Model | `MODEL_PROVIDER`, `MODEL_API_URL` | Runs all four tasks with fictional data, including prompt injection attempts |
| Deployment | `LIVE_APP_URL` | Anonymous smoke test: headers, login redirect, CSRF, webhook signature, missing pages |

Point the Supabase group at a development project if you have one. Still manual: that emails
arrive, Google sign-in, installing the GitHub App with all or selected repositories, and using the
dashboard and editor while signed in.

## GitHub Pages preview

<https://forstudyuse01.github.io/Portfolio_AI/> is a static preview of the landing page, the template
gallery and the data use page. **It is not the application:** there are no accounts, uploads, GitHub
import, AI editing or publishing there. Use the [live app](https://portfolio-ai-psi-eight.vercel.app)
for those (AI editing needs a model, see "AI model"). `.github/workflows/pages.yml` rebuilds it on every push to
`main`; the repository's Pages source must be **GitHub Actions**. To build it locally, run
`npm run preview:build` (output in `.preview/out`).

## Deploying for free (Vercel and Supabase)

Both free plans need no card. Vercel's Hobby plan is for personal, non-commercial use only.

1. Create a Supabase project and apply the migrations (see "Supabase"). To paste them all into the
   SQL editor at once, from PowerShell:

   ```powershell
   Get-Content supabase/migrations/*.sql -Raw -Encoding UTF8 | Set-Clipboard
   ```

2. At <https://vercel.com/new>, sign in with GitHub and import this repository.
3. Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and
   `SUPABASE_SERVICE_ROLE_KEY`, then deploy.
4. Set `NEXT_PUBLIC_APP_URL` to the address Vercel gave you and redeploy.
5. In Supabase, set the Site URL to that address and allow `https://your-app.vercel.app/auth/**`.

`vercel.json` calls `/api/keep-alive` once a day, because Supabase pauses free projects after a week
without activity. New accounts are signed in without a confirmation email. Supabase's built-in mailer
delivers only to your own team's addresses, so password reset for the public needs your own SMTP
provider. AI editing stays off until the
`MODEL_*` variables point at a model.

## Deploying to Cloudflare Workers

> GitHub Pages cannot host the app itself: it needs server code.

**Plan:** the compressed Worker is currently about 3.5 MB, above the 3 MB limit of the free plan.
You need Workers Paid.

Apply new database migrations **before** deploying code that depends on them.

1. `npx wrangler login`
2. Set server secrets:

   ```bash
   npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
   npx wrangler secret put MODEL_PROVIDER
   npx wrangler secret put MODEL_API_URL
   npx wrangler secret put MODEL_API_KEY
   npx wrangler secret put MODEL_MODEL_ID
   npx wrangler secret put GITHUB_APP_ID
   npx wrangler secret put GITHUB_APP_SLUG
   npx wrangler secret put GITHUB_APP_CLIENT_ID
   npx wrangler secret put GITHUB_APP_CLIENT_SECRET
   npx wrangler secret put GITHUB_APP_PRIVATE_KEY
   npx wrangler secret put GITHUB_APP_WEBHOOK_SECRET
   npx wrangler secret put APP_STATE_SECRET
   ```

3. `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are
   inlined **at build time**. Set them in the environment that runs the build (`.env.production.local`
   on your machine, or build variables in CI).
4. `npm run cf:deploy`

For automatic deploys, either connect the repository in **Workers → Settings → Builds** (build
command `npm run cf:build`, deploy command `npx wrangler deploy`, plus the three `NEXT_PUBLIC_*`
build variables), or use the included GitHub Actions workflow by setting the repository variable
`DEPLOY_ENABLED=true`, the secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`, and the three
`NEXT_PUBLIC_*` repository variables. Do not use both.

For a local Workers preview, put server variables in `.dev.vars` (ignored by git).

OpenNext warns that Windows support is limited. The build works here, but prefer Linux CI for
production deploys. Next.js 16 marks `middleware.ts` as deprecated in favour of `proxy.ts`; the file
is kept as `middleware` on purpose because it runs on the edge runtime that the adapter supports.

## Security model

- **Row Level Security** on every table. Apart from the template catalogue, anonymous visitors can
  read no tables. They fetch one sanitised snapshot at a time, by its exact address.
  GitHub tables are written only by the server.
- **Private API routes** check origin (CSRF) and session, validate input, and rate limit costly or
  sensitive actions before any work.
- **Pages** send a nonce-based Content Security Policy, HSTS, `nosniff` and frame denial. Sessions
  are in HTTP-only cookies.
- **Content** is stored as typed data and rendered by React. There is no raw HTML or CSS input, and
  links are limited to `http`, `https` and `mailto`.
- **Uploads** are checked by file signature and size. Resumes go to a private bucket and are deleted
  once applied. The app never serves them back, so it issues no download URLs. An uploaded resume
  that is never applied stays until the person removes or replaces it, or deletes their account; add
  a scheduled cleanup if you want a time limit.
- **Repository content** is untrusted: credential and environment files are never fetched, known
  secret formats are redacted, and model output cannot do anything but propose typed changes.
- **Account deletion** disconnects GitHub, deletes stored files and removes the auth user, which
  cascades to every row. Rate limit keys are stored as hashes.

Before launch, have someone other than the author review this, and add a retention job for
`security_events` and `rate_limits`.

## Layout

```
src/app            pages and API routes
src/components     portfolio templates, vendored visual components, editor, UI
public/assets      locally hosted 3D model and its poster image
src/lib/portfolio  document schema, change engine, history, publishing
src/lib/ai         model adapter and development mock
src/lib/github     GitHub App, safety filters, ranking, analysis
src/lib/resume     text extraction, grounding, applying
supabase           migrations
tests              unit, API, protocol, template and RLS tests
```
