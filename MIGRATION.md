# ドメイン移行手順

ドメイン、運営者表記、連絡先メール、配信元は `site-config.json` だけで決まる。

| 項目 | 意味 |
| --- | --- |
| `origin` | 正規URL。canonical、OGP、構造化データ、sitemap、RSS、robots、監視に反映 |
| `previousOrigin` | 移行前のURL。転送ルールと残りの確認に使う |
| `operator` | `null` なら載せない。載せるときは `{"name":"…","url":"…"}` |
| `contactEmail` | `null` ならSNSだけを窓口として案内する |
| `hosting` | `openai-sites` / `cloudflare-pages` / `github-pages`。プライバシーページの表記に反映 |

## 切り替え

1. PCで準備済みの記事コミットとこのリポジトリの `main` を突き合わせ、足りない記事を取り込む。
2. `site-config.json` の `origin` と `hosting` を書き換え、`node build.mjs`、`node check.mjs`、`node scripts/check-ads.mjs` を通す。`check.mjs` は、公開中だった61 URL（`migration/live-paths.txt`）の移行先と、旧ドメインの残りも確認する。
3. 新しい配信先に `dist/` を公開し、新ドメインをつなぐ。`/ads.txt` と記事が開くことを確かめる。
4. AdSenseの「サイト」に新ドメインを追加し、審査をリクエストする。
5. Search Consoleに新ドメインを追加し、確認タグが変わる場合は `analytics-config.json` を直す。新しいサイトマップを送信する。
6. `node scripts/migration.mjs rule` の内容で、旧ドメインのCloudflareに301転送ルールを作る。旧ホストのDNSレコードはプロキシを有効にする。
7. `node scripts/migration.mjs check` で全URLの301と移行先を確かめ、Search Consoleの「アドレス変更」を実行する。転送は180日以上、できれば1年以上残す。
8. GA4のデータストリームのURL、InstagramとThreadsのプロフィールのリンクを新ドメインに直す。
9. `OPERATIONS.md` と `README.md` の本番URLと公開手順、定期実行の手順書を新しい公開先に合わせる。以前の公開先と `.github/workflows/pages.yml` の公開を止める。

## 戻し方

転送ルールを無効にすると旧ドメインの配信に戻る。旧配信先は、転送と新サイトを確かめるまで消さない。
