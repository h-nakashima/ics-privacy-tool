import { test, describe } from 'node:test';
import assert from 'node:assert';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import ICSSplitter from '../main.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe('ICSSplitter（リファクタリング後）', () => {
  describe('constructor', () => {
    test('ICSSplitterインスタンスを正しく作成する', () => {
      const splitter = new ICSSplitter();
      assert.ok(splitter instanceof ICSSplitter);
      assert.strictEqual(splitter.maxSizeBytes, 1000000);
      assert.strictEqual(splitter.encoding, 'utf8');
      assert.strictEqual(splitter.targetTimezone, null);
      assert.ok(splitter.dateUtils);
    });

    test('オプションを指定してインスタンスを作成する', () => {
      const options = {
        maxSizeBytes: 500000,
        targetTimezone: 'Asia/Tokyo'
      };
      const splitter = new ICSSplitter(options);
      assert.strictEqual(splitter.maxSizeBytes, 500000);
      assert.strictEqual(splitter.targetTimezone, 'Asia/Tokyo');
    });
  });

  describe('parseICS', () => {
    test('基本的なICSファイルを解析する', () => {
      const splitter = new ICSSplitter();
      const icsContent = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:Test
BEGIN:VEVENT
UID:test1@example.com
DTSTART:20120915T013000Z
DTEND:20120915T023000Z
SUMMARY:Test Event
END:VEVENT
END:VCALENDAR`;

      const result = splitter.parseICS(icsContent);
      
      assert.strictEqual(result.events.length, 1);
      assert.ok(result.header.includes('BEGIN:VCALENDAR'));
      assert.ok(result.footer.includes('END:VCALENDAR'));
      assert.ok(result.events[0].includes('BEGIN:VEVENT'));
      assert.ok(result.events[0].includes('END:VEVENT'));
    });

    test('複数のイベントを含むICSファイルを解析する', () => {
      const splitter = new ICSSplitter();
      const icsContent = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:Test
BEGIN:VEVENT
UID:test1@example.com
DTSTART:20120915T013000Z
SUMMARY:Event 1
END:VEVENT
BEGIN:VEVENT
UID:test2@example.com
DTSTART:20120916T013000Z
SUMMARY:Event 2
END:VEVENT
END:VCALENDAR`;

      const result = splitter.parseICS(icsContent);
      
      assert.strictEqual(result.events.length, 2);
    });

    test('タイムゾーン情報を含むICSファイルを解析する', () => {
      const splitter = new ICSSplitter();
      const icsContent = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:Test
BEGIN:VTIMEZONE
TZID:Asia/Tokyo
BEGIN:STANDARD
DTSTART:20070101T000000
TZOFFSETFROM:+0900
TZOFFSETTO:+0900
TZNAME:JST
END:STANDARD
END:VTIMEZONE
BEGIN:VEVENT
UID:test1@example.com
DTSTART:20120915T013000Z
SUMMARY:Event 1
END:VEVENT
END:VCALENDAR`;

      const result = splitter.parseICS(icsContent);
      
      assert.strictEqual(result.events.length, 1);
      assert.ok(result.timezone.length > 0);
      assert.ok(result.timezone.includes('BEGIN:VTIMEZONE'));
      assert.ok(result.timezone.includes('END:VTIMEZONE'));
    });

    test('タイムゾーン変換を適用してICSファイルを解析する', () => {
      const splitter = new ICSSplitter({ targetTimezone: 'Asia/Tokyo' });
      const icsContent = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:Test
BEGIN:VEVENT
UID:test1@example.com
DTSTART:20120915T013000Z
DTEND:20120915T023000Z
SUMMARY:Test Event
END:VEVENT
END:VCALENDAR`;

      const result = splitter.parseICS(icsContent);
      
      // イベント内の日時フィールドが変換されていることを確認
      const eventLines = result.events[0];
      const dtstart = eventLines.find(line => line.startsWith('DTSTART:'));
      const dtend = eventLines.find(line => line.startsWith('DTEND:'));
      
      // UTC+9時間でAsia/Tokyoに変換されているはず
      assert.strictEqual(dtstart, 'DTSTART:20120915T103000');
      assert.strictEqual(dtend, 'DTEND:20120915T113000');
    });
  });

  describe('統合テスト', () => {
    test('テスト用のICSファイルを作成して分割テストを実行', async () => {
      const testDir = path.join(__dirname, 'temp');
      const testFile = path.join(testDir, 'test.ics');
      
      // テストディレクトリを作成
      await fs.mkdir(testDir, { recursive: true });
      
      try {
        // 大きなICSファイルを作成（複数のイベント）
        const events = [];
        for (let i = 0; i < 10; i++) {
          events.push(`BEGIN:VEVENT
UID:test${i}@example.com
DTSTART:2012091${i % 10}T013000Z
DTEND:2012091${i % 10}T023000Z
SUMMARY:Test Event ${i}
DESCRIPTION:This is a test event ${i} with some description text.
LOCATION:Test Location ${i}
END:VEVENT`);
        }
        
        const icsContent = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:Test Calendar
CALSCALE:GREGORIAN
METHOD:PUBLISH
${events.join('\n')}
END:VCALENDAR`;
        
        await fs.writeFile(testFile, icsContent);
        
        // 小さなサイズ制限で分割
        const splitter = new ICSSplitter({
          maxSizeBytes: 1000, // 1KB制限
          targetTimezone: 'Asia/Tokyo'
        });
        
        const splitFiles = await splitter.splitICSFile(testFile, testDir);
        
        // 分割されたファイルが作成されていることを確認
        assert.ok(splitFiles.length > 1, '複数のファイルに分割されるべき');
        
        // 分割されたファイルが実際に存在することを確認
        for (const file of splitFiles) {
          const fileExists = await fs.access(file.filePath).then(() => true).catch(() => false);
          assert.ok(fileExists, `分割ファイル ${file.fileName} が存在すること`);
          
          // ファイル内容が有効なICSであることを確認
          const content = await fs.readFile(file.filePath, 'utf8');
          assert.ok(content.startsWith('BEGIN:VCALENDAR'), 'ICSファイルはBEGIN:VCALENDARで始まること');
          assert.ok(content.endsWith('END:VCALENDAR\n'), 'ICSファイルはEND:VCALENDARで終わること');
          
          // タイムゾーン変換が適用されていることを確認
          if (content.includes('DTSTART:')) {
            // 元のUTC時間（013000Z）がAsia/Tokyo（103000）に変換されているかチェック
            assert.ok(!content.includes('013000Z'), 'UTC時間が変換されているべき');
            assert.ok(content.includes('103000'), 'Asia/Tokyo時間に変換されているべき');
          }
        }
        
      } finally {
        // テストファイルを削除
        try {
          const files = await fs.readdir(testDir);
          for (const file of files) {
            await fs.unlink(path.join(testDir, file));
          }
          await fs.rmdir(testDir);
        } catch (error) {
          console.warn('テストファイルの削除に失敗:', error.message);
        }
      }
    });

    test('タイムゾーン変換なしでの分割テストを実行', async () => {
      const testDir = path.join(__dirname, 'temp2');
      const testFile = path.join(testDir, 'test-no-tz.ics');
      
      // テストディレクトリを作成
      await fs.mkdir(testDir, { recursive: true });
      
      try {
        const icsContent = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:Test Calendar
BEGIN:VEVENT
UID:test1@example.com
DTSTART:20120915T013000Z
DTEND:20120915T023000Z
SUMMARY:Test Event
END:VEVENT
END:VCALENDAR`;
        
        await fs.writeFile(testFile, icsContent);
        
        // タイムゾーン指定なしで分割
        const splitter = new ICSSplitter({
          maxSizeBytes: 200 // 小さなサイズで確実に分割
        });
        
        const splitFiles = await splitter.splitICSFile(testFile, testDir);
        
        assert.ok(splitFiles.length >= 1, '少なくとも1つのファイルが作成されるべき');
        
        // UTC時間がそのまま保持されていることを確認
        const content = await fs.readFile(splitFiles[0].filePath, 'utf8');
        assert.ok(content.includes('013000Z'), 'UTC時間がそのまま保持されているべき');
        
      } finally {
        // テストファイルを削除
        try {
          const files = await fs.readdir(testDir);
          for (const file of files) {
            await fs.unlink(path.join(testDir, file));
          }
          await fs.rmdir(testDir);
        } catch (error) {
          console.warn('テストファイルの削除に失敗:', error.message);
        }
      }
    });
  });

  describe('DateUtilsの統合', () => {
    test('DateUtilsクラスが正しく統合されている', () => {
      const splitter = new ICSSplitter({ targetTimezone: 'Asia/Tokyo' });
      
      // DateUtilsインスタンスが作成されていることを確認
      assert.ok(splitter.dateUtils);
      assert.ok(typeof splitter.dateUtils.convertDateTimeField === 'function');
      assert.ok(typeof splitter.dateUtils.convertUtcToLocal === 'function');
      assert.ok(typeof splitter.dateUtils.isValidTimezone === 'function');
    });

    test('手動の日付処理メソッドが削除されている', () => {
      const splitter = new ICSSplitter();
      
      // リファクタリング前の手動メソッドが存在しないことを確認
      assert.strictEqual(typeof splitter.convertUtcToLocal, 'undefined');
      assert.strictEqual(typeof splitter.getTimezoneOffset, 'undefined');
      assert.strictEqual(typeof splitter.convertDateTimeField, 'undefined');
      
      // 新しいメソッドがDateUtilsに移動していることを確認
      assert.strictEqual(typeof splitter.dateUtils.convertUtcToLocal, 'function');
      assert.strictEqual(typeof splitter.dateUtils.convertDateTimeField, 'function');
    });
  });
});
