// アプリ全体の状態。ブラウザの localStorage に自動保存する（端末の中だけ。外には送らない）。
import type { FormatId } from './data';
import { defaultSet, type MonSet } from './sets';
import { defaultField, type FieldState } from './calc';

export interface Team { id: string; name: string; format: FormatId; mons: MonSet[] }

interface Saved {
  v: 1;
  format: FormatId;
  theme: 'light' | 'dark' | 'auto';
  sides: Record<FormatId, { atk: MonSet; def: MonSet }>;
  field: FieldState;
  teams: Team[];
}

const KEY = 'pokecalc.web.v1';

function initial(): Saved {
  return {
    v: 1,
    format: 'champions',
    theme: 'auto',
    sides: {
      champions: { atk: defaultSet('champions', 'Incineroar'), def: defaultSet('champions', 'Rillaboom') },
      sv: { atk: defaultSet('sv', 'Flutter Mane'), def: defaultSet('sv', 'Incineroar') },
    },
    field: defaultField(),
    teams: [],
  };
}

function load(): Saved {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as Saved;
      if (s.v === 1) return { ...initial(), ...s, field: { ...defaultField(), ...s.field } };
    }
  } catch { /* 保存できない環境でも動く */ }
  return initial();
}

export const app = $state({
  ...load(),
  tab: 'calc' as 'calc' | 'team' | 'more',
  crit: false,
  view: 'atk' as 'atk' | 'def' | 'sum', // 計算タブの中：攻撃・防御・計算結果
});

export function save() {
  try {
    const { v, format, theme, sides, field, teams } = app;
    localStorage.setItem(KEY, JSON.stringify({ v, format, theme, sides, field, teams }));
  } catch { /* 容量オーバーなどは無視 */ }
}

export const newId = () => Math.random().toString(36).slice(2, 10);
