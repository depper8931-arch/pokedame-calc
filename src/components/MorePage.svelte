<script lang="ts">
  import { app } from '../lib/state.svelte';
  import { CONFIG, amazonUrl } from '../config';
  import { usageMonth, FORMATS } from '../lib/data';

  let installEvt: any = $state(null);
  $effect(() => {
    const h = (e: Event) => { e.preventDefault(); installEvt = e; };
    window.addEventListener('beforeinstallprompt', h);
    return () => window.removeEventListener('beforeinstallprompt', h);
  });
</script>

<section class="card">
  <div class="card-head"><span class="role">画面の色</span></div>
  <div class="chips">
    <button class="chip" class:on={app.theme === 'auto'} onclick={() => (app.theme = 'auto')}>端末に合わせる</button>
    <button class="chip" class:on={app.theme === 'light'} onclick={() => (app.theme = 'light')}>明るい</button>
    <button class="chip" class:on={app.theme === 'dark'} onclick={() => (app.theme = 'dark')}>暗い</button>
  </div>
</section>

<section class="card">
  <div class="card-head"><span class="role">ホーム画面に追加</span></div>
  <p>ホーム画面に追加すると、アプリのように開けて、電波がなくても使えます。</p>
  {#if installEvt}
    <button class="primary" onclick={() => { installEvt.prompt(); installEvt = null; }}>ホーム画面に追加する</button>
  {:else}
    <small class="muted">iPhone: 共有ボタン →「ホーム画面に追加」／ Android・PC: ブラウザのメニュー →「アプリをインストール」</small>
  {/if}
</section>

{#if CONFIG.kofiUrl || CONFIG.amazonTag}
  <section class="card support">
    <div class="card-head"><span class="role">応援する</span></div>
    <p>このアプリは全部の機能を無料で使えます。気に入ったら応援してもらえると、続ける力になります。</p>
    {#if CONFIG.kofiUrl}
      <a class="primary link-btn" href={CONFIG.kofiUrl} target="_blank" rel="noopener">☕ Ko-fi でコーヒー1杯分の応援</a>
    {/if}
    {#if CONFIG.amazonTag}
      <div class="col">
        {#each CONFIG.amazonItems as it (it.label)}
          <a class="link-row" href={amazonUrl(it)} target="_blank" rel="noopener sponsored">{it.label} <span>Amazon ›</span></a>
        {/each}
      </div>
      <small class="muted">Amazonのアソシエイトとして、当サイトは適格販売により収入を得ています。</small>
    {/if}
  </section>
{/if}

<section class="card">
  <div class="card-head"><span class="role">このアプリについて</span></div>
  <ul class="about">
    <li>ダメージ計算は Pokémon Showdown の計算式（@smogon/calc, MITライセンス）を使っています。</li>
    <li>使用率データ: {FORMATS.champions.label} {usageMonth('champions')}／{FORMATS.sv.label} {usageMonth('sv')}（Smogon統計）</li>
    <li>入力した内容やパーティは、この端末の中だけに保存されます。外には送りません。</li>
    {#if CONFIG.adsenseClient}
      <li>このサイトは Google AdSense の広告を表示しています。Google は広告の表示に Cookie を使うことがあります。パーソナライズ広告は Google の広告設定（<a href="https://adssettings.google.com/" target="_blank" rel="noopener">https://adssettings.google.com/</a>）でオフにできます。詳しくは Google のポリシー（<a href="https://policies.google.com/technologies/ads?hl=ja" target="_blank" rel="noopener">https://policies.google.com/technologies/ads?hl=ja</a>）をご覧ください。</li>
    {/if}
    <li>非公式のファンツールです。任天堂・クリーチャーズ・ゲームフリーク・株式会社ポケモンとは関係ありません。ポケモンの名前は各社の商標です。</li>
  </ul>
  {#if CONFIG.contactUrl}<a href={CONFIG.contactUrl} target="_blank" rel="noopener">不具合・要望を送る</a>{/if}
</section>
