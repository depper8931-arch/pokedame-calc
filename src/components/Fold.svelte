<script lang="ts">
  import type { Snippet } from 'svelte';
  let { title, summary = '', open = $bindable(false), children }: { title: string; summary?: string; open?: boolean; children: Snippet } = $props();
</script>

<div class="fold" class:open>
  <button class="fold-head" onclick={() => (open = !open)} aria-expanded={open}>
    <span class="fold-text">
      <b>{title}</b>
      {#if summary && !open}<small>{summary}</small>{/if}
    </span>
    <span class="fold-icon">{open ? '閉じる ▲' : '開く ▼'}</span>
  </button>
  {#if open}
    <div class="fold-body">{@render children()}</div>
  {/if}
</div>
