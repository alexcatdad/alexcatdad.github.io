# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
bun install              # Install dependencies
bun run dev              # Dev server (localhost:4321)
bun run build            # Production build (static output to dist/)
bun run preview          # Preview production build
bun lint                 # Biome check
bun lint:fix             # Biome auto-fix
bun format               # Biome format
bunx playwright test     # E2E tests (requires build first)
```

## Architecture

Astro static site portfolio served at https://escu.dev by Cloudflare Workers Static Assets. Includes React islands for interactive CV components, zero backend.

### Pages

```
/              Home landing page (hero + nav cards)
/work          Résumé with AI prompt, tabs, PDF and Markdown actions
/work/print    Printable résumé
/cv            Redirect to /work, retaining filters
/open-source   Repository-linked projects in the public résumé
```

### Data Flow

```
src/content/resume/alex.json → getEntry('resume','alex') → Astro pages
                                                          → React islands (ResumeLayout, DownloadButtons)
src/content/resume/{prompt.md,alex.json,release.json} → ResumePrompt.astro → /work#ask
```

### Key Architectural Patterns

- **Astro + React islands**: Pages are static Astro components. Interactive pieces use `client:load` for React hydration (ResumeLayout, DownloadButtons).
- **Content Collections**: Update the tagged snapshot with `bun run resume:sync <tag>` as described in README.md. Résumé data lives in `src/content/resume/alex.json`, loaded via `file()` loader with Zod schema validation (`src/content.config.ts`).
- **Vanilla `<script>` components**: Theme toggle, scroll progress, nav, welcome toast, contact reveal — all Astro components with inline scripts (no React).
- **Role filtering**: `?role=ic-senior|ic-staff|manager|consultant|founder|ai-engineer` — processed client-side in ResumeLayout and DownloadButtons.
- **Client-side downloads**: PDF via the browser print dialog on `/work/print`, Markdown via `generateMarkdown()` — no API routes.
- **View Transitions**: `<ClientRouter />` for SPA-like navigation between pages.

### Styling

- Tailwind CSS v4 with `@tailwindcss/vite` (Vite plugin, not PostCSS)
- Dark mode (default) / light mode via `html.light` class toggle
- Design tokens as CSS custom properties in `src/styles/global.css`
- shadcn/ui (New York style) for base components inside React islands
- `tailwindcss-animate` for animation utilities
- `prefers-reduced-motion` fully respected
- Glassmorphism, gradients, neo-grid/orb decorative backgrounds

### Path Alias

`@/*` → `./src/*`

## Stack

- **Runtime**: Bun (strict — `enginesStrict: true`, Bun ≥1.3.11)
- **Framework**: Astro 5 (static output), React 19 (islands only)
- **Styling**: Tailwind CSS v4, shadcn/ui, tailwindcss-animate
- **Content**: Astro Content Collections with Zod schemas
- **Types**: Portfolio view of JSON Resume (`src/types/json-resume.ts`) with custom extensions
- **Linting**: Biome — single quotes, 2-space indent, 100-char lines, `useImportType: error`
- **Testing**: Playwright E2E tests (`e2e/`)
- **Deployment**: Cloudflare Workers Builds from the generated `deploy` branch
- **PDF**: `@react-pdf/renderer` (client-side generation)

## Biome Rules

- `useImportType`: **error** — always use `import type` for type-only imports
- `noExplicitAny`: warn
- `useExhaustiveDependencies`: warn
- Single quotes, JSX double quotes, ES5 trailing commas, always semicolons
- Ignores: `.astro`, `dist/`, `.astro/` directories, `*.css` files

## Security

- `<meta>` tags for `noindex/nofollow/noarchive` and `no-referrer` (in Base.astro layout)
- No secrets or env vars required (zero-backend static site)
- Optional `GITHUB_TOKEN` env var for higher GitHub API rate limits in CI

## CI/CD

GitHub Actions (`.github/workflows/deploy.yml`):
1. **lint** — `bunx biome ci .`
2. **build** — `bun run build`, uploads the static artifact for tests and publication
3. **test** — downloads build artifact, Playwright E2E
4. **publication** — main publishes the tested files to `deploy` for Cloudflare. See README.md.

Triggers: push to main, PR to main, weekly cron (Sunday 00:00 UTC), manual dispatch.
