# ICS Privacy Tool

GoogleカレンダーからエクスポートしたICSファイルに対して、分割・タイムゾーン変換を行い、再インポート可能にするNode.jsツールです。

## ✨ 機能
- 🎯 **1MB制限対応**: Googleカレンダーのファイルサイズ制限に対応
- ⏰ **タイムゾーン変換**: UTCからAsia/Tokyo等への変換
- ✂️  **スマート分割**: VEVENTブロック単位での分割（イベントの途中で分割しない）
- 📊 **進捗表示**: 大きなファイル処理時の進捗を表示

## 📋 必要環境
- Node.js v14.0.0 以上

## 🚀 使用方法

### 基本構文
```bash
node main.js [options] <file>
```

### オプション
- `-s, --size <mb>`: 各ファイルの最大サイズ（MB）デフォルト: 1.0
- `-o, --output <dir>`: 出力ディレクトリ（デフォルト: 入力ファイルと同じ）
- `-t, --timezone <tz>`: タイムゾーン変換（IANA標準）
- `-h, --help`: ヘルプを表示
- `-V, --version`: バージョンを表示

### コマンド
- `list-timezones`: 利用可能なタイムゾーン例を表示

### npmスクリプト
```bash
npm start              # ヘルプを表示
npm run timezones      # タイムゾーン一覧を表示
npm run clean          # distディレクトリをクリア
```

### 実行例

```bash
# 基本的な分割（1MB制限、distディレクトリに出力）
node main.js calendar.ics -o dist

# サイズ指定と日本時間変換
node main.js calendar.ics -s 0.6 -o dist -t Asia/Tokyo

# タイムゾーン一覧を確認
node main.js --list-timezones

# ヘルプを表示
node main.js --help
```

## 🌍 対応タイムゾーン（IANA標準）
- **Asia/Tokyo**: 日本標準時 (UTC+9)
- **America/New_York**: 東部時間 (EST/EDT)
- **America/Los_Angeles**: 太平洋時間 (PST/PDT)
- **America/Chicago**: 中部時間 (CST/CDT)
- **America/Denver**: 山地時間 (MST/MDT)
- **Europe/London**: イギリス時間 (GMT/BST)
- **Europe/Paris**: 中央ヨーロッパ時間 (CET/CEST)
- **Europe/Berlin**: ドイツ時間 (CET/CEST)
- **Australia/Sydney**: オーストラリア東部時間
- **UTC**: 協定世界時

完全なリストは [IANA Time Zone Database](https://en.wikipedia.org/wiki/List_of_tz_database_time_zones) を参照してください。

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
node main.js calendar.ics -o dist -t Asia/Tokyo
```

### ファイルサイズが大きすぎる場合
```bash
# より小さなサイズで分割
node main.js calendar.ics -s 0.5 -o dist
```

### 出力ディレクトリが存在しない場合
```bash
# distディレクトリを事前に作成
mkdir -p dist
node main.js calendar.ics -o dist
```

## 📄 ライセンス
MIT License
