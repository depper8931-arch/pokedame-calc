// ポケモン1体の設定（型）と、Showdown形式テキストとの変換。
import { STATS, type StatId, type FormatId, usageOf, speciesAbilities, genOf, NATURES } from './data';

export type Stats = Record<StatId, number>;
export type Status = '' | 'brn' | 'par' | 'psn' | 'tox' | 'slp' | 'frz';

export interface MonSet {
  species: string;
  item: string;
  ability: string;
  nature: string;
  evs: Stats; // Champions では能力ポイント
  ivs: Stats;
  teraType: string;
  teraOn: boolean;
  moves: string[]; // 4つ（空文字＝なし）
  boosts: Stats; // hp は使わない
  status: Status;
  hpPct: number; // 今のHP（%）
}

export const zero = (): Stats => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
export const full = (): Stats => ({ hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 });

export const LIMITS: Record<FormatId, { per: number; total: number; step: number; name: string }> = {
  champions: { per: 32, total: 66, step: 1, name: '能力ポイント' },
  sv: { per: 252, total: 508, step: 4, name: '努力値' },
};

export function emptySet(species = ''): MonSet {
  return {
    species, item: '', ability: '', nature: 'Hardy', evs: zero(), ivs: full(), teraType: '', teraOn: false,
    moves: ['', '', '', ''], boosts: zero(), status: '', hpPct: 100,
  };
}

/** ポケモンを選んだとき、使用率1位の型で埋める（無ければ特性だけ）。 */
export function defaultSet(f: FormatId, species: string): MonSet {
  const s = emptySet(species);
  const u = usageOf(f, species);
  const abil = speciesAbilities(f, species);
  s.ability = (u?.abilities[0] ?? abil[0]) || '';
  const sp = genOf(f).species.get(toId(species) as any);
  // メガシンカ後の姿なら、そのメガストーンを持たせる
  if (sp && /-Mega/.test(sp.name)) {
    const stone = [...genOf(f).items].find((i) => Object.values((i as any).megaStone ?? {}).includes(sp.name));
    if (stone) s.item = stone.name;
  }
  if (u) {
    if (!s.item) s.item = u.items[0] ?? '';
    s.moves = [...u.moves.slice(0, 4), '', '', '', ''].slice(0, 4);
    const sp0 = u.spreads[0];
    if (sp0) applySpread(s, sp0, f);
    s.teraType = u.tera[0] ?? sp?.types[0] ?? '';
  } else {
    s.teraType = sp?.types[0] ?? '';
  }
  return s;
}

/** "Adamant:32/32/0/0/2/0" を反映 */
export function applySpread(s: MonSet, spread: string, f: FormatId) {
  const [nat, nums] = spread.split(':');
  if (NATURES.some((n) => n.name === nat)) s.nature = nat;
  const v = (nums ?? '').split('/').map(Number);
  if (v.length === 6) STATS.forEach((k, i) => (s.evs[k] = clampEv(v[i], f)));
}

export const clampEv = (v: number, f: FormatId) => Math.max(0, Math.min(LIMITS[f].per, Math.round(v || 0)));
export const evTotal = (s: MonSet) => STATS.reduce((a, k) => a + s.evs[k], 0);

export const clone = (s: MonSet): MonSet => JSON.parse(JSON.stringify(s));

// ---- Showdown テキスト ----
const STAT_NAMES: Record<string, StatId> = { hp: 'hp', atk: 'atk', def: 'def', spa: 'spa', spd: 'spd', spe: 'spe' };

export function parseShowdown(text: string, f: FormatId): MonSet[] {
  const g = genOf(f);
  const blocks = text.replace(/\r/g, '').split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  const out: MonSet[] = [];
  for (const block of blocks) {
    const lines = block.split('\n').map((l) => l.trim());
    let head = lines[0];
    let item = '';
    const at = head.lastIndexOf(' @ ');
    if (at >= 0) { item = head.slice(at + 3).trim(); head = head.slice(0, at); }
    head = head.replace(/\s*\((M|F)\)\s*$/, '');
    const m = head.match(/\(([^()]+)\)\s*$/);
    const speciesName = (m ? m[1] : head).trim();
    const sp = g.species.get(toId(speciesName) as any);
    if (!sp) continue;
    const s = emptySet(sp.name);
    s.item = item ? (g.items.get(toId(item) as any)?.name ?? '') : '';
    s.teraType = sp.types[0];
    let moves: string[] = [];
    for (const line of lines.slice(1)) {
      if (line.startsWith('Ability:')) s.ability = g.abilities.get(toId(line.slice(8)) as any)?.name ?? '';
      else if (line.startsWith('Tera Type:')) s.teraType = line.slice(10).trim();
      else if (line.startsWith('EVs:') || line.startsWith('SPs:')) readStats(line.slice(4), s.evs, f);
      else if (line.startsWith('IVs:')) readStats(line.slice(4), s.ivs, f, true);
      else if (/ Nature$/.test(line)) { const n = line.replace(/ Nature$/, '').trim(); if (NATURES.some((x) => x.name === n)) s.nature = n; }
      else if (line.startsWith('- ')) {
        const mv = g.moves.get(toId(line.slice(2).replace(/\[.*?\]/g, '')) as any);
        if (mv) moves.push(mv.name);
      }
    }
    if (!s.ability) s.ability = speciesAbilities(f, s.species)[0] ?? '';
    moves = moves.slice(0, 4);
    s.moves = [...moves, '', '', '', ''].slice(0, 4);
    out.push(s);
  }
  return out;
}

function readStats(part: string, into: Stats, f: FormatId, iv = false) {
  for (const seg of part.split('/')) {
    const mm = seg.trim().match(/^(\d+)\s+(\w+)$/);
    if (!mm) continue;
    const k = STAT_NAMES[mm[2].toLowerCase()];
    if (k) into[k] = iv ? Math.max(0, Math.min(31, +mm[1])) : clampEv(+mm[1], f);
  }
}

const SD_STAT: Record<StatId, string> = { hp: 'HP', atk: 'Atk', def: 'Def', spa: 'SpA', spd: 'SpD', spe: 'Spe' };

export function toShowdown(sets: MonSet[], f: FormatId): string {
  return sets.filter((s) => s.species).map((s) => {
    const l: string[] = [s.species + (s.item ? ' @ ' + s.item : '')];
    if (s.ability) l.push('Ability: ' + s.ability);
    l.push('Level: 50');
    if (f === 'sv' && s.teraType) l.push('Tera Type: ' + s.teraType);
    const ev = STATS.filter((k) => s.evs[k]).map((k) => `${s.evs[k]} ${SD_STAT[k]}`);
    if (ev.length) l.push('EVs: ' + ev.join(' / '));
    l.push(s.nature + ' Nature');
    const iv = STATS.filter((k) => s.ivs[k] !== 31).map((k) => `${s.ivs[k]} ${SD_STAT[k]}`);
    if (f === 'sv' && iv.length) l.push('IVs: ' + iv.join(' / '));
    for (const m of s.moves) if (m) l.push('- ' + m);
    return l.join('\n');
  }).join('\n\n');
}

export const toId = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
