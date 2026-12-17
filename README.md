# alexcatdad.github.io

Personal portfolio at [escu.dev](https://escu.dev/).

## Project metadata (`.project.json`)

Project card inclusion and rendering for `/projects` is driven by per-repo `/.project.json`.

- Spec and behavior: `docs/project-metadata.md`
- JSON Schema: `docs/project-meta.schema.json`

## Production deployment

GitHub Actions publishes the tested static artifact to the generated `deploy`
branch after successful main builds, including weekly and manual runs.
Pull requests only validate. Cloudflare Workers Builds watches `deploy` on
`escu-dev` with previews disabled, no build command and `npx wrangler deploy`.
Check the published commit against Cloudflare build history and verify
https://escu.dev/ after deployment. The www hostname redirects to the apex.

Astro's site setting defines the canonical and social URL origin. The CV
shortcut and print view point to the main work page. Project sites keep
their independent addresses until each project moves.

## Legacy links

GitHub Pages publishes redirects for the portfolio HTML routes after the
validated site reaches the deploy branch. JavaScript preserves query strings
and fragments. The fallback link goes to the same route on escu.dev.
Project sites remain independent. To restore the original Pages site,
revert the redirect workflow change and rerun the main workflow.
