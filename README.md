# sedori-tool

中古せどりの店頭仕入れで使う、iPhone Safari 向けの「店頭リサーチ」ツール。

- 仕様（正）：[docs/spec.md](docs/spec.md)
- 公開ページ：`index.html`（GitHub Pages で配信）

## ファイル構成

| パス | 内容 |
|---|---|
| `index.html` | 配信用の単一 HTML（ビルド生成物。直接編集しない） |
| `src/app.html` | 本体のソース |
| `vendor/` | バーコード読み取りライブラリ ZXing（@zxing/library 0.21.3, Apache-2.0）とライセンス |
| `build.mjs` | `src/app.html` に ZXing を埋め込んで `index.html` を作る |
| `tests/check.mjs` | ヘッドレス Chromium での動作確認（計算・リンク・店舗・保存・偽カメラ読み取り） |

## 更新手順

```sh
# 1. docs/spec.md を更新（仕様変更のとき）
# 2. src/app.html を編集
node build.mjs
node tests/check.mjs              # カメラ以外の確認
node tests/check.mjs bar.y4m      # 偽カメラ映像（EAN-13 4902370548495）を使う場合
```

## GitHub Pages の設定（初回のみ）

1. Settings → General → Danger Zone → Change repository visibility → Public
2. Settings → Pages → Source：Deploy from a branch → Branch：`claude/quirky-mendel-qc875b`、フォルダ `/ (root)` → Save
3. 数分後に表示される URL（`https://ytomde15.github.io/sedori-tool/`）を iPhone の Safari で開き、共有ボタン →「ホーム画面に追加」
