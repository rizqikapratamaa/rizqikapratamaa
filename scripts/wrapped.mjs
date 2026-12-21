#!/usr/bin/env node
// "GitHub Wrapped" cards: dark, minimal, story-style.
// Usage: GITHUB_TOKEN=... node scripts/wrapped.mjs [outDir] [data.json]
// Passing data.json skips the API call (handy for local previews).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const LOGIN = 'rizqikapratamaa';
// Static profile copy. Every README section is drawn from this.
const ME = {
  short: 'Qika',
  name: 'Rizqika Mulia Pratama',
  role: 'Software & AI Engineer · Bandung, Indonesia',
  line: 'Computer Science, ITB ’26  ·  Engineer @ ITB  ·  CTO @ Ulinify',
  now: [
    ['Forward Deployed Engineer @ ITB', 'Admission & academic platform for ~10,000 users; Letter of Acceptance from ~15 min to one click'],
    ['Software Engineer @ SpedGrow, Singapore', 'BuddINg Life for ~1,000 users across ~50 schools; deploys cut from ~2 hours to ~8 minutes'],
    ['Co-founder & CTO @ Ulinify', 'Sustainability rewards app: React Native, Express/Bun, PostgreSQL; beta launched Dec 2026'],
    ['Previously', 'Data Engineer @ Oviatech · Backend Engineer @ Magna Partners · AI Lab Assistant @ ITB'],
  ],
  moments: [
    ['Class of 2026', 'B.Eng. Computer Science, Institut Teknologi Bandung'],
    ['IEEE ICAICTA 2026 paper', 'Process-supervised multi-agent RAG: 96% constraint satisfaction vs 70% baseline'],
    ['Anugerah Citra Ganesha 2025', 'ITB’s highest institutional honor'],
    ['1st of 227 teams · FindIT! 2025', 'Data Analyst Competition, Universitas Gadjah Mada'],
    ['GEMASTIK Finalist', 'Top 20 national, Data Mining Competition 2023 & 2024'],
  ],
  stack: [
    ['Languages', ['Go', 'TypeScript', 'Python', 'SQL', 'JavaScript', 'Dart']],
    ['Backend', ['Gin', 'Express', 'Bun', 'Hono', 'FastAPI', 'OpenAPI']],
    ['Frontend', ['Vue 3', 'React', 'React Native', 'Next.js', 'Flutter', 'Astro']],
    ['Data', ['PostgreSQL', 'Redis', 'Kafka', 'Airflow', 'Spark', 'Hive']],
    ['AI / ML', ['RAG', 'Multi-agent', 'PyTorch', 'Hugging Face', 'OpenAI', 'Gemini']],
    ['Infra', ['Docker', 'GitHub Actions', 'GitLab CI/CD', 'Cloud Build', 'Caddy', 'Linux']],
  ],
  // Mirrors the Download table in the curriculum-vitae repo.
  cv: [
    ['Full', 'Complete CV, generalist summary'],
    ['Software Engineer', 'Backend and full-stack delivery'],
    ['AI/ML Engineer', 'Applied ML, LLM/RAG research, MLOps'],
    ['Data Engineer', 'ETL, pipelines, data governance'],
    ['IT Consultant', 'Discovery, requirements, delivery'],
    ['Engineering Manager', 'Technical leadership'],
  ],
  outro: 'Let’s build reliable, intelligent systems together.',
  links: 'itsqika.com  ·  linkedin.com/in/qika  ·  rizqikamuliapratama@gmail.com',
};

const C = { bg: '#121212', white: '#FFFFFF', muted: '#A7A7A7', bar: '#3E3E3E', line: '#2A2A2A', chip: '#242424',
  green: '#1ED760', pink: '#F573A0', lilac: '#B49BFF', lime: '#CDF564' };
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

// Notebook bytes (outputs, images) dwarf real code, so they would bury every other language.
const HIDDEN_LANGS = new Set(['Jupyter Notebook']);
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
  for (const r of raw.repos) for (const [name, size] of r.langs) if (!HIDDEN_LANGS.has(name)) langMap[name] = (langMap[name] || 0) + size;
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
    days, activeDays: days.filter(([, c]) => c > 0).length,
  };
}

// ---------- drawing helpers ----------
const W = 840;
const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const fmt = (n) => n.toLocaleString('en-US');
const plural = (n, word) => `${fmt(n)} ${word}${n === 1 ? '' : 's'}`;
// Rough fit for heavy sans glyphs (~0.62em wide on average).
const fit = (text, max, width) => Math.min(max, Math.floor(width / (String(text).length * 0.62)));
// Weight lives in a class (w5/w7/w9); size, fill and spacing stay attributes.
const txt = (x, y, size, s, { w = 7, fill = C.white, attrs = '' } = {}) =>
  `<text x="${x}" y="${y}" font-size="${size}" class="w${w}" fill="${fill}" ${attrs}>${esc(s)}</text>`;
const label = (x, y, s, attrs = '') => txt(x, y, 13, s.toUpperCase(), { fill: C.muted, attrs: `letter-spacing="1.6" ${attrs}` });
const heading = (y, s, fill = C.white) => txt(38, y, 46, s, { w: 9, fill, attrs: 'letter-spacing="-1.2"' });

// Three bouncing bars, Spotify's "now playing" mark.
const eq = (x, y, fill) => [0, 1, 2].map((i) =>
  `<rect x="${x + i * 6}" y="${y - 12}" width="4" height="12" rx="1" fill="${fill}" class="eq" style="animation-delay:${-i * 0.35}s"/>`).join('');

// A record that slowly spins; the off-center notch makes the motion visible.
const vinyl = (cx, cy, r, accent) => `<g class="spin">
${Array.from({ length: 7 }, (_, i) => `<circle cx="${cx}" cy="${cy}" r="${r - i * 16}" fill="${i ? 'none' : '#181818'}" stroke="${C.line}" stroke-width="1.5"/>`).join('')}
<circle cx="${cx}" cy="${cy}" r="${r * 0.32}" fill="${accent}"/>
<circle cx="${cx}" cy="${cy - r * 0.2}" r="4" fill="${C.bg}" opacity=".5"/>
<circle cx="${cx}" cy="${cy}" r="6" fill="${C.bg}"/></g>`;

let TOTAL = 9; // story length, set from CARDS below
function frame(h, step, accent, body) {
  const gap = 5, segW = ((W - 64 - gap * (TOTAL - 1)) / TOTAL).toFixed(1);
  const bars = Array.from({ length: TOTAL }, (_, i) => {
    const x = (32 + i * (+segW + gap)).toFixed(1);
    const base = `<rect x="${x}" y="24" width="${segW}" height="3" rx="1.5" fill="${C.white}" opacity=".2"/>`;
    if (i > step) return base;
    return base + `<rect x="${x}" y="24" width="${segW}" height="3" rx="1.5" fill="${i === step ? accent : C.white}"${i === step ? ' class="prog"' : ''}/>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${h}" viewBox="0 0 ${W} ${h}" role="img">
<style>
text{font-family:${SANS}}
.w5{font-weight:500}.w7{font-weight:700}.w9{font-weight:900}
.prog{transform-box:fill-box;transform-origin:left center;animation:prog 2.4s ease-out both}
.fade{animation:fade .9s ease-out both}
.spin{transform-box:fill-box;transform-origin:center;animation:spin 14s linear infinite}
.eq{transform-box:fill-box;transform-origin:bottom;animation:eq 1.1s ease-in-out infinite alternate}
@keyframes prog{from{transform:scaleX(0)}}
@keyframes fade{from{opacity:0}}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes eq{from{transform:scaleY(.25)}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>
<clipPath id="page"><rect width="${W}" height="${h}" rx="18"/></clipPath>
<g clip-path="url(#page)"><rect width="${W}" height="${h}" fill="${C.bg}"/>
${body}
</g>
${bars}
</svg>`;
}

// ---------- cards ----------
function intro(s, step, a) {
  return frame(410, step, a, `
${vinyl(724, 236, 172, a)}
${label(40, 72, 'GitHub Wrapped')}
<g class="fade">
${txt(36, 196, 104, 'Hi, I’m', { w: 9, attrs: 'letter-spacing="-3"' })}
${txt(36, 298, 104, `${ME.short}.`, { w: 9, fill: a, attrs: 'letter-spacing="-3"' })}
${txt(40, 346, 17, `${ME.name} · ${ME.role}`, { w: 5, fill: C.muted })}
${txt(40, 374, 14, ME.line, { w: 7 })}
</g>`);
}

function rows(y0, gap, list, a, numbered = false) {
  return list.map(([title, detail], i) => {
    const y = y0 + i * gap, x = numbered ? 100 : 40;
    return (numbered ? txt(40, y + 14, 44, i + 1, { w: 9, fill: a, attrs: 'letter-spacing="-1"' }) : '') +
      txt(x, y, 22, title, { w: 9, attrs: 'letter-spacing="-.3"' }) + txt(x, y + 26, 15, detail, { w: 5, fill: C.muted });
  }).join('');
}

function now(s, step, a) {
  return frame(140 + ME.now.length * 72, step, a, `
${eq(40, 72, a)}${label(64, 72, 'Now playing')}
<g class="fade">${heading(128, 'What I’m up to')}
${rows(188, 72, ME.now, a)}</g>`);
}

function moments(s, step, a) {
  return frame(178 + ME.moments.length * 74, step, a, `
${label(40, 72, 'Top moments')}
<g class="fade">${heading(128, 'Highlights')}
${rows(194, 74, ME.moments, a, true)}</g>`);
}

function stack(s, step, a) {
  let y = 170;
  const groups = ME.stack.map(([genre, items]) => {
    let x = 196, out = label(40, y + 20, genre);
    items.forEach((it, i) => {
      const pw = Math.round(it.length * 7.8 + 28);
      if (x + pw > 800) { x = 196; y += 42; }
      out += `<rect x="${x}" y="${y}" width="${pw}" height="32" rx="16" fill="${i === 0 ? a : C.chip}"/>` +
        txt(x + pw / 2, y + 21, 14, it, { w: 7, fill: i === 0 ? C.bg : C.white, attrs: 'text-anchor="middle"' });
      x += pw + 10;
    });
    y += 58;
    return out;
  }).join('');
  return frame(y + 8, step, a, `
${label(40, 72, 'Top genres')}
<g class="fade">${heading(128, 'The stack on repeat')}
${groups}</g>`);
}

function hero(s, step, a) {
  return frame(400, step, a, `
${label(40, 72, `Your ${s.year} Wrapped`)}
<g class="fade">
${txt(30, 252, 184, s.year, { w: 9, fill: a, attrs: 'letter-spacing="-9"' })}
${txt(40, 316, 44, `${ME.short}’s year in code.`, { w: 9, attrs: 'letter-spacing="-1"' })}
${txt(40, 354, 17, 'Here’s how it went, commit by commit.', { w: 5, fill: C.muted })}
</g>`);
}

function stats(s, step, a) {
  const bx = 480, bw = 320, base = 226, slot = bw / 12, max = Math.max(1, ...s.months);
  const bars = s.months.map((v, i) => {
    const x = (bx + i * slot + slot * 0.2).toFixed(1), cw = (slot * 0.6).toFixed(1), cx = (bx + i * slot + slot / 2).toFixed(1);
    const m = txt(cx, base + 24, 11, MONTHS[i][0], { w: 5, fill: C.muted, attrs: 'text-anchor="middle"' });
    if (i >= s.elapsed) return `<rect x="${x}" y="${base - 3}" width="${cw}" height="3" rx="1.5" fill="${C.line}"/>` + m;
    const bh = Math.max(3, (v / max) * 112).toFixed(1);
    return `<rect x="${x}" y="${(base - bh).toFixed(1)}" width="${cw}" height="${bh}" rx="2" fill="${i === s.bestMonth && v > 0 ? a : C.bar}"/>` + m;
  }).join('');
  const cols = [
    ['Longest streak', plural(s.longest, 'day'), `current: ${plural(s.current, 'day')}`],
    ['Best month', MONTHS[s.bestMonth], plural(s.bestMonthCount, 'contribution')],
    ['Best day', DAYS[s.bestDay], `${fmt(s.bestDayCount)} on ${DAYS[s.bestDay]}s`],
    ['Stars', fmt(s.stars), `across ${s.repoCount} public repos`],
  ].map(([k, v, sub], i) => {
    const x = 40 + i * 190;
    return label(x, 334, k) + txt(x, 382, fit(v, 36, 150), v, { w: 9, attrs: 'letter-spacing="-.5"' }) + txt(x, 410, 13, sub, { w: 5, fill: C.muted });
  }).join('');
  return frame(450, step, a, `
${label(40, 72, `Your ${s.year} in numbers`)}
<g class="fade">
${txt(40, 112, 17, 'Contributions', { w: 5, fill: C.muted })}
${txt(36, 216, fit(fmt(s.total), 112, 420), fmt(s.total), { w: 9, attrs: 'letter-spacing="-4"' })}
${txt(40, 250, 15, `${plural(s.commits, 'commit')} · ${plural(s.prs, 'pull request')} · ${plural(s.issues, 'issue')}`, { w: 5, fill: C.muted })}
${bars}
<rect x="40" y="290" width="760" height="1" fill="${C.line}"/>
${cols}
</g>`);
}

function days(s, step, a) {
  const start = new Date(`${s.year}-01-01T00:00:00Z`), offset = start.getUTCDay(), pitch = 14, gx = 40, gy = 196;
  const counts = new Map(s.days);
  const nonzero = s.days.map(([, c]) => c).filter((c) => c > 0).sort((x, y) => x - y);
  const q = [0.25, 0.5, 0.75].map((p) => nonzero[Math.floor(p * (nonzero.length - 1))] || 0);
  const level = (c) => (c <= 0 ? 0 : 1 + q.filter((t) => c > t).length); // 1..4
  const shade = (l) => (l ? `fill="${a}" opacity="${[0, 0.3, 0.55, 0.8, 1][l]}"` : `fill="${C.chip}"`);
  let cells = '', months = '';
  for (let d = new Date(start), i = 0; d.getUTCFullYear() === s.year; d = new Date(+d + 864e5), i++) {
    const iso = d.toISOString().slice(0, 10), col = Math.floor((i + offset) / 7);
    const x = gx + col * pitch, y = gy + d.getUTCDay() * pitch;
    cells += `<rect x="${x}" y="${y}" width="11" height="11" rx="2.5" ${counts.has(iso) ? shade(level(counts.get(iso))) : `fill="${C.chip}" opacity=".4"`}/>`;
    if (d.getUTCDate() === 1) months += txt(x, gy - 10, 11, MONTHS[d.getUTCMonth()].slice(0, 3), { w: 5, fill: C.muted });
  }
  const legend = [0, 1, 2, 3, 4].map((l, i) => `<rect x="${708 + i * 15}" y="${gy + 112}" width="11" height="11" rx="2.5" ${shade(l)}/>`).join('');
  return frame(352, step, a, `
${label(40, 72, `Every day of ${s.year}`)}
<g class="fade">
${heading(128, `${plural(s.activeDays, 'day')} in the zone`)}
${txt(40, 156, 15, `Shipped something on ${Math.round((s.activeDays / Math.max(1, s.days.length)) * 100)}% of the days so far.`, { w: 5, fill: C.muted })}
${months}${cells}
${txt(698, gy + 122, 11, 'Less', { w: 5, fill: C.muted, attrs: 'text-anchor="end"' })}${legend}${txt(784, gy + 122, 11, 'More', { w: 5, fill: C.muted })}
</g>`);
}

function langs(s, step, a) {
  const list = s.langs.length ? s.langs : [{ name: '—', pct: 0 }];
  const top = Math.max(1, list[0].pct);
  const rowsSvg = list.map((l, i) => {
    const y = 196 + i * 58, hot = i === 0;
    return txt(40, y, 26, i + 1, { w: 7, fill: C.muted }) +
      txt(84, y, 30, l.name, { w: 9, fill: hot ? a : C.white, attrs: 'letter-spacing="-.5"' }) +
      txt(800, y, 18, `${Math.round(l.pct)}%`, { w: 5, fill: C.muted, attrs: 'text-anchor="end"' }) +
      `<rect x="84" y="${y + 14}" width="716" height="3" rx="1.5" fill="${C.line}"/>` +
      `<rect x="84" y="${y + 14}" width="${((716 * l.pct) / top).toFixed(1)}" height="3" rx="1.5" fill="${hot ? a : C.bar}" class="prog"/>`;
  }).join('');
  return frame(196 + list.length * 58 + 4, step, a, `
${eq(40, 72, a)}${label(64, 72, 'On repeat')}
<g class="fade">${heading(128, 'Top languages')}
${rowsSvg}</g>`);
}

function resume(s, step, a) {
  const list = ME.cv.map(([title, framing], i) => {
    const y = 196 + i * 48;
    return txt(40, y, 18, i + 1, { w: 7, fill: C.muted }) + txt(84, y, 21, title, { w: 9, attrs: 'letter-spacing="-.3"' }) +
      txt(360, y, 15, framing, { w: 5, fill: C.muted }) + txt(800, y, 13, 'PDF ↗', { w: 7, fill: a, attrs: 'text-anchor="end" letter-spacing="1"' }) +
      `<rect x="40" y="${y + 18}" width="760" height="1" fill="${C.line}"/>`;
  }).join('');
  return frame(204 + ME.cv.length * 48, step, a, `
${label(40, 72, 'Bonus tracks')}
<g class="fade">${heading(128, 'The full résumé')}
${txt(40, 156, 15, 'Six cuts of one CV, each tuned for a role. Click to open.', { w: 5, fill: C.muted })}
${list}</g>`);
}

function outro(s, step, a) {
  return frame(410, step, a, `
${vinyl(724, 236, 172, a)}
${label(40, 72, 'See you next year')}
<g class="fade">
${txt(36, 196, 104, 'That’s a', { w: 9, attrs: 'letter-spacing="-3"' })}
${txt(36, 298, 104, 'wrap.', { w: 9, fill: a, attrs: 'letter-spacing="-3"' })}
${txt(40, 346, 17, ME.outro, { w: 5, fill: C.muted })}
${txt(40, 374, 14, ME.links, { w: 7 })}
</g>`);
}

// Story order = README order. [file name, renderer, accent]
export const CARDS = [
  ['intro', intro, C.green], ['now', now, C.lilac], ['highlights', moments, C.pink], ['stack', stack, C.lime],
  ['hero', hero, C.green], ['stats', stats, C.green], ['days', days, C.green], ['langs', langs, C.lilac], ['cv', resume, C.pink], ['outro', outro, C.green],
];
TOTAL = CARDS.length;
export const render = (s) => CARDS.map(([name, draw, accent], i) => [name, draw(s, i, accent)]);

async function main() {
  const [outDir = 'dist', dataFile] = process.argv.slice(2);
  const today = new Date().toISOString().slice(0, 10);
  const raw = dataFile ? JSON.parse(readFileSync(dataFile, 'utf8')) : await fetchRaw(LOGIN, +today.slice(0, 4), process.env.GITHUB_TOKEN);
  const s = summarize(raw, today);
  mkdirSync(outDir, { recursive: true });
  for (const [name, svg] of render(s)) writeFileSync(`${outDir}/wrapped-${name}.svg`, svg);
  console.log(`wrapped: ${s.total} contributions, ${s.longest}-day streak -> ${CARDS.length} cards in ${outDir}/`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main().catch((e) => { console.error(e.message); process.exit(1); });
