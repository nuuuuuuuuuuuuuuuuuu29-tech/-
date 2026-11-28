# ポケットバトルアリーナ

3体ずつ編成し、技・攻撃範囲・防御を指示するターン制のブラウザゲームです。通常対戦、順位戦、町大会、カード育成、150体から選べる模擬戦を収録しています。

## 遊ぶ

[ブラウザでプレイ](https://nuuuuuuuuuuuuuuuuuu29-tech.github.io/pocket-battle-arena/)

セーブデータはブラウザ内に保存されます。以前のサイト、GitHub Pages、ローカル開発環境はそれぞれ別のセーブを持ちます。ブラウザでサイトデータを消すと、その環境のセーブも消えます。

## 手元で開発する

GitとPython 3が入ったPCで、次を実行します。ZIPで入手した場合は、展開したフォルダで最後のコマンドを実行します。

```sh
git clone https://github.com/nuuuuuuuuuuuuuuuuuu29-tech/pocket-battle-arena.git
cd pocket-battle-arena
python3 -m http.server 8000 --bind 127.0.0.1
```

Windowsで `python3` が使えない場合は、`py -3 -m http.server 8000 --bind 127.0.0.1` を使います。

ブラウザで [http://127.0.0.1:8000/](http://127.0.0.1:8000/) を開きます。HTML・CSS・JavaScriptを直接編集し、再読み込みして確認できます。ビルドや依存パッケージのインストールは不要です。サーバーは `Ctrl+C` で停止します。

| 変更したいもの | 主なファイル |
|---|---|
| 画面とレイアウト | `index.html`、`style.css` |
| 行動順・ダメージ・CPUの技選び | `game.js` |
| ユニット・技・攻撃範囲 | `data.js` |
| 自由模擬戦・自爆阻止戦 | `trial.js`、`game.js` |
| 効果音・必殺技演出・画像 | `audio.js`、`finishers.js`、`art/` |
| 大会・順位戦・対戦データ | `cups.js`、`cup-data.js`、`ranking.js`、`rank-data.js` |
| カード保存と育成 | `inventory.js`、`growth.js`、`evolution.js` |

変更後は、対戦で1ターン進めて再読み込みし、続きから遊べることを確認します。演出を変更した場合は「演出ラボ」でも確認できます。

## 公開版を更新する

このリポジトリの GitHub Pages は `main` ブランチのルートから配信します。GitHub の編集画面で直接コミットするか、手元で修正をコミットして `main` にプッシュすると公開版が更新されます。公開結果はリポジトリの **Actions** で確認できます。

別のリポジトリで公開する場合は、そのリポジトリの **Settings → Pages** で **Deploy from a branch** を選び、`main` と `/(root)` を指定します。ゲームの素材は相対パスで読み込むため、ルート配下の公開URLにも対応しています。

このリポジトリは、自爆阻止の成功表示まで実装した版を引き継いだものです。既存のキャラクター名などの権利は各権利者に帰属します。
