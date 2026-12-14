import { useEffect, useRef, useState } from 'react'
import { toPng } from 'html-to-image'
import { getWrapped, fmtHour, isGhError, type Wrapped } from './github'

const YEAR = new Date().getFullYear()
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const LANG_COLORS = ['#7c5cff', '#22d3ee', '#f472b6', '#facc15', '#34d399']

export default function App() {
  const initial = new URLSearchParams(location.search).get('u') ?? ''
  const [login, setLogin] = useState(initial)
  const [data, setData] = useState<Wrapped | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function run(name: string) {
    const n = name.trim().replace(/^@/, '')
    if (!n) return
    setLoading(true); setError(''); setData(null)
    try {
      const w = await getWrapped(n, YEAR)
      setData(w)
      history.replaceState(null, '', `?u=${encodeURIComponent(w.user.login)}`)
    } catch (e) {
      setError(isGhError(e) ? e.message : 'Could not reach GitHub. Check your connection.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { if (initial) run(initial) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <main>
      {!data && (
        <section className="hero">
          <p className="eyebrow">DevWrapped {YEAR}</p>
          <h1>Your year on GitHub,<br /><span className="grad">wrapped.</span></h1>
          <p className="sub">Commits, pull requests, open-source work, languages and your coding rhythm. Public data only, nothing stored.</p>
          <form onSubmit={(e) => { e.preventDefault(); run(login) }}>
            <input value={login} onChange={(e) => setLogin(e.target.value)} placeholder="GitHub username" aria-label="GitHub username" autoFocus spellCheck={false} />
            <button disabled={loading || !login.trim()}>{loading ? 'Unwrapping…' : 'Unwrap'}</button>
          </form>
          {error && <p className="error" role="alert">{error}</p>}
        </section>
      )}
      {data && <Deck w={data} onReset={() => { setData(null); history.replaceState(null, '', location.pathname) }} />}
      <footer>Built by <a href="https://akshajvnair.vercel.app" target="_blank" rel="noreferrer">Akshaj V Nair</a> ·{' '}<a href="https://github.com/akx-vishnu" target="_blank" rel="noreferrer" aria-label="akx-vishnu on GitHub"><svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true" style={{ verticalAlign: '-2px' }}><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" /></svg> akx-vishnu</a> · <a href="https://github.com/akx-vishnu/devwrapped" target="_blank" rel="noreferrer">source</a></footer>
    </main>
  )
}

function Deck({ w, onReset }: { w: Wrapped; onReset: () => void }) {
  const maxDay = Math.max(...w.weekday, 1)
  const busiest = w.weekday.some(Boolean) ? DAYS[w.weekday.indexOf(Math.max(...w.weekday))] : null
  return (
    <div className="deck">
      <Card>
        <img className="avatar" src={w.user.avatar} alt="" />
        <p className="eyebrow">{w.year} wrapped</p>
        <h2>{w.user.name}</h2>
        <p className="muted">@{w.user.login} · on GitHub since {w.user.createdYear}</p>
        <p className="hint">Scroll ↓</p>
      </Card>

      <Card>
        <p className="eyebrow">You shipped</p>
        <Big n={w.commits} label="commits" />
        <div className="row">
          <Stat n={w.prsOpened} label="pull requests" />
          <Stat n={w.prsMerged} label="merged" />
          {w.issues > 0 && <Stat n={w.issues} label="issues opened" />}
        </div>
      </Card>

      <Card>
        <p className="eyebrow">Open source</p>
        {w.externalRepos.length ? (
          <>
            <h3>You opened PRs in {w.externalRepos.length} other {w.externalRepos.length === 1 ? 'project' : 'projects'}</h3>
            <ul className="list">
              {w.externalRepos.map((r) => (
                <li key={r.name}><a href={`https://github.com/${r.name}`} target="_blank" rel="noreferrer">{r.name}</a><b>{r.prs} PR{r.prs > 1 ? 's' : ''}</b></li>
              ))}
            </ul>
          </>
        ) : <h3>All your work this year lived in your own repos. Next year: one PR to a project you use?</h3>}
      </Card>

      <Card>
        <p className="eyebrow">Your languages</p>
        {w.languages.length ? (
          <>
            <div className="bar">{w.languages.map((l, i) => <span key={l.name} style={{ width: `${l.pct}%`, background: LANG_COLORS[i] }} />)}</div>
            <ul className="list">{w.languages.map((l, i) => <li key={l.name}><span><i style={{ background: LANG_COLORS[i] }} />{l.name}</span><b>{l.pct}%</b></li>)}</ul>
          </>
        ) : <h3>No language data on public repos.</h3>}
      </Card>

      <Card>
        <p className="eyebrow">Your rhythm</p>
        {busiest ? (
          <>
            <h3>{busiest}s are your day{w.peakHour !== null && <> and {fmtHour(w.peakHour)} is your hour</>}.</h3>
            <div className="days">{w.weekday.map((v, i) => (
              <div key={i}><span style={{ height: `${(v / maxDay) * 100}%` }} /><small>{DAYS[i][0]}</small></div>
            ))}</div>
            <p className="muted small">Based on your most recent public activity.</p>
          </>
        ) : <h3>Quiet lately. No recent public activity to read a rhythm from.</h3>}
      </Card>

      <Card>
        <p className="eyebrow">Top repos</p>
        <ul className="repos">{w.topRepos.map((r) => (
          <li key={r.name}><a href={`https://github.com/${w.user.login}/${r.name}`} target="_blank" rel="noreferrer">{r.name}</a>
            <span className="muted small">{[r.lang, `★ ${r.stars}`].filter(Boolean).join(' · ')}</span>
            {r.desc && <p className="small">{r.desc}</p>}</li>
        ))}</ul>
        <p className="muted small">{w.newRepos} new repos in {w.year} · {w.stars} stars total</p>
      </Card>

      <Summary w={w} onReset={onReset} />
    </div>
  )
}

function Summary({ w, onReset }: { w: Wrapped; onReset: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [copied, setCopied] = useState(false)
  async function download() {
    if (!ref.current) return
    const url = await toPng(ref.current, { pixelRatio: 2, cacheBust: true })
    const a = document.createElement('a'); a.href = url; a.download = `devwrapped-${w.user.login}-${w.year}.png`; a.click()
  }
  async function share() {
    await navigator.clipboard.writeText(location.href)
    setCopied(true); setTimeout(() => setCopied(false), 1500)
  }
  return (
    <section className="card">
      <div className="share" ref={ref}>
        <div className="share-head"><img src={w.user.avatar} alt="" crossOrigin="anonymous" /><div><b>{w.user.name}</b><span>@{w.user.login}</span></div><em>{w.year}</em></div>
        <p className="eyebrow">You are</p>
        <h2 className="grad">{w.persona.title}</h2>
        <p>{w.persona.line}</p>
        <div className="grid">
          <Stat n={w.commits} label="commits" /><Stat n={w.prsMerged} label="PRs merged" />
          <Stat n={w.externalRepos.length} label="OSS projects" /><Stat n={w.newRepos} label="new repos" />
        </div>
        <p className="small muted">{w.languages.slice(0, 3).map((l) => l.name).join(' · ')}</p>
        <p className="tiny">devwrapped-akshaj.vercel.app</p>
      </div>
      <div className="actions">
        <button onClick={download}>Download card</button>
        <button className="ghost" onClick={share}>{copied ? 'Link copied' : 'Copy share link'}</button>
        <button className="ghost" onClick={onReset}>Try another</button>
      </div>
    </section>
  )
}

const Card = ({ children }: { children: React.ReactNode }) => <section className="card">{children}</section>
const Big = ({ n, label }: { n: number; label: string }) => <p className="big"><CountUp n={n} /><span>{label}</span></p>
const Stat = ({ n, label }: { n: number; label: string }) => <div className="stat"><b><CountUp n={n} /></b><span>{label}</span></div>

function CountUp({ n }: { n: number }) {
  const [v, setV] = useState(0)
  useEffect(() => {
    if (document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) { setV(n); return }
    let raf = 0; const t0 = performance.now()
    const tick = (t: number) => { const p = Math.min((t - t0) / 900, 1); setV(Math.round(n * (1 - (1 - p) ** 3))); if (p < 1) raf = requestAnimationFrame(tick) }
    raf = requestAnimationFrame(tick)
    const done = setTimeout(() => setV(n), 1200) // rAF pauses in background tabs
    return () => { cancelAnimationFrame(raf); clearTimeout(done) }
  }, [n])
  return <>{v.toLocaleString()}</>
}
