# alexcatdad.github.io

Personal portfolio at [escu.dev](https://escu.dev/).

## Public résumé

The homepage, [/work](https://escu.dev/work), print and Markdown views, and
[/open-source](https://escu.dev/open-source) share the public
[JSON Resume release](https://github.com/alexcatdad/alexcatdad/releases).
The portfolio introduction and selection of featured projects live in
`src/pages/index.astro`. Project names, descriptions and repository links come
from the release. The open-source list includes every project with a GitHub
repository URL. Work entries without a confirmed end show only their start date.

To adopt a release, run the following from the portfolio checkout with the chosen tag.

```sh
bun run resume:sync resume-v1.0.2
bun run build
bunx playwright test
```

Review the changes under `src/content/resume/` together. The sync command copies
the tagged `resume.json` into `alex.json` and the attachment prompt into `prompt.md`.
It records their SHA-256 hashes and tag in `release.json`. Make content edits in
the profile repository and publish a new tag there. The site validates the local
snapshot during the build and needs no live profile request.

The copy button on `/work#ask` adapts the attachment instructions and includes
the complete public JSON. Visitors can preview the text before copying it.
The role query filters the displayed work history, print view and Markdown.
The AI prompt and GitHub download always contain the whole public profile.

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
