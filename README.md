# School Results Portal

React site + Netlify Function + Neon (Postgres). No commands to run: push to GitHub and set three values in Netlify.

## Go live (pick one host; the same files work on both)

### Cloudflare Pages
1. Push this folder's contents to a GitHub repo.
2. Cloudflare dashboard: Workers & Pages, Create application, Pages, Connect to Git. Pick the repo, then Begin setup.
3. Build settings: Framework preset None, Build command `npm run build`, Build output directory `dist`. Save and Deploy.
4. Open `https://YOUR-PROJECT.pages.dev/setup`. It generates two secret values for you and shows a live checklist.
5. In your Pages project: Settings, Environment variables, add these three for Production (choose the Secret type for all three), using the exact names:
   - `DATABASE_URL`: from Neon, click Connect, tick Pooled connection, copy the string starting with postgresql://
   - `APP_SECRET`: the value shown on /setup
   - `ADMIN_CODE`: the value shown on /setup (your admin login, like AD-XXXX-XXXX-XXXX)
6. Redeploy: Deployments, the latest deployment's menu, Retry deployment. Press "Check again" on /setup until everything is green, then log in on the home page with your ADMIN_CODE.

### Netlify
1. Push to a GitHub repo and connect it in Netlify (build command `npm run build`, publish folder `dist`).
2. Open `https://YOUR-SITE.netlify.app/setup`, then in Site configuration, Environment variables, add `DATABASE_URL`, `APP_SECRET`, `ADMIN_CODE` as above.
3. Deploys, Trigger deploy, Clear cache and deploy site. Check on /setup, then log in.

The site creates its own database tables the first time it starts. There is nothing to migrate.

## Keep safe
- Save APP_SECRET and ADMIN_CODE somewhere private. Do NOT change APP_SECRET later: every teacher and parent code would stop working.
- To change the admin code: change ADMIN_CODE in Netlify and redeploy. The old one stops working. No screen in the site can change it.

## First steps inside the site
1. Classes & subjects: add classes and subjects, tick each class's compulsory subjects, fill in the principal's name and the next term date.
2. Teachers: register each one (subjects and classes), then set form teachers. Give each teacher their code.
3. Students: register one by one or upload a CSV (columns: name, gender, class, parent_name, parent_phone). Give each new parent code to the parent.
4. Each term: teachers enter and submit scores, form teachers rate their class, admin marks fees paid. Results reach parents automatically once a class is complete.
5. New term: Classes & subjects, Start new term. Old terms stay in the archive.

## Updating an existing site
Copy the new files over your repo folder (keep your `.git` folder), then `git add .`, `git commit`, `git push`. Your Netlify settings, environment variables and data are untouched. The database upgrades itself the first time the new version starts, and existing classes named like "JSS 2B" are converted automatically. After an update, open Classes & subjects and check: school name, ID prefix, principal, logo, and that every class shows a level (use Edit on any that say "Set its level").

## Another school
No new repo needed. In Netlify add a new site from the SAME repo, create a new Neon project, add the three environment variables (new DATABASE_URL, a new APP_SECRET and ADMIN_CODE from that site's /setup page), deploy, log in, then enter the school's name, logo, principal and ID prefix in Classes & subjects.

## End of year
After 3rd term: Classes & subjects, "End of year: promote students". Students move up a level in the same arm. Choose repeaters, place JSS 3 into SS 1 Science/Arts/Commerce, and graduate the last class. The new term starts automatically; old results stay in the archive with the class each student was in at the time.

## For developers
- `npm install`, `npm test` (190 checks, no database needed), `npm run build:preview` (in-browser demo with sample data).
