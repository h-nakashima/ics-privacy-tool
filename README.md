# ICS Privacy Tool

**過去のイベントを非公開化してプライバシーを保護**しながら、Googleカレンダーの制限に対応したICSファイル処理ツールです。

## 🎯 解決する問題

### カレンダー共有時のプライバシー問題
カレンダーを他の人と共有する際の課題：
- **過去の予定**: 他の人に見せたくない過去の予定が含まれている
- **削除のジレンマ**: 削除すると後から見返せなくなってしまう
- **別カレンダーの問題**: 新しいカレンダーを作ると過去の予定と分離してしまう

**解決方法**: 過去の予定は非公開設定（枠は残す）にして、今後の予定のみを公開状態で管理

### Googleカレンダーのタイムゾーン問題
Googleカレンダーでは以下の問題が発生します：
- **エクスポート時**: 日本時間で作成した予定も強制的にUTC（協定世界時）に変換される
- **インポート時**: UTCで記録された予定は編集画面で協定世界時として表示され、日本標準時に戻らない
- **表示問題**: カレンダー表示は正しくても、編集時の時刻が9時間ずれて表示される

### ファイルサイズ制限問題  
- Googleカレンダーは**1MB以下**のICSファイルしかインポートできない
- 大量の予定があると1MBを超えてインポートが失敗する

## ✨ 機能
- 🔒 **イベント非公開化**: 指定日以前のイベントを自動的に非公開設定に変更  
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
- `--privatize-before <date>`: 指定日以前のイベントを非公開化（YYYY-MM-DD形式）
- `--privatize-all`: 全てのイベントを非公開化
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
# 【推奨】2024年1月1日以前のイベントを非公開化（プライバシー保護）
node main.js calendar.ics --privatize-before 2024-01-01 -o dist

# 【推奨】プライバシー保護 + タイムゾーン変換
node main.js calendar.ics -o dist -t Asia/Tokyo --privatize-before 2024-01-01

# 全てのイベントを非公開化（完全プライベート）
node main.js calendar.ics -o dist --privatize-all

# 複合オプション：プライバシー保護 + タイムゾーン変換 + ファイル分割
node main.js calendar.ics -s 0.8 -o dist -t Asia/Tokyo --privatize-before 2023-12-31

# 基本的な分割のみ（1MB制限対応）
node main.js calendar.ics -o dist

# 日本時間に変換 + ファイル分割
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

## 🔒 イベント非公開化機能

### 概要
- 過去の予定の**中身のみを非公開**にして、**枠は残す**
  - 今後の予定は公開設定で登録を継続する運用を想定
  - 1つのカレンダー内で過去と未来を適切に管理

### 処理内容
以下のプロパティが変更されます：
- `CLASS:PUBLIC` → `CLASS:PRIVATE`（既存のCLASSプロパティを置換）
- `TRANSP:TRANSPARENT` → `TRANSP:OPAQUE`（既存のTRANSPプロパティを置換）
- CLASSプロパティが存在しない場合、`CLASS:PRIVATE`を追加

## 📋 基本的なワークフロー
1. **エクスポート**: GoogleカレンダーからICSファイルをエクスポート
2. **プライバシー処理**: このツールで過去の予定を非公開化 + 必要に応じてタイムゾーン修正・ファイル分割を実行
   ```bash
   # 推奨：2024年1月1日以前の予定を非公開化 + タイムゾーン変換
   node main.js calendar.ics -o dist -t Asia/Tokyo --privatize-before 2024-01-01
   
   # シンプルに過去の予定のみ非公開化
   node main.js calendar.ics --privatize-before 2024-01-01 -o dist
   ```
3. **インポート**: 生成された複数のファイルを個別にGoogleカレンダーにインポート

## 📁 出力ファイル
入力ファイルが `calendar.ics` の場合、以下のようなファイルが生成されます：
- `calendar_part1.ics`
- `calendar_part2.ics`
- `calendar_part3.ics`
- ...

## 📄 ライセンス
MIT License
