# ドメイン移行手順

ドメイン、運営者表記、連絡先メール、配信元は `site-config.json` だけで決まる。

| 項目 | 意味 |
| --- | --- |
| `origin` | 正規URL。canonical、OGP、構造化データ、sitemap、RSS、robots、監視に反映 |
| `previousOrigin` | 移行前のURL。転送ルールと残りの確認に使う |
| `operator` | `null` なら載せない。載せるときは `{"name":"…","url":"…"}` |
| `contactEmail` | `null` ならSNSだけを窓口として案内する |
| `hosting` | `openai-sites` / `cloudflare-pages` / `github-pages`。プライバシーページの表記に反映 |

## 移行先

Cloudflare Pagesのプロジェクト `luna-news-jp`（`https://luna-news-jp.pages.dev`）。`luna-news` と `lunanews` は他の人が使っている。

- ビルドコマンド: `npm run build && npm run check`、出力先: `dist`、環境変数 `NODE_VERSION=22`
- 手元から出す場合: `node build.mjs && node check.mjs` のあと `npx wrangler pages deploy dist --project-name luna-news-jp --branch main`

## 切り替え

1. `node build.mjs`、`node check.mjs`、`node scripts/check-ads.mjs` を通す。`check.mjs` は、公開中だった61 URL（`migration/live-paths.txt`）の移行先と、旧ドメインの残りも確認する。
2. Cloudflare Pagesに公開し、`/ads.txt`、`/sitemap.xml`、記事、案内ページが開くことを確かめる。
3. `main` に反映する。GitHub Pagesにあった複製は、`scripts/moved.mjs` が作る移転案内だけに置き換わる。
4. `node scripts/migration.mjs rule` の内容で、旧ドメインのCloudflareに301転送ルールを作る。旧ホストのDNSレコードはプロキシを有効にする。
5. `node scripts/migration.mjs check` で全URLの301と移行先を確かめる。
6. AdSenseの「サイト」に新しいサイトを追加し、審査をリクエストする。
7. Search Consoleに新しいサイトを追加し、サイトマップを送信して「アドレス変更」を実行する。確認タグが変わる場合は `analytics-config.json` を直す。転送は180日以上、できれば1年以上残す。
8. GA4のデータストリームのURL、InstagramとThreadsのプロフィールのリンクを直す。

## 検索と広告の対象

`catalog.mjs` で決める。本文が500字未満の記事と、記事が3本に満たないカテゴリー一覧は、読めるまま `noindex` にし、サイトマップと広告から外す。加筆や追加で基準を超えると自動で戻る。

## 戻し方

転送ルールを無効にすると旧ドメインの配信に戻る。旧配信先は、転送と新サイトを確かめるまで消さない。
