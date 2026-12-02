<script lang="ts">
  import MonCard from './MonCard.svelte';
  import Fold from './Fold.svelte';
  import Picker from './Picker.svelte';
  import { app, newId, type Team } from '../lib/state.svelte';
  import { parseShowdown, toShowdown, defaultSet, clone } from '../lib/sets';
  import { jaSpecies, jaItem, speciesList, topSpecies, FORMATS } from '../lib/data';

  const f = $derived(app.format);
  const teams = $derived(app.teams.filter((t) => t.format === f));

  let openId = $state<string | null>(null);
  let editIdx = $state<number | null>(null);
  let importText = $state('');
  let importOpen = $state(false);
  let msg = $state('');

  const current = $derived(app.teams.find((t) => t.id === openId) ?? null);

  function flash(m: string) {
    msg = m;
    setTimeout(() => (msg = ''), 2500);
  }

  function addTeam(mons = [] as Team['mons'], name = '') {
    const t: Team = { id: newId(), name: name || `パーティ${teams.length + 1}`, format: f, mons };
    app.teams.push(t);
    openId = t.id;
    editIdx = null;
    return t;
  }

  function doImport() {
    const mons = parseShowdown(importText, f).slice(0, 6);
    if (!mons.length) return flash('読み込めませんでした。Showdownの「Export」の文字をそのまま貼ってください。');
    addTeam(mons);
    importText = '';
    importOpen = false;
    flash(`${mons.length}体を読み込みました`);
  }

  async function copy(t: Team) {
    try {
      await navigator.clipboard.writeText(toShowdown(t.mons, t.format));
      flash('Showdown形式でコピーしました');
    } catch {
      flash('コピーできませんでした');
    }
  }

  function remove(t: Team) {
    if (!confirm(`「${t.name}」を消します。元に戻せません。よろしいですか？`)) return;
    app.teams.splice(app.teams.indexOf(t), 1);
    openId = null;
  }

  function useIn(which: 'atk' | 'def', i: number) {
    if (!current) return;
    app.sides[f][which] = clone(current.mons[i]);
    app.tab = 'calc';
  }
</script>

{#if msg}<div class="toast">{msg}</div>{/if}

{#if !current}
  <section class="card">
    <div class="card-head"><span class="role">{FORMATS[f].label}のパーティ</span></div>
    {#each teams as t (t.id)}
      <button class="team-row" onclick={() => { openId = t.id; editIdx = null; }}>
        <b>{t.name}</b>
        <small>{t.mons.map((m) => jaSpecies(m.species)).join('・') || 'まだ空っぽ'}</small>
      </button>
    {:else}
      <p class="muted">まだパーティがありません。下のボタンで作るか、Showdownの文字を読み込んでください。</p>
    {/each}
    <div class="chips">
      <button class="primary" onclick={() => addTeam()}>＋ 新しいパーティ</button>
    </div>
  </section>

  <section class="card">
    <Fold title="Showdownの文字から読み込む" bind:open={importOpen}>
      <textarea bind:value={importText} rows="10" placeholder={'例:\nIncineroar @ Sitrus Berry\nAbility: Intimidate\nEVs: 32 HP / 2 Atk / 32 SpD\nCareful Nature\n- Fake Out\n- Flare Blitz'}></textarea>
      <button class="primary" onclick={doImport} disabled={!importText.trim()}>読み込む</button>
    </Fold>
  </section>
{:else}
  <section class="card">
    <div class="card-head">
      <button class="ghost" onclick={() => (openId = null)}>‹ 一覧へ</button>
      <input class="team-name" bind:value={current.name} aria-label="パーティの名前" />
    </div>
    <div class="slots">
      {#each current.mons as m, i (i)}
        <button class="slot" class:on={editIdx === i} onclick={() => (editIdx = editIdx === i ? null : i)}>
          <b>{jaSpecies(m.species)}</b>
          <small>{m.item ? jaItem(m.item) : '持ち物なし'}</small>
        </button>
      {/each}
      {#if current.mons.length < 6}
        <Picker
          label="＋ ポケモンを追加"
          value=""
          display=""
          list={() => speciesList(f)}
          prefer={topSpecies(f)}
          onpick={(n) => { if (n && current) { current.mons.push(defaultSet(f, n)); editIdx = current.mons.length - 1; } }}
        />
      {/if}
    </div>
  </section>

  {#if editIdx !== null && current.mons[editIdx]}
    <MonCard role="{editIdx + 1}体目を編集" bind:set={current.mons[editIdx]} {f} showMoves />
    <section class="card">
      <div class="chips">
        <button class="chip" onclick={() => useIn('atk', editIdx!)}>計算の「攻撃する側」に入れる</button>
        <button class="chip" onclick={() => useIn('def', editIdx!)}>計算の「受ける側」に入れる</button>
        <button class="chip danger" onclick={() => { current.mons.splice(editIdx!, 1); editIdx = null; }}>この1体を外す</button>
      </div>
    </section>
  {/if}

  <section class="card">
    <Fold title="パーティの操作" summary="コピー・複製・削除">
      <div class="chips">
        <button class="chip" onclick={() => copy(current)}>Showdown形式でコピー</button>
        <button class="chip" onclick={() => addTeam(current.mons.map(clone), current.name + 'のコピー')}>複製する</button>
        <button class="chip danger" onclick={() => remove(current)}>このパーティを消す</button>
      </div>
    </Fold>
  </section>
{/if}
