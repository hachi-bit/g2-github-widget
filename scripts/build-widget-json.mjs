// GitHub の公開情報だけを集めて、ウィジェット用の widget.json を作る。
// 使い方: GITHUB_TOKEN=... node scripts/build-widget-json.mjs out/widget.json
// 非公開リポジトリの情報は出さない（検索は is:public、リポジトリは private を除外）。

import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

const USER = 'hachi-bit'
const OUT = process.argv[2] ?? 'out/widget.json'
const MAX_BYTES = 512
const API = 'https://api.github.com'

const headers = {
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'User-Agent': 'g2-github-widget',
}
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`

async function gh(path) {
  const res = await fetch(API + path, { headers })
  if (!res.ok) throw new Error(`${path} -> HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`)
  return res.json()
}

const count = async q => (await gh(`/search/issues?per_page=1&q=${encodeURIComponent(q)}`)).total_count

// UTF-8 で maxBytes 以内に切り詰める
function clip(s, maxBytes = MAX_BYTES) {
  const enc = new TextEncoder()
  if (enc.encode(s).length <= maxBytes) return s
  let out = ''
  for (const ch of s) {
    if (enc.encode(out + ch + '…').length > maxBytes) break
    out += ch
  }
  return out + '…'
}

function describe(e) {
  const p = e.payload ?? {}
  switch (e.type) {
    case 'PushEvent': {
      const n = p.size ?? p.commits?.length
      return n ? `push ${n}件` : 'push'
    }
    case 'PullRequestEvent':
      if (p.action === 'merged' || (p.action === 'closed' && p.pull_request?.merged)) return 'PRをマージ'
      if (p.action === 'opened') return 'PRを作成'
      if (p.action === 'closed') return 'PRをクローズ'
      if (p.action === 'reopened') return 'PRを再開'
      return `PR ${p.action ?? ''}`.trim()
    case 'IssuesEvent':
      if (p.action === 'opened') return 'Issueを作成'
      if (p.action === 'closed') return 'Issueをクローズ'
      if (p.action === 'reopened') return 'Issueを再開'
      return `Issue ${p.action ?? ''}`.trim()
    case 'IssueCommentEvent': return 'コメント'
    case 'PullRequestReviewEvent': return 'レビュー'
    case 'PullRequestReviewCommentEvent': return 'レビューコメント'
    case 'CreateEvent':
      return p.ref_type === 'repository' ? 'リポジトリ作成' : p.ref_type === 'tag' ? 'タグ作成' : 'ブランチ作成'
    case 'DeleteEvent': return p.ref_type === 'tag' ? 'タグ削除' : 'ブランチ削除'
    case 'WatchEvent': return 'スター'
    case 'ForkEvent': return 'フォーク'
    case 'ReleaseEvent': return 'リリース'
    case 'PublicEvent': return '公開'
    default: return e.type.replace(/Event$/, '')
  }
}

const shortRepo = full => (full.startsWith(USER + '/') ? full.slice(USER.length + 1) : full)

const FAILED = new Set(['failure', 'timed_out', 'startup_failure'])

async function ciStatus() {
  const repos = (await gh(`/users/${USER}/repos?type=owner&sort=pushed&per_page=30`))
    .filter(r => !r.fork && !r.private && r.visibility !== 'private')
    .slice(0, 10)
  let withRuns = 0
  let failed = 0
  for (const r of repos) {
    const runs = await gh(
      `/repos/${r.full_name}/actions/runs?per_page=1&branch=${encodeURIComponent(r.default_branch)}`,
    )
    const latest = runs.workflow_runs?.[0]
    if (!latest) continue
    withRuns++
    if (FAILED.has(latest.conclusion)) failed++
  }
  if (withRuns === 0) return 'CI なし'
  // ✓ ✗ はグラスのフォントに無く空白になるため OK / NG で表示する
  return failed === 0 ? 'CI OK 全部成功' : `CI NG 失敗${failed}件`
}

async function recent() {
  const events = await gh(`/users/${USER}/events/public?per_page=30`)
  return events
    .filter(e => e.public !== false)
    .slice(0, 3)
    .map(e => `${shortRepo(e.repo.name)}: ${describe(e)}`)
    .join('\n')
}

const jstTime = new Intl.DateTimeFormat('ja-JP', {
  timeZone: 'Asia/Tokyo',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
}).format(new Date())

const [myPrs, reviewPrs, issues, ci, recentText] = await Promise.all([
  count(`is:pr is:open author:${USER} is:public`),
  count(`is:pr is:open review-requested:${USER} is:public`),
  count(`is:issue is:open user:${USER} is:public`),
  ciStatus(),
  recent(),
])

const widget = {
  header: clip(`GitHub ${USER}`),
  pr: clip(`PR ${myPrs}件（レビュー待ち${reviewPrs}）`),
  issue: clip(`Issue ${issues}件`),
  ci: clip(ci),
  updated: clip(`更新 ${jstTime}`),
  recent: clip(recentText || '最近の動きなし'),
}

mkdirSync(dirname(OUT), { recursive: true })
writeFileSync(OUT, JSON.stringify(widget, null, 2) + '\n', 'utf8')
console.log(JSON.stringify(widget, null, 2))
