const API = 'https://api.github.com'

export type Wrapped = {
  year: number
  user: { login: string; name: string; avatar: string; followers: number; createdYear: number }
  commits: number
  prsOpened: number
  prsMerged: number
  issues: number
  newRepos: number
  stars: number
  languages: { name: string; pct: number }[]
  externalRepos: { name: string; prs: number }[]
  topRepos: { name: string; stars: number; lang: string | null; desc: string }[]
  weekday: number[] // Sun..Sat activity counts from recent public events
  peakHour: number | null
  persona: { title: string; line: string }
}

class GhError extends Error {}

async function gh<T>(path: string): Promise<T> {
  const res = await fetch(API + path, { headers: { Accept: 'application/vnd.github+json' } })
  if (res.status === 404) throw new GhError('No GitHub user with that name.')
  if (res.status === 403 || res.status === 429) {
    throw new GhError('GitHub rate limit hit for your network. Wait a minute and try again.')
  }
  if (!res.ok) throw new GhError(`GitHub said ${res.status}.`)
  return res.json() as Promise<T>
}

type User = { login: string; name: string | null; avatar_url: string; followers: number; created_at: string }
type Repo = {
  name: string; full_name: string; fork: boolean; stargazers_count: number; language: string | null
  size: number; created_at: string; pushed_at: string; description: string | null
}
type Search<T> = { total_count: number; items: T[] }
type Issue = { repository_url: string; pull_request?: { merged_at: string | null } }
type Event = { created_at: string }

const range = (y: number) => `${y}-01-01..${y}-12-31`

export async function getWrapped(login: string, year: number): Promise<Wrapped> {
  const key = `dw:${login.toLowerCase()}:${year}`
  const cached = sessionStorage.getItem(key)
  if (cached) return JSON.parse(cached)

  const u = await gh<User>(`/users/${encodeURIComponent(login)}`)
  const q = (s: string) => encodeURIComponent(s)
  const [repos, prs, merged, commits, issues, events] = await Promise.all([
    gh<Repo[]>(`/users/${u.login}/repos?per_page=100&sort=pushed`),
    gh<Search<Issue>>(`/search/issues?per_page=100&q=${q(`author:${u.login} type:pr created:${range(year)}`)}`),
    gh<Search<Issue>>(`/search/issues?per_page=1&q=${q(`author:${u.login} type:pr is:merged created:${range(year)}`)}`),
    gh<Search<unknown>>(`/search/commits?per_page=1&q=${q(`author:${u.login} committer-date:${range(year)}`)}`),
    gh<Search<unknown>>(`/search/issues?per_page=1&q=${q(`author:${u.login} type:issue created:${range(year)}`)}`),
    gh<Event[]>(`/users/${u.login}/events/public?per_page=100`).catch(() => [] as Event[]),
  ])

  const own = repos.filter((r) => !r.fork)
  const activeThisYear = own.filter((r) => r.pushed_at.startsWith(String(year)))

  // languages weighted by repo size, among repos touched this year
  const langSize = new Map<string, number>()
  for (const r of activeThisYear.length ? activeThisYear : own) {
    if (!r.language) continue
    langSize.set(r.language, (langSize.get(r.language) ?? 0) + Math.max(r.size, 1))
  }
  const totalSize = [...langSize.values()].reduce((a, b) => a + b, 0) || 1
  const languages = [...langSize.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, s]) => ({ name, pct: Math.round((s / totalSize) * 100) }))
    .filter((l) => l.pct > 0)

  // PRs to repos the user does not own
  const ext = new Map<string, number>()
  for (const it of prs.items) {
    const full = it.repository_url.replace(`${API}/repos/`, '')
    if (full.split('/')[0].toLowerCase() === u.login.toLowerCase()) continue
    ext.set(full, (ext.get(full) ?? 0) + 1)
  }
  const externalRepos = [...ext.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, n]) => ({ name, prs: n }))

  const weekday = [0, 0, 0, 0, 0, 0, 0]
  const hours = new Array(24).fill(0)
  for (const e of events) {
    const d = new Date(e.created_at)
    weekday[d.getDay()]++
    hours[d.getHours()]++
  }
  const peakHour = events.length ? hours.indexOf(Math.max(...hours)) : null

  const topRepos = [...own]
    .sort((a, b) => b.stargazers_count - a.stargazers_count || b.pushed_at.localeCompare(a.pushed_at))
    .slice(0, 3)
    .map((r) => ({ name: r.name, stars: r.stargazers_count, lang: r.language, desc: r.description ?? '' }))

  const w: Wrapped = {
    year,
    user: {
      login: u.login, name: u.name ?? u.login, avatar: u.avatar_url, followers: u.followers,
      createdYear: new Date(u.created_at).getFullYear(),
    },
    commits: commits.total_count,
    prsOpened: prs.total_count,
    prsMerged: merged.total_count,
    issues: issues.total_count,
    newRepos: own.filter((r) => r.created_at.startsWith(String(year))).length,
    stars: own.reduce((a, r) => a + r.stargazers_count, 0),
    languages,
    externalRepos,
    topRepos,
    weekday,
    peakHour,
    persona: { title: '', line: '' },
  }
  w.persona = persona(w)
  sessionStorage.setItem(key, JSON.stringify(w))
  return w
}

function persona(w: Wrapped) {
  const extPrs = w.externalRepos.reduce((a, r) => a + r.prs, 0)
  if (extPrs >= 10) return { title: 'The Open-Source Machine', line: `${extPrs} pull requests into other people's projects. Maintainers know your name.` }
  if (w.peakHour !== null && (w.peakHour >= 22 || w.peakHour <= 3)) return { title: 'The Night Owl', line: `Most active around ${fmtHour(w.peakHour)}. The best code ships after midnight.` }
  if (w.newRepos >= 8) return { title: 'The Builder', line: `${w.newRepos} new repos this year. Ideas don't stay ideas for long.` }
  if (w.languages.length >= 5) return { title: 'The Polyglot', line: `${w.languages.length} languages in active rotation. Right tool, every time.` }
  if (w.prsMerged >= 20) return { title: 'The Closer', line: `${w.prsMerged} merged PRs. You finish what you start.` }
  return { title: 'The Steady Shipper', line: 'Consistent, quiet progress. The kind that compounds.' }
}

export function fmtHour(h: number) {
  const ap = h < 12 ? 'AM' : 'PM'
  return `${h % 12 === 0 ? 12 : h % 12} ${ap}`
}

export const isGhError = (e: unknown): e is Error => e instanceof GhError
