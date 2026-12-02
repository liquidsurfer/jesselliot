# Editing jesselliot.com

The editor is [Decap CMS](https://decapcms.org/) at `/admin/`. It is a static page. Saving does not change the live site. With editorial workflow on, **Save opens a branch and a pull request**. Nothing is pushed straight to `main`.

## Why Decap, and not Keystatic

Keystatic in GitHub mode was the first choice and does not fit this deploy.

- This site is a static Astro build plus one Worker (`worker/index.ts`) for the contact form. Keystatic's admin needs its own API routes, and its deploy notes still say the host has to run Node for those routes. Putting that on the Astro Cloudflare adapter would replace the Worker this repo already has.
- GitHub-mode login on Cloudflare has been an open failure (Thinkmill/keystatic#1497). As of mid-2026 that path was still not confirmed fixed.
- A Keystatic save commits to whichever branch is selected. That defaults to `main`. `branchPrefix` can hide `main`, and it still does not open a pull request. Someone has to go and open one by hand.

TinaCMS needs Tina Cloud or a long-running content server. Decap is a static `/admin/` plus two routes on the Worker that is already there (`/api/auth`, `/api/auth/callback`). `publish_mode: editorial_workflow` is the thing that turns a save into a branch and a pull request.

## What Jess does

1. Open the editor on the host Sam registered with GitHub. Until `jesselliot.com` is attached to the Worker, that is [https://jesselliot.samjohnhenderson.workers.dev/admin/](https://jesselliot.samjohnhenderson.workers.dev/admin/). Afterwards it is [https://jesselliot.com/admin/](https://jesselliot.com/admin/).
2. Choose **Login with GitHub** and approve access with the GitHub account Sam invited.
3. Edit the page, the project, or the photographs. The panel on the right shows the words and the pictures she picked. It is not the finished page.
4. **Save.** Decap opens a pull request. The live site does not change.
5. Sam reads the pull request and merges it. The site rebuilds from `main`.

**Publish**, in the editor, asks GitHub to merge that pull request. Jess should leave merging to Sam. Branch protection, below, makes Publish fail for her instead of landing on `main`.

She needs a GitHub account and **Write** on `liquidsurfer/jesselliot`. Write lets her open the pull request. It does not let her bypass branch protection.

Log in on the stable admin URL above. A preview URL (`https://<version>-jesselliot.samjohnhenderson.workers.dev`) is a different host, and GitHub only has one callback URL, so login from a preview host will be refused.

## What she can edit

| In the editor | On the site |
|---|---|
| Pages → Home, About, Projects page, Graphics page, Contact, Missing page, Site | The words, the contact heading, the email, the navigation labels |
| Projects | Each project's words, tags, cover, and photograph notes. New photographs go in that project's folder |
| Graphics sections | Section titles and new pieces |
| Service tags | The names on the contact form. She cannot add or delete a tag; the list is fixed in `src/content.config.ts` |

`[TO WRITE]` on the contact page and the projects page is still the heading. It is a field. It stays until she replaces it.

Photographs the pipeline already built stay where they are. The editor does not list every one of them as a row. They keep showing. A row under **Photograph notes** sets a description, a caption, a credit, or adds another file. A file added there has no manifest row; it is placed after the existing photographs, so the current gallery does not shuffle.

Video clips and the polaroid loops are not in the editor. They still come from `scripts/build_assets.py`.

Upload a photograph that is already web-sized. The masters on disk are up to 41MB. GitHub will not take those through this editor, and they do not belong in the repo. The usual way to bring in a whole shoot is still `npm run assets`.

The panel in the editor is a reading view. The page as it will actually look is the preview deployment of the pull request, once Workers Builds is connected (see below). There is no preview URL for this repo today.

## Sam: one-time setup

### 1. GitHub OAuth app

GitHub → **Settings → Developer settings → OAuth Apps → New OAuth App**.

This is an OAuth app, not a GitHub App. It has one callback URL.

| Field | Value |
|---|---|
| Application name | Jess Elliot CMS |
| Homepage URL | `https://jesselliot.samjohnhenderson.workers.dev` until the domain is attached, then `https://jesselliot.com` |
| Authorization callback URL | `https://jesselliot.samjohnhenderson.workers.dev/api/auth/callback` |

When `jesselliot.com` is the host she logs in on, change the callback to exactly:

`https://jesselliot.com/api/auth/callback`

and the homepage to `https://jesselliot.com`. The Worker sets `base_url` to the host that served `/admin/`, and GitHub will only send the login back to the one callback you registered. Those two have to be the same host.

Generate a client secret. Copy the Client ID and the secret. The secret is shown once.

### 2. Worker secrets

Dashboard → **Workers & Pages → jesselliot → Settings → Variables and Secrets**.

Add these as secrets (`wrangler secret put <NAME>` does the same). They are not in the repo.

| Name | Value |
|---|---|
| `GITHUB_CLIENT_ID` | the OAuth app's Client ID |
| `GITHUB_CLIENT_SECRET` | the OAuth app's client secret |

The contact form still needs its own secrets, and none of them are set on the Worker today. Same screen:

| Name | Where it comes from |
|---|---|
| `TURNSTILE_SECRET_KEY` | the Turnstile widget |
| `RESEND_API_KEY` | resend.com |
| `ENQUIRY_TO` | where enquiries land, e.g. `jesselliot7@gmail.com` |
| `ENQUIRY_FROM` | a verified sender on the domain |

`PUBLIC_TURNSTILE_SITE_KEY` is not a runtime secret. Astro bakes it into the form at build time. Set it as a **build** variable (Workers Builds → the trigger → Environment variables) and in `.env` for local `astro dev`. If it is missing, the form ships Cloudflare's always-passes test key.

Local Worker (`wrangler dev`) reads `.dev.vars`. Copy `.dev.vars.example`.

### 3. Let Jess in, and stop a direct merge

- Repo → **Settings → Collaborators → Add people**. Role: **Write**.
- Repo → **Settings → Rules → Rulesets** (or Branch protection rules) on `main`:
  - Require a pull request before merging.
  - Require one approval.
  - Do not give her a bypass.

Her Save creates the pull request. Publish tries to merge it with her token. The rule above rejects that merge. You merge it.

The OAuth screen asks for the `repo` scope. That is what Decap uses to open the branch and the pull request. Access is still limited to people with Write on this repo: GitHub checks that on every save.

## Local editing

Two terminals, from the repo root:

```bash
npm run admin          # decap-server, http://127.0.0.1:8081
astro dev --background
```

Open [http://localhost:4321/admin/](http://localhost:4321/admin/).

`local_backend: true` is only used on `localhost` or `127.0.0.1`, and only when decap-server answers. A save writes the files on disk. It does not open a pull request. Commit them the usual way. On the deployed site the same config uses GitHub.

To rehearse the branch workflow on your machine:

```bash
MODE=git npm run admin
```

Decap then keeps unpublished entries on local branches. `git` mode commits whatever is in the worktree, not only the file you edited, so commit or stash first. Stop that server before you go back to ordinary `npm run admin`.

Without decap-server, localhost falls through to the GitHub backend. That login only works if the OAuth callback is `http://localhost:4321/api/auth/callback`, which it is not. Use decap-server locally.

## Files

```
src/pages/admin/index.astro the editor, served at /admin/
public/admin/config.yml     collections, editorial workflow, the repo
public/admin/decap-cms.js   Decap 3.18.0
public/admin/preview.js     the reading pane
src/content/pages/          page copy the editor writes
src/content/projects/       one file per project, as before
src/content/graphics/       section titles
src/content/services/       tag titles
worker/auth.ts              the GitHub callback
```

`/admin/config.yml` is served by the Worker (`run_worker_first` in `wrangler.jsonc`) so `base_url` matches the host and the file is sent as YAML. Decap ignores it otherwise.
