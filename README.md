# kotoeri-harness-extension

Chrome / Arc / Safari 向けの Manifest V3 ブラウザ拡張です。X・Threads・Discord Web での「いいね・ブックマーク・投稿」や、しっかり読んだ Web 記事・Wikipedia のテキストをローカルで動作する [`kotoeri-harness daemon`](https://github.com/ichl01/kotoeri-harness)（`http://127.0.0.1:48123/ingest`）へ送信します。

## 特徴とプライバシー設計

- **完全ローカル送信**: 通信先は `http://127.0.0.1:<port>` のみで、外部サーバーには一切送信しません。
- **シークレットウィンドウ除外**: `chrome.extension.inIncognitoContext` が有効なタブでは動作しません。
- **自動フィルタ**: URL 単体・トークンや API キーらしい文字列・パスワード入力欄の内容を除外してから送信します。
- **`<ruby>` タグ展開**: Web ページ内の `<ruby>漢字<rt>かんじ</rt></ruby>` を `漢字（かんじ）` 形式に展開して送るため、`RuleBasedExtractor` がそのまま正確な読みとして取り込めます。

## ビルド

```bash
npm install
npm run build
```

`dist/` ディレクトリにビルド済みファイルと `manifest.json` が出力されます。

## Chrome / Arc への読み込み手順

1. 先に Mac 側でローカルデーモンを起動しておきます。
   ```bash
   kotoeri-harness daemon --port 48123 --wiki
   ```
2. Chrome または Arc で `chrome://extensions` を開きます。
3. 右上の **デベロッパー モード** をオンにします。
4. **パッケージ化されていない拡張機能を読み込む** をクリックし、このリポジトリの `dist/` フォルダを選択します。
5. 拡張機能のポップアップを開き、ステータスが緑色の `Connected` になっていれば完了です。

## Safari への読み込み手順（macOS + Xcode が必要）

Safari はフォルダ単位の拡張読み込みに対応していないため、Apple 公式の `safari-web-extension-converter` で macOS アプリとしてラップします。

1. `npm install && npm run build:safari` を実行すると、`./safari/kotoeri-harness Extension/` に Xcode プロジェクトが生成されます。
2. 生成された `.xcodeproj` を Xcode で開き、ビルド・実行します。
3. Safari の **設定 > 拡張機能** で `kotoeri-harness Extension` を有効にし、「すべての Web サイト」のアクセスを許可します。
   - 開発版として unsigned の拡張を動かす場合は、Safari の **設定 > 詳細 > Web デベロッパ用の機能を表示** をオンにし、**開発 > 署名されていない拡張機能を許可** にチェックを入れてください。

## テスト

```bash
npm test
```
