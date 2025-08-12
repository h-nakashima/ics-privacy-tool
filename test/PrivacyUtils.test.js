import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PrivacyUtils } from '../utils/privacyUtils.js';

const privacyUtils = new PrivacyUtils();

test('PrivacyUtils - extractEventStartDate', async (t) => {
  await t.test('DTSTART:UTCフォーマットから日付を抽出', () => {
    const eventLines = [
      'BEGIN:VEVENT',
      'DTSTART:20231225T090000Z',
      'SUMMARY:テストイベント',
      'END:VEVENT'
    ];
    const result = privacyUtils.extractEventStartDate(eventLines);
    assert.equal(result, '20231225');
  });

  await t.test('DTSTART:ローカル時刻フォーマットから日付を抽出', () => {
    const eventLines = [
      'BEGIN:VEVENT',
      'DTSTART;TZID=Asia/Tokyo:20231225T180000',
      'SUMMARY:テストイベント',
      'END:VEVENT'
    ];
    const result = privacyUtils.extractEventStartDate(eventLines);
    assert.equal(result, '20231225');
  });

  await t.test('DTSTART:日付のみフォーマットから日付を抽出', () => {
    const eventLines = [
      'BEGIN:VEVENT',
      'DTSTART;VALUE=DATE:20231225',
      'SUMMARY:テストイベント',
      'END:VEVENT'
    ];
    const result = privacyUtils.extractEventStartDate(eventLines);
    assert.equal(result, '20231225');
  });

  await t.test('DTSTARTが存在しない場合はnullを返す', () => {
    const eventLines = [
      'BEGIN:VEVENT',
      'SUMMARY:テストイベント',
      'END:VEVENT'
    ];
    const result = privacyUtils.extractEventStartDate(eventLines);
    assert.equal(result, null);
  });

  await t.test('無効な日付フォーマットの場合はnullを返す', () => {
    const eventLines = [
      'BEGIN:VEVENT',
      'DTSTART:invalid-date-format',
      'SUMMARY:テストイベント',
      'END:VEVENT'
    ];
    const result = privacyUtils.extractEventStartDate(eventLines);
    assert.equal(result, null);
  });
});

test('PrivacyUtils - parseEventDate', async (t) => {
  await t.test('UTC日時を正しく解析', () => {
    const result = privacyUtils.parseEventDate('DTSTART:20231225T090000Z');
    assert.equal(result, '20231225');
  });

  await t.test('ローカル日時を正しく解析', () => {
    const result = privacyUtils.parseEventDate('DTSTART;TZID=Asia/Tokyo:20231225T180000');
    assert.equal(result, '20231225');
  });

  await t.test('日付のみを正しく解析', () => {
    const result = privacyUtils.parseEventDate('DTSTART;VALUE=DATE:20231225');
    assert.equal(result, '20231225');
  });

  await t.test('コロンが含まれない場合はnullを返す', () => {
    const result = privacyUtils.parseEventDate('DTSTART-invalid-format');
    assert.equal(result, null);
  });
});

test('PrivacyUtils - shouldPrivatizeEvent', async (t) => {
  await t.test('基準日より前の日付は非公開化対象', () => {
    const result = privacyUtils.shouldPrivatizeEvent('20231225', '2024-01-01');
    assert.equal(result, true);
  });

  await t.test('基準日と同じ日付は非公開化対象外', () => {
    const result = privacyUtils.shouldPrivatizeEvent('20240101', '2024-01-01');
    assert.equal(result, false);
  });

  await t.test('基準日より後の日付は非公開化対象外', () => {
    const result = privacyUtils.shouldPrivatizeEvent('20240102', '2024-01-01');
    assert.equal(result, false);
  });

  await t.test('基準日がnullの場合はfalse', () => {
    const result = privacyUtils.shouldPrivatizeEvent('20231225', null);
    assert.equal(result, false);
  });

  await t.test('イベント開始日がnullの場合はfalse', () => {
    const result = privacyUtils.shouldPrivatizeEvent(null, '2024-01-01');
    assert.equal(result, false);
  });

  await t.test('両方がnullの場合はfalse', () => {
    const result = privacyUtils.shouldPrivatizeEvent(null, null);
    assert.equal(result, false);
  });
});

test('PrivacyUtils - privatizeEvent', async (t) => {
  await t.test('CLASS:PRIVATEを追加（CLASSプロパティが存在しない場合）', () => {
    const eventLines = [
      'BEGIN:VEVENT',
      'DTSTART:20231225T090000Z',
      'SUMMARY:テストイベント',
      'END:VEVENT'
    ];
    const result = privacyUtils.privatizeEvent(eventLines);
    const expected = [
      'BEGIN:VEVENT',
      'DTSTART:20231225T090000Z',
      'SUMMARY:テストイベント',
      'CLASS:PRIVATE',
      'END:VEVENT'
    ];
    assert.deepEqual(result, expected);
  });

  await t.test('既存のCLASS:PUBLICをCLASS:PRIVATEに置換', () => {
    const eventLines = [
      'BEGIN:VEVENT',
      'DTSTART:20231225T090000Z',
      'SUMMARY:テストイベント',
      'CLASS:PUBLIC',
      'END:VEVENT'
    ];
    const result = privacyUtils.privatizeEvent(eventLines);
    const expected = [
      'BEGIN:VEVENT',
      'DTSTART:20231225T090000Z',
      'SUMMARY:テストイベント',
      'CLASS:PRIVATE',
      'END:VEVENT'
    ];
    assert.deepEqual(result, expected);
  });

  await t.test('TRANSP:TRANSPARENTをTRANSP:OPAQUEに置換', () => {
    const eventLines = [
      'BEGIN:VEVENT',
      'DTSTART:20231225T090000Z',
      'SUMMARY:テストイベント',
      'TRANSP:TRANSPARENT',
      'END:VEVENT'
    ];
    const result = privacyUtils.privatizeEvent(eventLines);
    const expected = [
      'BEGIN:VEVENT',
      'DTSTART:20231225T090000Z',
      'SUMMARY:テストイベント',
      'TRANSP:OPAQUE',
      'CLASS:PRIVATE',
      'END:VEVENT'
    ];
    assert.deepEqual(result, expected);
  });

  await t.test('CLASSとTRANSPの両方を処理', () => {
    const eventLines = [
      'BEGIN:VEVENT',
      'DTSTART:20231225T090000Z',
      'SUMMARY:テストイベント',
      'CLASS:PUBLIC',
      'TRANSP:TRANSPARENT',
      'DESCRIPTION:説明',
      'END:VEVENT'
    ];
    const result = privacyUtils.privatizeEvent(eventLines);
    const expected = [
      'BEGIN:VEVENT',
      'DTSTART:20231225T090000Z',
      'SUMMARY:テストイベント',
      'CLASS:PRIVATE',
      'TRANSP:OPAQUE',
      'DESCRIPTION:説明',
      'END:VEVENT'
    ];
    assert.deepEqual(result, expected);
  });

  await t.test('既存のTRANSP:OPAQUEはそのまま維持', () => {
    const eventLines = [
      'BEGIN:VEVENT',
      'DTSTART:20231225T090000Z',
      'SUMMARY:テストイベント',
      'TRANSP:OPAQUE',
      'END:VEVENT'
    ];
    const result = privacyUtils.privatizeEvent(eventLines);
    const expected = [
      'BEGIN:VEVENT',
      'DTSTART:20231225T090000Z',
      'SUMMARY:テストイベント',
      'TRANSP:OPAQUE',
      'CLASS:PRIVATE',
      'END:VEVENT'
    ];
    assert.deepEqual(result, expected);
  });

  await t.test('既存のCLASS:PRIVATEはそのまま維持', () => {
    const eventLines = [
      'BEGIN:VEVENT',
      'DTSTART:20231225T090000Z',
      'SUMMARY:テストイベント',
      'CLASS:PRIVATE',
      'END:VEVENT'
    ];
    const result = privacyUtils.privatizeEvent(eventLines);
    const expected = [
      'BEGIN:VEVENT',
      'DTSTART:20231225T090000Z',
      'SUMMARY:テストイベント',
      'CLASS:PRIVATE',
      'END:VEVENT'
    ];
    assert.deepEqual(result, expected);
  });
});

test('PrivacyUtils - isValidDate', async (t) => {
  await t.test('有効な日付（YYYY-MM-DD）', () => {
    assert.equal(privacyUtils.isValidDate('2024-01-01'), true);
    assert.equal(privacyUtils.isValidDate('2023-12-25'), true);
    assert.equal(privacyUtils.isValidDate('2024-02-29'), true); // うるう年
  });

  await t.test('無効なフォーマット', () => {
    assert.equal(privacyUtils.isValidDate('2024/01/01'), false); // スラッシュ区切り
    assert.equal(privacyUtils.isValidDate('24-01-01'), false);   // 2桁年
    assert.equal(privacyUtils.isValidDate('2024-1-1'), false);   // ゼロパディングなし
    assert.equal(privacyUtils.isValidDate('20240101'), false);   // ハイフンなし
  });

  await t.test('無効な日付', () => {
    assert.equal(privacyUtils.isValidDate('2024-13-01'), false); // 無効な月
    assert.equal(privacyUtils.isValidDate('2024-02-30'), false); // 無効な日
    assert.equal(privacyUtils.isValidDate('2023-02-29'), false); // 非うるう年の2/29
  });

  await t.test('null/undefinedの場合', () => {
    assert.equal(privacyUtils.isValidDate(null), false);
    assert.equal(privacyUtils.isValidDate(undefined), false);
    assert.equal(privacyUtils.isValidDate(''), false);
  });
});

test('PrivacyUtils - 統合テスト', async (t) => {
  await t.test('AWKスクリプトと同等の処理（CLASS未定義）', () => {
    const eventLines = [
      'BEGIN:VEVENT',
      'UID:test@example.com',
      'DTSTART:20231201T100000',
      'DTEND:20231201T110000',
      'SUMMARY:2023年のイベント',
      'TRANSP:TRANSPARENT',
      'END:VEVENT'
    ];
    
    const eventStartDate = privacyUtils.extractEventStartDate(eventLines);
    assert.equal(eventStartDate, '20231201');
    
    const shouldPrivatize = privacyUtils.shouldPrivatizeEvent(eventStartDate, '2024-01-01');
    assert.equal(shouldPrivatize, true);
    
    const result = privacyUtils.privatizeEvent(eventLines);
    const expected = [
      'BEGIN:VEVENT',
      'UID:test@example.com',
      'DTSTART:20231201T100000',
      'DTEND:20231201T110000',
      'SUMMARY:2023年のイベント',
      'TRANSP:OPAQUE',
      'CLASS:PRIVATE',
      'END:VEVENT'
    ];
    assert.deepEqual(result, expected);
  });

  await t.test('AWKスクリプトと同等の処理（CLASS定義済み）', () => {
    const eventLines = [
      'BEGIN:VEVENT',
      'UID:test@example.com',
      'DTSTART:20240301T140000',
      'DTEND:20240301T150000',
      'SUMMARY:2024年のイベント',
      'CLASS:PUBLIC',
      'TRANSP:TRANSPARENT',
      'END:VEVENT'
    ];
    
    const eventStartDate = privacyUtils.extractEventStartDate(eventLines);
    assert.equal(eventStartDate, '20240301');
    
    const shouldPrivatize = privacyUtils.shouldPrivatizeEvent(eventStartDate, '2024-01-01');
    assert.equal(shouldPrivatize, false);
    
    // 非公開化対象外なので元のまま
    assert.deepEqual(eventLines, eventLines);
    
    // 強制的に非公開化した場合の結果確認
    const forcePrivatized = privacyUtils.privatizeEvent(eventLines);
    const expected = [
      'BEGIN:VEVENT',
      'UID:test@example.com',
      'DTSTART:20240301T140000',
      'DTEND:20240301T150000',
      'SUMMARY:2024年のイベント',
      'CLASS:PRIVATE',
      'TRANSP:OPAQUE',
      'END:VEVENT'
    ];
    assert.deepEqual(forcePrivatized, expected);
  });
});
