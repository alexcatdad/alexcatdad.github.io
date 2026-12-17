# alexcatdad.github.io

Personal GitHub Pages site.

## Project metadata (`.project.json`)

Project card inclusion and rendering for `/projects` is driven by per-repo `/.project.json`.

- Spec and behavior: `docs/project-metadata.md`
- JSON Schema: `docs/project-meta.schema.json`

## Cloudflare pilot

GitHub Pages remains the production site. After the build and Playwright
checks pass on main, the Cloudflare pilot job publishes the tested dist
artifact to the generated deploy branch. Weekly and manual main runs use
the same checks. Pull requests cannot publish.

Configure Workers Builds for escu-dev with only deploy as the production
branch, previews disabled, an empty build command and `npx wrangler deploy`.
Verify the deploy commit in Cloudflare build history and check the workers.dev
site before connecting a custom domain. Removing the pilot job stops future
handoffs without affecting the Pages job.
