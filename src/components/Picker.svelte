<script lang="ts">
  import Sheet from './Sheet.svelte';
  import type { Entry } from '../lib/data';

  let {
    label = '',
    value,
    display,
    list,
    prefer = [],
    allowNone = false,
    big = false,
    onpick,
  }: {
    label?: string;
    value: string;
    display: string;
    list: () => Entry[];
    prefer?: string[];
    allowNone?: boolean;
    big?: boolean;
    onpick: (name: string) => void;
  } = $props();

  let open = $state(false);
</script>

<button class="picker" class:big onclick={() => (open = true)}>
  <span class="picker-text">
    {#if label}<small>{label}</small>{/if}
    <span class:empty={!value}>{value ? display : 'タップして選ぶ'}</span>
  </span>
  <span class="picker-icon">›</span>
</button>

{#if open}
  <Sheet
    title={label || '選ぶ'}
    list={list()}
    {prefer}
    {allowNone}
    onclose={() => (open = false)}
    onpick={(n) => {
      open = false;
      onpick(n);
    }}
  />
{/if}
