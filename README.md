# g2-github-widget

Even Realities G2 用の「GitHub 状況」ウィジェット（＋最小の Plugin）。

- GitHub Actions が 30 分ごとに **hachi-bit の公開情報だけ** を集めて `widget.json` を作り、GitHub Pages で公開します
  （`https://hachi-bit.github.io/g2-github-widget/widget.json`）。生成物はコミットしません。
- ウィジェット（`public/widget/manifest.json`・`layout.json`）はこの JSON を 600 秒ごとに取得して表示します。
  - Card（352×288）：header / pr / issue / ci / updated
  - Expanded（576×288）：上記 + recent（最近の動き 3 件）
- Plugin（`src/main.ts`）は同じ JSON を取得してグラスに表示するだけです。

## 開発

```powershell
npm install
npm run build          # dist/ と dist/widget/ を生成
npm run dev -- --host  # LAN から http://<PCのIP>:5173/
npx evenhub qr --url http://<PCのIP>:5173/
```

Even Hub アプリ → プロフィール → Developer hub → **Widget preview** で QR を読み取るとウィジェットを確認できます。
シミュレーターは Plugin 画面のみで、ウィジェットはプレビューできません。

## JSON をローカルで作る

```powershell
node scripts/build-widget-json.mjs site/widget.json
```
