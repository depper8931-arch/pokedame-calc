<script lang="ts">
  import { CONFIG } from '../config';

  // AdSense の標準レスポンシブ枠。adsenseClient が空なら何も出さない。
  const client = CONFIG.adsenseClient;
  const SRC = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`;

  $effect(() => {
    if (!client) return;
    // スクリプトは1回だけ head に足す
    if (!document.querySelector(`script[src^="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]`)) {
      const s = document.createElement('script');
      s.async = true;
      s.src = SRC;
      s.crossOrigin = 'anonymous';
      document.head.appendChild(s);
    }
    try {
      const w = window as unknown as { adsbygoogle: unknown[] };
      (w.adsbygoogle = w.adsbygoogle || []).push({});
    } catch {
      // 広告が読めなくても画面は止めない
    }
  });
</script>

{#if client}
  <div class="ad">
    <ins
      class="adsbygoogle"
      style="display:block"
      data-ad-client={client}
      data-ad-format="auto"
      data-full-width-responsive="true"
    ></ins>
  </div>
{/if}

<style>
  .ad { margin-top: 8px; }
  .ad :global(ins.adsbygoogle[data-ad-status='unfilled']) { display: none !important; }
</style>
