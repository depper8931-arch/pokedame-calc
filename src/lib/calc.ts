// @smogon/calc を呼んで、画面に出しやすい形にする。
import { calculate, Pokemon, Move, Field } from '@smogon/calc';
import { genOf, type FormatId, STATS, jaMove, TYPES_JA, toID } from './data';
import type { MonSet } from './sets';

export interface FieldState {
  doubles: boolean;
  weather: '' | 'Sun' | 'Rain' | 'Sand' | 'Snow';
  terrain: '' | 'Electric' | 'Grassy' | 'Psychic' | 'Misty';
  helpingHand: boolean;
  reflect: boolean;
  lightScreen: boolean;
  auroraVeil: boolean;
  friendGuard: boolean;
  gravity: boolean;
}

export const defaultField = (): FieldState => ({
  doubles: true, weather: '', terrain: '', helpingHand: false, reflect: false, lightScreen: false,
  auroraVeil: false, friendGuard: false, gravity: false,
});

export interface MoveResult {
  move: string;
  ja: string;
  sub: string;
  status: boolean; // 変化技
  minPct: number;
  maxPct: number;
  min: number;
  max: number;
  ko: string;
  koClass: 'ohko' | 'random1' | 'twohko' | 'other' | 'none';
  desc: string;
}

export function toPokemon(f: FormatId, s: MonSet): Pokemon | null {
  const gen = genOf(f);
  if (!s.species || !gen.species.get(toID(s.species) as any)) return null;
  const opts: any = {
    level: 50,
    item: s.item || undefined,
    ability: s.ability || undefined,
    nature: s.nature,
    evs: { ...s.evs },
    ivs: f === 'champions' ? undefined : { ...s.ivs },
    boosts: { atk: s.boosts.atk, def: s.boosts.def, spa: s.boosts.spa, spd: s.boosts.spd, spe: s.boosts.spe },
    status: s.status || undefined,
    teraType: f === 'sv' && s.teraOn && s.teraType ? s.teraType : undefined,
    moves: s.moves.filter(Boolean),
  };
  // メガストーンを持っていたら、メガシンカ後の姿で計算する
  const stone = s.item ? (gen.items.get(toID(s.item) as any) as any)?.megaStone : null;
  const name: string = (stone && stone[s.species]) || s.species;
  try {
    const p = new Pokemon(gen, name, opts);
    if (s.hpPct < 100) {
      const max = p.maxHP();
      return new Pokemon(gen, name, { ...opts, curHP: Math.max(1, Math.floor((max * s.hpPct) / 100)) });
    }
    return p;
  } catch {
    return null;
  }
}

export function toField(fs: FieldState): Field {
  return new Field({
    gameType: fs.doubles ? 'Doubles' : 'Singles',
    weather: fs.weather || undefined,
    terrain: fs.terrain || undefined,
    isGravity: fs.gravity,
    attackerSide: { isHelpingHand: fs.helpingHand } as any,
    defenderSide: { isReflect: fs.reflect, isLightScreen: fs.lightScreen, isAuroraVeil: fs.auroraVeil, isFriendGuard: fs.friendGuard } as any,
  });
}

export function statsOf(f: FormatId, s: MonSet): Record<string, number> | null {
  const p = toPokemon(f, { ...s, boosts: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, hpPct: 100 });
  if (!p) return null;
  const out: Record<string, number> = {};
  for (const k of STATS) out[k] = p.rawStats[k];
  return out;
}

export function calcAll(f: FormatId, atk: MonSet, def: MonSet, fs: FieldState, crit: boolean): MoveResult[] {
  const gen = genOf(f);
  const a = toPokemon(f, atk);
  const d = toPokemon(f, def);
  if (!a || !d) return [];
  const field = toField(fs);
  const out: MoveResult[] = [];
  for (const name of atk.moves) {
    if (!name) continue;
    let move: Move;
    try { move = new Move(gen, name, { isCrit: crit }); } catch { continue; }
    const cat = move.category === 'Physical' ? '物理' : move.category === 'Special' ? '特殊' : '変化';
    const sub = `${TYPES_JA[move.type] ?? move.type}・${cat}${move.bp ? '・威力' + move.bp : ''}`;
    if (move.category === 'Status') {
      out.push({ move: name, ja: jaMove(name), sub, status: true, minPct: 0, maxPct: 0, min: 0, max: 0, ko: '変化技', koClass: 'none', desc: '' });
      continue;
    }
    try {
      const r = calculate(gen, a, d, move, field);
      const [min, max] = r.range();
      const hp = r.defender.maxHP();
      let ko = '';
      let koClass: MoveResult['koClass'] = 'other';
      if (max === 0) { ko = 'ダメージなし'; koClass = 'none'; }
      else {
        try {
          const k = r.kochance(false);
          ko = koJa(k.chance, k.n);
          koClass = k.n === 1 && k.chance === 1 ? 'ohko' : k.n === 1 ? 'random1' : k.n === 2 && k.chance === 1 ? 'twohko' : 'other';
        } catch { ko = ''; }
        if (!ko) {
          const a = Math.ceil(d.curHP() / Math.max(1, max));
          const b = Math.ceil(d.curHP() / Math.max(1, min));
          ko = a === b ? `${a}発` : `${a}〜${b}発`;
        }
      }
      let desc = '';
      try { desc = r.desc(); } catch { /* 説明が作れない技もある */ }
      out.push({ move: name, ja: jaMove(name), sub, status: false, min, max, minPct: (min / hp) * 100, maxPct: (max / hp) * 100, ko, koClass, desc });
    } catch {
      out.push({ move: name, ja: jaMove(name), sub, status: false, min: 0, max: 0, minPct: 0, maxPct: 0, ko: '計算できない技', koClass: 'none', desc: '' });
    }
  }
  return out;
}

function koJa(chance: number | undefined, n: number): string {
  if (!n) return '';
  if (chance === undefined) return '';
  if (chance >= 1) return `確定${n}発`;
  if (chance <= 0) return '';
  const p = chance * 100;
  return `乱数${n}発（${p >= 99.95 ? '99.9' : p < 0.1 ? '0.1未満' : p.toFixed(1)}%）`;
}

/** 素早さ比較用（ランク・まひ・おいかぜ考慮なしの実数値に、ランク補正だけ掛ける） */
export function speedOf(f: FormatId, s: MonSet): number | null {
  const p = toPokemon(f, s);
  if (!p) return null;
  const b = s.boosts.spe;
  const mul = b >= 0 ? (2 + b) / 2 : 2 / (2 - b);
  let v = Math.floor(p.rawStats.spe * mul);
  if (s.item === 'Choice Scarf') v = Math.floor(v * 1.5);
  if (s.status === 'par') v = Math.floor(v / 2);
  return v;
}
