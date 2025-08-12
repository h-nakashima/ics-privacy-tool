# ICS Privacy Tool

GoogleカレンダーからエクスポートしたICSファイルのタイムゾーン問題を解決し、1MB制限に対応したファイル分割を行うNode.jsツールです。

## 🎯 解決する問題

### Googleカレンダーのタイムゾーン問題
Googleカレンダーでは以下の問題が発生します：
- **エクスポート時**: 日本時間で作成した予定も強制的にUTC（協定世界時）に変換される
- **インポート時**: UTCで記録された予定は編集画面で協定世界時として表示され、日本標準時に戻らない
- **表示問題**: カレンダー表示は正しくても、編集時の時刻が9時間ずれて表示される

### ファイルサイズ制限問題  
- Googleカレンダーは**1MB以下**のICSファイルしかインポートできない
- 大量の予定があると1MBを超えてインポートが失敗する

## ✨ 機能
- 🕐 **タイムゾーン修正**: UTC→任意タイムゾーンで編集時の時刻表示を正しく修正
- 📁 **1MB制限対応**: 大容量ICSファイルを任意のサイズごとに分割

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
削除されました。シンプルなCLIインターフェースに統一されています。

### npmスクリプト
```bash
npm start              # ヘルプを表示
npm test               # テスト実行
npm run clean          # distディレクトリをクリア
```

### 実行例

```bash
# 基本的な分割（1MB制限対応）
node main.js calendar.ics -o dist

# 日本時間に変換 + ファイル分割（推奨）
node main.js calendar.ics -s 1.0 -o dist -t Asia/Tokyo

# より小さなサイズで分割
node main.js calendar.ics -s 0.8 -o dist -t Asia/Tokyo

# ヘルプを表示
node main.js --help
```

## 🔧 タイムゾーン変換の仕組み

### 変換前（Googleエクスポート形式）
```
DTSTART:20120915T013000Z  ← UTC時刻（協定世界時）
DTEND:20120915T040000Z
```

### 変換後（日本標準時）  
```
DTSTART:20120915T103000   ← JST時刻（9時間加算、Z削除）
DTEND:20120915T130000
```

この変換により、Googleカレンダーで予定を編集する際に**正しい日本時間**が表示されます。 

## 📋 基本的なワークフロー
1. **エクスポート**: GoogleカレンダーからICSファイルをエクスポート
2. **変換**: このツールでタイムゾーン修正 + ファイル分割を実行
   ```bash
   node main.js calendar.ics -o dist -t Asia/Tokyo
   ```
3. **インポート**: 生成された複数のファイルを個別にGoogleカレンダーにインポート

## 📁 出力ファイル
入力ファイルが `calendar.ics` の場合、以下のようなファイルが生成されます：
- `calendar_part1.ics`
- `calendar_part2.ics`
- `calendar_part3.ics`
- ...

## 🆘 トラブルシューティング

### ⏰ 編集時に時刻が「協定世界時」で表示される場合
**原因**: UTC→JST変換が行われていない

**解決法**:
```bash  
# Asia/Tokyoオプションを追加
node main.js calendar.ics -o dist -t Asia/Tokyo
```

### 💾 ファイルサイズが大きすぎる場合
**原因**: 1MBを超えるファイルはGoogleカレンダーにインポートできない

**解決法**:
```bash
# より小さなサイズで分割
node main.js calendar.ics -s 0.5 -o dist -t Asia/Tokyo
```

## 📄 ライセンス
MIT License
