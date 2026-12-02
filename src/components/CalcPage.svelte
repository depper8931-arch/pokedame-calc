<script lang="ts">
  import MonCard from './MonCard.svelte';
  import ResultCard from './ResultCard.svelte';
  import PredictCard from './PredictCard.svelte';
  import Fold from './Fold.svelte';
  import { app } from '../lib/state.svelte';
  import { statsOf, speedOf } from '../lib/calc';
  import { jaSpecies, jaItem, natureJa, STATS, STAT_SHORT } from '../lib/data';

  // sides.atk = 自分、sides.def = 相手
  const f = $derived(app.format);
  const side = $derived(app.sides[app.format]);
  const me = $derived(side.atk);
  const foe = $derived(side.def);

  let fieldOpen = $state(false);

  const VIEWS = [
    { id: 'atk', label: '攻撃', sub: '自分 → 相手' },
    { id: 'def', label: '防御', sub: '相手 → 自分' },
    { id: 'sum', label: '計算結果', sub: 'まとめ' },
  ] as const;

  const fs = $derived(app.field);
  const TJ = { Electric: 'エレキ', Grassy: 'グラス', Psychic: 'サイコ', Misty: 'ミスト', '': '' } as const;
  const fieldSummary = $derived(
    [
      fs.doubles ? 'ダブル' : 'シングル',
      { Sun: 'はれ', Rain: 'あめ', Sand: 'すなあらし', Snow: 'ゆき', '': '' }[fs.weather],
      TJ[fs.terrain] && TJ[fs.terrain] + 'フィールド',
      fs.helpingHand && 'てだすけ',
      fs.reflect && 'リフレクター',
      fs.lightScreen && 'ひかりのかべ',
      fs.auroraVeil && 'オーロラベール',
      fs.friendGuard && 'フレンドガード',
      fs.gravity && 'じゅうりょく',
    ].filter(Boolean).join('・'),
  );

  const W = [['', 'なし'], ['Sun', 'はれ'], ['Rain', 'あめ'], ['Sand', 'すなあらし'], ['Snow', 'ゆき']] as const;
  const T = [['', 'なし'], ['Electric', 'エレキ'], ['Grassy', 'グラス'], ['Psychic', 'サイコ'], ['Misty', 'ミスト']] as const;

  const statsMe = $derived(statsOf(f, me));
  const statsFoe = $derived(statsOf(f, foe));
  const spMe = $derived(speedOf(f, me));
  const spFoe = $derived(speedOf(f, foe));
</script>

<div class="seg view-seg" role="tablist" aria-label="計算の向き">
  {#each VIEWS as v (v.id)}
    <button role="tab" aria-selected={app.view === v.id} class:on={app.view === v.id} onclick={() => (app.view = v.id)}>
      {v.label}<small>{v.sub}</small>
    </button>
  {/each}
</div>

{#if app.view === 'atk'}
  <MonCard role="自分（攻撃する）" bind:set={app.sides[app.format].atk} {f} showMoves />
  <ResultCard {f} attacker={me} defender={foe} />
  <MonCard role="相手（受ける）" bind:set={app.sides[app.format].def} {f} />
  <PredictCard {f} attacker={me} defender={foe} unknown="def" />
{:else if app.view === 'def'}
  <MonCard role="相手（攻撃してくる）" bind:set={app.sides[app.format].def} {f} showMoves />
  <ResultCard {f} attacker={foe} defender={me} />
  <MonCard role="自分（受ける）" bind:set={app.sides[app.format].atk} {f} />
  <PredictCard {f} attacker={foe} defender={me} unknown="atk" />
{:else}
  <section class="card">
    <div class="card-head"><span class="role">実数値（Lv50・ランク補正なし）</span></div>
    <table class="stat-table">
      <thead>
        <tr><th></th>{#each STATS as k (k)}<th>{STAT_SHORT[k]}</th>{/each}</tr>
      </thead>
      <tbody>
        <tr>
          <th>自分<small>{jaSpecies(me.species)}</small></th>
          {#each STATS as k (k)}<td>{statsMe?.[k] ?? '-'}</td>{/each}
        </tr>
        <tr>
          <th>相手<small>{jaSpecies(foe.species)}</small></th>
          {#each STATS as k (k)}<td>{statsFoe?.[k] ?? '-'}</td>{/each}
        </tr>
      </tbody>
    </table>
    <small class="muted">
      自分：{natureJa(me.nature)}・{jaItem(me.item) || '持ち物なし'}　相手：{natureJa(foe.nature)}・{jaItem(foe.item) || '持ち物なし'}
    </small>
    {#if spMe !== null && spFoe !== null}
      <div class="speed">
        すばやさ（ランク・スカーフ・まひ込み） <b>{spMe}</b> 対 <b>{spFoe}</b>
        <span class="muted">→ {spMe > spFoe ? '自分が先' : spMe < spFoe ? '相手が先' : '同速（ランダム）'}</span>
      </div>
    {/if}
  </section>
  <h2 class="sum-h">攻撃（自分 → 相手）</h2>
  <ResultCard {f} attacker={me} defender={foe} compact />
  <h2 class="sum-h">防御（相手 → 自分）</h2>
  <ResultCard {f} attacker={foe} defender={me} compact />
{/if}

<section class="card">
  <Fold title="場の状態" summary={fieldSummary} bind:open={fieldOpen}>
    <div class="chips">
      <button class="chip" class:on={fs.doubles} onclick={() => (app.field.doubles = true)}>ダブル</button>
      <button class="chip" class:on={!fs.doubles} onclick={() => (app.field.doubles = false)}>シングル</button>
    </div>
    <div class="chips"><small class="muted">天気:</small>
      {#each W as [v, j] (v)}<button class="chip" class:on={fs.weather === v} onclick={() => (app.field.weather = v)}>{j}</button>{/each}
    </div>
    <div class="chips"><small class="muted">フィールド:</small>
      {#each T as [v, j] (v)}<button class="chip" class:on={fs.terrain === v} onclick={() => (app.field.terrain = v)}>{j}</button>{/each}
    </div>
    <div class="chips"><small class="muted">攻撃する側:</small>
      <button class="chip" class:on={fs.helpingHand} onclick={() => (app.field.helpingHand = !fs.helpingHand)}>てだすけ</button>
      <button class="chip" class:on={fs.gravity} onclick={() => (app.field.gravity = !fs.gravity)}>じゅうりょく</button>
    </div>
    <div class="chips"><small class="muted">受ける側:</small>
      <button class="chip" class:on={fs.reflect} onclick={() => (app.field.reflect = !fs.reflect)}>リフレクター</button>
      <button class="chip" class:on={fs.lightScreen} onclick={() => (app.field.lightScreen = !fs.lightScreen)}>ひかりのかべ</button>
      <button class="chip" class:on={fs.auroraVeil} onclick={() => (app.field.auroraVeil = !fs.auroraVeil)}>オーロラベール</button>
      <button class="chip" class:on={fs.friendGuard} onclick={() => (app.field.friendGuard = !fs.friendGuard)}>フレンドガード</button>
    </div>
    <small class="muted">「攻撃する側／受ける側」は、いま見ている向き（攻撃タブなら自分が攻撃する側）に付きます。ダブルでは、相手2体に当たる技は自動で0.75倍になります。</small>
  </Fold>
</section>

<style>
  .view-seg { margin-bottom: 12px; }
  .view-seg button { flex: 1; display: flex; flex-direction: column; align-items: center; line-height: 1.2; }
  .view-seg small { font-size: 11px; opacity: 0.75; font-weight: 400; }
  .stat-table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; margin: 6px 0; }
  .stat-table th, .stat-table td { padding: 6px 4px; text-align: center; border-bottom: 1px solid var(--line); }
  .stat-table tbody th { text-align: left; white-space: nowrap; }
  .stat-table tbody th small { display: block; font-weight: 400; color: var(--text-sub); font-size: 11px; }
  .stat-table td { font-weight: 700; font-size: 16px; }
  .sum-h { font-size: 15px; margin: 14px 4px 6px; }
</style>
