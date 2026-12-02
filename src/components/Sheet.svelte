<script lang="ts">
  import { search, type Entry } from '../lib/data';

  let {
    title,
    list,
    prefer = [],
    allowNone = false,
    onpick,
    onclose,
  }: {
    title: string;
    list: Entry[];
    prefer?: string[];
    allowNone?: boolean;
    onpick: (name: string) => void;
    onclose: () => void;
  } = $props();

  let q = $state('');
  let input: HTMLInputElement;
  const results = $derived(search(list, q, 50, prefer));

  $effect(() => {
    input?.focus();
  });

  function key(e: KeyboardEvent) {
    if (e.key === 'Escape') onclose();
    if (e.key === 'Enter' && results[0]) onpick(results[0].name);
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions -->
<div class="scrim" role="presentation" onclick={(e) => e.target === e.currentTarget && onclose()}>
  <div class="sheet" role="dialog" aria-label={title}>
    <div class="sheet-head">
      <b>{title}</b>
      <button class="ghost" onclick={onclose}>閉じる</button>
    </div>
    <input
      bind:this={input}
      bind:value={q}
      onkeydown={key}
      class="sheet-search"
      placeholder="名前を入力（ひらがな・カタカナ・英語OK）"
      autocomplete="off"
    />
    <div class="sheet-list">
      {#if allowNone && !q}
        <button class="sheet-item" onclick={() => onpick('')}><span>なし</span></button>
      {/if}
      {#if !q && prefer.length}
        <div class="sheet-hint">よく使われている順</div>
      {/if}
      {#each results as e (e.name)}
        <button class="sheet-item" onclick={() => onpick(e.name)}>
          <span>{e.ja}</span>
          {#if e.sub}<small>{e.sub}</small>{/if}
        </button>
      {:else}
        <div class="sheet-hint">{q ? '見つかりませんでした。別の書き方で試してください。' : '名前の一部を入れると候補が出ます。'}</div>
      {/each}
    </div>
  </div>
</div>
