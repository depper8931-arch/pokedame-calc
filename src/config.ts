// でっぱが自分で書き換える設定。空文字のあいだは、そのリンクは画面に出ない。
export const CONFIG = {
  appName: 'ポケダメ計',
  // Ko-fi のページURL（例: https://ko-fi.com/xxxx）
  kofiUrl: 'https://ko-fi.com/cubelabtimerdepper',
  // Google AdSense のパブリッシャーID（ca-pub-...）。空なら広告を出さない。
  adsenseClient: 'ca-pub-5120940335885197',
  // AmazonアソシエイトのトラッキングID（例: xxxx-22）。審査に通ってから入れる。
  amazonTag: '',
  // おすすめ商品。asin（商品ページURLの /dp/ の後ろ10文字）か、検索ことば（keyword）のどちらか。
  amazonItems: [
    { label: 'ポケモン公式ガイドブック', keyword: 'ポケモン 公式ガイドブック' },
    { label: 'Nintendo Switch 用コントローラー', keyword: 'Nintendo Switch プロコントローラー' },
  ] as { label: string; asin?: string; keyword?: string }[],
  // 不具合の連絡先（X のURL やフォームのURL）。空なら出さない。
  contactUrl: '',
};

export function amazonUrl(it: { asin?: string; keyword?: string }): string {
  const tag = encodeURIComponent(CONFIG.amazonTag);
  if (it.asin) return `https://www.amazon.co.jp/dp/${encodeURIComponent(it.asin)}?tag=${tag}`;
  return `https://www.amazon.co.jp/s?k=${encodeURIComponent(it.keyword ?? '')}&tag=${tag}`;
}
