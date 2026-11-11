# Secret Santa card

Next.js 16 (App Router, TypeScript) build of `design_handoff_secret_santa_card/`, with Microsoft sign-in (Auth.js v5, Entra ID) and DynamoDB storage.

- Employees sign in with their NEXT (`nexteducationgroup.com`, `leadershiplab.me`) or NEXT Campus (`next.lk`, `londonmet.next.lk`) Microsoft account.
- They open their card, pick an ornament, and see who they're buying for.
- The recipient's name and wishes never reach the browser before the pick is recorded in DynamoDB. The first pick wins, and DynamoDB enforces that.

## Routes

| Route | What it does |
|---|---|
| `/` | Redirects to `/santa` (`next.config.ts`). |
| `/signin` | Sign-in screen in the card's style. Signed-in users are sent on to `/santa`. |
| `/santa` | The card. No session → `/signin`. Signed in but no row in the table → "You're not on the Secret Santa list". |
| `/api/auth/*` | Auth.js (sign-in callback, sign-out). |
| `/admin` | Read-only admin overview (see below). Not an admin → standard 404. |
| `/admin/export` | Admin CSV download from the browser (admin session). |
| `/api/admin/export` | Admin CSV export for scripts (session + header secret). |

## Where things live

```
src/
├── auth.ts                         Auth.js config: Entra ID provider, tenant gate (signIn callback), JWT session
├── proxy.ts                        admin gate for /admin/*: real 404 for non-admins, before rendering
├── app/
│   ├── auth-actions.ts             signInWithMicrosoft / signOutUser Server Actions
│   ├── signin/page.tsx             sign-in screen
│   ├── santa/page.tsx              the card page (protected)
│   ├── santa/actions.ts            revealPick Server Action: reads the session itself
│   ├── admin/page.tsx              read-only admin overview
│   ├── admin/export/route.ts       admin CSV download (browser, admin session)
│   ├── api/auth/[...nextauth]/route.ts
│   └── api/admin/export/route.ts   admin CSV export (curl, session + header secret)
├── lib/
│   ├── constants.ts                ALLOWED_TENANT_IDS, tenant → allowed email domains, issuer, revealed-card text
│   ├── wishes.ts                   wish shaping rules (shared by server, seed and tests)
│   ├── assignment.ts               server-only data layer: getAssignmentForUser / revealAssignment
│   ├── admin.ts                    server-only admin helpers: requireAdmin, page data, CSV export
│   ├── auth/admins.ts              ADMIN_EMAILS check (shared by proxy + server)
│   ├── auth/devFakeUser.ts         DEV_FAKE_USER_EMAIL rule, development only (shared by proxy + server)
│   ├── auth/claims.ts              pure ID-token checks (tenant gate, identity key)
│   ├── auth/session.ts             server-only getCurrentUserEmail(): the only identity source
│   └── db/assignmentsTable.ts      server-only DynamoDB access (conditional "first pick wins" write)
└── components/                     card-ui (shared look), secret-santa-card, santa-tree (3D), signin, admin
scripts/seed.ts                     CSV → DynamoDB seeder
amplify.yml                         Amplify build spec (writes server env vars into .env.production)
```

## Sign-in (Microsoft Entra ID, multi-tenant)

### App registration (once)

1. In the Entra admin center of one tenant (e.g. NEXT), go to App registrations → New registration.
2. Supported account types: **Accounts in any organizational directory (Multitenant)**.
3. Redirect URI (Web):
   - `https://<your-domain>/api/auth/callback/microsoft-entra-id`
   - also `http://localhost:3000/api/auth/callback/microsoft-entra-id` for local testing
4. Certificates & secrets → New client secret. Put the secret's **Value** in `AUTH_MICROSOFT_ENTRA_ID_SECRET`.
5. Copy the Application (client) ID into `AUTH_MICROSOFT_ENTRA_ID_ID`.
6. The app is used by the other tenant (NEXT Campus) too. If that tenant blocks user consent, an admin there must grant consent once: `https://login.microsoftonline.com/68b3ba5d-fab9-4be9-af7a-d2032800fd0b/adminconsent?client_id=<client id>`.

### How the multi-tenant validation works

- The provider uses the `/organizations` authority: `https://login.microsoftonline.com/organizations/v2.0`. There's no trailing slash, because Auth.js compares the issuer exactly.
- Microsoft's `/organizations` discovery document has a templated issuer (`https://login.microsoftonline.com/{tenantid}/v2.0`). A fixed issuer check can't match it.
- Auth.js handles this itself. For `microsoft-entra-id`, `@auth/core`:
  1. reads `tid` from the ID token returned by the token endpoint,
  2. fetches that tenant's discovery document,
  3. validates the token's `iss` against `https://login.microsoftonline.com/<tid>/v2.0`.
- The code is in `@auth/core/lib/actions/callback/oauth/callback.js`, in the `case "microsoft-entra-id"` branch.
- That check only proves the token is from *some* Entra tenant. So the `signIn` callback (`src/lib/auth/claims.ts`) then **fails closed** unless all of these hold:
  - `tid` is in `ALLOWED_TENANT_IDS`. A missing `tid` is a rejection.
  - `iss` equals that tenant's issuer.
  - The identity's email domain is exactly one of that tenant's own domains:
    - NEXT (`a7cf…`): `nexteducationgroup.com`, `leadershiplab.me`
    - NEXT Campus (`68b3…`): `next.lk`, `londonmet.next.lk`
  - A domain only counts with its own tenant: `leadershiplab.me` is rejected on a NEXT Campus token, and the reverse.
  - Matching is exact (the whole part after the `@`). Look-alikes such as `evil-next.lk`, `next.lk.evil.com` or `sub.londonmet.next.lk` are rejected.
  - Tests: `npm test` (`src/lib/auth/claims.test.ts`, plus the wish and seed tests).
- The identity key is the lowercased `email` claim, falling back to `preferred_username`. It's stored in the encrypted session JWT.
- Server code reads identity only through `getCurrentUserEmail()`, never from the URL or a client argument.
- The sign-in request uses PKCE, `state` and `nonce`.

## DynamoDB

### Table

One table. The partition key is `email` (string, lowercase). Other attributes:

- `name`
- `recipientName`
- `recipientEmail`
- `recipientWishes` (list of 0 to 3 strings, optional): the RECIPIENT's wishes, copied onto the giver's row. Rows without it (older rows) behave as an empty list.
- `hasRevealed` (bool)
- `pickedIndex` (number)
- `revealedAt` (ISO string)

AWS CLI:

```bash
aws dynamodb create-table --table-name secret-santa --attribute-definitions AttributeName=email,AttributeType=S --key-schema AttributeName=email,KeyType=HASH --billing-mode PAY_PER_REQUEST --region <region>
```

Optional, but recommended, so an accidental `--force` re-seed can be undone:

```bash
aws dynamodb update-continuous-backups --table-name secret-santa --point-in-time-recovery-specification PointInTimeRecoveryEnabled=true --region <region>
```

Or in the console: DynamoDB → Create table:

- Table name: `secret-santa`
- Partition key: `email` (String), no sort key
- Table settings: Customize → Capacity mode: On-demand

Then set `SANTA_TABLE_NAME` and `SANTA_AWS_REGION`.

### "First pick wins"

`recordPick` uses `UpdateItem` with `ConditionExpression: attribute_exists(email) AND attribute_not_exists(revealedAt)`.

- `attribute_not_exists(revealedAt)` makes the first pick permanent.
- `attribute_exists(email)` stops `UpdateItem` from creating a row for someone who isn't on the list.

If the condition fails, the already-stored row is returned (via `ReturnValuesOnConditionCheckFailure`, falling back to a consistent read), never overwritten.

### IAM

The app's runtime role (the Amplify compute role) needs only this. Replace the placeholders:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["dynamodb:GetItem", "dynamodb:UpdateItem", "dynamodb:Scan"],
      "Resource": "arn:aws:dynamodb:<region>:<account-id>:table/secret-santa"
    }
  ]
}
```

The seed script runs with *your* local credentials and needs `dynamodb:BatchGetItem` and `dynamodb:PutItem` on the same table. Don't give those to the app role.

### Seeding

```bash
npm run seed -- path/to/assignments.csv --dry-run
```

```bash
npm run seed -- path/to/assignments.csv
```

- **CSV columns:** `name,email,recipientName,recipientEmail`, plus optional `recipientWish1,recipientWish2,recipientWish3`. Emails are lowercased.
  - The wish columns hold the **recipient's** wishes for that row's giver. Older CSVs without them still work.
  - Each wish has leading and trailing spaces trimmed, blanks are dropped, order is kept, and the result is stored as `recipientWishes`. Quotes, emoji and spelling are stored unchanged.
- **Validation:** every row must
  - have no self-match,
  - have every email appear exactly once as a giver and once as a receiver,
  - use only the four allowed domains (`nexteducationgroup.com`, `leadershiplab.me`, `next.lk`, `londonmet.next.lk`), matched exactly,
  - give each `recipientName` that matches the recipient's own row,
  - keep every wish to 200 characters or fewer. The limit is `MAX_WISH_LENGTH` in `src/lib/wishes.ts`, the one place to change it. It's checked only when seeding.
- **Overwrites:** refused if any row already exists, unless you pass `--force`. `--force` resets those people's reveal state.
- **Privacy:** it never prints assignments or wishes. Errors mention row numbers and column names only. Keep the CSV out of the repo.
- **Tests:** `npm test` covers the CSV parsing and validation (`scripts/seed-csv.test.ts`) and wish shaping (`src/lib/wishes.test.ts`).
- **Settings:** it reads `SANTA_TABLE_NAME` / `SANTA_AWS_REGION` from the environment or `.env.local`, and uses the default AWS credential chain (e.g. `aws sso login`).

## Revealed card

After the pick, the card shows, in order:

1. the recipient's name and the LOCKED IN stamp,
2. their wishes (`Pick one of these wishes` and a list), or a note if they shared none,
3. `This result can't be changed. No re-picking.`
4. the gift budget line.

- **Wishes are protected like the recipient's name.** They are only returned once a pick is recorded (`revealAssignment` / `revealPick`, or on reload after a reveal). They are never on `/admin`, in the CSV exports, or in logs.
- **Shown exactly as stored:** the card never trims, rewords or shortens a wish, and doesn't re-check the length. It only skips entries that can't be shown (non-text or blank) and shows at most 3.
- **Plain text only:** React escapes them, so they are never treated as HTML or links.
- **Text lives in `src/lib/constants.ts`:** `GIFT_BUDGET_TEXT` (the budget line), `WISHES_HEADING_TEXT` and `NO_WISHES_TEXT`. Change them there only.
- **Long wishes:** text wraps, and if the content needs more room than the page's design height (mostly on narrow phones), both pages grow to fit.

## Admin page and exports

### `/admin` (read-only)

- **Who gets in:** only signed-in users whose email is in `ADMIN_EMAILS` (comma-separated, case-insensitive). If `ADMIN_EMAILS` is unset or empty, nobody does. `DEV_FAKE_USER_EMAIL` counts only under `npm run dev`, as everywhere else.
- **Everyone else, including signed-out users:** gets Next's standard not-found page with a 404 status, the same body as an unknown URL.
- **What it shows:**
  - "X of Y opened" with a progress bar, also split by domain.
  - A **Pending** list (name, email, domain), sorted by name.
  - An **Opened** list (adds the time they opened, in your local time), most recent first.
- **Copy pending emails** copies the pending addresses separated by `; `, for Outlook.
- **Show pairs** (off by default, `?pairs=1` in the URL) adds a Giver → Receiver column. When it's off, the server doesn't put any recipient names or emails in the response at all.
- **Read-only:** nothing on the page changes data.

How the gate works:

- `src/proxy.ts` checks the session cookie (or the dev fake user) *before* rendering. It rewrites non-admins to a path with no route, so Next returns its normal 404.
- The page and `/admin/export` re-check with `requireAdmin()` as a second layer.
- The check has to live in Proxy because a `notFound()` inside the page can only stream a 404 page with status 200 once the layout has started streaming (Cache Components).

One header still differs from an unknown URL: Next always adds an `x-middleware-rewrite` header to Proxy rewrites, and there is no setting to remove it. The status and body are identical.

### CSV exports

Both return the columns `giver,receiver,hasRevealed,revealedAt` (emails). Add `?view=unrevealed` for pending people only.

- **From the browser:** the Download buttons on `/admin` use `/admin/export`. It needs only the signed-in admin session.
- **For scripts:** `/api/admin/export` requires both a signed-in user in `ADMIN_EMAILS` and the `x-admin-secret` header matching `ADMIN_SECRET`:

  ```bash
  curl -H "x-admin-secret: $ADMIN_SECRET" -b "<your session cookie>" https://<domain>/api/admin/export
  ```

Anything else gets a 404.

## Environment variables

**Leave unused variables out, don't set them to empty.** An empty value (`AUTH_URL=`) still counts as set. For example, an empty `AUTH_URL` or `AUTH_TRUST_HOST` makes Auth.js reject every request with `UntrustedHost`. The optional variables in `.env.local.example` are commented out for this reason; uncomment only the ones you use.

| Variable | Local (`.env.local`) | Amplify (Console → Hosting → Environment variables) | Notes |
|---|---|---|---|
| `AUTH_SECRET` | required | required | `npx auth secret`. Encrypts the session cookie. Use a different value per environment. |
| `AUTH_MICROSOFT_ENTRA_ID_ID` | required for real sign-in | required | App registration → Application (client) ID. |
| `AUTH_MICROSOFT_ENTRA_ID_SECRET` | required for real sign-in | required | App registration → Certificates & secrets → secret **Value**. |
| `AUTH_URL` | leave out (if set, must match the dev server's port) | required | Public origin, e.g. `https://santa.example.com`. |
| `AUTH_TRUST_HOST` | leave out | required: `true` | **Amplify only.** Amplify sits behind CloudFront; `npm run dev` already trusts localhost. |
| `SANTA_TABLE_NAME` | required | required | DynamoDB table name. |
| `SANTA_AWS_REGION` | required | required | DynamoDB region. Not `AWS_*`: Amplify rejects that prefix. |
| `ADMIN_EMAILS` | optional | required for `/admin` and exports | Comma-separated, case-insensitive. Unset or empty → nobody is an admin. |
| `ADMIN_SECRET` | optional | required for export | 16+ characters, e.g. `openssl rand -hex 32`. Use letters/digits only (it's written to a dotenv file). |
| `DEV_FAKE_USER_EMAIL` | optional | **never** | Dev-only sign-in bypass; ignored outside `npm run dev`. |
| `SANTA_DYNAMODB_ENDPOINT` | optional | **never** | Dev-only local DynamoDB endpoint. |

AWS credentials:

- **Production:** no access keys. Attach the IAM policy above to the Amplify **compute role** (App settings → IAM roles → Compute role).
- **Locally:** the default credential chain (`aws sso login`, `~/.aws/credentials`, …).

## Deploying on AWS Amplify

`amplify.yml` installs Node 22, then copies the server-side variables from the build environment into `.env.production` before `npm run build`. Amplify doesn't pass Console environment variables to the Next.js SSR runtime on its own. Set `AUTH_TRUST_HOST=true` there; it's required on Amplify only. Only the variables listed in `amplify.yml` are copied; the two dev-only ones are deliberately not.

## Local development

```bash
npm install
```

```bash
cp .env.local.example .env.local
```

Fill in the required values in `.env.local`. Leave the optional ones commented out unless you need them. Then:

```bash
npm run dev
```

**Without Microsoft sign-in:**

1. Set `DEV_FAKE_USER_EMAIL` to an email that has a row in your dev table.
2. Run `npm run dev`. You're treated as that user; `/signin` is skipped.
3. Change the variable (Next reloads `.env.local`) to act as someone else, or clear it to use real sign-in.

This only works in `npm run dev`. Production builds compile the check out.

**Without an AWS table:** run DynamoDB Local (or another emulator) on port 8000.

1. Set `SANTA_DYNAMODB_ENDPOINT=http://localhost:8000`.
2. Set dummy `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` in `.env.local`.
3. Create the table with the CLI command above plus `--endpoint-url http://localhost:8000`.
4. Seed with `npm run seed`.
