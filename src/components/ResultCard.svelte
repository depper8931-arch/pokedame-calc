<script lang="ts">
  import { app } from '../lib/state.svelte';
  import { calcAll, speedOf } from '../lib/calc';
  import { jaSpecies, type FormatId } from '../lib/data';
  import type { MonSet } from '../lib/sets';

  let { f, attacker, defender, compact = false }: { f: FormatId; attacker: MonSet; defender: MonSet; compact?: boolean } = $props();

  const results = $derived(calcAll(f, attacker, defender, app.field, app.crit));
  const sA = $derived(speedOf(f, attacker));
  const sD = $derived(speedOf(f, defender));
  let showDesc = $state(false);

  function swap() {
    const s = app.sides[app.format];
    const a = s.atk;
    s.atk = s.def;
    s.def = a;
  }
</script>

<section class="card result-card">
  <div class="card-head">
    <span class="role">{jaSpecies(attacker.species)} → {jaSpecies(defender.species)}</span>
    {#if !compact}
      <div class="chips">
        <button class="chip" class:on={app.crit} onclick={() => (app.crit = !app.crit)}>急所</button>
        <button class="chip" onclick={swap} title="自分と相手を入れ替える">⇅ 自分と相手を入れ替え</button>
      </div>
    {/if}
  </div>

  {#each results as r (r.move)}
    <div class="move-result">
      <div class="mr-top">
        <span class="mr-name">{r.ja}<small>{r.sub}</small></span>
        {#if !r.status}
          <span class="mr-pct">{r.minPct.toFixed(1)}〜{r.maxPct.toFixed(1)}%</span>
        {/if}
      </div>
      {#if !r.status}
        <div class="mr-bottom">
          <span class="ko ko-{r.koClass}">{r.ko}</span>
          <span class="muted">{r.min}〜{r.max}ダメージ</span>
        </div>
        {#if !compact}
          <div class="hpbar" aria-hidden="true">
            <div class="hp-left" style:width="{Math.max(0, defender.hpPct - r.maxPct)}%"></div>
            <div class="hp-range" style:width="{Math.max(0, defender.hpPct - r.minPct) - Math.max(0, defender.hpPct - r.maxPct)}%"></div>
          </div>
        {/if}
        {#if showDesc && r.desc}<small class="desc">{r.desc}</small>{/if}
      {:else if !compact}
        <div class="mr-bottom"><span class="ko ko-none">変化技（ダメージなし）</span></div>
      {/if}
    </div>
  {:else}
    <p class="muted">攻撃する側に「わざ」を入れると、ここにダメージが出ます。</p>
  {/each}

  {#if !compact}
    {#if sA !== null && sD !== null}
      <div class="speed">
        すばやさ <b>{sA}</b> 対 <b>{sD}</b>
        <span class="muted">→ {sA > sD ? `${jaSpecies(attacker.species)}が先` : sA < sD ? `${jaSpecies(defender.species)}が先` : '同速（ランダム）'}</span>
      </div>
    {/if}
    <label class="small-toggle"><input type="checkbox" bind:checked={showDesc} /> 英語の計算メモを出す（Showdownと同じ形式）</label>
  {/if}
</section>
