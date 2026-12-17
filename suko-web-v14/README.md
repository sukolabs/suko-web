# SUKO website · V14 launch guide

**Release package**  `SUKO-Web-V14-Dynamic.zip` · 17 December 2026

Use the source folder `suko-web-v14/` for Codespaces and Vercel. The site builds its HTML and artwork into `dist/`. Vercel serves the app-link, download and support functions from `api/`. Uploading only `dist/` would lose the functions and routing rules. This ZIP contains no account credentials.

**Recommended rollout**  Run a private Codespaces preview, test a separate Vercel project in the current team, then reassign only `www.suko.social` and `suko.social`. Keep the old project available for rollback. The private design preview and the live SUKO domain have independent settings.

## 1. Run it in Codespaces

In your Codespace, upload the ZIP to the top level of the repo. Open a Bash terminal in that folder. Keep the repo private, especially `docs/`, which contains an unpublished policy review.

```bash
(
  set -e
  if [ -e suko-web-v14 ]; then
    echo 'suko-web-v14 already exists. Use the restart command or extract in a fresh folder.'
    exit 1
  fi
  if command -v unzip >/dev/null; then
    unzip -q SUKO-Web-V14-Dynamic.zip
  else
    python3 -m zipfile -e SUKO-Web-V14-Dynamic.zip .
  fi
  cd suko-web-v14
  if [ -s "$HOME/.nvm/nvm.sh" ]; then
    . "$HOME/.nvm/nvm.sh"
    nvm install 24
  fi
  node --version
  npm ci --include=dev --ignore-scripts --no-audit --no-fund
  npm test
  npm run dev
)
```

- Use Node 24. The minimum is 22.13. If Node is missing, open a Codespace with Node 24 or use `nvm install 24`. The lockfile pins dependencies. Internet access to the npm registry is needed for a fresh install.
- In **Ports**, forward **3000** if necessary. Keep visibility **Private**. Select **Open in Browser**. For your phone, copy that forwarded URL and sign into GitHub with access to the Codespace. Leave the terminal running. For a regular computer, open [localhost](http://localhost:3000).
- No database or API keys are required for the local design and test inbox. A missing `.env.local` message is normal. The test suite deliberately simulates a failed notification. Look for zero failed tests.
- Use `Ctrl+C` to stop. The block above returns you to the repo root. To restart from that root, run `cd suko-web-v14 && npm run dev`. Restart after editing source. If installed files are missing, run the `npm ci` command inside the extracted folder again.
- Use a second terminal for the remaining commands. Start it at the repo root and run `cd suko-web-v14` once. If port 3000 is occupied, run `PORT=3001 npm run dev` and forward 3001. Set `DEV_SITE_ORIGIN` in `.env.local` only if your private forwarded origin is different from the one printed on startup. Use an exact origin without a path.
- A private Codespace link expires when the Codespace stops. Use Vercel for the permanent site.

**Where the data goes**  The local server uses a separate `.local/dev/` output folder and an in-memory PostgreSQL-compatible test database. It clears when stopped and sends no support alerts. Test with sample details. The store links, email links and campus redirect are real. If you add real backend credentials locally, visits to app-link routes may read the real backend. Keep production credentials separate.

## 2. Check the current website before replacing it

The approved V14 art and experience, the supplied website handoff, and the supplied app and backend routes are included in this implementation. The original production website repo, live Vercel dashboard, Cloudflare rules and original form destination were unavailable for a full comparison. This is a separate implementation of the known behavior.

1. In Vercel, find both domains. Record the team, project for each domain, last good production deployment URL, Git branch, build settings, existing aliases and redirect settings. Record the old apex and www assignments separately. Export or screenshot DNS records and Cloudflare redirects, workers, caching and origin rules. Preserve any existing support inbox.
2. From `suko-web-v14/`, if the old website source is in the parent repo, run the following commands. Otherwise replace `..` with the path to the extracted old website.

```bash
npm run audit:old -- ..
npm test
npm run build
```

3. Review the listed routes, form actions, server functions and environment **names**. The script never executes old code. It skips secrets, symlinks, large files, dependencies and generated directories. It cannot see dashboard rules, the contents of ZIPs or routes generated only at runtime. If the repo is empty, obtain the old deployment source from its linked repo before declaring parity. Compare analytics, special campaign paths, share links, old form delivery and anything absent from section 7.
4. Compare the public legal copy with the version approved for release. Read `docs/policy-review-fragment.html` privately. Resolve contact matching and permission revocation, audio provider and retention, Siri, Profile Moments, widgets, mutuals, recap, support storage and retention. Confirm the addresses `ajay@suko.social` and `grievance@suko.social`. Apply approved edits to `src/pages/*.txt`, update dates as appropriate and rebuild. The public pages retain the earlier copy, including the conflicting contact statements. No pending wording is inserted automatically.
5. Do not push to an old auto-deploy branch just to test the ZIP. For long-term source control, commit the extracted source to a separate private repo or a branch whose deployment rules you have reviewed. Keep the ZIP, `.env.local`, `.vercel/` and database exports out of Git. The subfolder's ignore rules do not cover a ZIP stored in its parent folder.

## 3. Set up online support and app links

Use separate Preview and Production values in **Vercel → new project → Settings → Environment Variables**. See `.env.example` for the key names. For local admin commands, run `[ -e .env.local ] || (umask 077 && cp .env.example .env.local)` and edit that file privately. Values in Codespaces are separate from Vercel. Avoid storing production secrets in shared workspaces. Shell environment variables override the local file.

| Variable | Value and purpose |
|---|---|
| `SUPPORT_DATABASE_URL` | Private Postgres connection string. Use a serverless-compatible pooled endpoint with verified TLS, for example `postgresql://USER:PASSWORD@HOST:5432/DB?sslmode=verify-full`. Use an authorized database with the correct region and retention policy. Required for saved tickets. |
| `SUPPORT_SITE_ORIGIN` | Optional comma-separated additional, trusted, exact HTTPS origins. No slash, path or wildcard. The two live hosts in Production and Vercel's system deployment aliases are handled automatically when system variables are exposed. |
| `RESEND_API_KEY`, `SUPPORT_FROM`, `SUPPORT_TO` | Optional internal alerts. Set all three. Use a verified sender and one approved staff mailbox. A ticket is available in the database even if the alert fails. |
| `SUKO_IOS_APP_ID` | The release application's full signed `application-identifier` entitlement ending in `.com.anonymous.suko`. Use the actual ten-character app ID prefix. The App Store listing number is different. |
| `SUKO_ANDROID_SHA256` | Google Play Console → App integrity → App signing key certificate → SHA-256. Use colon-separated hex. Separate multiple active release fingerprints with commas. Exclude upload and debug keys. |
| `BACKEND_ORIGIN` | Existing SUKO HTTP origin in the form `https://YOUR-SERVICE.run.app` without a path. Confirm it with the backend owner. The bridge accepts only HTTPS Cloud Run origins. |
| `CF_ORIGIN_SECRET` | Matching trusted server secret used by the existing origin. Only use this adapter if this Vercel project is approved to hold it. If the current Cloudflare Worker already owns these routes, keep that boundary and verify it independently. |
| `SUKO_INVITE_PROXY_SECRET` | Optional shared key of at least 32 characters matching the invite service for forwarding the Vercel-supplied client IP. Without it the backend can rate-limit the proxy as a single client. |
| `CAMPUS_APPLE_PROVIDER_TOKEN` | Optional numeric Apple provider token for QR campaign attribution. |
| `DEV_SITE_ORIGIN` | Local development only. Additional exact forwarded origin if needed. |

Treat production DB and backend credentials as server secrets. Do not use public environment prefixes. Vercel provides `VERCEL_ENV` and its deployment URLs. Enable system environment variables for this project. Rebuild after changing settings. The build reads the two public signing identities and whether support is enabled.

### Create the support queue

1. Use a separate private PostgreSQL database or an approved existing one. For Preview use a test database. For Production repeat setup against the production support database. Never run migrations against an unidentified app database.
2. Run `db/schema.sql` in the provider's SQL editor with a schema owner, or run `npm run db:setup` from a trusted terminal with `SUPPORT_DATABASE_URL` set to that database. This creates `suko_website_tickets` and indexes. It does not import old tickets. Keep it outside any automatically exposed data API, restrict roles and backups, and configure deletion according to the approved policy.
3. Use limited runtime credentials. The application needs table `SELECT` and `INSERT`, and `UPDATE(notification_sent_at)` for alerts, along with schema access. Restrict staff access separately. Use the provider's private database interface or the inbox commands listed below. If the provider enables row-level security, explicitly grant the authorized server role the required access and deny anonymous access.
4. From an environment configured for the release, run `npm run check:env`. This checks formats, never the values against live accounts. It expects the bundled app-link bridge and both identities. If your existing Worker owns some paths, verify that exception explicitly. Without access to credentials locally, review the same settings in the Vercel dashboard. The local development server always uses its test inbox.
5. Add an edge rate limit for `POST /api/support` at the host, monitor errors and verify mail alerts if enabled. The app also limits each email address to five new requests per 15 minutes. It accepts JSON from permitted browser origins, validates all fields, limits payload size and uses a transaction with a unique request ID. Origin checking alone cannot prevent automated abuse.

### How staff receive and read a request

```bash
npm run inbox
npm run inbox -- REPLACE_WITH_THE_FULL_TICKET_UUID
```

The first command lists the 50 newest non-closed references and timestamps. Replace the placeholder with an actual ticket reference. The second command displays personal details in a trusted private terminal. Use the database console to manage `open`, `in_progress` and `closed` status, and reply through the approved support mailbox. The public site has no inbox or read endpoint.

Visitors enter name, email, subject and message, then review, edit, copy or submit. A successful database commit produces a reference. Identical retries on the same draft return that reference, including double taps. A browser reload starts a new draft. An unconfirmed submission preserves the message for retry. Alerts send a reference to staff without the message or visitor email. A missing `notification_sent_at` can mean alerts are disabled or failed. Check the inbox routinely. No automatic reply or alert retry service is included.

If `SUPPORT_DATABASE_URL` is missing at build time, the page prepares an email draft to `ajay@suko.social`. The visitor must send it. With JavaScript off, direct email remains available. If you see **Open email app** in place of **Submit request** in a normal staging browser, check the database setting and rebuild before going live.

## 4. Deploy to a new Vercel project first

Use the **same Vercel team** that owns the current site. The fastest path uses the CLI from `suko-web-v14/`, which contains `vercel.json`. This keeps the old project and its Git integration untouched.

```bash
pwd
npx --yes vercel@latest login
npx --yes vercel@latest whoami
npx --yes vercel@latest link
```

Choose the correct team, create a **new** project with an available name such as `suko-web-v14` and select `./` as the source directory. If the CLI offers the old project, decline that link. Verify the new project in the dashboard and confirm it has neither SUKO domain attached. If you used the wrong project, run link again and verify before deploying.

| Project option | Setting |
|---|---|
| Framework | Other |
| Node.js | 24.x |
| Root for the CLI flow above | `./` inside the extracted folder |
| Root if importing a Git repo containing the subfolder instead | `suko-web-v14` relative to the repo root. Choose one deployment method. |
| Install | `npm ci --ignore-scripts --no-audit --no-fund` |
| Build | `npm run build` |
| Output | `dist` |
| Functions | Vercel Node functions under `api/`. No persistent local server is required. |

Configure Preview variables from section 3. Keep preview access protected. Then run the following from the linked directory.

```bash
npx --yes vercel@latest deploy
```

Use the deployment URL printed by the CLI. Both the browser and the form must be authenticated to the protected preview. Verify the support receipt against the test DB. Check the routes and device list below. Authenticated Vercel previews may reject ordinary terminal requests. Use the signed-in browser in that case and leave protection on.

After checking Preview, configure the Production variables and database. Confirm again in the dashboard that the new project has **no live custom domains**. Only then run the following to test the production settings on its Vercel URL. The production URL may be public. Resolve the policy review and remove any test data first.

```bash
npx --yes vercel@latest deploy --prod
```

Use the actual URL printed, for example with the following read-only command. This checks pages, correct store redirects, contact mode, POST-only handling and association files. It does not submit a form or follow a store redirect. If your local signing identity variables are populated, the script also compares their values to the returned JSON.

```bash
npm run smoke -- https://REPLACE-WITH-NEW-PRODUCTION-HOST.vercel.app
```

Do not switch the domains with missing routes, unsupported existing campaign URLs, a failed receipt or a blocked valid app link. Test the delivery and real device checklist below. A success on `.vercel.app` verifies web responses only. Installed-app verification depends on the signed applications and exact SUKO hosts.

## 5. Replace the current site on suko.social

**If both domains already belong to projects in the same Vercel team**, reassign their existing project bindings directly. No advance release of the domains is needed. The old project can stay online at its own Vercel URL. Do not delete its repo, registration, DNS zone or deployment.

1. Open **new project → Settings → Domains**. Add `www.suko.social`, confirm the existing assignment belongs to the intended old project and accept moving it to this project's Production environment. Test `https://www.suko.social` immediately.
2. Repeat for `suko.social`. Select **Connect to Production** for both hosts. Remove any **whole-domain** redirect in Vercel or the upstream proxy for these two website aliases once the replacement routing is ready. An old redirect at the registrar or Cloudflare may take precedence. Retain existing dedicated app-link routes and unrelated campaign rules.
3. The included `vercel.json` redirects only ordinary apex marketing URLs to www. A blanket redirect could interfere with installed-app verification, older shared profile links and QR links. Check certificate and domain status for both.
4. If you prefer CLI reassignment **instead of** those dashboard steps, use this only in the correct owning team after checking the old assignments. Use the exact new project and team slug. The `--force` option moves an existing binding. Run one domain at a time.

```bash
TEAM='REPLACE_WITH_TEAM_SLUG'
NEW='REPLACE_WITH_NEW_PROJECT_NAME'
npx --yes vercel@latest domains add www.suko.social "$NEW" --scope "$TEAM" --force
npm run smoke -- https://www.suko.social
```

Only after www passes, move the apex.

```bash
npx --yes vercel@latest domains add suko.social "$NEW" --scope "$TEAM" --force
npm run smoke -- https://suko.social
```

**If assignments are in different teams or the current site is outside Vercel**, skip the forced reassignment. Have the owning team authorize the transfer or use Vercel's verification flow. For external DNS, use the exact records the new project's Domains screen assigns to `@` and `www`. Update only conflicting website records at the authoritative DNS provider after testing. Preserve a working Cloudflare Worker and its origin mapping if it fronts the site. Confirm TLS, host forwarding and any proxy cache rules. Preserve MX, email TXT, SPF, DKIM, DMARC and unrelated records. Do not change nameservers just for this launch.

**Leave these services alone**  `app.suko.social`, `api.suko.social`, `ws.suko.social`, `campus.suko.social` and `momsorder.suko.social`. Keep the original printed `https://api.suko.social/campus/p` destination. The private ChatGPT design preview does not need to be disconnected to switch production.

**If you must retain the existing Vercel project**, first confirm its current root, framework, aliases, Git auto-deploy behavior and build settings are compatible and that it serves only the intended website. Back up those settings. Use a separate checkout and link that exact project, then stage with `npx --yes vercel@latest deploy --prod --skip-domain`. Test the staged deployment and promote with `npx --yes vercel@latest promote https://EXACT-STAGED-DEPLOYMENT-URL`. Keep the two existing domain bindings in place. Update the production Git source so a later push cannot restore the old site. Do not combine this option with project reassignment.

## 6. Verify and roll back

Run the two live `smoke` commands in section 5 again after the change. Check HTTPS, fresh and cached pages, a fresh browser session, both themes and every URL in the next section. Recheck printed codes, association JSON and real shares from Messages or another app on iOS and Android, with the app installed and uninstalled. Avoid using private tokens in public reports or CI logs.

**Rollback for a project switch**  In the old project's Domains screen, move each changed alias back to its recorded original project. Alternatively use the same-team CLI with the recorded old names. Restore previous domain redirects, Workers and DNS only where you changed them. Recheck both hosts, share links and contact delivery.

```bash
TEAM='REPLACE_WITH_TEAM_SLUG'
OLD_WWW='REPLACE_WITH_OLD_WWW_PROJECT'
OLD_APEX='REPLACE_WITH_OLD_APEX_PROJECT'
npx --yes vercel@latest domains add www.suko.social "$OLD_WWW" --scope "$TEAM" --force
npx --yes vercel@latest domains add suko.social "$OLD_APEX" --scope "$TEAM" --force
```

For a same-project change, use the old project's **Deployments → previous good deployment → Instant Rollback** and restore any changed project or proxy settings. A deployment rollback does not move domains between projects or undo database writes. Keep the new queue accessible for requests received during the switch. If the previous site should no longer be publicly visible, protect its remaining standalone deployment URLs after verifying recovery access.

## 7. Behavior and route checklist

| Area | What to verify |
|---|---|
| `/`, `/#how-it-works`, `/#profile`, `/#download` | Approved five sample Shots with visual and message, loading preview, reactions, horizontal swipe, tap, pause, keyboard controls, glass chip, light and dark themes, and profile scenes for Ajay or Riya. The logo reveals three example friends, +2 and a heart. Personal friend data and Shot generation stay in the app. The optional legacy anonymous guessing game is outside the approved V14 homepage. |
| Get SUKO | A single ordinary link selects the App Store for iPhone, iPad including desktop-style UA, and Mac. Android, ChromeOS, Windows, Linux and unknown desktops default to Google Play. Store buttons in the footer allow an explicit choice. No popup or QR step. |
| `/get`, `/get-app`, `/download` | Temporary, uncached device-based redirects. `/get` also works without JavaScript. [App Store](https://apps.apple.com/in/app/suko-moments-with-friends/id6769893479) and [Google Play](https://play.google.com/store/apps/details?id=com.anonymous.suko&pcampaignid=web_share). |
| `/qr-download`, `/campus/p` | Apple campaign `ct` or Android referrer, default `pocket_shots`. The campus redirect forwards supported campaign fields to the fixed API host. Compare with a real printed code and actual attribution. |
| `/privacy`, `/terms`, `/terms/eula` | Baseline policies, document switcher, in-page links, mobile section menu and back navigation. Pending proposals are private. |
| `/delete-account`, `/community-guidelines`, `/child-safety` | Deletion and deactivation instructions, support and grievance email links. Account action remains in the app or verified support process. |
| `/contact`, `POST /api/support` | Review → Edit or Copy → Submit → reference. Test failure and retry in staging. Verify one database record with the same reference, then check optional email. |
| `/.well-known/apple-app-site-association` and `/.well-known/assetlinks.json` | On **each** website host, both must return 200 JSON directly without login or redirect. Compare with signed release identities. Vercel reserves these paths, so the build writes static files. Absent identities produce no fake files. Check the separate API host's existing files independently. |
| `/u/:handle`, `/profile/:uuid`, `/?username=…`, `/?profile_id=…` | Existing profile cards, signed-out visitor, restricted or missing profile, old printed URL. Identity queries stay on their original host. |
| `/invite/:token`, `/invite/:token/preview.png`, `/invite/:token/qr.png` | Public club invite page and PNG images use the backend's `/club-invite` routes. Test a real valid invitation and an expired one. |
| `/s/:token`, `/s/resolve/:token`, `/s/:token/resolve` | Public share page, metadata and resolver. The supplied backend mounts `/s` after Firebase App Check. If that check is enabled, a valid browser request may receive 401 upstream. Keep the working public Worker route or arrange a reviewed public share service before switching. Do not disable App Check globally. |
| `/robots.txt`, `/sitemap.xml`, unknown routes | Verify Production indexing and www canonical URLs, preview noindex, custom 404, direct reloads and trailing slashes. |

The bridge forwards only supported routes to the configured origin. It does not forward incoming authorization headers or cookies. Missing backend configuration or non-public upstream responses can produce a temporary 503 with an Open in SUKO fallback. That fallback is a failed launch check for a known good share.

**Phone QA**  Check 320, 375, 390 and 430 CSS pixels, iPad portrait and landscape, plus a desktop. Test real Safari and Chrome with the keyboard open. Swipe cards without blocking vertical scroll, tap a reaction, switch Avatar and Profile Moment, tap the logo twice, toggle the theme, enable Reduce Motion, and test the footer in both themes. Check support validation, very long content, an offline retry, store links and the app-installed paths. A simulated browser width cannot prove OS-level app association.

## 8. Editing and operations

- `src/index.template`, `src/home.css`, `src/styles.css`, `src/enhance.js` and `src/assets/` contain the visual experience, fonts, license files and imagery. `src/common.js` handles theme behavior.
- `src/pages/` contains the form, page JS, page CSS and editable public legal text. The text format uses `~` for the date line, `#` and `##` for headings, `-` and `+` for lists, and a leading pipe for retention table rows. A pipe within a paragraph inserts a line break.
- `server/store.js` holds store destinations and campaign logic. `src/store-route.js` is shared by server and browser. `api/` and `server/` handle delivery, links and redirects. `db/schema.sql` sets up the queue.
- `scripts/routing.js` defines the route configuration used locally. After a routing change, regenerate `vercel.json` from the project folder and run `npm test && npm run build`. The build checks for mismatches.

```bash
node --input-type=module -e "import fs from 'node:fs'; import {config} from './scripts/routing.js'; fs.writeFileSync('vercel.json',JSON.stringify(config,null,2)+'\n')"
```

| Symptom | First check |
|---|---|
| Local receipt fails with HTTP 403 | Confirm the forwarded HTTPS origin and port. Set `DEV_SITE_ORIGIN` to the exact origin and restart. For hosted 403, check the deployment system URLs, `SUPPORT_SITE_ORIGIN` and deployment protection. |
| Form returns 503 | Check the deployment's database URL, provider TLS, migrations, role permissions and connectivity. Retry the same draft after recovery. |
| Website works, app opens the wrong screen | Check the exact host, app release settings, JSON content type, domain redirects, cache, Worker path and real backend response. |
| Domain still shows the previous site | Check Vercel project assignments for both aliases, DNS provider, forwarding and Cloudflare rules. Purge only affected website cache entries after verifying the origin. |
| Refreshing a legal page gives 404 | Deploy the project root with `vercel.json`, verify framework Other and root settings, and check the deployment's Functions list. |

**Reference documentation**  [GitHub Codespaces ports](https://docs.github.com/en/codespaces/developing-in-a-codespace/forwarding-ports-in-your-codespace) · [Vercel CLI link](https://vercel.com/docs/cli/link) · [Deploy and stage](https://vercel.com/docs/cli/deploy) · [Assign domains](https://vercel.com/docs/domains/set-up-custom-domain) · [Configure DNS](https://vercel.com/docs/domains/working-with-domains/add-a-domain) · [Instant rollback](https://vercel.com/docs/instant-rollback) · [Rewrites](https://vercel.com/docs/routing/rewrites) · [Resend alerts](https://resend.com/docs/api-reference/emails/send-email)
