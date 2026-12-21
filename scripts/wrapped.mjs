#!/usr/bin/env node
// "GitHub Wrapped" cards: dark, minimal, story-style.
// Usage: GITHUB_TOKEN=... node scripts/wrapped.mjs [outDir] [data.json]
// Passing data.json skips the API call (handy for local previews).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const LOGIN = 'rizqikapratamaa';
const DISPLAY = 'Qika';
const TAGLINE = 'Software & AI/ML Engineer · Bandung, Indonesia';

const C = { bg: '#121212', white: '#FFFFFF', muted: '#A7A7A7', bar: '#3E3E3E', line: '#282828', green: '#1ED760' };
const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI','Helvetica Neue',Helvetica,Arial,sans-serif";
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const QUERY = `query($login:String!,$from:DateTime!,$to:DateTime!){user(login:$login){
  contributionsCollection(from:$from,to:$to){
    totalCommitContributions totalPullRequestContributions totalIssueContributions
    contributionCalendar{weeks{contributionDays{date contributionCount}}}}
  repositories(first:100,ownerAffiliations:OWNER,isFork:false,privacy:PUBLIC,orderBy:{field:STARGAZERS,direction:DESC}){
    totalCount nodes{stargazerCount languages(first:10,orderBy:{field:SIZE,direction:DESC}){edges{size node{name}}}}}}}`;

async function fetchRaw(login, year, token) {
  if (!token) throw new Error('GITHUB_TOKEN is not set');
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'wrapped-cards' },
    body: JSON.stringify({ query: QUERY, variables: { login, from: `${year}-01-01T00:00:00Z`, to: new Date().toISOString() } }),
  });
  const json = await res.json();
  if (!res.ok || json.errors) throw new Error(`GitHub API: ${JSON.stringify(json.errors || json)}`);
  const { contributionsCollection: cc, repositories: repos } = json.data.user;
  return {
    year,
    days: cc.contributionCalendar.weeks.flatMap((w) => w.contributionDays).map((d) => [d.date, d.contributionCount]),
    commits: cc.totalCommitContributions,
    prs: cc.totalPullRequestContributions,
    issues: cc.totalIssueContributions,
    repoCount: repos.totalCount,
    // shortcut: only the 100 most-starred repos count toward stars/languages; page through if you pass 100 repos.
    repos: repos.nodes.map((r) => ({ stars: r.stargazerCount, langs: r.languages.edges.map((e) => [e.node.name, e.size]) })),
  };
}

const argmax = (a) => a.indexOf(Math.max(...a));

export function summarize(raw, today) {
  const days = raw.days.filter(([d]) => d.startsWith(`${raw.year}-`) && d <= today).sort(([a], [b]) => a.localeCompare(b));
  const months = Array(12).fill(0);
  const weekdays = Array(7).fill(0);
  let run = 0, longest = 0;
  for (const [d, c] of days) {
    months[+d.slice(5, 7) - 1] += c;
    weekdays[new Date(`${d}T00:00:00Z`).getUTCDay()] += c;
    run = c > 0 ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  // A streak is still alive if today simply has no contributions yet.
  let i = days.length - 1, current = 0;
  if (i >= 0 && days[i][0] === today && days[i][1] === 0) i--;
  while (i >= 0 && days[i][1] > 0) { current++; i--; }

  const langMap = {};
  for (const r of raw.repos) for (const [name, size] of r.langs) langMap[name] = (langMap[name] || 0) + size;
  const langBytes = Object.values(langMap).reduce((a, b) => a + b, 0) || 1;
  const langs = Object.entries(langMap).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, size]) => ({ name, pct: (size / langBytes) * 100 }));

  const bestMonth = argmax(months), bestDay = argmax(weekdays);
  return {
    year: raw.year,
    total: months.reduce((a, b) => a + b, 0),
    commits: raw.commits, prs: raw.prs, issues: raw.issues,
    months, elapsed: today.startsWith(`${raw.year}-`) ? +today.slice(5, 7) : 12,
    longest, current,
    bestMonth, bestMonthCount: months[bestMonth],
    bestDay, bestDayCount: weekdays[bestDay],
    stars: raw.repos.reduce((a, r) => a + r.stars, 0), repoCount: raw.repoCount,
    langs,
  };
}

// ---------- drawing helpers ----------
const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const fmt = (n) => n.toLocaleString('en-US');
// Rough fit for heavy sans glyphs (~0.62em wide on average).
const fit = (text, max, width) => Math.min(max, Math.floor(width / (String(text).length * 0.62)));
// Weight lives in a class (w5/w7/w9); size, fill and spacing stay attributes.
const txt = (x, y, size, s, { w = 7, fill = C.white, attrs = '' } = {}) =>
  `<text x="${x}" y="${y}" font-size="${size}" class="w${w}" fill="${fill}" ${attrs}>${esc(s)}</text>`;
const label = (x, y, s, attrs = '') => txt(x, y, 13, s.toUpperCase(), { fill: C.muted, attrs: `letter-spacing="1.6" ${attrs}` });

function frame(w, h, step, body) {
  const segs = 4, gap = 6, segW = ((w - 64 - gap * (segs - 1)) / segs).toFixed(1);
  const bars = Array.from({ length: segs }, (_, i) => {
    const x = (32 + i * (+segW + gap)).toFixed(1);
    const base = `<rect x="${x}" y="24" width="${segW}" height="3" rx="1.5" fill="${C.white}" opacity=".22"/>`;
    if (i > step) return base;
    return base + `<rect x="${x}" y="24" width="${segW}" height="3" rx="1.5" fill="${C.white}"${i === step ? ' class="prog"' : ''}/>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img">
<style>
text{font-family:${SANS}}
.w5{font-weight:500}.w7{font-weight:700}.w9{font-weight:900}
.prog{transform-box:fill-box;transform-origin:left center;animation:prog 2.4s ease-out both}
.fade{animation:fade .9s ease-out both}
@keyframes prog{from{transform:scaleX(0)}}
@keyframes fade{from{opacity:0}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>
<rect width="${w}" height="${h}" rx="18" fill="${C.bg}"/>
${bars}
${body}
</svg>`;
}

// ---------- cards ----------
export function hero(s) {
  return frame(840, 400, 0, `
${label(40, 72, 'GitHub Wrapped')}
${txt(800, 72, 13, `@${LOGIN}`, { fill: C.muted, attrs: 'text-anchor="end"' })}
<g class="fade">
${txt(32, 250, 176, s.year, { w: 9, fill: C.green, attrs: 'letter-spacing="-8"' })}
${txt(40, 314, 44, `${DISPLAY}’s year in code.`, { w: 9, attrs: 'letter-spacing="-1"' })}
${txt(40, 352, 17, TAGLINE, { w: 5, fill: C.muted })}
</g>`);
}

export function stats(s) {
  const bx = 480, bw = 320, base = 226, slot = bw / 12, max = Math.max(1, ...s.months);
  const bars = s.months.map((v, i) => {
    const x = (bx + i * slot + slot * 0.2).toFixed(1), cw = (slot * 0.6).toFixed(1), cx = (bx + i * slot + slot / 2).toFixed(1);
    const m = txt(cx, base + 24, 11, MONTHS[i][0], { w: 5, fill: C.muted, attrs: 'text-anchor="middle"' });
    if (i >= s.elapsed) return `<rect x="${x}" y="${base - 3}" width="${cw}" height="3" rx="1.5" fill="${C.line}"/>` + m;
    const bh = Math.max(3, (v / max) * 112).toFixed(1);
    const fill = i === s.bestMonth && v > 0 ? C.green : C.bar;
    return `<rect x="${x}" y="${(base - bh).toFixed(1)}" width="${cw}" height="${bh}" rx="2" fill="${fill}"/>` + m;
  }).join('');
  const cols = [
    ['Longest streak', `${s.longest} day${s.longest === 1 ? '' : 's'}`, `current: ${s.current} day${s.current === 1 ? '' : 's'}`],
    ['Best month', MONTHS[s.bestMonth], `${fmt(s.bestMonthCount)} contributions`],
    ['Best day', DAYS[s.bestDay], `${fmt(s.bestDayCount)} on ${DAYS[s.bestDay]}s`],
    ['Stars', fmt(s.stars), `across ${s.repoCount} public repos`],
  ].map(([k, v, sub], i) => {
    const x = 40 + i * 190;
    return label(x, 334, k) + txt(x, 382, fit(v, 36, 150), v, { w: 9, attrs: 'letter-spacing="-.5"' }) + txt(x, 410, 13, sub, { w: 5, fill: C.muted });
  }).join('');
  return frame(840, 450, 1, `
${label(40, 72, `Your ${s.year} in numbers`)}
<g class="fade">
${txt(40, 112, 17, 'Contributions', { w: 5, fill: C.muted })}
${txt(36, 216, fit(fmt(s.total), 112, 420), fmt(s.total), { w: 9, attrs: 'letter-spacing="-4"' })}
${txt(40, 250, 15, `${fmt(s.commits)} commits · ${fmt(s.prs)} pull requests · ${fmt(s.issues)} issues`, { w: 5, fill: C.muted })}
${bars}
<rect x="40" y="290" width="760" height="1" fill="${C.line}"/>
${cols}
</g>`);
}

export function langs(s) {
  const rows = s.langs.length ? s.langs : [{ name: '—', pct: 0 }];
  const top = Math.max(1, rows[0].pct);
  const list = rows.map((l, i) => {
    const y = 132 + i * 58, hot = i === 0;
    return txt(40, y, 26, i + 1, { w: 7, fill: C.muted }) +
      txt(84, y, 30, l.name, { w: 9, fill: hot ? C.green : C.white, attrs: 'letter-spacing="-.5"' }) +
      txt(800, y, 18, `${Math.round(l.pct)}%`, { w: 5, fill: C.muted, attrs: 'text-anchor="end"' }) +
      `<rect x="84" y="${y + 14}" width="716" height="3" rx="1.5" fill="${C.line}"/>` +
      `<rect x="84" y="${y + 14}" width="${((716 * l.pct) / top).toFixed(1)}" height="3" rx="1.5" fill="${hot ? C.green : C.bar}" class="prog"/>`;
  }).join('');
  return frame(840, 132 + rows.length * 58 + 4, 2, `
${label(40, 72, 'Top languages')}
<g class="fade">${list}</g>`);
}

async function main() {
  const [outDir = 'dist', dataFile] = process.argv.slice(2);
  const today = new Date().toISOString().slice(0, 10);
  const raw = dataFile ? JSON.parse(readFileSync(dataFile, 'utf8')) : await fetchRaw(LOGIN, +today.slice(0, 4), process.env.GITHUB_TOKEN);
  const s = summarize(raw, today);
  mkdirSync(outDir, { recursive: true });
  for (const [name, render] of [['hero', hero], ['stats', stats], ['langs', langs]]) writeFileSync(`${outDir}/wrapped-${name}.svg`, render(s));
  console.log(`wrapped: ${s.total} contributions, ${s.longest}-day streak -> ${outDir}/wrapped-*.svg`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main().catch((e) => { console.error(e.message); process.exit(1); });
