# 日替わり提案 / 編集・更新ルール
## 推奨基準
- 第一候補は「今すぐ楽しめる・何が無料か明確・次のクリック先が明確」。作品の詳細一覧でなく、本文・ゲーム・視聴画面が公開されていれば直接リンクを選ぶ。
- 原則として購入・有料契約の必要なし。アプリ・会員登録・広告・送料・交通費・年齢・抽選が必要な場合は条件欄に明記。購入必須や自動更新の無料体験は掲載しない。
- 引換券・試供品は条件付きならメイン外のカテゴリに分類。作品の画像・本文・動画をコピーしない。
- 期間限定である場合は作品の個別ページを確認する。キャンペーン全体の終了日と、個別の無料読書の終了日は異なる場合がある。日時が未確認なら期限を捏造しない。
- 外出系は実際に無料なのが入場料か体験かを明記。年末年始・休館・事前予約・開催中止を確認し、営業保証はしない。地域を記録する。
## 主要公式ソース候補（更新開始前に毎回確認）
- 少年ジャンプ＋: https://shonenjumpplus.com/
- ebookjapan 無料漫画: https://ebookjapan.yahoo.co.jp/free/
- 青空文庫: https://www.aozora.gr.jp/ （作品のXHTML本文に直接リンク）
- Epic Games Store: https://store.epicgames.com/free-games?lang=ja （個別の無料本編商品ページで価格・期限確認）
- Google Doodles: https://doodles.google/ （プレイ可能な公式ゲーム）
- サンライズワールド: https://www.sunrise-world.net/news/ （期間限定公式配信スケジュール）
- TVer: https://tver.jp/ （具体的な無料配信番組・配信期限）
- e国宝: https://emuseum.nich.go.jp/ （作品別鑑賞ページ）
- 公共施設・地方自治体の公式イベントページ
- メーカー公式サンプル/クーポンキャンペーン（個人情報入力や抽選条件を分けて記載）
## データ更新
`data.js` は JSON を `window.HIMA_DATA = ...;` で包む。既存のIDは変更せず、日本時間の今日の日付を schedule に登録。
- 必須: id, title, category, symbol, minutes, description, conditions, source, url, checked。
- 任意: cta（行動別ボタン）, startsAt/endsAt（ISO 8601 タイムゾーンあり）, region, kind（claim/sample）, fallbackOnly。
- 期限は終了時刻を排他境界として扱う。例：12/31の終日までなら翌1/1 00:00+09:00。
- checked は各項目の公式確認実施日。最新の確認をした項目だけその日付を更新。14日を過ぎた項目は未確認扱いで非表示。更新のない日に「更新済み」と表示しない。
- `node scripts/preflight.cjs` を実行し、検証成功後にリリース。
- 更新後、GitHub Pagesで main が反映されたか確認。無料条件が確認できなければ候補を維持し、価格や期限を推測して増やさない。

## v3からの更新ルール
- データ更新後に `node scripts/build.cjs` を必ず実行し、記事HTML、sitemap、robots、article-routes.json、トップの生成物を同じコミットに含める。記事ID・パスは変更しない。削除は retired:true で記録を保持。
- 新規記事の index 対象にする場合は editorial 配列に、実際の利用手順・楽しみ方など独自の役立つ情報を2段落以上記載する（ただの言い換えで水増ししない）。
- ドメインは config/site.json のみを利用。日次更新では設定を変更しない。


## 毎朝の公開前チェック（v4）
1. 最新 main を取得し、既存IDと公開パスを保持。新規候補を公式の個別ページで確認する。
2. 今日の schedule に具体的な主提案を1件登録。確認できた項目だけ checked を更新（サイト全体の checked は実際の情報確認日）。既存の過去スケジュールは残す。
3. `node scripts/preflight.cjs` を実行。既存公開ルートの消失、日付や青空文庫本文URLの誤り、無効な今日の提案を検知し、全ページを生成して全テストを通す。テスト用データは固定とし、日次編集ではテストを書き換えない。
4. 差分に意図しない変更がないか確認。データと生成物を同一コミットにし、最新 main と衝突したら現行内容と統合する。公開後はトップと追加記事、サイトマップを開いて確認する。
5. HTTP 200 は無料条件の証明ではない。作品ページの無料範囲と終了境界を人またはAIが毎回読み取る。条件不明・期限切れ・購入必須の情報は公開候補にしない。

追加の公式ソース：国立国会図書館電子展示会 https://www.ndl.go.jp/d_exhibitions 、Google Arts & Culture ゲーム https://artsandculture.google.com/play 。
