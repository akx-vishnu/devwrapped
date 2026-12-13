import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fmtHour, getWrapped, isGhError } from './github'

const repo = (name: string, extra: Record<string, unknown> = {}) => ({
  name,
  full_name: `me/${name}`,
  fork: false,
  stargazers_count: 0,
  language: 'TypeScript',
  size: 100,
  created_at: '2026-02-01T00:00:00Z',
  pushed_at: '2026-03-01T00:00:00Z',
  description: null,
  ...extra,
})
const pr = (full: string) => ({ repository_url: `https://api.github.com/repos/${full}` })

interface Fixture {
  repos?: unknown[]
  prs?: unknown[]
  merged?: number
  events?: unknown[] | 'fail'
}

function stubGitHub({ repos = [], prs = [], merged = 0, events = [] }: Fixture = {}) {
  const fake = vi.fn(async (url: string) => {
    const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
    const path = decodeURIComponent(url)
    if (path.includes('/events/')) return events === 'fail' ? reply({}, 500) : reply(events)
    if (path.includes('/repos?')) return reply(repos)
    if (path.includes('/search/commits')) return reply({ total_count: 42, items: [] })
    if (path.includes('is:merged')) return reply({ total_count: merged, items: [] })
    if (path.includes('type:pr')) return reply({ total_count: prs.length, items: prs })
    if (path.includes('type:issue')) return reply({ total_count: 3, items: [] })
    return reply({ login: 'me', name: null, avatar_url: 'a', followers: 7, created_at: '2020-06-01T00:00:00Z' })
  })
  vi.stubGlobal('fetch', fake)
  return fake
}

beforeEach(() => {
  const store = new Map<string, string>()
  vi.stubGlobal('sessionStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) })
})
afterEach(() => vi.unstubAllGlobals())

describe('getWrapped', () => {
  it('totals the year and ignores forks', async () => {
    stubGitHub({
      repos: [repo('a', { stargazers_count: 2 }), repo('b', { language: 'Python', size: 300 }), repo('forked', { fork: true, stargazers_count: 99 })],
      prs: [pr('me/a'), pr('other/lib'), pr('other/lib'), pr('x/y')],
      merged: 2,
    })
    const w = await getWrapped('Me', 2026)
    expect(w).toMatchObject({ commits: 42, prsOpened: 4, prsMerged: 2, issues: 3, newRepos: 2, stars: 2, peakHour: null })
    expect(w.user).toMatchObject({ name: 'me', createdYear: 2020 })
    expect(w.languages).toEqual([
      { name: 'Python', pct: 75 },
      { name: 'TypeScript', pct: 25 },
    ])
    expect(w.externalRepos).toEqual([
      { name: 'other/lib', prs: 2 },
      { name: 'x/y', prs: 1 },
    ])
    expect(w.topRepos.map((r) => r.name)).toEqual(['a', 'b'])
  })

  it('serves a second request from the cache', async () => {
    const fake = stubGitHub()
    await getWrapped('me', 2026)
    const calls = fake.mock.calls.length
    await getWrapped('ME', 2026)
    expect(fake.mock.calls.length).toBe(calls)
  })

  it('still works when recent events cannot be read', async () => {
    stubGitHub({ events: 'fail' })
    expect((await getWrapped('me', 2026)).peakHour).toBeNull()
  })

  it.each([
    [404, /No GitHub user/],
    [403, /rate limit/],
    [429, /rate limit/],
    [500, /GitHub said 500/],
  ])('explains a %i response', async (status, message) => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status })))
    const error = await getWrapped('me', 2026).catch((e: unknown) => e)
    expect(isGhError(error)).toBe(true)
    expect((error as Error).message).toMatch(message)
  })
})

describe('persona', () => {
  const persona = async (fixture: Fixture) => {
    stubGitHub(fixture)
    return (await getWrapped('me', 2026)).persona.title
  }

  it('picks the open-source persona for ten outside pull requests', async () => {
    expect(await persona({ prs: Array.from({ length: 10 }, () => pr('other/lib')) })).toBe('The Open-Source Machine')
  })

  it('picks by repos, merges and the default', async () => {
    expect(await persona({ repos: Array.from({ length: 8 }, (_, i) => repo(`r${i}`)) })).toBe('The Builder')
    sessionStorage.setItem('dw:me:2026', '')
    expect(await persona({ merged: 20 })).toBe('The Closer')
    sessionStorage.setItem('dw:me:2026', '')
    expect(await persona({})).toBe('The Steady Shipper')
  })
})

describe('fmtHour', () => {
  it('uses a twelve hour clock', () => {
    expect([0, 9, 12, 23].map(fmtHour)).toEqual(['12 AM', '9 AM', '12 PM', '11 PM'])
  })
})
