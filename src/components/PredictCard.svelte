<script lang="ts">
  import Fold from './Fold.svelte';
  import { app } from '../lib/state.svelte';
  import { jaMove, jaSpecies, genOf, toID, type FormatId } from '../lib/data';
  import type { MonSet } from '../lib/sets';
  import { predictItems, type Unknown } from '../lib/predict';

  // unknown='atk'：攻撃してきた相手の持ち物を当てる（防御タブ）
  // unknown='def'：殴った相手の持ち物を当てる（攻撃タブ）
  let { f, attacker, defender, unknown }: { f: FormatId; attacker: MonSet; defender: MonSet; unknown: Unknown } = $props();

  let open = $state(false);
  let move = $state('');
  let kind = $state<'dmg' | 'pct'>(unknown === 'atk' ? 'dmg' : 'pct');
  let value = $state<number | null>(null);

  const moves = $derived(
    attacker.moves.filter((m) => m && genOf(f).moves.get(toID(m) as any)?.category !== 'Status'),
  );
  $effect(() => {
    if (!moves.includes(move)) move = moves[0] ?? '';
  });

  const target = $derived(unknown === 'atk' ? attacker : defender);
  const rows = $derived(
    open && move && value !== null && value > 0
      ? predictItems(f, attacker, defender, app.field, app.crit, move, { kind, value }, unknown)
      : [],
  );
  const okCount = $derived(rows.filter((r) => r.ok).length);
</script>

<section class="card">
  <Fold title="相手の持ち物を予想" summary={`${jaSpecies(target.species)}の持ち物を、実際のダメージから逆算`} bind:open>
    <p class="muted small">
      {#if unknown === 'atk'}
        {jaSpecies(attacker.species)}から実際に受けたダメージを入れると、合う持ち物と配分を探します。
      {:else}
        {jaSpecies(defender.species)}に実際に与えたダメージ（HPバーが減った%）を入れると、合う持ち物と配分を探します。
      {/if}
    </p>
    {#if moves.length}
      <div class="chips">
        <small class="muted">わざ:</small>
        {#each moves as m (m)}
          <button class="chip" class:on={move === m} onclick={() => (move = m)}>{jaMove(m)}</button>
        {/each}
      </div>
      <div class="chips">
        <small class="muted">単位:</small>
        <button class="chip" class:on={kind === 'dmg'} onclick={() => (kind = 'dmg')}>ダメージの数字</button>
        <button class="chip" class:on={kind === 'pct'} onclick={() => (kind = 'pct')}>HPの%</button>
      </div>
      <label class="obs">
        {unknown === 'atk' ? '受けた' : '与えた'}{kind === 'dmg' ? 'ダメージ' : '割合（%）'}
        <input type="number" inputmode="decimal" min="0" step={kind === 'dmg' ? 1 : 0.1} bind:value placeholder={kind === 'dmg' ? '例: 87' : '例: 45'} />
      </label>
      <small class="muted">場の状態・急所・ランク・今のHP設定もそのまま使います。特性は今の設定のまま。</small>

      {#if rows.length}
        <p class="verdict">
          {#if okCount}
            合う持ち物：<b>{rows.filter((r) => r.ok).map((r) => r.ja).join('／')}</b>
          {:else}
            どの候補にも合いませんでした。特性・ランク・場の状態を見直してみてください。
          {/if}
        </p>
        <div class="pred-list">
          {#each rows as r (r.item)}
            <div class="pred-row" class:ok={r.ok}>
              <div class="pred-top">
                <b>{r.ok ? '○' : '×'} {r.ja}</b>
                <span class="muted">{kind === 'dmg' ? `${r.min}〜${r.max}` : `${r.minPct.toFixed(1)}〜${r.maxPct.toFixed(1)}%`}</span>
              </div>
              {#if r.ok}<small class="muted">合う配分：{r.hits.join('／')}</small>{/if}
            </div>
          {/each}
        </div>
        <small class="muted">範囲は候補の配分（今の設定・よくある型・最大／無振り）を全部まとめた幅です。</small>
      {/if}
    {:else}
      <p class="muted">攻撃する側に、ダメージを与える「わざ」を入れてください。</p>
    {/if}
  </Fold>
</section>

<style>
  .small { font-size: 13px; margin: 0 0 6px; }
  .obs { display: flex; align-items: center; gap: 8px; margin: 8px 0 4px; font-weight: 700; }
  .obs input { width: 7em; font-size: 18px; padding: 6px 8px; border-radius: 8px; border: 1px solid var(--line); background: var(--surface); color: var(--text); }
  .verdict { margin: 10px 0 6px; }
  .pred-list { display: flex; flex-direction: column; }
  .pred-row { padding: 6px 0; border-bottom: 1px solid var(--line); opacity: 0.55; }
  .pred-row.ok { opacity: 1; }
  .pred-top { display: flex; justify-content: space-between; gap: 8px; }
</style>
