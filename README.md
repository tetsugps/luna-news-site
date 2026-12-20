# LUNA NEWS

ルナのSNSから背景・出典まで読めるニュース解説サイト。独立した静的サイトで、既存の動画生成・配信スケジュールを変更しない。

## 開発

Node.jsのみで動作。依存パッケージの追加は不要。

```powershell
node build.mjs
node check.mjs
node serve.mjs
```

`http://127.0.0.1:4318` でプレビュー。公開先・Site IDは `.openai/hosting.json` を参照。元の動画リポジトリとは別のSitesソースリポジトリで履歴管理する。

## 記事を追加する

`content.mjs` に記事を追加。slug、カテゴリー、見出し、独自の背景説明、要点、出典、公開日、資料の日付、確認日を揃える。速報・予測と一般的な解説を区別し、本文を参照資料と照合する。事実確認の終わらない記事は公開対象に入れない。出典のない自動投稿は行わない。

ビルド後にチェックを実行し、スマホ幅と記事リンクをブラウザーで確認。Sitesのソース同期・パッケージ・公開フローで更新する。既存動画は公開状態を確認してから記事に紐づける。過去の記事を新しいニュースとして扱わない。

## リールから記事への対応

`reel-articles.mjs` に記事と `reel`（Instagram shortcode、動画の見出し、投稿日、時間帯、ローカルcontent ID）をまとめて登録する。公開済みリールと元メタデータの主題を照合し、実際に投稿に用いた表紙を `assets/reels/<shortcode>.jpg` にコピーする。見た目だけが似た別動画や別の記事へ紐づけない。

トップのリール一覧は動画の投稿日順。画像を切り取らず、投稿と同じ表紙・見出し・日付で探せる。新しい記事はこの対応データの追加と公開が必要で、現時点では未審査のニュースを自動で記事公開しない。

対応記事には同じ表紙の識別欄とInstagram公式の埋め込みを表示する。Instagramが表示できない場合にも元投稿リンクと記事本文を残す。埋め込みの描画だけで再生成功とせず、公式iframe内の再生状態を実ブラウザーで確認する。外部のMetaへの接続はプライバシーページに記載している。

動画に誤表記が見つかった場合は、同じ表紙で見つけられる状態を保ち、記事の動画直前に `correction` を明記する。2026年10月23日のクリケット動画では、勝利表記・シリーズの状況・Newlandsの会場名を本文で補足訂正した。元投稿の編集・再投稿はこのサイト更新とは別に扱う。

## 広告と計測

GA4を同意した訪問だけに読み込む方式で導入。詳細は `OPERATIONS.md` と `analytics-config.json` を参照。2026年10月26日、AdSense管理画面でt-i.jpのReady・ads.txt Authorised・自動広告ON、同ドメインの欧州向け同意メッセージPublishedを確認。news.t-i.jpのトップと記事に実アカウントの広告コードを設置し、案内ページと404には設置しない。広告と解析の選択は別に扱う。ads-privacy.jsでGoogle CMPが利用可能な場合に同意変更リンクを表示する。本人確認の完了・実際の広告配信・収益発生は別途確認が必要。

プロフィールには同じホームURLを設定し、最新の記事を一覧から開けるようにする。SNS経由の流入・記事への移動・本文末の到達を集計する。アクセス解析への同意がない訪問は計測対象外。日次運用では実測・未取得・仮説を区別する。

## 日次運用

毎日17:30（日本時間）のCodexタスクでサイトの監視、新規公開リールと記事の対応、集客改善を実施。`OPERATIONS.md` に対象・計測先・確認手順・公開条件を保存。`node scripts/monitor.mjs` は本番HTTP確認、`python scripts/reel-candidates.py` はLuna本人と配信ログを照合した未反映候補抽出、`node scripts/check-analytics.mjs` は同意制御の確認。無人実行にはPC/Codex・認証・接続が利用できる必要がある。

## 現在の公開状態と公開手順（2026-12-19確認）

- 本番 https://news.t-i.jp/ は2026-11-12時点の内容（リール52本対応）で止まっている。2026-12-15〜19に準備した記事はこのチェックアウト（`artifacts/luna-news-claude-prepared`、ブランチ `claude/prepared-articles`）にコミット済みだが未公開。
- 記事の正本はこのチェックアウト。`apps/luna-news-site` の通常チェックアウトは2026-10-24の古い内容に編集デザイン変更が未コミットで残っているため、記事追加・監視の実行場所にしない（監視スクリプトのoriginも古く、robots.txtの誤検知が出る）。
- 未反映リールの抽出はこのチェックアウトから `python scripts/reel-candidates.py --workspace <動画リポジトリの絶対パス> --days 10` で行う。候補は出典を実際に読み直してから記事化し、表紙を `assets/reels/<shortcode>.jpg` にコピー、`node build.mjs` と `node check.mjs` を通してコミットする。
- 公開経路は2つとも現時点で手元から実行できない。
  1. ChatGPT Sites再デプロイ：Sitesのソース同期・パッケージ・公開フロー（Codex側のSitesヘルパー）が必要。プロジェクトIDは `.openai/hosting.json`。
  2. GitHub Pages移行：`artifacts/luna-news-pages-deploy` に2026-12-07時点で移行用リポジトリ（CNAME `news.t-i.jp`、59記事）を作成済みだが、リモート未設定・未push。公開にはGitHubリポジトリ作成とpush、DNS切替が要る。
- 公開後は `node scripts/monitor.mjs` で本番（originは `https://news.t-i.jp`）を読み戻し、トップに新着記事が載っていることまで確認する。保存・pushの成功を公開成功として扱わない。

## 2026-12-20 第2ラウンド（未公開）

- リール表紙サムネイル: 一覧・カード・リール探しは幅540px版
  （`assets/reels-thumb/`、原寸比79%減、平均223KB→48KB）を
  `srcset` で配信し、記事ページの表紙は原寸のまま。新しい表紙を
  追加したら `python3 scripts/make-thumbs.py`（要Pillow）で再生成する。
  画像に `decoding="async"`、eager画像に `fetchpriority="high"`。
- 記事一覧UX: 初期24件＋「もっと見る」（全カードはHTMLに残る）、
  検索のひらがな/カタカナ・全角半角吸収と複数語AND、日本語変換中の
  再描画抑止、絞り込み状態のURL共有・復元（`?q=&cat=`）、
  `/` キーで検索フォーカス、Escで検索クリア。カード番号のゼロ埋め修正。
- 検証強化（`check.mjs`）: canonical/title/description の重複・
  絶対URL・長さ、img の alt/width/height/loading、target=_blank の
  noopener、slug形式、出典URL、サムネイル存在、sitemap/RSSと
  ページ・記事数の整合。監査レポート `node scripts/audit.mjs`
  （容量・カテゴリ/月別分布・鮮度・短いdescription警告）。
- 印刷用スタイル（ナビ・検索・関連記事を除く）。
- 固定ページのmeta descriptionは専用文に差し替え済み（第3ラウンドで404も含め40字以上に統一）。

## 2026-12-20 第3ラウンド（未公開）

- 記事品質監査 `node scripts/audit-articles.mjs`（`npm run audit:articles`）を追加。
  タイトル/description重複・長さ、出典件数・AMP版URL、カテゴリー分布、
  半角%等の表記揺れ、本文の短さ、似たタイトルを機械検出する（事実の正誤は判定しない）。
  2026-12-20時点: 重複0件、description 47〜90字（50字未満8件）、出典1件のみ8件、
  AMP版出典URL3件、本文500字未満16件が編集判断の残課題。
- カテゴリーを13種から7種に統合（国際→国際情勢、世界経済・暮らしと経済→経済、
  環境・経済・気候・健康→環境・科学、AI・テクノロジー→テクノロジー）。
  新規記事もこの7種（国際情勢/スポーツ/経済/環境・科学/テクノロジー/教育/
  ニュースの読み方）から選ぶ。教育・ニュースの読み方は各1件で残置。
- カテゴリー一覧ページ `/category/<slug>/` を新設（CollectionPage/ItemList/
  BreadcrumbList構造化データ、sitemap掲載）。記事パンくず・関連記事見出し・
  ホームからリンクし、パンくず構造化データも3階層化。
- 関連記事を「同カテゴリーの新着順」から、見出し・要点・節見出しの
  2-gram共有数＋同カテゴリー加点＋新しさのスコア順に変更（同カテゴリー最低1件）。
- 検索対象に要点・節見出し・出典名（カード）とdescription（リール）を追加。
  正規化で長音・中黒・句読点等の有無も吸収。
- 固定ページにAboutPage/ContactPage/WebPage＋BreadcrumbList構造化データを追加。
  OGPに画像寸法・種別、Twitterカードに画像altを追加。404のdescriptionを拡充。
- 表記統一: 本文の半角%を全角％に（出典URL内は対象外、checkで再発防止）。
