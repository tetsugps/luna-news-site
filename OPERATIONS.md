# LUNA NEWS 日次運用

ユーザー承認：2026-10-24。毎日のサイト監視、集客改善、新しい公開済みリールと対応記事のサイト反映を実施する。SNSへの新規投稿・再投稿とは別の処理。

## 公開先の変更（2026-12-25。この文書のほかの記述より優先）

- 新しい本番は https://luna-news-jp.pages.dev/（Cloudflare Pages、プロジェクト `luna-news-jp`）。正本はGitHubの `tetsugps/luna-news-site` の `main`。
- `main` へのpushだけでは新しい本番は更新されない（GitHub Actionsが更新するのは旧複製の移転案内だけ）。pushのあと、`node build.mjs` と `node check.mjs` を通してから `npx wrangler pages deploy dist --project-name luna-news-jp --branch main` を実行し、対象URLを読み戻す。
- 旧ドメイン https://news.t-i.jp/ の301転送は未設定。設定するまで旧サイトも表示される。残りの手順は `MIGRATION.md` の4以降。

## 対象と時間

- 本番（正規URL）：https://news.t-i.jp/ （Sites標準URL：https://luna-news-jp.tetsugps.chatgpt.site/）
- Sites project：`appgprj_6ada3cc88f6481919f838c3f25319a8b`。公開範囲はpublicを維持。
- このフォルダーは親動画リポジトリから独立したGitリポジトリ。既存Sitesのソース同期手順を使う。
- Codexのこの会話に紐づくheartbeat `luna-news`：毎日08:15・13:15・16:15 Asia/Tokyo、有効。直近の公開ログでは動画投稿が07時台・13時台・16時台に完了しているため、各投稿の少し後にサイト反映を確認する。各回で新着リールを照合し、サイト全体・GA4/Search Consoleの集計確認と集客改善は16:15の回に1日1回行う。別の配信監視タスク `ai-2` と重複させず、SNS配信の変更や通知メール送信は行わない。
- 実行にはこのPCとCodexの利用可能な実行環境・インターネット接続が必要。停止中の即時反映や常時監視は保証しない。

ドメイン、運営者表記、連絡先は `site-config.json` で決まる。ドメインの移行は `MIGRATION.md` に従う。

## 1. サイト監視

このディレクトリで `node scripts/monitor.mjs` を実行する。HTTP応答、対応記事・公式埋め込み用URL、表紙、RSS、robots、sitemap、計測ファイルを確認し、`.operations/health-latest.json` に保存する。HTTPチェックだけでは再生成功・GA受信・閲覧者数は証明できない。

新しい変更や異常がある場合はブラウザーで実表示も確認する。スマホ幅390pxでリンク・表紙・検索・横幅を確認し、変更したリールは公式iframe内の正しい投稿と再生を確認。元投稿削除やInstagram側の制限はサイト障害と区別し、元投稿リンクを残す。

## 2. 新しいリールと記事

1. `python scripts/reel-candidates.py` を実行する。親リポジトリの既存トークンと安全な読み取り専用APIを使い、毎回 `me` のusername/user_idでLunaを照合。トークンを出力しない。既定は2026-10-24以降の全記録から、未反映の取りこぼしを抽出する。明示的に --days を指定した場合だけ期間を絞る。UTC日付の配信ログと日本時間の日付を区別する。初回作成前の古い動画を新着として自動公開しない。
2. `logs/social-publishing/*.jsonl` のpublished/REELS媒体ID、Instagramの本人・媒体ID・URL・日時、`pipelines/ai-influencer/output/ready_to_post/YYYY-MM-DD/*.json` のcontent_id・主題を対応づける。READYや承認フラグだけを投稿実在の証拠としない。市場速報など別の出力経路は現時点の候補スクリプト対象外で、発見した場合は別途厳密に対応確認する。
3. メタデータの `source_articles`、`source_url`、`fact_reference` を参照し、一次資料を実際に読み直す。動画の見出しやAI要約は証拠ではない。日時、固有名詞、数字、予測/結果を確認。背景を含む独自の日本語解説を作り、転載・全文翻訳はしない。
4. `reel-articles.mjs` に既存と同じ構造で追記。slugとshortcodeとcontentIdを重複させない。元投稿と同じ `*-instagram-cover.jpg` を `assets/reels/<shortcode>.jpg` にコピーする。欠損や品質未確認、公開先不明、出典未確認は保留し、理由を記録して次回再評価する。動画の誤りは `correction` で動画直前に明記。
5. `node build.mjs` → `node check.mjs` とブラウザー確認。既存Sitesワークフローで日本語コミット・プッシュ・パッケージ・保存・本番デプロイ。デプロイ成功に加え、対象URLの表紙・記事・対応動画を読み戻す。保存成功を公開成功として扱わない。
6. 同じcontentIdが既にある場合は新規記事を増やさない。途中の公開状態が曖昧な場合は、バージョン・現在の本番を読んでから続行する。
7. サイトの通常チェックアウトに別作業の未コミット変更がある場合は、その変更を保持し、Sitesの最新リモートソースを別のクリーンなチェックアウトで開く。候補抽出は最新公開版の `dist/reels-manifest.json` を持つチェックアウトから、`python scripts/reel-candidates.py --workspace <動画リポジトリの絶対パス>` で実行する。古い開発中manifestを根拠に重複記事を公開しない。同期済み作業場所と公開SHAを通常チェックアウトの `.operations/source-state.json` に記録する。

## 3. 計測と改善

GA4の計測IDとSearch Console確認タグは公開用設定 `analytics-config.json` に保存。サイト所有者のGoogleアカウントで、LUNA NEWS専用のアカウント/プロパティを使用する。無関係な `t-i.jp` などの数値を混ぜない。ブラウザーの通常の認証済み管理画面から集計のみ読み取り、隠れた認証情報・Cookie・内部APIを抜き出さない。

- Analytics account `413303642`、property `560577022`（LUNA NEWS Web）、stream `16192340260`、measurement `G-MFK6VWWXER`。
- 管理/ホーム：https://analytics.google.com/analytics/web/#/a413303642p560577022/reports/intelligenthome
- Search Console URL-prefix：`https://news.t-i.jp/`。2026-10-30に所有権を自動確認し、`https://news.t-i.jp/sitemap.xml` を送信済み。同日の詳細画面ではサイトマップの正常処理と33ページの検出を確認。検索パフォーマンスは初回データ処理中なので、数値が表示されるまでは未取得として扱う。
- 従来の `https://luna-news-jp.tetsugps.chatgpt.site/` プロパティは別集計。正規URLの検索表示・クリックに合算しない。公開用設定の確認タグを削除しない。
- 拡張計測は無効。ページビューとサイトが送る限定イベントだけを使う。

前日と直近7日について、ユーザー/セッション/表示回数、流入元、記事別閲覧、`reel_article_open`、`article_read`、Search Consoleの検索表示/クリック/CTR/ページを可能な範囲で記録する。標準レポートの集計待ちと未取得を0から区別する。計測は同意した訪問だけなので総訪問数ではない。iframe内の動画再生はGA4で直接追跡しない。`article_read` は本文末の補足欄の表示であり、実際の読了を保証しない。

アクセス解析は許可後だけ読み込む。広告利用・Googleシグナルは無効、検索語と余分なURLクエリは送らない。プライバシーページから撤回可能。検証訪問は `?luna_test=1` でdebug扱いにし、集客成果に含めない。GA4のテストフィルタ Luna development traffic で検証アクセスを識別し、通常の集客評価では「テスト データフィルタ名」による除外比較を使う。フィルタの状態はテストで、データを破棄しない。

`.operations/YYYY-MM-DD.json` に確認時刻・対象期間・取得した集計・未取得理由・追加記事・変更1点・仮説・検証方法・デプロイID・次回比較日を保存する。個別訪問者情報は保存しない。1回に改善する仮説は原則1つ。記事追加を別にすると、例として関連リンク、見出し、記事説明、検索、表示速度のいずれか。低PVの短期変動だけで改善成功と断定しない。検索登録や集客の成果は実際の数字で評価する。

有料広告・購入・外部へのメッセージ送信・権限拡張を実施しない。無関係な作業中の変更はそのまま保持する。ネットワーク制限で通常実行が失敗した場合は、許可された経路で同じ対象の読み取り確認を行い、DNSや認証を根拠なく変更しない。

## 通知

正常で変化がない確認は通知しない。記事追加・改善完了は短く結果とURLを報告。障害・公開未確認・計測不能・必要な本人操作は、段階と証拠を区別して通知する。初回設定のテスト成功は、将来の日次実行成功の証明ではない。

## 現在の公開状態と公開手順（2026-12-19確認）

- 本番 https://news.t-i.jp/ は2026-11-12時点の内容（リール52本対応）で止まっている。2026-12-15〜19に準備した記事はこのチェックアウト（`artifacts/luna-news-claude-prepared`、ブランチ `claude/prepared-articles`）にコミット済みだが未公開。
- 記事の正本はこのチェックアウト。`apps/luna-news-site` の通常チェックアウトは2026-10-24の古い内容に編集デザイン変更が未コミットで残っているため、記事追加・監視の実行場所にしない（監視スクリプトのoriginも古く、robots.txtの誤検知が出る）。
- 未反映リールの抽出はこのチェックアウトから `python scripts/reel-candidates.py --workspace <動画リポジトリの絶対パス> --days 10` で行う。候補は出典を実際に読み直してから記事化し、表紙を `assets/reels/<shortcode>.jpg` にコピー、`node build.mjs` と `node check.mjs` を通してコミットする。
- 公開経路は2つとも現時点で手元から実行できない。
  1. ChatGPT Sites再デプロイ：Sitesのソース同期・パッケージ・公開フロー（Codex側のSitesヘルパー）が必要。プロジェクトIDは `.openai/hosting.json`。
  2. GitHub Pages移行：`artifacts/luna-news-pages-deploy` に2026-12-07時点で移行用リポジトリ（CNAME `news.t-i.jp`、59記事）を作成済みだが、リモート未設定・未push。公開にはGitHubリポジトリ作成とpush、DNS切替が要る。
- 公開後は `node scripts/monitor.mjs` で本番（originは `https://news.t-i.jp`）を読み戻し、トップに新着記事が載っていることまで確認する。保存・pushの成功を公開成功として扱わない。
- 2026-12-19夜、サイト品質改善をこのチェックアウトにコミット（未公開のまま）：関連記事を同カテゴリー優先の3件にし前後記事ナビを追加、記事ごとのOG画像（リール表紙）・Twitterカード・articleメタ、NewsArticle/BreadcrumbList/WebSite構造化データ、ホームと固定ページのtitle/description、sitemapのlastmod（確認日）とRSSの新着順・atom自己リンク、404のnoindex、preconnectと画像decoding。`node build.mjs`（81ページ）と`node check.mjs`（82 HTML・内部リンク3385件・記事76本）通過。公開時にこの改善も一緒に反映される。変更前バックアップは `artifacts/luna-news-backup-20261219-2330`（git bundle）。
