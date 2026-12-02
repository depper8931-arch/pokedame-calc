// 図鑑データ・日本語名・検索。計算そのものは @smogon/calc に任せる。
import { Generations } from '@smogon/calc';
export type Generation = ReturnType<typeof Generations.get>;
import ja from '../data/ja.json';
import usageData from '../data/usage.json';
import champList from '../data/champions-species.json';
import speciesAbil from '../data/species-abilities.json';

export type FormatId = 'champions' | 'sv';

export const FORMATS: Record<FormatId, { label: string; gen: number; note: string }> = {
  champions: { label: 'チャンピオンズ', gen: 0, note: 'Lv50・能力ポイント（合計66／1つ最大32）' },
  sv: { label: 'SV', gen: 9, note: 'Lv50・努力値（合計508／1つ最大252）' },
};

export function genOf(f: FormatId): Generation {
  return Generations.get(FORMATS[f].gen as any);
}

type JaMap = Record<string, string>;
const J = ja as { species: JaMap; moves: JaMap; abilities: JaMap; items: JaMap };

export const TYPES_JA: Record<string, string> = {
  Normal: 'ノーマル', Fire: 'ほのお', Water: 'みず', Electric: 'でんき', Grass: 'くさ', Ice: 'こおり',
  Fighting: 'かくとう', Poison: 'どく', Ground: 'じめん', Flying: 'ひこう', Psychic: 'エスパー', Bug: 'むし',
  Rock: 'いわ', Ghost: 'ゴースト', Dragon: 'ドラゴン', Dark: 'あく', Steel: 'はがね', Fairy: 'フェアリー',
  Stellar: 'ステラ', '???': '？？？',
};
export const TYPE_LIST = Object.keys(TYPES_JA).filter((t) => t !== '???');

export const NATURES: { name: string; ja: string; plus?: string; minus?: string }[] = [
  { name: 'Hardy', ja: 'がんばりや' }, { name: 'Lonely', ja: 'さみしがり', plus: 'atk', minus: 'def' },
  { name: 'Brave', ja: 'ゆうかん', plus: 'atk', minus: 'spe' }, { name: 'Adamant', ja: 'いじっぱり', plus: 'atk', minus: 'spa' },
  { name: 'Naughty', ja: 'やんちゃ', plus: 'atk', minus: 'spd' }, { name: 'Bold', ja: 'ずぶとい', plus: 'def', minus: 'atk' },
  { name: 'Docile', ja: 'すなお' }, { name: 'Relaxed', ja: 'のんき', plus: 'def', minus: 'spe' },
  { name: 'Impish', ja: 'わんぱく', plus: 'def', minus: 'spa' }, { name: 'Lax', ja: 'のうてんき', plus: 'def', minus: 'spd' },
  { name: 'Timid', ja: 'おくびょう', plus: 'spe', minus: 'atk' }, { name: 'Hasty', ja: 'せっかち', plus: 'spe', minus: 'def' },
  { name: 'Serious', ja: 'まじめ' }, { name: 'Jolly', ja: 'ようき', plus: 'spe', minus: 'spa' },
  { name: 'Naive', ja: 'むじゃき', plus: 'spe', minus: 'spd' }, { name: 'Modest', ja: 'ひかえめ', plus: 'spa', minus: 'atk' },
  { name: 'Mild', ja: 'おっとり', plus: 'spa', minus: 'def' }, { name: 'Quiet', ja: 'れいせい', plus: 'spa', minus: 'spe' },
  { name: 'Bashful', ja: 'てれや' }, { name: 'Rash', ja: 'うっかりや', plus: 'spa', minus: 'spd' },
  { name: 'Calm', ja: 'おだやか', plus: 'spd', minus: 'atk' }, { name: 'Gentle', ja: 'おとなしい', plus: 'spd', minus: 'def' },
  { name: 'Sassy', ja: 'なまいき', plus: 'spd', minus: 'spe' }, { name: 'Careful', ja: 'しんちょう', plus: 'spd', minus: 'spa' },
  { name: 'Quirky', ja: 'きまぐれ' },
];
export const natureJa = (n: string) => NATURES.find((x) => x.name === n)?.ja ?? n;

export const STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'] as const;
export type StatId = (typeof STATS)[number];
export const STAT_JA: Record<StatId, string> = { hp: 'HP', atk: 'こうげき', def: 'ぼうぎょ', spa: 'とくこう', spd: 'とくぼう', spe: 'すばやさ' };
export const STAT_SHORT: Record<StatId, string> = { hp: 'H', atk: 'A', def: 'B', spa: 'C', spd: 'D', spe: 'S' };

/** Showdown のID（小文字英数字だけ）。図鑑の get() はこれで引く。 */
export const toID = (s: string) => (s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

export const jaSpecies =(n: string) => J.species[n] ?? n;
export const jaMove = (n: string) => J.moves[n] ?? n;
export const jaAbility = (n: string) => J.abilities[n] ?? n;
export const jaItem = (n: string) => J.items[n] ?? n;

// ---- 検索（ひらがな・カタカナ・英語・全角半角を同じに扱う）----
export function norm(s: string): string {
  return s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60))
    .replace(/[\s・\-'’.:()（）]/g, '');
}

export interface Entry { name: string; ja: string; key: string; sub?: string }

function entries(names: string[], toJa: (n: string) => string, sub?: (n: string) => string): Entry[] {
  return names.map((name) => ({ name, ja: toJa(name), key: norm(toJa(name)) + '|' + norm(name), sub: sub?.(name) }));
}

export function search(list: Entry[], q: string, limit = 40, prefer: string[] = []): Entry[] {
  const nq = norm(q);
  const rank = new Map(prefer.map((n, i) => [n, i]));
  if (!nq) {
    const top = prefer.map((n) => list.find((e) => e.name === n)).filter(Boolean) as Entry[];
    return top.slice(0, limit);
  }
  const hits: [number, Entry][] = [];
  for (const e of list) {
    const i = e.key.indexOf(nq);
    if (i < 0) continue;
    const head = i === 0 || e.key[i - 1] === '|' ? 0 : 1;
    hits.push([head * 10000 + (rank.get(e.name) ?? 5000), e]);
  }
  hits.sort((a, b) => a[0] - b[0] || a[1].ja.length - b[1].ja.length);
  return hits.slice(0, limit).map((h) => h[1]);
}

// ---- 形式ごとの一覧（遅延で作ってキャッシュ）----
const cache = new Map<string, Entry[]>();
function cached(key: string, make: () => Entry[]) {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key)!;
}

const champSet = new Set(champList as string[]);
export function speciesList(f: FormatId): Entry[] {
  return cached('s' + f, () => {
    const g = genOf(f);
    const names = [...g.species].map((s) => s.name as string).filter((n) => f !== 'champions' || champSet.has(n));
    return entries(names, jaSpecies, (n) => {
      const s = g.species.get(toID(n) as any);
      return s ? s.types.map((t) => TYPES_JA[t]).join('・') : '';
    });
  });
}
export function moveList(f: FormatId): Entry[] {
  return cached('m' + f, () => {
    const g = genOf(f);
    const names = [...g.moves].filter((m) => m.name !== '(No Move)' && !(m as any).isMax && !(m as any).isZ).map((m) => m.name as string);
    return entries(names, jaMove, (n) => {
      const m = g.moves.get(toID(n) as any);
      if (!m) return '';
      const cat = m.category === 'Physical' ? '物理' : m.category === 'Special' ? '特殊' : '変化';
      return `${TYPES_JA[m.type]}・${cat}${m.basePower ? '・' + m.basePower : ''}`;
    });
  });
}
export function itemList(f: FormatId): Entry[] {
  return cached('i' + f, () => entries([...genOf(f).items].map((i) => i.name as string), jaItem));
}
export function abilityList(f: FormatId): Entry[] {
  return cached('a' + f, () => entries([...genOf(f).abilities].map((a) => a.name as string), jaAbility));
}
export const natureEntries: Entry[] = NATURES.map((n) => ({
  name: n.name, ja: n.ja, key: norm(n.ja) + '|' + norm(n.name),
  sub: n.plus ? `${STAT_JA[n.plus as StatId]}↑ ${STAT_JA[n.minus as StatId]}↓` : '補正なし',
}));
export const typeEntries: Entry[] = TYPE_LIST.map((t) => ({ name: t, ja: TYPES_JA[t], key: norm(TYPES_JA[t]) + '|' + norm(t) }));

// ---- 使用率（型の自動入力・候補の並び）----
export interface UsageSet { u: number; abilities: string[]; items: string[]; moves: string[]; spreads: string[]; tera: string[] }
type UsageFile = { format: string; month: string; species: Record<string, UsageSet> };
const U = usageData as unknown as Record<FormatId, UsageFile>;
export const usageOf = (f: FormatId, species: string): UsageSet | undefined =>
  U[f].species[species] ?? U[f].species[genOf(f).species.get(toID(species) as any)?.baseSpecies as string];
export const usageMonth = (f: FormatId) => U[f].month;
export const topSpecies = (f: FormatId) => Object.keys(U[f].species);

const SA = speciesAbil as Record<string, string[]>;
export function speciesAbilities(f: FormatId, species: string): string[] {
  if (SA[species]) return SA[species];
  const s = genOf(f).species.get(toID(species) as any);
  return s ? (Object.values(s.abilities ?? {}).filter(Boolean) as string[]) : [];
}
