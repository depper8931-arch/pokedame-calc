# ポケダメ計（Web版）

Unity版 PokeDoubleCalc を Web アプリに作り直したもの。Svelte 5 + TypeScript + Vite、計算は @smogon/calc（MIT）。

## よく使うコマンド（このフォルダで実行）
- `npm run dev` … 試しに動かす（http://127.0.0.1:5173）
- `npm run build` … 公開用ファイルを `dist` に作る
- `npm run data` … Unity版の PokeData から日本語名・使用率を作り直す（使用率を更新したとき）

- `npm run update` … ネットから最新の使用率と、新しいポケモン・技・持ち物・特性の日本語名を取り込む

## 公開（GitHub Pages・無料）
- `main` に push すると、`.github/workflows/deploy.yml` が自動でビルドして公開する。
- 初回だけ GitHub のリポジトリ設定 → Pages → Source を「GitHub Actions」にする。

## データの自動更新
- `.github/workflows/update-data.yml` が毎週月曜 朝6時（日本時間）に動く。
  1. 計算ライブラリ @smogon/calc を最新にする（新ポケモン・新技・新持ち物はここから入る）
  2. Smogon の最新の使用率を取る（新しいレギュレーションも自動で見つける）
  3. 足りない日本語名を PokeAPI から足す
  4. 型チェックとビルドが通ったときだけコミット → サイトも自動で更新
- Discord に知らせたいときは、リポジトリの Settings → Secrets → Actions に `DISCORD_WEBHOOK` を入れる。
- 手で今すぐ動かす: GitHub の Actions タブ →「データ自動更新」→ Run workflow。

## 計算タブの使い方
- 「攻撃」＝自分が殴る、「防御」＝相手に殴られる、「計算結果」＝両方の実数値と結果のまとめ。
- 「相手の持ち物を予想」に実際のダメージ（数字かHPの%）を入れると、合う持ち物と配分を逆算する。

## 収益リンク
`src/config.ts` に Ko-fi の URL と Amazon アソシエイトのIDを入れて build し直すと、「その他」タブに出る（空なら出ない）。

## 次の段階（予定）
2. ダブルの盤面（4体）・型推定・逆算調整
3. 対戦シミュ＋最善手、選出、環境分析
4. スクショ読み取り、配信用画面
