# Afstor website: security runbook

Internal. Blocked from public access by `.htaccess` (everything under `src/` and all `.md` files).

## What is in place

| Area | Where | What it does |
|---|---|---|
| HTTPS | `.htaccess` | 301 redirect from HTTP to HTTPS; HSTS for one year incl. subdomains |
| Security headers | `.htaccess` | `X-Content-Type-Options`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`; `X-Powered-By` removed |
| Content Security Policy | `.htaccess` | Strict allow-list, no `unsafe-inline`/`unsafe-eval`. **Currently Report-Only** (see below) |
| CSP reports | `csp-report.php` | Logs violations (directive + blocked host + page path only) to `../afstor-private/logs/csp-YYYY-MM.log` |
| Hidden & sensitive files | `.htaccess` | Blocks dot-files (`.git`, `.env`, `.htaccess`, `.user.ini` ...), `src/`, and `.md .py .yml .ini .log .sql .bak .zip .json` etc.; directory listing off; scripts can't run from `images/` |
| PHP errors | `.user.ini`, `.htaccess` | Errors never shown to visitors (only `csp-report.php` is PHP now) |
| Staging privacy | `.htaccess`, `robots-staging.txt` | On any `staging.` host: `X-Robots-Tag: noindex, nofollow` and a disallow-all robots.txt. Production is unaffected automatically; nothing to remove at go-live |
| Forms | `js/forms-config.js`, `script.js`, Web3Forms | Submitted as JSON to Web3Forms with the access key for the stakeholder type (see *Enquiry forms* below). Browser checks: required fields, types, max lengths, Kenyan phone formats, options only from the list, `botcheck` honeypot (silent fake success), 3-second minimum, one enquiry per browser per minute, hCaptcha. All output via `textContent`; URL parameters can only select existing options |
| Privacy | `privacy.html`, consent box on every form | Kenya Data Protection Act 2019 notice and consent; Web3Forms named as the form processor; no form data stored on our server |
| Build guard | `src/build.py` | Build fails if a page gains an inline style, an inline event handler, or an inline script whose hash is not in the CSP |

## Private folder (outside the web root)

`csp-report.php` creates `../afstor-private/` next to the site folder (e.g.
`/home/zpnitnzt/afstor-private/`) for CSP logs. If the host forbids that, it falls back to the system
temp folder. Logs contain no names, emails, messages or raw IPs.

## Enquiry forms (Web3Forms)

- **Routing:** `js/forms-config.js` is the only place the five Web3Forms access keys live. Pathway
  forms carry `data-stakeholder="<type>"`; the Contact form maps its "I am a..." choice through
  `contactOptions` (support and "Something else" use the Household key). Anything unrecognised falls
  back to the Household key. After editing the file, bump `forms-config.js?v=` in
  `src/partials/head.html` and rebuild.
- **Access keys are public by design:** a key can only deliver to the inbox it was created for. To stop
  other sites using them, Web3Forms Pro offers a domain allow-list.
- **Every submission sends:** `access_key`, `subject` ("New <Stakeholder> enquiry – Afstor website"),
  `from_name` ("Afstor Website"), `stakeholder_type`, `page_url`, `name`, `email` (used as Reply-To),
  every filled field under its visible label, the consent, and `h-captcha-response`.
- **hCaptcha:** uses Web3Forms' free shared site key. It only blocks bots once **hCaptcha is switched on
  under Spam protection for each of the five forms in the Web3Forms dashboard**. To turn it off on the
  site, set `hcaptcha.enabled: false` in `js/forms-config.js`.
- **Free plan limits:** check the monthly submission quota in the Web3Forms dashboard; enquiries over the
  quota are not delivered.
- **CSP:** adds `https://api.web3forms.com` (connect-src, form-action) and `https://hcaptcha.com
  https://*.hcaptcha.com` (script-src, frame-src, style-src, connect-src, as hCaptcha's CSP guidance asks).
- **Old handler:** `send-contact.php` was removed from the repository. Delete it from both site folders in
  cPanel File Manager, since deploys copy files but never delete them.

## Enforcing the CSP (after about a week in Report-Only)

1. Read `../afstor-private/logs/csp-*.log`. Entries from browser extensions (`chrome-extension`, `moz-extension`) can be ignored.
2. If anything Afstor-owned is listed, fix it or add the source to the policy.
3. In `.htaccess`, change `Content-Security-Policy-Report-Only` to `Content-Security-Policy`. Keep the policy text identical.
4. Deploy, then check: YouTube video (Blog), LinkedIn post (SOLCO article), map (Contact), hero animation, every form (including the hCaptcha box).

Adding a new third party (analytics, chat widget ...) means adding its domains to the policy first.

## If the site shows "500 Internal Server Error" after deploying

Some hosts disallow a directive in `.htaccess`. Rename `.htaccess` in cPanel File Manager to get the
site back, then remove the offending line (usually `Options`, `ServerSignature` or a `php_flag`) and
restore it. cPanel's Errors log names the line.

## Needs hosting or account access (not possible from the code)

- [ ] **Password-protect staging**: cPanel > Directory Privacy on the staging folder (or IP allow-list).
- [ ] **TLS**: confirm AutoSSL certificates for both domains; TLS 1.2 minimum, 1.3 preferred (cPanel/host).
- [ ] **Server header**: hide the server version (`ServerTokens Prod`), host-level setting.
- [ ] **2FA and strong unique passwords** on cPanel, GitHub, domain registrar, email and Cloudflare accounts; limit who has access.
- [ ] **cPanel login protection**: cPHulk brute-force protection (host).
- [ ] **Backups**: daily off-server backups of files and mailboxes (cPanel Backup / JetBackup); test a restore.
- [ ] **Monitoring**: uptime monitoring (e.g. UptimeRobot) and security alerts.
- [ ] **WAF**: consider Cloudflare in front of the site (DDoS protection, bot filtering, TLS).
- [ ] **Email retention**: enquiries live in the inboxes linked to each Web3Forms key and in the Web3Forms dashboard. Apply the 24-month retention from the Privacy Policy there and restrict mailbox access.
- [ ] **Privacy Policy review**: confirm the retention period and wording with management or legal; consider registering with the ODPC if required.
- [ ] **HSTS preload**: only after HTTPS is confirmed on every afstor.co.ke subdomain.
- [ ] **Scans after deploy**: securityheaders.com, observatory.mozilla.org, ssllabs.com/ssltest.

## Google Analytics 4 (consent-based)

- **Where:** `analytics.js` (loaded in every page's `<head>`, deferred). The Measurement ID (`G-7QN08Y8K1L`) is the
  `MEASUREMENT_ID` line at the top. To change it, edit that line and redeploy; no rebuild needed.
- **When it loads:** only on `afstor.co.ke` / `www.afstor.co.ke` (never staging), only with a real ID,
  and only after the visitor clicks **Accept**. Consent Mode v2 defaults analytics_storage,
  ad_storage, ad_user_data and ad_personalization to `denied`; Accept updates analytics_storage to
  `granted`. Google signals and ad personalisation are off; cookies last about 13 months.
- **Choice:** stored in the browser for 12 months; "Cookie settings" in the footer (and in the
  Privacy Policy) reopens the banner. Declining removes the `_ga` cookies.
- **Events (no personal data):** `generate_lead` (`stakeholder_type`: household, distributor_partner,
  school_institution, development_org or investor_government, the same value that routed the
  enquiry), sent only after Web3Forms confirms success; `select_pathway`
  (`pathway_name`, `link_location`: hero_selector / who_we_serve_menu), queued and sent on the next
  page so the click isn't lost when the page unloads; `contact_click` (`method`: whatsapp / phone /
  email, `link_location`).
- **CSP:** adds only `https://www.googletagmanager.com` (script-src), the Google Analytics domains
  (connect-src) and `https://www.google-analytics.com https://www.googletagmanager.com` (img-src).
- **DebugView:** open any production page with `?ga_debug=1`, accept cookies, and watch
  GA4 > Admin > DebugView.
- **GA4 admin (manual):** set data retention to 14 months (Admin > Data settings > Data retention), to
  match the Privacy Policy; mark `generate_lead` as a key event; register `stakeholder_type`,
  `pathway_name`, `method` and `link_location` as custom dimensions so they show in reports.
