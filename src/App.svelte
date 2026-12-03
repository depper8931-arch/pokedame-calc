<script lang="ts">
  import CalcPage from './components/CalcPage.svelte';
  import TeamsPage from './components/TeamsPage.svelte';
  import MorePage from './components/MorePage.svelte';
  import AdSlot from './components/AdSlot.svelte';
  import { app, save } from './lib/state.svelte';
  import { FORMATS, type FormatId } from './lib/data';
  import { CONFIG } from './config';

  // 変わったら少し待って保存
  let timer: ReturnType<typeof setTimeout>;
  $effect(() => {
    JSON.stringify([app.format, app.theme, app.sides, app.field, app.teams]);
    clearTimeout(timer);
    timer = setTimeout(save, 300);
  });

  $effect(() => {
    const root = document.documentElement;
    if (app.theme === 'auto') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', app.theme);
  });

  const TABS = [
    { id: 'calc', label: '計算', icon: '⚔' },
    { id: 'team', label: 'パーティ', icon: '☰' },
    { id: 'more', label: 'その他', icon: '⋯' },
  ] as const;
</script>

<header class="top">
  <h1>{CONFIG.appName}</h1>
  <div class="seg" role="tablist" aria-label="ルール">
    {#each Object.entries(FORMATS) as [id, fm] (id)}
      <button role="tab" aria-selected={app.format === id} class:on={app.format === id} onclick={() => (app.format = id as FormatId)}>{fm.label}</button>
    {/each}
  </div>
</header>
<p class="format-note">{FORMATS[app.format].note}</p>

<main>
  {#if app.tab === 'calc'}
    <CalcPage />
  {:else if app.tab === 'team'}
    <TeamsPage />
  {:else}
    <MorePage />
  {/if}
  {#key app.tab}
    <AdSlot />
  {/key}
</main>

<nav class="tabs">
  {#each TABS as t (t.id)}
    <button class:on={app.tab === t.id} onclick={() => { app.tab = t.id; window.scrollTo(0, 0); }}>
      <span class="ti">{t.icon}</span>{t.label}
    </button>
  {/each}
</nav>
