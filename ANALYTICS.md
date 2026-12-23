# GoatCounter（プライバシー重視）
公式の [GoatCounter /count インターフェース](https://www.goatcounter.com/help/pixel) を使用します。外部JavaScriptを読み込む代わりに、自サイトの小さな analytics.js が閲覧ページの固定パスだけを送信します。

## 初期設定
1. 所有者が https://www.goatcounter.com/signup でアカウントを作成（既存の場合は不要）。サイトのURLは config/site.json の origin と basePath から取得する。
2. GoatCounterの設定画面で、ダッシュボード閲覧をログイン済みユーザーだけに制限し、公開カウンター・公開共有・外部埋め込みを無効にする。
3. Data collectionでIndividual pageviews（個別ページビュー）を無効にし、不要なブラウザ・OS・地域・言語・画面サイズ・参照元・キャンペーンの集計を無効にする。アクセス数のみでよい場合はSessionsも無効にする。実際に表示される選択肢を確認する。
4. config/site.json の analytics.goatcounterCode に確認済みの公開アカウント名（例：my-site、URLの先頭部分）を指定し、node scripts/preflight.cjs を実行。全テスト合格後に生成物を公開し、実際のダッシュボードに計測が届くことを確認する。パスワード・APIキーは設定ファイルにもリポジトリにも置かない。
5. コードを空文字にして再生成すれば計測を停止できる。空文字の初期状態では、計測スクリプトさえ読み込まない。

## 送信内容と制限
- 送信するパラメータは固定パスだけ。独自ドメイン移行でも集計上のパスは変えない。
- URLクエリ・ハッシュ・ページタイトル・参照元・画面サイズ・クリックや個別操作は明示送信しない。Cookieを付けず、参照元を送らず、リダイレクトに追従しない。
- IPアドレス等のHTTP通信情報は提供者に伝わる。提供者の説明ではIP・完全なUser-Agentは永続保存されない。サーバー側のデータ収集設定は別途確認が必要。
- DNT、GPC、端末内の拒否設定、WebDriver、ローカル環境、別ドメイン、対象外URL、404は送信しない。ブラウザの拒否設定を尊重し、独自の追跡IDは生成しない。端末の拒否設定は端末内だけに保存する。
- 集計先は確認済みのGoatCounter HTTPSアカウントに限定。読み込み失敗は本体表示に影響しない。公式のピクセル方式はボット除外が標準JSほど精密ではないため、統計には誤差があり得る。
- 本ページは [GoatCounterのプライバシーポリシー](https://www.goatcounter.com/help/privacy) にリンクし、利用者への説明を表示する。
