# ICS Privacy Tool

GoogleカレンダーからエクスポートしたICSファイルに対して、分割・タイムゾーン変換を行い、再インポート可能にするNode.jsツールです。

## ✨ 機能
- 🎯 **1MB制限対応**: Googleカレンダーのファイルサイズ制限に対応
- ⏰ **タイムゾーン変換**: UTCからJST等への変換で「0 imported events」エラーを解決
- ✂️  **スマート分割**: VEVENTブロック単位での分割（イベントの途中で分割しない）
- 📊 **進捗表示**: 大きなファイル処理時の進捗を表示

## 📋 必要環境
- Node.js v14.0.0 以上

## 🚀 使用方法

### 基本構文
```bash
node split-ics-simple.js <input-file> [max-size-mb] [output-dir] [timezone]
```

### パラメータ
- `input-file`: 分割するICSファイル（必須）
- `max-size-mb`: 各ファイルの最大サイズ（MB）デフォルト: 1.0
- `output-dir`: 出力ディレクトリ デフォルト: 入力ファイルと同じ
- `timezone`: 変換先タイムゾーン デフォルト: 変換なし

### 実行例

```bash
```bash
# 基本的な分割（1MB制限）
node split-ics-simple.js calendar.ics

# サイズ指定と日本時間変換
node split-ics-simple.js calendar.ics 0.6 . JST

# 出力ディレクトリ指定
node split-ics-simple.js calendar.ics 1.0 ./output JST
```

## 🌍 対応タイムゾーン
- **JST, Asia/Tokyo**: 日本標準時 (+9)
- **EST**: 東部標準時 (-5)
- **PST**: 太平洋標準時 (-8)
- **GMT, UTC**: グリニッジ標準時 (0)
- **CET**: 中央ヨーロッパ時間 (+1)
- **CST**: 中央標準時 (-6)
- **MST**: 山地標準時 (-7)

## � 基本的なワークフロー
1. **エクスポート**: GoogleカレンダーからICSファイルをエクスポート
2. **処理**: このツールで分割・タイムゾーン変換を実行
3. **インポート**: 生成された複数のファイルを個別にGoogleカレンダーにインポート

## 📁 出力ファイル
入力ファイルが `calendar.ics` の場合、以下のようなファイルが生成されます：
- `calendar_part1.ics`
- `calendar_part2.ics`
- `calendar_part3.ics`
- ...

各ファイルには以下が含まれます：
- VCALENDARヘッダー
- VTIMEZONEブロック（タイムゾーン情報）
- VEVENTブロック（イベントデータ）
- VCALENDARフッター

## 📥 Google カレンダーへのインポート
1. 生成された各 `*_part*.ics` ファイルを個別にGoogleカレンダーにインポート
2. 設定 > インポートとエクスポート > インポート から各ファイルを選択
3. すべての分割ファイルをインポートすることで完全なカレンダーが復元されます

## ⚠️ 注意事項
- Node.js v14.0.0以上が必要
- ES6 Modules使用のため `package.json` に `"type": "module"` が必要
- 大容量ファイル処理時はメモリ使用量に注意
- 分割ファイルは元ファイルと同じディレクトリに出力

## 🆘 トラブルシューティング

### 「0 imported events」エラーが発生する場合
```bash
# タイムゾーン変換を指定して実行
node split-ics-simple.js calendar.ics 1.0 . JST
```

### ファイルサイズが大きすぎる場合
```bash
# より小さなサイズで分割
node split-ics-simple.js calendar.ics 0.5
```

## 📖 詳細情報
プロジェクトの詳細な技術仕様や開発履歴については [`PROJECT_OVERVIEW.md`](PROJECT_OVERVIEW.md) を参照してください。

## 📄 ライセンス
MIT License
