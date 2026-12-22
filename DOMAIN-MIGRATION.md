# 独自ドメインへの移行
## 一元設定
`config/site.json` の `origin`、`basePath` が公開URL設定の唯一の編集箇所です。source/template/client JS に現在のGitHub Pages URLを書かないこと。生成後の HTML、canonical、OG URL、sitemap.xml、404.html、robots.txt にはSEO上必要な絶対URLが入ります。これらは直接手編集しないでください。

## 永続URL
`articles/<ID>/` が記事の固定パスです。データのIDは後から変えない・再利用しない。無料期間が終わった記事はIDを残し、掲載終了・noindexにして最新候補に誘導。不要になった記事も削除より retired:true を優先（データレコードを保持）。記事の外部公式リンクはサイトURLとは独立して保持します。

## 手順（実際のDNS設定・広告申請は別途）
1. 独自ドメインの所有権を確認し、ホスティング事業者のカスタムドメイン設定とDNSレコードを設定する。GitHub Pages固有の設定は [GitHub公式ガイド](https://docs.github.com/ja/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site) を参照。
2. 設定ファイルの origin を新しいHTTPSオリジンに、basePath を実際に配信されるパスへ更新（独自ドメイン直下なら空文字）。articlePrefixは変えない。
3. `node scripts/build.cjs` と `node --test tests/*.test.cjs` を実行。全URLのcanonical、OG URL、sitemap、robotsの出力を検証してから生成ファイルと設定を同時に反映。
4. 旧URLと新URLを1対1に対応させる。旧URLを制御できるホスト側で可能なら301/308恒久リダイレクトを設定し、実測する。旧プロジェクトURLのプレフィックスは独自ドメイン直下では変わるため、記事ID以下の相対パスは維持し、全体は明示的に対応づける。GitHub Pagesの自動リダイレクトが希望どおりか、複数の記事で検証する。未検証のリダイレクトを成功と扱わない。
5. 新ドメインのSearch Consoleを確認し、新しいsitemapを送信。旧・新のインデックスと404を確認。旧URLが移行している間は不用意に削除しない。 [Googleサイト移転ガイド](https://developers.google.com/search/docs/crawling-indexing/site-move-with-url-changes)
6. robots.txtはホストのルートに置くのが検索エンジンの基本。GitHub Pagesのプロジェクト下では robots.txt がそのホストルートにない点に留意する。独自ドメインに移行したときはルートが配信先になる。
7. AdSenseを使う場合はドメインが変わった際の審査・ads.txt等を別途確認。自動申請しない。

## 日次更新時のSEO品質
- データ更新後は build と tests を両方実施。canonical/OG/sitemap/記事HTML/ルート一覧を同じコミットに含める。
- 独自の具体的な楽しみ方を2段落以上用意した記事だけをインデックス対象。期限切れ、未開始、未確認、薄い紹介ページは noindex,follow でURLを維持する。これらはsitemapに含めない。ソースの説明文をコピーしない。
- テストは架空の新ドメイン `example.jp` に切り替え、記事ID/相対パス/公式リンクを保持しつつSEOの絶対URLだけ移行できることを確認する。本番ドメインは変更しない。
