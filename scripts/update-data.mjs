// データの自動更新（GitHub Actions で週1回動く。手元でも `npm run update` で動く）。
// 1. Smogon の最新の使用率を取ってくる（新しいレギュレーションも自動で見つける）
// 2. 計算ライブラリ（@smogon/calc）に増えたポケモン・技・持ち物・特性の日本語名を PokeAPI から足す
// 3. 変わったファイルと内容を data-update-summary.md に書く（ワークフローがコミットに使う）
import { readFileSync, writeFileSync } from 'node:fs';
import calc from '@smogon/calc';

const { Generations } = calc;
const DATA = new URL('../src/data/', import.meta.url);
const readJson = (f) => JSON.parse(readFileSync(new URL(f, DATA), 'utf8'));
const writeJson = (f, v) => writeFileSync(new URL(f, DATA), JSON.stringify(v));
const toID = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = [];

async function get(url, type = 'json') {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'pokedame-calc-data-updater' } });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error(r.status + ' ' + url);
      return type === 'json' ? await r.json() : await r.text();
    } catch (e) {
      if (i === 2) throw e;
      await sleep(2000 * (i + 1));
    }
  }
}

const GENS = { champions: Generations.get(0), sv: Generations.get(9) };
// 使用率ファイルの探し方（最新レギュレーションを名前順で選ぶ。bo3 などの派生は除く）
const PATTERN = { champions: /^gen9championsvgc\d{4}reg[a-z]+$/, sv: /^gen9vgc\d{4}reg[a-z]+$/ };
const CUTOFF = '1500';

// ---------- 1. 使用率 ----------
const usage = readJson('usage.json');
const index = await get('https://www.smogon.com/stats/', 'text');
const months = [...index.matchAll(/href="(\d{4}-\d{2})\/"/g)].map((m) => m[1]).sort();
const month = months.at(-1);
const listing = await get(`https://www.smogon.com/stats/${month}/chaos/`, 'text');
const metas = [...new Set([...listing.matchAll(/href="([a-z0-9]+)-\d+\.json"/g)].map((m) => m[1]))];

function convert(chaos, gen) {
  const nameOf = (kind) => {
    const map = {};
    for (const x of gen[kind]) map[toID(x.name)] = x.name;
    return map;
  };
  const maps = { abilities: nameOf('abilities'), items: nameOf('items'), moves: nameOf('moves') };
  const pick = (obj, map, n) =>
    Object.entries(obj ?? {}).sort((a, b) => b[1] - a[1]).slice(0, n)
      .map(([id]) => (map ? map[id] ?? null : id)).filter(Boolean);
  const out = {};
  const species = Object.entries(chaos.data).sort((a, b) => b[1].usage - a[1].usage).slice(0, 120);
  for (const [name, s] of species) {
    const sp = gen.species.get(toID(name));
    if (!sp) continue;
    out[sp.name] = {
      u: Math.round(s.usage * 1000) / 1000,
      abilities: pick(s.Abilities, maps.abilities, 3),
      items: pick(s.Items, maps.items, 6),
      moves: pick(s.Moves, maps.moves, 10),
      spreads: pick(s.Spreads, null, 3),
      tera: pick(s['Tera Types'], null, 3).filter((t) => t !== 'nothing').map((t) => t[0].toUpperCase() + t.slice(1)),
    };
  }
  return out;
}

for (const f of ['champions', 'sv']) {
  const meta = metas.filter((m) => PATTERN[f].test(m)).sort().at(-1);
  if (!meta) { log.push(`- ${f}: ${month} に使用率ファイルなし（前のまま）`); continue; }
  const cur = usage[f];
  if (cur.format === meta && cur.month >= month) { log.push(`- ${f}: 使用率は最新（${meta} ${cur.month}）`); continue; }
  const chaos = await get(`https://www.smogon.com/stats/${month}/chaos/${meta}-${CUTOFF}.json`);
  if (!chaos) { log.push(`- ${f}: ${meta}-${CUTOFF} が取れない（前のまま）`); continue; }
  const species = convert(chaos, GENS[f]);
  if (Object.keys(species).length < 10) { log.push(`- ${f}: 中身が少なすぎるので更新しない`); continue; }
  usage[f] = { format: meta, month, species };
  log.push(`- ${f}: 使用率を更新 ${cur.format} ${cur.month} → **${meta} ${month}**`);
}
writeJson('usage.json', usage);

// ---------- Champions で使えるポケモン ----------
const champ = new Set(readJson('champions-species.json'));
const before = champ.size;
for (const n of Object.keys(usage.champions.species)) if (GENS.champions.species.get(toID(n))) champ.add(n);
if (champ.size > before) {
  writeJson('champions-species.json', [...champ]);
  log.push(`- Champions のポケモンを ${champ.size - before} 体追加`);
}

// ---------- 2. 日本語名 ----------
const ja = readJson('ja.json');
const abil = readJson('species-abilities.json');
const slug = (s) => s.toLowerCase().replace(/[’'.:%]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const jaName = (names) => (names ?? []).find((n) => n.language.name === 'ja-Hrkt')?.name ?? (names ?? []).find((n) => n.language.name === 'ja')?.name;

// 調べる対象：Champions の全部 ＋ 両方の使用率に出てくるもの（SV の全図鑑は古い・特殊なものが多いので除く）
const want = { species: new Set(), moves: new Set(), items: new Set(), abilities: new Set() };
for (const k of Object.keys(want)) for (const x of GENS.champions[k]) want[k].add(x.name);
for (const f of ['champions', 'sv']) {
  for (const [name, s] of Object.entries(usage[f].species)) {
    want.species.add(name);
    s.moves.forEach((m) => want.moves.add(m));
    s.items.forEach((m) => want.items.add(m));
    s.abilities.forEach((m) => want.abilities.add(m));
  }
}

const added = { species: [], moves: [], items: [], abilities: [] };
const API = 'https://pokeapi.co/api/v2';
for (const kind of ['moves', 'items', 'abilities']) {
  const ep = { moves: 'move', items: 'item', abilities: 'ability' }[kind];
  for (const name of want[kind]) {
    if (ja[kind][name] || name === '(No Move)') continue;
    const d = await get(`${API}/${ep}/${slug(name)}`).catch(() => null);
    const n = jaName(d?.names);
    if (n) { ja[kind][name] = n; added[kind].push(`${name}=${n}`); }
    await sleep(150);
  }
}
for (const name of want.species) {
  if (ja.species[name]) continue;
  const sp = GENS.champions.species.get(toID(name)) ?? GENS.sv.species.get(toID(name));
  if (!sp) continue;
  // フォルム違いは pokemon-form の名前を使い、無ければ「元の名前(フォルム名)」
  let n = null;
  if (sp.baseSpecies && sp.baseSpecies !== sp.name) {
    const form = await get(`${API}/pokemon-form/${slug(sp.name)}`).catch(() => null);
    const baseJa = (ja.species[sp.baseSpecies] ?? '').replace(/\(.*\)$/, '');
    const formJa = jaName(form?.form_names)?.trim();
    n = jaName(form?.names)?.trim() || (baseJa && formJa ? `${baseJa}(${formJa})` : null);
  } else {
    const d = await get(`${API}/pokemon-species/${slug(sp.name)}`).catch(() => null);
    n = jaName(d?.names);
  }
  if (n) { ja.species[name] = n; added.species.push(`${name}=${n}`); }
  // 特性一覧も足す
  if (!abil[sp.name]) {
    const a = Object.values(sp.abilities ?? {}).filter(Boolean);
    if (a.length) abil[sp.name] = a;
  }
  await sleep(150);
}
writeJson('ja.json', ja);
writeJson('species-abilities.json', abil);
for (const [k, v] of Object.entries(added)) {
  if (v.length) log.push(`- 日本語名を追加（${k} ${v.length}件）: ${v.slice(0, 15).join('、')}${v.length > 15 ? ' ほか' : ''}`);
}

// ---------- 3. まとめ ----------
const pkg = JSON.parse(readFileSync(new URL('../node_modules/@smogon/calc/package.json', import.meta.url), 'utf8'));
log.unshift(`データ自動更新（計算ライブラリ @smogon/calc ${pkg.version}）`, '');
writeFileSync(new URL('../data-update-summary.md', import.meta.url), log.join('\n') + '\n');
console.log(log.join('\n'));
