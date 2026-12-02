<script lang="ts">
  import Picker from './Picker.svelte';
  import Fold from './Fold.svelte';
  import {
    type FormatId, speciesList, itemList, abilityList, moveList, natureEntries, typeEntries,
    jaSpecies, jaItem, jaAbility, jaMove, natureJa, TYPES_JA, STATS, STAT_JA, STAT_SHORT, NATURES,
    usageOf, speciesAbilities, topSpecies, genOf,
  } from '../lib/data';
  import { defaultSet, LIMITS, evTotal, clampEv, clone, type MonSet, type Status } from '../lib/sets';
  import { statsOf } from '../lib/calc';
  import { app } from '../lib/state.svelte';

  let { role, set = $bindable(), f, showMoves = false }: { role: string; set: MonSet; f: FormatId; showMoves?: boolean } = $props();

  let detail = $state(false);
  let teamPick = $state(false);

  const lim = $derived(LIMITS[f]);
  const stats = $derived(statsOf(f, set));
  const usage = $derived(usageOf(f, set.species));
  const sp = $derived(genOf(f).species.get(set.species.toLowerCase().replace(/[^a-z0-9]/g, '') as any));
  const nat = $derived(NATURES.find((n) => n.name === set.nature));
  const total = $derived(evTotal(set));
  const teams = $derived(app.teams.filter((t) => t.format === f && t.mons.length));

  const spreadText = $derived(
    STATS.filter((k) => set.evs[k]).map((k) => STAT_SHORT[k] + set.evs[k]).join(' ') || '振りなし',
  );
  const boostText = $derived(
    STATS.filter((k) => k !== 'hp' && set.boosts[k]).map((k) => `${STAT_SHORT[k]}${set.boosts[k] > 0 ? '+' : ''}${set.boosts[k]}`).join(' '),
  );

  function pickSpecies(n: string) {
    if (!n) return;
    const hp = set.hpPct;
    set = defaultSet(f, n);
    set.hpPct = hp;
  }

  function setEv(k: (typeof STATS)[number], v: number) {
    v = clampEv(v, f);
    const others = total - set.evs[k];
    set.evs[k] = Math.max(0, Math.min(v, lim.total - others));
  }

  const STATUS: { v: Status; ja: string }[] = [
    { v: '', ja: 'なし' }, { v: 'brn', ja: 'やけど' }, { v: 'par', ja: 'まひ' }, { v: 'psn', ja: 'どく' },
    { v: 'tox', ja: 'もうどく' }, { v: 'slp', ja: 'ねむり' }, { v: 'frz', ja: 'こおり' },
  ];
</script>

<section class="card mon-card">
  <div class="card-head">
    <span class="role">{role}</span>
    {#if teams.length}
      <button class="chip" onclick={() => (teamPick = !teamPick)}>パーティから選ぶ</button>
    {/if}
  </div>

  {#if teamPick}
    <div class="team-pick">
      {#each teams as t (t.id)}
        <div class="team-pick-row">
          <small>{t.name}</small>
          <div class="chips">
            {#each t.mons as m, i (i)}
              <button class="chip" onclick={() => { const hp = set.hpPct; set = clone(m); set.hpPct = hp; teamPick = false; }}>{jaSpecies(m.species)}</button>
            {/each}
          </div>
        </div>
      {/each}
    </div>
  {/if}

  <Picker
    big
    label="ポケモン"
    value={set.species}
    display={jaSpecies(set.species) + (sp ? '　' + sp.types.map((t) => TYPES_JA[t]).join('・') : '')}
    list={() => speciesList(f)}
    prefer={topSpecies(f)}
    onpick={pickSpecies}
  />

  <div class="grid2">
    <Picker label="持ち物" value={set.item} display={jaItem(set.item)} list={() => itemList(f)} prefer={usage?.items ?? []} allowNone onpick={(n) => (set.item = n)} />
    <Picker
      label="特性"
      value={set.ability}
      display={jaAbility(set.ability)}
      list={() => abilityList(f)}
      prefer={[...new Set([...(usage?.abilities ?? []), ...speciesAbilities(f, set.species)])]}
      onpick={(n) => (set.ability = n)}
    />
  </div>

  {#if showMoves}
    <div class="grid2">
      {#each set.moves as m, i (i)}
        <Picker label={'わざ' + (i + 1)} value={m} display={jaMove(m)} list={() => moveList(f)} prefer={usage?.moves ?? []} allowNone onpick={(n) => (set.moves[i] = n)} />
      {/each}
    </div>
  {/if}

  <div class="hp-row">
    <label for="hp-{role}">今のHP</label>
    <input id="hp-{role}" type="range" min="1" max="100" bind:value={set.hpPct} />
    <span class="num">{set.hpPct}%</span>
    {#if set.hpPct < 100}<button class="chip" onclick={() => (set.hpPct = 100)}>満タン</button>{/if}
  </div>

  <Fold title="詳細（性格・{lim.name}・ランク・状態）" summary={`${natureJa(set.nature)}　${spreadText}${boostText ? '　ランク ' + boostText : ''}${set.status ? '　' + STATUS.find((s) => s.v === set.status)?.ja : ''}`} bind:open={detail}>
    <Picker
      label="性格"
      value={set.nature}
      display={natureJa(set.nature) + (nat?.plus ? `（${STAT_JA[nat.plus as 'atk']}↑ ${STAT_JA[nat.minus as 'atk']}↓）` : '')}
      list={() => natureEntries}
      prefer={NATURES.map((n) => n.name)}
      onpick={(n) => (set.nature = n)}
    />

    <div class="ev-head">
      <b>{lim.name}</b>
      <span class:over={total > lim.total}>残り {lim.total - total} / {lim.total}</span>
      <button class="chip" onclick={() => STATS.forEach((k) => (set.evs[k] = 0))}>全部0</button>
    </div>
    {#if usage?.spreads.length}
      <div class="chips">
        <small class="muted">よくある配分:</small>
        {#each usage.spreads as s (s)}
          <button class="chip" onclick={() => {
            const [n, nums] = s.split(':');
            set.nature = n;
            nums.split('/').map(Number).forEach((v, i) => (set.evs[STATS[i]] = clampEv(v, f)));
          }}>{natureJa(s.split(':')[0])} {s.split(':')[1]}</button>
        {/each}
      </div>
    {/if}
    <div class="ev-table">
      {#each STATS as k (k)}
        <div class="ev-row">
          <span class="ev-name" class:plus={nat?.plus === k} class:minus={nat?.minus === k}>{STAT_JA[k]}</span>
          <input type="range" min="0" max={lim.per} step={lim.step} value={set.evs[k]} oninput={(e) => setEv(k, +e.currentTarget.value)} />
          <input class="ev-num" type="number" min="0" max={lim.per} value={set.evs[k]} onchange={(e) => setEv(k, +e.currentTarget.value)} />
          <span class="ev-stat">{stats?.[k] ?? '-'}</span>
          {#if k !== 'hp'}
            <select class="boost" bind:value={set.boosts[k]} aria-label="{STAT_JA[k]}のランク">
              {#each [6, 5, 4, 3, 2, 1, 0, -1, -2, -3, -4, -5, -6] as b (b)}
                <option value={b}>{b > 0 ? '+' + b : b === 0 ? '±0' : b}</option>
              {/each}
            </select>
          {:else}
            <span class="boost muted">ランク</span>
          {/if}
        </div>
      {/each}
    </div>
    {#if f === 'sv'}
      <div class="ev-head"><b>個体値</b><small class="muted">ふつうは全部31</small></div>
      <div class="iv-row">
        {#each STATS as k (k)}
          <label>{STAT_SHORT[k]}<input class="ev-num" type="number" min="0" max="31" bind:value={set.ivs[k]} /></label>
        {/each}
      </div>
      <div class="grid2">
        <Picker label="テラスタイプ" value={set.teraType} display={TYPES_JA[set.teraType] ?? set.teraType} list={() => typeEntries} prefer={usage?.tera ?? []} onpick={(n) => (set.teraType = n)} />
        <button class="chip toggle" class:on={set.teraOn} onclick={() => (set.teraOn = !set.teraOn)}>{set.teraOn ? 'テラスタル中' : 'テラスタルしない'}</button>
      </div>
    {/if}
    <div class="chips">
      <small class="muted">状態:</small>
      {#each STATUS as s (s.v)}
        <button class="chip" class:on={set.status === s.v} onclick={() => (set.status = s.v)}>{s.ja}</button>
      {/each}
    </div>
  </Fold>
</section>
