// 実際に出たダメージから、相手の持ち物（と配分）を逆算する。
import { calculate, Move } from '@smogon/calc';
import { genOf, type FormatId, toID, usageOf, jaItem, STATS, natureJa, STAT_SHORT } from './data';
import { clone, LIMITS, type MonSet } from './sets';
import { toPokemon, toField, type FieldState } from './calc';

/** 'atk' = 攻撃してきた相手の持ち物を当てる / 'def' = 殴った相手の持ち物を当てる */
export type Unknown = 'atk' | 'def';

export interface Observed { kind: 'dmg' | 'pct'; value: number }

export interface PredictRow {
  item: string; // '' = 持ち物なし（ダメージに関係しない持ち物）
  ja: string;
  ok: boolean;
  hits: string[]; // 合った配分の説明
  minPct: number;
  maxPct: number;
  min: number;
  max: number;
}

// タイプ強化アイテムと半減きのみ
const TYPE_ITEM: Record<string, string[]> = {
  Normal: ['Silk Scarf'], Fire: ['Charcoal'], Water: ['Mystic Water'], Electric: ['Magnet'], Grass: ['Miracle Seed'],
  Ice: ['Never-Melt Ice'], Fighting: ['Black Belt'], Poison: ['Poison Barb'], Ground: ['Soft Sand'], Flying: ['Sharp Beak'],
  Psychic: ['Twisted Spoon'], Bug: ['Silver Powder'], Rock: ['Hard Stone'], Ghost: ['Spell Tag'], Dragon: ['Dragon Fang'],
  Dark: ['Black Glasses'], Steel: ['Metal Coat'], Fairy: ['Fairy Feather'],
};
const RESIST_BERRY: Record<string, string> = {
  Normal: 'Chilan Berry', Fire: 'Occa Berry', Water: 'Passho Berry', Electric: 'Wacan Berry', Grass: 'Rindo Berry',
  Ice: 'Yache Berry', Fighting: 'Chople Berry', Poison: 'Kebia Berry', Ground: 'Shuca Berry', Flying: 'Coba Berry',
  Psychic: 'Payapa Berry', Bug: 'Tanga Berry', Rock: 'Charti Berry', Ghost: 'Kasib Berry', Dragon: 'Haban Berry',
  Dark: 'Colbur Berry', Steel: 'Babiri Berry', Fairy: 'Roseli Berry',
};

interface Spread { label: string; nature: string; evs: MonSet['evs'] }

function spreadsFor(f: FormatId, s: MonSet, unknown: Unknown, physical: boolean): Spread[] {
  const per = LIMITS[f].per;
  const out: Spread[] = [];
  const z = () => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
  const label = (nature: string, evs: MonSet['evs']) =>
    `${natureJa(nature)} ${STATS.filter((k) => evs[k]).map((k) => STAT_SHORT[k] + evs[k]).join(' ') || '振りなし'}`;
  const add = (nature: string, evs: MonSet['evs'], pre = '') => out.push({ label: pre + label(nature, evs), nature, evs });

  add(s.nature, { ...s.evs }, '今の設定：');
  for (const sp of usageOf(f, s.species)?.spreads ?? []) {
    const [nat, nums] = sp.split(':');
    const v = (nums ?? '').split('/').map(Number);
    if (v.length !== 6) continue;
    const evs = z();
    STATS.forEach((k, i) => (evs[k] = Math.min(per, v[i] || 0)));
    add(nat, evs, 'よくある型：');
  }
  if (unknown === 'atk') {
    const k = physical ? 'atk' : 'spa';
    add(physical ? 'Adamant' : 'Modest', { ...z(), [k]: per }, '最大火力：');
    add('Hardy', { ...z(), [k]: per }, '');
    add('Hardy', z(), '');
  } else {
    const k = physical ? 'def' : 'spd';
    add(physical ? 'Impish' : 'Careful', { ...z(), hp: per, [k]: per }, '最大耐久：');
    add('Hardy', { ...z(), hp: per }, '');
    add('Hardy', z(), '');
  }
  // 同じ配分は1つにまとめる
  const seen = new Set<string>();
  return out.filter((x) => {
    const key = x.nature + JSON.stringify(x.evs);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function itemsFor(f: FormatId, s: MonSet, unknown: Unknown, moveType: string, physical: boolean): string[] {
  const g = genOf(f);
  const cur = s.item ? (g.items.get(toID(s.item) as any) as any) : null;
  if (cur?.megaStone) return [s.item]; // メガシンカ中は持ち物が決まっている
  const list =
    unknown === 'atk'
      ? [physical ? 'Choice Band' : 'Choice Specs', 'Life Orb', 'Expert Belt', ...(TYPE_ITEM[moveType] ?? []), physical ? 'Muscle Band' : 'Wise Glasses']
      : [physical ? '' : 'Assault Vest', RESIST_BERRY[moveType], (g.species.get(toID(s.species) as any) as any)?.nfe ? 'Eviolite' : ''];
  const usage = usageOf(f, s.species)?.items ?? [];
  const names = ['', ...usage, ...list].filter((n) => n === '' || !!g.items.get(toID(n) as any));
  return [...new Set(names)];
}

export function predictItems(
  f: FormatId, attacker: MonSet, defender: MonSet, fs: FieldState, crit: boolean,
  moveName: string, obs: Observed, unknown: Unknown,
): PredictRow[] {
  const gen = genOf(f);
  let mv: Move;
  try { mv = new Move(gen, moveName, { isCrit: crit }); } catch { return []; }
  if (mv.category === 'Status') return [];
  const physical = mv.category === 'Physical';
  const target = unknown === 'atk' ? attacker : defender;
  const field = toField(fs);
  const items = itemsFor(f, target, unknown, mv.type, physical);
  const spreads = spreadsFor(f, target, unknown, physical);
  const rows: PredictRow[] = [];

  for (const item of items) {
    const row: PredictRow = { item, ja: item ? jaItem(item) : '持ち物なし・関係ない持ち物', ok: false, hits: [], minPct: Infinity, maxPct: 0, min: Infinity, max: 0 };
    for (const sp of spreads) {
      const t = clone(target);
      t.item = item;
      t.nature = sp.nature;
      t.evs = { ...sp.evs };
      const a = toPokemon(f, unknown === 'atk' ? t : attacker);
      const d = toPokemon(f, unknown === 'atk' ? defender : t);
      if (!a || !d) continue;
      let min = 0, max = 0;
      try {
        [min, max] = calculate(gen, a, d, mv.clone(), field).range();
      } catch { continue; }
      const hp = d.maxHP();
      const minPct = (min / hp) * 100, maxPct = (max / hp) * 100;
      row.min = Math.min(row.min, min); row.max = Math.max(row.max, max);
      row.minPct = Math.min(row.minPct, minPct); row.maxPct = Math.max(row.maxPct, maxPct);
      // HPバーの%は端数があるので ±1% まで許す
      const hit = obs.kind === 'dmg' ? obs.value >= min && obs.value <= max : obs.value >= minPct - 1 && obs.value <= maxPct + 1;
      if (hit) { row.ok = true; row.hits.push(sp.label); }
    }
    if (row.min !== Infinity) rows.push(row);
  }
  // ダメージが「持ち物なし」と同じ持ち物（オボンのみ等）は、なしの行にまとめる
  const base = rows.find((r) => r.item === '');
  const same = (r: PredictRow) => base && r.min === base.min && r.max === base.max && r.minPct === base.minPct && r.maxPct === base.maxPct;
  return rows.filter((r) => r.item === '' || !same(r)).sort((x, y) => Number(y.ok) - Number(x.ok));
}
