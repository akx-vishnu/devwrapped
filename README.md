# DevWrapped

![devwrapped running at https://devwrapped-akshaj.vercel.app](docs/screenshot.png)

**Your year on GitHub, wrapped.** Enter any GitHub username and get a scroll-through year in review: commits, pull requests, open-source contributions, languages, coding rhythm, top repos and a shareable "developer persona" card you can download as a PNG.

Live: https://devwrapped-akshaj.vercel.app

## Features
- Commits, PRs opened/merged and issues for the current year (GitHub Search API)
- Open-source projects you sent PRs to, ranked
- Language mix weighted by repo size
- Busiest weekday and hour from recent public activity (shown in your local time)
- Persona: Open-Source Machine, Night Owl, Builder, Polyglot, Closer or Steady Shipper
- One-click PNG export of the summary card and a share link (`?u=username`)
- No backend, no login, no tracking: everything runs in the browser on public data

## Stack
React 19 · TypeScript · Vite · html-to-image · GitHub REST API · Vercel

## Run locally
```bash
npm install
npm run dev
```

## Notes
Unauthenticated GitHub search allows about 10 requests a minute per network, and each wrap uses 4, so results are cached per session.

Built by [Akshaj V Nair](https://akshajvnair.vercel.app).

[![GitHub: akx-vishnu](https://img.shields.io/badge/GitHub-akx--vishnu-181717?logo=github)](https://github.com/akx-vishnu)
