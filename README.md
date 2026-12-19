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

GA4を同意した訪問だけに読み込む方式で導入。詳細は `OPERATIONS.md` と `analytics-config.json` を参照。AdSenseの承認や収益化は未実施。広告を導入するときは、本人の既存AdSenseアカウント・審査状態・対象サイトを確認し、正しいpublisher IDと広告コードを利用する。仮のIDや広告は公開しない。広告配信・計測に合わせてプライバシーポリシー、必要な同意、ads.txtを整える。

プロフィールには同じホームURLを設定し、最新の記事を一覧から開けるようにする。SNS経由の流入・記事への移動・本文末の到達を集計する。アクセス解析への同意がない訪問は計測対象外。日次運用では実測・未取得・仮説を区別する。

## 日次運用

毎日17:30（日本時間）のCodexタスクでサイトの監視、新規公開リールと記事の対応、集客改善を実施。`OPERATIONS.md` に対象・計測先・確認手順・公開条件を保存。`node scripts/monitor.mjs` は本番HTTP確認、`python scripts/reel-candidates.py` はLuna本人と配信ログを照合した未反映候補抽出、`node scripts/check-analytics.mjs` は同意制御の確認。無人実行にはPC/Codex・認証・接続が利用できる必要がある。


## 品質チェック（第4ラウンド追加）

```powershell
python scripts/make-thumbs.py   # リール表紙の540px版（srcset用）を生成
node build.mjs
node check.mjs                  # リンク・OGP・JSON-LD・sitemap/RSS整合・alt・404 noindex
node scripts/audit-articles.mjs # 重複・出典明記・資料日付と公開日の整合（生成パイプライン側）
node --test scripts/audit-articles.test.mjs
```

CSSは `dist/site.css` に1ファイル化。記事ページにはArticle＋BreadcrumbList、
トップにはWebSite＋OrganizationのJSON-LDを出力する。
