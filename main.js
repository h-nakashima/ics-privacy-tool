import fs from 'fs/promises';
import path from 'path';
import { Command } from 'commander';
import { DateUtils } from './utils/dateUtils.js';
import { PrivacyUtils } from './utils/privacyUtils.js';

class ICSSplitter {
  constructor(options = {}) {
    this.maxSizeBytes = options.maxSizeBytes || 1000000; // 1MB default
    this.encoding = 'utf8';
    this.targetTimezone = options.targetTimezone || null; // 変換先タイムゾーン
    this.privatizeBefore = options.privatizeBefore || null; // 指定日以前を非公開化
    this.privatizeAll = options.privatizeAll || false; // 全て非公開化
    this.dateUtils = new DateUtils(); // 日付処理ユーティリティ
    this.privacyUtils = new PrivacyUtils(); // プライバシー処理ユーティリティ
  }

  /**
   * ICSファイルを指定したサイズ制限で分割する
   * @param {string} inputFilePath - 入力ICSファイルのパス
   * @param {string} outputDir - 出力ディレクトリ（省略時は入力ファイルと同じディレクトリ）
   */
  async splitICSFile(inputFilePath, outputDir = null) {
    try {
      console.log(`🚀 ICSファイル分割を開始: ${inputFilePath}`);
      if (this.targetTimezone) {
        console.log(`⏰ タイムゾーン変換: UTC → ${this.targetTimezone}`);
      }
      
      // ファイル読み込み
      const content = await fs.readFile(inputFilePath, this.encoding);
      console.log(`📄 ファイルサイズ: ${(content.length / 1024 / 1024).toFixed(2)}MB`);
      
      // ICS構造を解析
      const parsedICS = this.parseICS(content);
      console.log(`📅 検出されたイベント数: ${parsedICS.events.length}`);
      
      // 出力ディレクトリの設定
      if (!outputDir) {
        outputDir = path.dirname(inputFilePath);
      }
      
      // 分割実行
      const splitFiles = await this.performSplit(parsedICS, inputFilePath, outputDir);
      
      // 結果表示
      this.displayResults(splitFiles);
      
      return splitFiles;
    } catch (error) {
      console.error('❌ エラーが発生しました:', error.message);
      throw error;
    }
  }

  /**
   * ICSファイルの内容を解析し、構造化されたオブジェクトを返す
   * @param {string} content - ICSファイルの内容
   */
  parseICS(content) {
    // 改行文字を正規化
    const lines = content.split(/\r?\n/);
    
    const result = {
      header: [],
      timezone: [],
      events: [],
      footer: []
    };

    let currentSection = 'header';
    let currentEvent = [];
    let eventDepth = 0;
    let timezoneDepth = 0;

    for (let i = 0; i < lines.length; i++) {
      let line = lines[i];
      
      // タイムゾーン変換を適用（イベント内の日時フィールドのみ）
      if (eventDepth > 0) {
        line = this.dateUtils.convertDateTimeField(line, this.targetTimezone);
      }
      
      // 空行も含めてそのまま保持
      if (line.trim() === 'BEGIN:VTIMEZONE') {
        currentSection = 'timezone';
        timezoneDepth = 1;
        result.timezone.push(line);
      } else if (line.trim() === 'END:VTIMEZONE') {
        result.timezone.push(line);
        timezoneDepth = 0;
        currentSection = 'header';
      } else if (timezoneDepth > 0) {
        result.timezone.push(line);
        if (line.trim().startsWith('BEGIN:')) timezoneDepth++;
        if (line.trim().startsWith('END:')) timezoneDepth--;
      } else if (line.trim() === 'BEGIN:VEVENT') {
        currentSection = 'event';
        eventDepth = 1;
        currentEvent = [line];
      } else if (line.trim() === 'END:VEVENT') {
        currentEvent.push(line);
        
        // プライバシー処理を適用
        if (this.privatizeAll || this.privatizeBefore) {
          const eventLines = [...currentEvent];
          const processedEvent = this.applyPrivacyProcessing(eventLines);
          result.events.push(processedEvent);
        } else {
          result.events.push([...currentEvent]);
        }
        
        currentEvent = [];
        eventDepth = 0;
        currentSection = 'header';
      } else if (eventDepth > 0) {
        currentEvent.push(line);
        if (line.trim().startsWith('BEGIN:')) eventDepth++;
        if (line.trim().startsWith('END:')) eventDepth--;
      } else if (line.trim() === 'END:VCALENDAR') {
        result.footer.push(line);
      } else if (currentSection === 'header') {
        result.header.push(line);
      }
    }

    return result;
  }

  /**
   * イベントにプライバシー処理を適用
   * @param {Array} eventLines - イベントの行配列
   * @returns {Array} 処理後のイベント行配列
   */
  applyPrivacyProcessing(eventLines) {
    // 全て非公開化の場合
    if (this.privatizeAll) {
      return this.privacyUtils.privatizeEvent(eventLines);
    }
    
    // 指定日以前を非公開化の場合
    if (this.privatizeBefore) {
      const eventStartDate = this.privacyUtils.extractEventStartDate(eventLines);
      if (eventStartDate && this.privacyUtils.shouldPrivatizeEvent(eventStartDate, this.privatizeBefore)) {
        return this.privacyUtils.privatizeEvent(eventLines);
      }
    }
    
    // 条件に該当しない場合はそのまま返す
    return eventLines;
  }  /**
   * 分割処理を実行
   * @param {object} parsedICS - 解析されたICS構造
   * @param {string} inputFilePath - 入力ファイルパス
   * @param {string} outputDir - 出力ディレクトリ
   */
  async performSplit(parsedICS, inputFilePath, outputDir) {
    const baseFileName = path.basename(inputFilePath, path.extname(inputFilePath));
    const splitFiles = [];
    
    // ベースコンテンツのサイズを計算（元の改行文字を保持）
    const baseContent = [
      ...parsedICS.header,
      ...parsedICS.timezone,
      ...parsedICS.footer
    ].join('\n') + '\n';
    const baseSize = Buffer.byteLength(baseContent, this.encoding);
    
    console.log(`📊 ベースサイズ (ヘッダー+タイムゾーン+フッター): ${baseSize} bytes`);
    
    let currentPart = 1;
    let currentEvents = [];
    let currentSize = baseSize;
    
    for (let i = 0; i < parsedICS.events.length; i++) {
      const event = parsedICS.events[i];
      const eventContent = event.join('\n') + '\n';
      const eventSize = Buffer.byteLength(eventContent, this.encoding);
      
      // 新しいイベントを追加してもサイズ制限を超えない場合
      if (currentSize + eventSize <= this.maxSizeBytes) {
        currentEvents.push(event);
        currentSize += eventSize;
      } else {
        // 現在のパートを保存
        if (currentEvents.length > 0) {
          const fileName = `${baseFileName}_part${currentPart}.ics`;
          const filePath = path.join(outputDir, fileName);
          
          await this.writeICSFile(filePath, parsedICS, currentEvents);
          const fileSize = await this.getFileSize(filePath);
          
          splitFiles.push({
            fileName,
            filePath,
            eventCount: currentEvents.length,
            sizeBytes: fileSize,
            sizeMB: (fileSize / 1024 / 1024).toFixed(2)
          });
          
          console.log(`✅ パート${currentPart}を作成: ${fileName} (${currentEvents.length}イベント, ${(fileSize / 1024 / 1024).toFixed(2)}MB)`);
        }
        
        // 次のパートを開始
        currentPart++;
        currentEvents = [event];
        currentSize = baseSize + eventSize;
      }
      
      // 進捗表示
      if ((i + 1) % 100 === 0 || i === parsedICS.events.length - 1) {
        const progress = ((i + 1) / parsedICS.events.length * 100).toFixed(1);
        process.stdout.write(`\r📈 処理進捗: ${progress}% (${i + 1}/${parsedICS.events.length})`);
      }
    }
    
    console.log(''); // 改行
    
    // 最後のパートを保存
    if (currentEvents.length > 0) {
      const fileName = `${baseFileName}_part${currentPart}.ics`;
      const filePath = path.join(outputDir, fileName);
      
      await this.writeICSFile(filePath, parsedICS, currentEvents);
      const fileSize = await this.getFileSize(filePath);
      
      splitFiles.push({
        fileName,
        filePath,
        eventCount: currentEvents.length,
        sizeBytes: fileSize,
        sizeMB: (fileSize / 1024 / 1024).toFixed(2)
      });
      
      console.log(`✅ パート${currentPart}を作成: ${fileName} (${currentEvents.length}イベント, ${(fileSize / 1024 / 1024).toFixed(2)}MB)`);
    }
    
    return splitFiles;
  }

  /**
   * ICSファイルを書き込み（元の形式をそのまま保持）
   * @param {string} filePath - 出力ファイルパス
   * @param {object} parsedICS - 解析されたICS構造
   * @param {array} events - 含めるイベント
   */
  async writeICSFile(filePath, parsedICS, events) {
    const contentParts = [
      ...parsedICS.header,
      ...parsedICS.timezone,
      ...events.flat(),
      ...parsedICS.footer
    ];
    
    // 元の改行文字を保持してファイルを構築
    const content = contentParts.join('\n') + '\n';
    
    await fs.writeFile(filePath, content, this.encoding);
  }

  /**
   * ファイルサイズを取得
   * @param {string} filePath - ファイルパス
   */
  async getFileSize(filePath) {
    const stats = await fs.stat(filePath);
    return stats.size;
  }

  /**
   * 結果を表示
   * @param {array} splitFiles - 分割されたファイル情報
   */
  displayResults(splitFiles) {
    console.log('\n🎉 分割完了！');
    console.log('━'.repeat(60));
    console.log(`📂 作成されたファイル数: ${splitFiles.length}`);
    console.log('🔧 処理方針: 元のプロパティを一切変更せず、分割のみ実行');
    console.log('');
    
    let totalEvents = 0;
    let totalSize = 0;
    
    splitFiles.forEach((file, index) => {
      console.log(`${index + 1}. ${file.fileName}`);
      console.log(`   イベント数: ${file.eventCount}`);
      console.log(`   サイズ: ${file.sizeMB}MB (${file.sizeBytes} bytes)`);
      console.log(`   パス: ${file.filePath}`);
      console.log('');
      
      totalEvents += file.eventCount;
      totalSize += file.sizeBytes;
    });
    
    console.log('📊 総計:');
    console.log(`   総イベント数: ${totalEvents}`);
    console.log(`   総サイズ: ${(totalSize / 1024 / 1024).toFixed(2)}MB`);
    console.log('━'.repeat(60));
    console.log('💡 各ファイルを個別にGoogleカレンダーにインポートしてください');
  }
}

// コマンドライン実行
async function main() {
  const program = new Command();
  const dateUtils = new DateUtils();

  program
    .name('ics-split')
    .description('ICSファイルを指定サイズで分割するツール')
    .version('1.0.0')
    .argument('<file>', '分割するICSファイル')
    .option('-s, --size <mb>', '各ファイルの最大サイズ(MB)', '1.0')
    .option('-o, --output <dir>', '出力ディレクトリ（デフォルト: 入力ファイルと同じ）')
    .option('-t, --timezone <tz>', 'タイムゾーン変換（IANA標準）')
    .option('--privatize-before <date>', '指定日以前のイベントを非公開化（YYYY-MM-DD形式）')
    .option('--privatize-all', '全てのイベントを非公開化')
    .addHelpText('after', `

Examples:
  $ node main.js calendar.ics
  $ node main.js calendar.ics -s 0.8
  $ node main.js calendar.ics -s 1.0 -o dist
  $ node main.js calendar.ics -s 1.0 -o dist -t Asia/Tokyo
  $ node main.js calendar.ics --timezone America/New_York -o dist
  $ node main.js calendar.ics --privatize-before 2024-01-01
  $ node main.js calendar.ics --privatize-all`)
    .action(async (file, options) => {
      const maxSizeMB = parseFloat(options.size);
      const outputDir = options.output || null;
      const timezone = options.timezone || null;
      const privatizeBefore = options.privatizeBefore || null;
      const privatizeAll = options.privatizeAll || false;

      // 入力値の検証
      if (isNaN(maxSizeMB) || maxSizeMB <= 0) {
        console.error('❌ エラー: サイズは正の数値で指定してください');
        process.exit(1);
      }

      // プライバシー日付の検証
      if (privatizeBefore && !new PrivacyUtils().isValidDate(privatizeBefore)) {
        console.error(`❌ エラー: 無効な日付形式 '${privatizeBefore}' (YYYY-MM-DD形式で入力してください)`);
        process.exit(1);
      }

      // タイムゾーンの検証
      if (timezone && !dateUtils.isValidTimezone(timezone)) {
        console.error(`❌ エラー: 無効なタイムゾーン '${timezone}'`);
        process.exit(1);
      }

      try {
        const splitter = new ICSSplitter({
          maxSizeBytes: Math.floor(maxSizeMB * 1024 * 1024),
          targetTimezone: timezone,
          privatizeBefore: privatizeBefore,
          privatizeAll: privatizeAll
        });

        await splitter.splitICSFile(file, outputDir);
      } catch (error) {
        console.error('実行エラー:', error.message);
        process.exit(1);
      }
    });

  await program.parseAsync();
}

// ファイルが直接実行された場合のみmainを実行
if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}

export default ICSSplitter;
