import assert from 'node:assert/strict';
import { test } from 'node:test';
import { render, summarize } from './wrapped.mjs';

const raw = {
  year: 2026,
  days: [
    ['2025-12-31', 9], // previous year: ignored
    ['2026-01-01', 1], ['2026-01-02', 2], ['2026-01-03', 3], ['2026-01-04', 0], // Thu..Sun
    ['2026-02-01', 5], ['2026-02-02', 1], ['2026-02-03', 0], ['2026-02-04', 0],
    ['2026-02-05', 4], ['2026-02-06', 0], // today, nothing yet
    ['2026-02-07', 7], // future: ignored
  ],
  commits: 10, prs: 2, issues: 1, repoCount: 3,
  repos: [{ stars: 4, langs: [['Python', 300], ['Go', 100], ['Jupyter Notebook', 9000]] }, { stars: 1, langs: [['Python', 100]] }],
};

test('summarize computes streaks, peaks and languages', () => {
  const s = summarize(raw, '2026-02-06');
  assert.equal(s.total, 16);
  assert.equal(s.longest, 3);
  assert.equal(s.current, 1); // today empty, yesterday counts
  assert.equal(s.bestMonth, 1); // Jan=6, Feb=10
  assert.equal(s.bestDay, 0); // Sundays: Jan 4 (0) + Feb 1 (5)
});

test('summarize picks the right best month and day', () => {
  const s = summarize(raw, '2026-02-06');
  assert.deepEqual(s.months.slice(0, 3), [6, 10, 0]);
  assert.equal(s.elapsed, 2);
  assert.equal(s.stars, 5);
  assert.deepEqual(s.langs.map((l) => [l.name, Math.round(l.pct)]), [['Python', 80], ['Go', 20]]);
});

test('every card renders well-formed, escaped SVG', () => {
  const s = summarize({ ...raw, repos: [{ stars: 0, langs: [['C<&>', 1]] }] }, '2026-02-06');
  assert.equal(s.activeDays, 6);
  const cards = render(s);
  assert.equal(cards.length, 10);
  for (const [name, svg] of cards) {
    assert.ok(svg.startsWith('<svg') && svg.trimEnd().endsWith('</svg>'), name);
    assert.ok(!/<[a-z]+\b[^>]*\s([a-z-]+)="[^"]*"[^>]*\s\1="/.test(svg), `${name}: duplicate attribute`);
  }
  assert.ok(new Map(cards).get('langs').includes('C&lt;&amp;&gt;'));
});
