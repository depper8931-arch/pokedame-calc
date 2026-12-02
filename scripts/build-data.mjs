// Unity版の PokeData（Showdown + PokeAPI 由来）から、Web版で使う軽いJSONを作る。
// 使い方: 環境変数 POKEDATA に PokeData フォルダの場所を入れて npm run data   （出力: src/data/*.json）
// ふだんの更新は npm run update（ネットから取る）で足りる。
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

const SRC = process.env.POKEDATA ?? join(homedir(), 'UnityProjects/PokeDoubleCalc/Assets/PokeCalc/Resources/PokeData');
const OUT = new URL('../src/data/', import.meta.url);
mkdirSync(OUT, { recursive: true });

const read = (f) => JSON.parse(readFileSync(join(SRC, f), 'utf8').replace(/^\uFEFF/, ''));
const dex = read('dex.json');
const formats = read('formats.json');

// 英語名 → 日本語名
const ja = { species: {}, moves: {}, abilities: {}, items: {} };
const idToName = { species: {}, moves: {}, abilities: {}, items: {} };
for (const [key, list] of [['species', dex.Species], ['moves', dex.Moves], ['abilities', dex.Abilities], ['items', dex.Items]]) {
  for (const e of list) {
    idToName[key][e.Id] = e.Name;
    if (e.NameJa) ja[key][e.Name] = e.NameJa;
  }
}
writeFileSync(new URL('ja.json', OUT), JSON.stringify(ja));

// ポケモンごとの特性（@smogon/calc の図鑑は1つ目しか持っていないため）
const abil = {};
for (const s of dex.Species) {
  const names = [...(s.Abilities ?? [])].map((id) => idToName.abilities[id]).filter(Boolean);
  if (names.length) abil[s.Name] = [...new Set(names)];
}
writeFileSync(new URL('species-abilities.json', OUT), JSON.stringify(abil));

// 使用率（上位だけ）。型の自動入力と候補の並び順に使う。
function usage(file, top = 120) {
  const u = read(file);
  const out = {};
  const pick = (obj, map, n) =>
    Object.entries(obj ?? {}).sort((a, b) => b[1] - a[1]).slice(0, n)
      .map(([id]) => (map ? map[id] ?? null : id)).filter(Boolean);
  const species = Object.entries(u.Species).sort((a, b) => b[1].Usage - a[1].Usage).slice(0, top);
  for (const [id, s] of species) {
    const name = idToName.species[id];
    if (!name) continue;
    out[name] = {
      u: Math.round(s.Usage * 1000) / 1000,
      abilities: pick(s.Abilities, idToName.abilities, 3),
      items: pick(s.Items, idToName.items, 6),
      moves: pick(s.Moves, idToName.moves, 10),
      spreads: pick(s.Spreads, null, 3),
      tera: pick(s.TeraTypes, null, 3),
    };
  }
  return { format: u.Format, month: u.Month, species: out };
}
writeFileSync(new URL('usage.json', OUT), JSON.stringify({
  champions: usage('usage_gen9championsvgc2026regmc.json'),
  sv: usage('usage_gen9vgc2024regg.json'),
}));

// Championsで使えるポケモン（英語名）
const champ = Object.keys(formats.Formats.champions.Species).map((id) => idToName.species[id]).filter(Boolean);
writeFileSync(new URL('champions-species.json', OUT), JSON.stringify(champ));

console.log('ja:', Object.keys(ja.species).length, 'species /', Object.keys(ja.moves).length, 'moves; champions:', champ.length);
