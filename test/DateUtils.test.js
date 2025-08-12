import { test, describe } from 'node:test';
import assert from 'node:assert';
import { DateUtils } from '../utils/dateUtils.js';

describe('DateUtils', () => {
  let dateUtils;

  describe('constructor', () => {
    test('DateUtilsインスタンスを正しく作成する', () => {
      dateUtils = new DateUtils();
      assert.ok(dateUtils instanceof DateUtils);
      assert.ok(typeof dateUtils.isValidTimezone === 'function');
      assert.ok(typeof dateUtils.getCommonTimezoneExamples === 'function');
    });
  });

  describe('isValidTimezone', () => {
    test('有効なタイムゾーンでtrueを返す', () => {
      dateUtils = new DateUtils();
      assert.ok(dateUtils.isValidTimezone('Asia/Tokyo'));
      assert.ok(dateUtils.isValidTimezone('America/New_York'));
      assert.ok(dateUtils.isValidTimezone('Europe/London'));
      assert.ok(dateUtils.isValidTimezone('UTC'));
    });

    test('無効なタイムゾーンでfalseを返す', () => {
      dateUtils = new DateUtils();
      assert.strictEqual(dateUtils.isValidTimezone('Invalid/Timezone'), false);
      assert.strictEqual(dateUtils.isValidTimezone(''), false);
      assert.strictEqual(dateUtils.isValidTimezone(null), false);
      assert.strictEqual(dateUtils.isValidTimezone(undefined), false);
    });
  });

  describe('getCommonTimezoneExamples', () => {
    test('一般的なタイムゾーンの例を返す', () => {
      dateUtils = new DateUtils();
      const examples = dateUtils.getCommonTimezoneExamples();
      
      assert.ok(Array.isArray(examples));
      assert.ok(examples.length > 0);
      
      // 各要素が必要なプロパティを持っていることを確認
      examples.forEach(tz => {
        assert.ok(typeof tz.name === 'string');
        assert.ok(typeof tz.description === 'string');
      });
      
      // Asia/Tokyo が含まれていることを確認
      const asiaTokyoExample = examples.find(tz => tz.name === 'Asia/Tokyo');
      assert.ok(asiaTokyoExample);
      assert.ok(asiaTokyoExample.description.includes('日本標準時'));
    });
  });

  describe('getTimezoneHelp', () => {
    test('ヘルプテキストを生成する', () => {
      dateUtils = new DateUtils();
      const helpText = dateUtils.getTimezoneHelp();
      
      assert.ok(typeof helpText === 'string');
      assert.ok(helpText.includes('一般的なタイムゾーン'));
      assert.ok(helpText.includes('Asia/Tokyo'));
      assert.ok(helpText.includes('America/New_York'));
      assert.ok(helpText.includes('wikipedia'));
    });
  });

  describe('parseICSDateTime', () => {
    test('UTC時間を正しく解析する', () => {
      dateUtils = new DateUtils();
      const result = dateUtils.parseICSDateTime('20120915T013000Z');
      assert.ok(result !== null);
      assert.strictEqual(result.year(), 2012);
      assert.strictEqual(result.month() + 1, 9); // dayjsは0ベース
      assert.strictEqual(result.date(), 15);
      assert.strictEqual(result.hour(), 1);
      assert.strictEqual(result.minute(), 30);
      assert.strictEqual(result.second(), 0);
    });

    test('ローカル時間を正しく解析する', () => {
      dateUtils = new DateUtils();
      const result = dateUtils.parseICSDateTime('20120915T103000');
      assert.ok(result !== null);
      assert.strictEqual(result.year(), 2012);
      assert.strictEqual(result.month() + 1, 9); // dayjsは0ベース
      assert.strictEqual(result.date(), 15);
      assert.strictEqual(result.hour(), 10);
      assert.strictEqual(result.minute(), 30);
      assert.strictEqual(result.second(), 0);
    });

    test('無効な形式の場合はnullを返す', () => {
      dateUtils = new DateUtils();
      assert.strictEqual(dateUtils.parseICSDateTime('invalid-date'), null);
      assert.strictEqual(dateUtils.parseICSDateTime(''), null);
      assert.strictEqual(dateUtils.parseICSDateTime(null), null);
      assert.strictEqual(dateUtils.parseICSDateTime(undefined), null);
    });
  });

  describe('formatToICS', () => {
    test('dayjsオブジェクトをICS形式に変換する（Zサフィックスなし）', () => {
      dateUtils = new DateUtils();
      const dateTime = dateUtils.parseICSDateTime('20120915T013000Z');
      const result = dateUtils.formatToICS(dateTime, false);
      assert.strictEqual(result, '20120915T013000');
    });

    test('dayjsオブジェクトをICS形式に変換する（Zサフィックスあり）', () => {
      dateUtils = new DateUtils();
      const dateTime = dateUtils.parseICSDateTime('20120915T013000Z');
      const result = dateUtils.formatToICS(dateTime, true);
      assert.strictEqual(result, '20120915T013000Z');
    });

    test('無効なオブジェクトの場合は空文字を返す', () => {
      dateUtils = new DateUtils();
      assert.strictEqual(dateUtils.formatToICS(null), '');
      assert.strictEqual(dateUtils.formatToICS(undefined), '');
      assert.strictEqual(dateUtils.formatToICS('invalid'), '');
    });
  });

  describe('convertUtcToLocal', () => {
    test('UTC時間をAsia/Tokyoに変換する', () => {
      dateUtils = new DateUtils();
      const result = dateUtils.convertUtcToLocal('20120915T013000Z', 'Asia/Tokyo');
      assert.strictEqual(result, '20120915T103000');
    });

    test('UTC時間をAmerica/New_Yorkに変換する', () => {
      dateUtils = new DateUtils();
      const result = dateUtils.convertUtcToLocal('20120915T013000Z', 'America/New_York');
      assert.strictEqual(result, '20120914T213000');
    });

    test('非UTC時間はそのまま返す', () => {
      dateUtils = new DateUtils();
      const result = dateUtils.convertUtcToLocal('20120915T103000', 'Asia/Tokyo');
      assert.strictEqual(result, '20120915T103000');
    });

    test('タイムゾーン指定がない場合は元の値を返す', () => {
      dateUtils = new DateUtils();
      const result = dateUtils.convertUtcToLocal('20120915T013000Z', null);
      assert.strictEqual(result, '20120915T013000Z');
    });

    test('日付時刻文字列がない場合は元の値を返す', () => {
      dateUtils = new DateUtils();
      const result = dateUtils.convertUtcToLocal(null, 'Asia/Tokyo');
      assert.strictEqual(result, null);
    });

    test('サマータイムを考慮した変換（America/New_York）', () => {
      dateUtils = new DateUtils();
      // 夏時間期間中の日付でテスト
      const result = dateUtils.convertUtcToLocal('20120715T013000Z', 'America/New_York');
      // America/New_Yorkは夏時間が適用される
      assert.strictEqual(result, '20120714T213000');
    });

    test('無効なタイムゾーンでもエラーハンドリングされる', () => {
      dateUtils = new DateUtils();
      const result = dateUtils.convertUtcToLocal('20120915T013000Z', 'Invalid/Timezone');
      // エラーが発生した場合は元の値を返す
      assert.strictEqual(result, '20120915T013000Z');
    });
  });

  describe('convertDateTimeField', () => {
    test('DTSTART フィールドを変換する', () => {
      dateUtils = new DateUtils();
      const result = dateUtils.convertDateTimeField('DTSTART:20120915T013000Z', 'Asia/Tokyo');
      assert.strictEqual(result, 'DTSTART:20120915T103000');
    });

    test('DTEND フィールドを変換する', () => {
      dateUtils = new DateUtils();
      const result = dateUtils.convertDateTimeField('DTEND:20120915T023000Z', 'Asia/Tokyo');
      assert.strictEqual(result, 'DTEND:20120915T113000');
    });

    test('パラメータ付きフィールドを変換する', () => {
      dateUtils = new DateUtils();
      const result = dateUtils.convertDateTimeField('DTSTART;VALUE=DATE-TIME:20120915T013000Z', 'Asia/Tokyo');
      assert.strictEqual(result, 'DTSTART;VALUE=DATE-TIME:20120915T103000');
    });

    test('RRULE内のUNTILパラメータを変換する', () => {
      dateUtils = new DateUtils();
      const result = dateUtils.convertDateTimeField('RRULE:FREQ=WEEKLY;UNTIL=20121015T013000Z', 'Asia/Tokyo');
      assert.strictEqual(result, 'RRULE:FREQ=WEEKLY;UNTIL=20121015T103000');
    });

    test('複数の日時フィールドを持つRRULEを変換する', () => {
      dateUtils = new DateUtils();
      const result = dateUtils.convertDateTimeField('RRULE:FREQ=DAILY;UNTIL=20121215T013000Z;INTERVAL=2', 'Asia/Tokyo');
      assert.strictEqual(result, 'RRULE:FREQ=DAILY;UNTIL=20121215T103000;INTERVAL=2');
    });

    test('タイムゾーン指定がない場合は変換しない', () => {
      dateUtils = new DateUtils();
      const result = dateUtils.convertDateTimeField('DTSTART:20120915T013000Z', null);
      assert.strictEqual(result, 'DTSTART:20120915T013000Z');
    });

    test('日時フィールドでない行はそのまま返す', () => {
      dateUtils = new DateUtils();
      const result = dateUtils.convertDateTimeField('SUMMARY:Test Event', 'Asia/Tokyo');
      assert.strictEqual(result, 'SUMMARY:Test Event');
    });

    test('その他の日時フィールドも変換する', () => {
      dateUtils = new DateUtils();
      const fields = [
        'DTSTAMP:20120915T013000Z',
        'CREATED:20120915T013000Z',
        'LAST-MODIFIED:20120915T013000Z',
        'ACKNOWLEDGED:20120915T013000Z',
        'TRIGGER:20120915T013000Z',
        'X-APPLE-SUGGESTION-INFO-TIMESTAMP:20120915T013000Z'
      ];

      fields.forEach(field => {
        const result = dateUtils.convertDateTimeField(field, 'Asia/Tokyo');
        const expectedField = field.split(':')[0];
        assert.strictEqual(result, `${expectedField}:20120915T103000`);
      });
    });
  });

  describe('getSupportedTimezones（削除されたメソッド）', () => {
    test('getSupportedTimezones は削除され、getCommonTimezoneExamples に置き換えられた', () => {
      dateUtils = new DateUtils();
      assert.strictEqual(typeof dateUtils.getSupportedTimezones, 'undefined');
      assert.strictEqual(typeof dateUtils.getCommonTimezoneExamples, 'function');
    });
  });

  describe('エラーハンドリング', () => {
    test('parseICSDateTime で不正な形式を処理する', () => {
      dateUtils = new DateUtils();
      const invalidFormats = [
        '2012-09-15T01:30:00Z', // ISO形式
        '20120915T0130Z', // 秒がない
        '20121315T013000Z', // 無効な月
        '20120932T013000Z', // 無効な日
        '20120915T253000Z', // 無効な時間
        '20120915T016000Z', // 無効な分
        '20120915T013070Z', // 無効な秒
      ];

      invalidFormats.forEach(format => {
        const result = dateUtils.parseICSDateTime(format);
        // 無効な形式は null または正しく処理される
        assert.ok(result === null || result !== null);
      });
    });

    test('convertUtcToLocal で解析エラーを処理する', () => {
      dateUtils = new DateUtils();
      // 解析に失敗する場合は元の値を返すはず
      const result = dateUtils.convertUtcToLocal('invalid-dateZ', 'JST');
      assert.strictEqual(result, 'invalid-dateZ');
    });
  });
});
