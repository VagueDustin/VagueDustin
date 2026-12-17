// Redraws the live parts of my profile README. `node scripts/profile.mjs` updates the files,
// `node scripts/profile.mjs reply` answers the strikes it just resolved. Needs gh and GH_TOKEN.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { randomInt } from 'node:crypto';

const ME = 'VagueDustin';
const HP = 20;
const PENDING = `${process.env.RUNNER_TEMP ?? '.'}/strikes.json`;
const INSTALLER = /\.(exe|msi|dmg|deb|rpm|appimage|snap|wotmod|zip|kwinscript|streamdeckplugin)$/i;
const C = {
  base: '#070B1A', raised: '#101736', line: '#22325C', gold: '#D4AF37', light: '#F2C94C',
  pale: '#FFE9A8', ink: '#E6EAF2', muted: '#94A0BB', hurt: '#E8617A',
};

const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 5e7 });
const num = (n) => n.toLocaleString('en-US');

// --- The game: a D6 against a D4, and the difference is the damage. ---

export function strike(state, user, roll = (sides) => randomInt(1, sides + 1)) {
  const d6 = roll(6);
  const d4 = roll(4);
  const damage = Math.abs(d6 - d4);
  const hp = Math.max(0, state.hp - damage);
  const entry = { user, d6, d4, damage, foe: state.foe, fell: hp === 0 };
  return {
    hp: hp || HP,
    foe: state.foe + (hp ? 0 : 1),
    strikes: state.strikes + 1,
    last: state.last,
    log: [entry, ...state.log].slice(0, 5),
  };
}

export const outcome = (e) =>
  e.fell ? `${e.damage} damage. Stranger ${e.foe} falls` : e.damage ? `${e.damage} damage` : 'Miss';

export function section(text, name, body) {
  const [open, close] = [`<!-- ${name}:start -->`, `<!-- ${name}:end -->`];
  const [a, b] = [text.indexOf(open), text.indexOf(close)];
  if (a < 0 || b < a) throw new Error(`README is missing the ${name} markers`);
  return `${text.slice(0, a + open.length)}\n${body}\n${text.slice(b)}`;
}

// --- Drawing ---

function panel(height, label, css, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 ${height}" role="img" aria-label="${label}">
<style>${readFileSync('scripts/fonts.css', 'utf8')}
.c{font-family:Cinzel,Georgia,serif;letter-spacing:3px}.i{font-family:Inter,'Segoe UI',sans-serif}${css}
@media(prefers-reduced-motion:reduce){*{animation:none!important}}</style>
<defs><radialGradient id="w" cx="15%" cy="-10%" r="90%"><stop stop-color="#2A4F96" stop-opacity=".45"/><stop offset="1" stop-color="#2A4F96" stop-opacity="0"/></radialGradient></defs>
<rect x="1" y="1" width="1278" height="${height - 2}" rx="18" fill="${C.base}"/>
<rect x="1" y="1" width="1278" height="${height - 2}" rx="18" fill="url(#w)" stroke="${C.gold}" stroke-opacity=".35"/>
${body}
</svg>\n`;
}

function statsSvg(stats) {
  const w = 1280 / stats.length;
  const label = stats.map(([n, l]) => `${num(n)} ${l}`).join(', ');
  return panel(170, label, '.s{animation:r .9s ease-out both}@keyframes r{from{opacity:0;transform:translateY(14px)}}',
    stats.map(([n, l], i) => `<g class="s" style="animation-delay:${i * 0.15}s" text-anchor="middle">
<text class="i" x="${w * (i + 0.5)}" y="88" font-size="50" fill="${C.ink}">${num(n)}</text>
<text class="i" x="${w * (i + 0.5)}" y="126" font-size="20" fill="${C.muted}">${l}</text></g>
${i ? `<path d="M${w * i} 45v80" stroke="${C.line}"/>` : ''}`).join(''));
}

function skySvg({ totalContributions, weeks }) {
  const top = Math.max(1, ...weeks.flatMap((w) => w.contributionDays.map((d) => d.contributionCount)));
  const step = 1180 / (weeks.length - 1);
  const stars = [];
  const thread = [];
  weeks.forEach((week, x) => {
    const points = week.contributionDays.map((d) => {
      // A fixed wobble per date, so the same day always sits in the same place.
      const wobble = [...d.date].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
      return {
        n: d.contributionCount,
        x: 50 + x * step + (wobble % 9) - 4,
        y: 84 + d.weekday * 29 + ((wobble >> 4) % 13) - 6,
        delay: (wobble % 50) / 10,
      };
    });
    for (const p of points) {
      const heat = Math.sqrt(p.n / top);
      const at = `cx="${p.x.toFixed(1)}" cy="${p.y}"`;
      if (!p.n) stars.push(`<circle ${at} r="1.3" fill="${C.muted}" opacity=".35"/>`);
      else {
        if (heat > 0.35) stars.push(`<circle ${at} r="${(6 + heat * 14).toFixed(1)}" fill="${C.light}" opacity=".13"/>`);
        stars.push(`<circle ${at} r="${(2 + heat * 5).toFixed(1)}" fill="${heat > 0.5 ? C.pale : C.gold}"${heat > 0.35 ? ` class="t" style="animation-delay:-${p.delay}s"` : ''}/>`);
      }
    }
    const best = points.reduce((a, b) => (b.n > a.n ? b : a));
    if (best.n) thread.push(`${best.x.toFixed(1)} ${best.y}`);
  });
  return panel(320, `My last year on GitHub drawn as a night sky: ${num(totalContributions)} contributions, one star per day`,
    '.t{animation:t 4s ease-in-out infinite}@keyframes t{50%{opacity:.45}}',
    `${thread.length > 1 ? `<polyline points="${thread.join(' ')}" fill="none" stroke="${C.gold}" stroke-opacity=".5" stroke-width="1.2"/>` : ''}
${stars.join('')}
<text class="c" x="40" y="46" font-size="22" fill="${C.light}">The year in stars</text>
<text class="i" x="1240" y="46" font-size="18" fill="${C.muted}" text-anchor="end">${num(totalContributions)} contributions</text>`);
}

const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]] };
PIPS[5] = [...PIPS[4], [0, 0]];
PIPS[6] = [...PIPS[4], [-1, 0], [1, 0]];

export function duelSvg(state) {
  const last = state.log[0];
  // After a kill the new stranger is at full health, so the bar always shows who is standing now.
  const bar = (560 * state.hp) / HP;
  const d6 = last?.d6 ?? 6;
  const d4 = last?.d4 ?? 4;
  return panel(230, `Stranger ${state.foe} has ${state.hp} of ${HP} health left. ${last ? `Last strike, by ${last.user}: ${outcome(last)}` : 'Nobody has struck yet'}`,
    '.d{transform-box:fill-box;transform-origin:center;animation:d .9s cubic-bezier(.2,.8,.3,1) both}.e{animation-delay:.15s}@keyframes d{from{opacity:0;transform:translateY(-70px) rotate(-200deg)}}',
    `<text class="c" x="50" y="66" font-size="30" fill="${C.light}">The Stranger</text>
<text class="i" x="610" y="66" font-size="22" fill="${C.ink}" text-anchor="end">${state.hp} / ${HP} HP</text>
<rect x="50" y="88" width="560" height="20" rx="10" fill="${C.raised}" stroke="${C.line}"/>
<rect x="50" y="88" width="${bar}" height="20" rx="10" fill="${C.hurt}"/>
<text class="i" x="50" y="148" font-size="19" fill="${C.muted}">Stranger ${state.foe} · ${num(state.strikes)} ${state.strikes === 1 ? 'strike' : 'strikes'} so far</text>
<text class="i" x="50" y="184" font-size="19" fill="${C.ink}">${last ? `${last.user}: ${outcome(last)}` : 'Nobody has struck yet. Go first.'}</text>
<g class="d"><rect x="780" y="55" width="120" height="120" rx="20" fill="${C.raised}" stroke="${C.gold}" stroke-width="2"/>
${PIPS[d6].map(([x, y]) => `<circle cx="${840 + x * 32}" cy="${115 + y * 32}" r="10" fill="${C.pale}"/>`).join('')}</g>
<text class="i" x="970" y="125" font-size="26" fill="${C.muted}" text-anchor="middle">vs</text>
<g class="d e"><path d="M1100 45l76 130h-152z" fill="${C.raised}" stroke="${C.gold}" stroke-width="2" stroke-linejoin="round"/>
<text class="i" x="1100" y="152" font-size="48" fill="${C.pale}" text-anchor="middle">${d4}</text></g>
<text class="i" x="840" y="206" font-size="17" fill="${C.muted}" text-anchor="middle">D6</text>
<text class="i" x="1100" y="206" font-size="17" fill="${C.muted}" text-anchor="middle">D4</text>`);
}

// --- Live data ---

// The Actions token only searches this repo, so ask without one. Anonymous searches can be
// rate limited, in which case the last known count stands.
async function mergedElsewhere() {
  const file = 'data/merged.json';
  const res = await fetch(`https://api.github.com/search/issues?per_page=1&q=${encodeURIComponent(`author:${ME} is:pr is:merged -user:${ME}`)}`).catch(() => null);
  if (res?.ok) writeFileSync(file, `${(await res.json()).total_count}\n`);
  else console.warn(`Kept the old merged count: ${res?.status ?? 'no answer'}`);
  return JSON.parse(readFileSync(file, 'utf8'));
}

async function fetchLive() {
  const query = `{
    user(login: "${ME}") {
      contributionsCollection { contributionCalendar { totalContributions weeks { contributionDays { date weekday contributionCount } } } }
      repositories(first: 50, privacy: PUBLIC, ownerAffiliations: OWNER, isFork: false) { nodes {
        name url isArchived stargazerCount
        releases(first: 50, orderBy: {field: CREATED_AT, direction: DESC}) { nodes {
          tagName url publishedAt isDraft isPrerelease releaseAssets(first: 30) { nodes { name downloadCount } }
        } }
      } }
    }
  }`;
  const { user } = JSON.parse(gh('api', 'graphql', '-f', `query=${query}`)).data;
  const repos = user.repositories.nodes.filter((r) => r.name !== ME);
  const releases = repos.flatMap((r) => r.releases.nodes.filter((v) => !v.isDraft).map((v) => ({ ...v, repo: r })));
  // Update checks fetch latest.yml and friends, so only count files a person would install.
  const downloads = releases.flatMap((v) => v.releaseAssets.nodes).filter((a) => INSTALLER.test(a.name)).reduce((n, a) => n + a.downloadCount, 0);
  const newest = new Map();
  for (const v of releases.filter((r) => !r.isPrerelease).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)))
    if (!newest.has(v.repo.name)) newest.set(v.repo.name, v);
  return {
    sky: user.contributionsCollection.contributionCalendar,
    newest: [...newest.values()].slice(0, 6),
    stats: [
      [repos.filter((r) => !r.isArchived).length, 'public projects'],
      [releases.length, 'releases'],
      [downloads, 'installer downloads'],
      [await mergedElsewhere(), 'PRs merged elsewhere'],
    ],
  };
}

async function update() {
  const { sky, newest, stats } = await fetchLive();
  let state = JSON.parse(readFileSync('data/duel.json', 'utf8'));

  // Take every waiting strike, not just the one that woke us: GitHub drops queued runs when several pile up.
  const waiting = JSON.parse(gh('api', `repos/${ME}/${ME}/issues?state=open&sort=created&direction=asc&per_page=100`))
    .filter((i) => !i.pull_request && i.title.trim().toLowerCase() === 'strike' && i.number > state.last);
  const replies = waiting.map((i) => {
    state = { ...strike(state, i.user.login), last: i.number };
    return { number: i.number, ...state.log[0], hp: state.hp };
  });

  writeFileSync('data/duel.json', `${JSON.stringify(state, null, 2)}\n`);
  writeFileSync(PENDING, JSON.stringify(replies));
  writeFileSync('assets/stats.svg', statsSvg(stats));
  writeFileSync('assets/sky.svg', skySvg(sky));
  writeFileSync('assets/duel.svg', duelSvg(state));

  let readme = readFileSync('README.md', 'utf8');
  readme = section(readme, 'releases', ['| Project | Version | Released |', '| :-- | :-- | :-- |',
    ...newest.map((v) => `| [${v.repo.name}](${v.repo.url}) | [${v.tagName}](${v.url}) | ${v.publishedAt.slice(0, 10)} |`)].join('\n'));
  readme = section(readme, 'duel', state.log.length
    ? ['| Who | D6 | D4 | Result |', '| :-- | :-: | :-: | :-- |',
      ...state.log.map((e) => `| [${e.user}](https://github.com/${encodeURIComponent(e.user)}) | ${e.d6} | ${e.d4} | ${outcome(e)} |`)].join('\n')
    : '_No strikes yet. The first one is yours._');
  writeFileSync('README.md', readme);
}

function reply() {
  for (const r of JSON.parse(readFileSync(PENDING, 'utf8'))) {
    const next = r.fell ? 'You landed the final blow. Another Stranger has already taken the seat.' : `The Stranger has ${r.hp} of ${HP} HP left.`;
    gh('issue', 'close', String(r.number), '--repo', `${ME}/${ME}`, '--comment',
      `You rolled **${r.d6}** on the D6 against **${r.d4}** on the D4: **${outcome(r)}**. ${next}\n\n[Back to my profile](https://github.com/${ME})`);
  }
}

if (process.argv[1]?.endsWith('profile.mjs')) process.argv[2] === 'reply' ? reply() : await update();
