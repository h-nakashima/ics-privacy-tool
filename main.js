import fs from 'fs/promises';
import path from 'path';

class ICSSplitter {
  constructor(options = {}) {
    this.maxSizeBytes = options.maxSizeBytes || 1000000; // 1MB default
    this.encoding = 'utf8';
    this.targetTimezone = options.targetTimezone || null; // 変換先タイムゾーン
  }

  /**
   * UTCからローカルタイムゾーンに変換
   * @param {string} utcDateTime - UTC日時文字列（例: "20120915T013000Z"）
   * @param {number} offsetHours - 時差（時間）
   * @returns {string} - 変換後の日時文字列（例: "20120915T103000"）
   */
  convertUtcToLocal(utcDateTime, offsetHours) {
    if (!utcDateTime.endsWith('Z')) {
      return utcDateTime; // UTCでない場合はそのまま返す
    }

    // "20120915T013000Z" → "20120915T013000" に変換
    const dateTimeStr = utcDateTime.slice(0, -1);
    
    // 日時をパース
    const year = parseInt(dateTimeStr.substring(0, 4));
    const month = parseInt(dateTimeStr.substring(4, 6)) - 1; // 月は0から始まる
    const day = parseInt(dateTimeStr.substring(6, 8));
    const hour = parseInt(dateTimeStr.substring(9, 11));
    const minute = parseInt(dateTimeStr.substring(11, 13));
    const second = parseInt(dateTimeStr.substring(13, 15));

    // UTCのDateオブジェクトを作成
    const utcDate = new Date(Date.UTC(year, month, day, hour, minute, second));
    
    // 時差を適用
    const localDate = new Date(utcDate.getTime() + (offsetHours * 60 * 60 * 1000));

    // フォーマットして返す
    const yyyy = localDate.getUTCFullYear();
    const mm = String(localDate.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(localDate.getUTCDate()).padStart(2, '0');
    const hh = String(localDate.getUTCHours()).padStart(2, '0');
    const min = String(localDate.getUTCMinutes()).padStart(2, '0');
    const ss = String(localDate.getUTCSeconds()).padStart(2, '0');

    return `${yyyy}${mm}${dd}T${hh}${min}${ss}`;
  }

  /**
   * タイムゾーン名から時差を取得
   * @param {string} timezone - タイムゾーン名
   * @returns {number} - 時差（時間）
   */
  getTimezoneOffset(timezone) {
    const timezoneMap = {
      'JST': 9,      // Japan Standard Time
      'Asia/Tokyo': 9,
      'EST': -5,     // Eastern Standard Time
      'PST': -8,     // Pacific Standard Time
      'GMT': 0,      // Greenwich Mean Time
      'UTC': 0,      // Coordinated Universal Time
      'CET': 1,      // Central European Time
      'CST': -6,     // Central Standard Time
      'MST': -7,     // Mountain Standard Time
    };

    return timezoneMap[timezone] || 0;
  }

  /**
   * 日時フィールドを変換
   * @param {string} line - 処理する行
   * @returns {string} - 変換後の行
   */
  convertDateTimeField(line) {
    if (!this.targetTimezone) {
      return line; // タイムゾーン指定がない場合はそのまま
    }

    const offsetHours = this.getTimezoneOffset(this.targetTimezone);
    const dateTimeFields = ['DTSTART', 'DTEND', 'DTSTAMP', 'CREATED', 'LAST-MODIFIED', 'ACKNOWLEDGED', 'TRIGGER', 'X-APPLE-SUGGESTION-INFO-TIMESTAMP'];
    
    for (const field of dateTimeFields) {
      if (line.startsWith(`${field}:`)) {
        const dateTimeValue = line.substring(field.length + 1);
        const convertedValue = this.convertUtcToLocal(dateTimeValue, offsetHours);
        return `${field}:${convertedValue}`;
      }
      // パラメータ付きの場合も考慮（例: DTSTART;VALUE=DATE-TIME:）
      if (line.startsWith(`${field};`)) {
        const colonIndex = line.indexOf(':');
        if (colonIndex !== -1) {
          const prefix = line.substring(0, colonIndex + 1);
          const dateTimeValue = line.substring(colonIndex + 1);
          const convertedValue = this.convertUtcToLocal(dateTimeValue, offsetHours);
          return `${prefix}${convertedValue}`;
        }
      }
    }

    // RRULE内のUNTILパラメータを変換
    if (line.startsWith('RRULE:') && line.includes('UNTIL=')) {
      return line.replace(/UNTIL=([0-9T]+Z)/g, (match, dateTime) => {
        const convertedValue = this.convertUtcToLocal(dateTime, offsetHours);
        return `UNTIL=${convertedValue}`;
      });
    }

    return line;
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
        line = this.convertDateTimeField(line);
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
        result.events.push([...currentEvent]);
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
  const args = process.argv.slice(2);
  
  if (args.length === 0) {
    console.log('使用方法: node split-ics-simple.js <input-file> [max-size-mb] [output-dir] [timezone]');
    console.log('');
    console.log('例:');
    console.log('  node split-ics-simple.js calendar.ics');
    console.log('  node split-ics-simple.js calendar.ics 0.8');
    console.log('  node split-ics-simple.js calendar.ics 1.0 ./output');
    console.log('  node split-ics-simple.js calendar.ics 1.0 ./output JST');
    console.log('');
    console.log('パラメータ:');
    console.log('  input-file    : 分割するICSファイル');
    console.log('  max-size-mb   : 各ファイルの最大サイズ(MB) デフォルト: 1.0');
    console.log('  output-dir    : 出力ディレクトリ デフォルト: 入力ファイルと同じ');
    console.log('  timezone      : 変換先タイムゾーン デフォルト: 変換なし');
    console.log('');
    console.log('対応タイムゾーン:');
    console.log('  JST, Asia/Tokyo : 日本標準時 (+9)');
    console.log('  EST : 東部標準時 (-5)');
    console.log('  PST : 太平洋標準時 (-8)');
    console.log('  GMT, UTC : グリニッジ標準時 (0)');
    console.log('  CET : 中央ヨーロッパ時間 (+1)');
    process.exit(1);
  }
  
  const inputFile = args[0];
  const maxSizeMB = parseFloat(args[1]) || 1.0;
  const outputDir = args[2] || null;
  const timezone = args[3] || null;
  
  const splitter = new ICSSplitter({
    maxSizeBytes: Math.floor(maxSizeMB * 1024 * 1024),
    targetTimezone: timezone
  });
  
  try {
    await splitter.splitICSFile(inputFile, outputDir);
  } catch (error) {
    console.error('実行エラー:', error.message);
    process.exit(1);
  }
}

// ファイルが直接実行された場合のみmainを実行
if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}

export default ICSSplitter;
