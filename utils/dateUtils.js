import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';

// dayjs プラグインを登録
dayjs.extend(utc);
dayjs.extend(timezone);

/**
 * 日付処理のユーティリティクラス
 */
export class DateUtils {
  constructor() {
    // dayjs でサポートされている標準的なタイムゾーンを直接使用
  }

  /**
   * タイムゾーン名が有効かどうかをチェック
   * @param {string} timezone - タイムゾーン名
   * @returns {boolean} - 有効なタイムゾーンかどうか
   */
  isValidTimezone(timezone) {
    if (!timezone) return false;
    
    try {
      // 現在時刻でタイムゾーンが使用可能かテスト
      dayjs().tz(timezone);
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * ICS形式の日時文字列を解析
   * @param {string} icsDateTime - ICS日時文字列（例: "20120915T013000Z"）
   * @returns {dayjs.Dayjs|null} - dayjsオブジェクト、またはnull（解析失敗時）
   */
  parseICSDateTime(icsDateTime) {
    if (!icsDateTime || typeof icsDateTime !== 'string') {
      return null;
    }

    // "YYYYMMDDTHHMMSS" または "YYYYMMDDTHHMMSSZ" 形式を想定
    const dateTimePattern = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/;
    const match = icsDateTime.match(dateTimePattern);
    
    if (!match) {
      return null;
    }

    const [, year, month, day, hour, minute, second, isUtc] = match;
    
    // ISO8601形式に変換
    const isoString = `${year}-${month}-${day}T${hour}:${minute}:${second}`;
    
    if (isUtc) {
      // UTC時間として解析
      return dayjs.utc(isoString);
    } else {
      // ローカル時間として解析
      return dayjs(isoString);
    }
  }

  /**
   * dayjsオブジェクトをICS形式の文字列に変換
   * @param {dayjs.Dayjs} dayjsObj - dayjsオブジェクト
   * @param {boolean} includeZ - Z（UTC）サフィックスを含めるか
   * @returns {string} - ICS形式の日時文字列
   */
  formatToICS(dayjsObj, includeZ = false) {
    if (!dayjsObj || !dayjs.isDayjs(dayjsObj)) {
      return '';
    }

    const formatted = dayjsObj.format('YYYYMMDDTHHmmss');
    return includeZ ? `${formatted}Z` : formatted;
  }

  /**
   * UTCからローカルタイムゾーンに変換
   * @param {string} utcDateTime - UTC日時文字列（例: "20120915T013000Z"）
   * @param {string} targetTimezone - 変換先タイムゾーン（dayjs標準形式）
   * @returns {string} - 変換後の日時文字列（例: "20120915T103000"）
   */
  convertUtcToLocal(utcDateTime, targetTimezone) {
    if (!utcDateTime || !targetTimezone) {
      return utcDateTime;
    }

    // UTC形式でない場合はそのまま返す
    if (!utcDateTime.endsWith('Z')) {
      return utcDateTime;
    }

    try {
      // ICS形式の日時を解析
      const utcMoment = this.parseICSDateTime(utcDateTime);
      if (!utcMoment) {
        console.warn(`日時の解析に失敗: ${utcDateTime}`);
        return utcDateTime;
      }

      // 指定されたタイムゾーンに変換（dayjsが直接処理）
      const localMoment = utcMoment.tz(targetTimezone);

      // ICS形式に戻す（Zサフィックスなし）
      return this.formatToICS(localMoment, false);
    } catch (error) {
      console.warn(`タイムゾーン変換エラー: ${error.message} - ${utcDateTime} -> ${targetTimezone}`);
      return utcDateTime;
    }
  }

  /**
   * 日時フィールドを変換
   * @param {string} line - 処理する行
   * @param {string} targetTimezone - 変換先タイムゾーン
   * @returns {string} - 変換後の行
   */
  convertDateTimeField(line, targetTimezone) {
    if (!targetTimezone) {
      return line; // タイムゾーン指定がない場合はそのまま
    }

    const dateTimeFields = [
      'DTSTART', 'DTEND', 'DTSTAMP', 'CREATED', 'LAST-MODIFIED',
      'ACKNOWLEDGED', 'TRIGGER', 'X-APPLE-SUGGESTION-INFO-TIMESTAMP'
    ];
    
    for (const field of dateTimeFields) {
      // 単純なフィールド（例: DTSTART:20120915T013000Z）
      if (line.startsWith(`${field}:`)) {
        const dateTimeValue = line.substring(field.length + 1);
        const convertedValue = this.convertUtcToLocal(dateTimeValue, targetTimezone);
        return `${field}:${convertedValue}`;
      }
      
      // パラメータ付きのフィールド（例: DTSTART;VALUE=DATE-TIME:20120915T013000Z）
      if (line.startsWith(`${field};`)) {
        const colonIndex = line.indexOf(':');
        if (colonIndex !== -1) {
          const prefix = line.substring(0, colonIndex + 1);
          const dateTimeValue = line.substring(colonIndex + 1);
          const convertedValue = this.convertUtcToLocal(dateTimeValue, targetTimezone);
          return `${prefix}${convertedValue}`;
        }
      }
    }

    // RRULE内のUNTILパラメータを変換
    if (line.startsWith('RRULE:') && line.includes('UNTIL=')) {
      return line.replace(/UNTIL=([0-9T]+Z)/g, (match, dateTime) => {
        const convertedValue = this.convertUtcToLocal(dateTime, targetTimezone);
        return `UNTIL=${convertedValue}`;
      });
    }

    return line;
  }

  /**
   * よく使用されるタイムゾーンの例を取得（参考用）
   * @returns {Array<{name: string, description: string}>}
   */
  getCommonTimezoneExamples() {
    return [
      { name: 'Asia/Tokyo', description: '日本標準時 (UTC+9)' },
      { name: 'America/New_York', description: '東部時間 (EST/EDT)' },
      { name: 'America/Los_Angeles', description: '太平洋時間 (PST/PDT)' },
      { name: 'America/Chicago', description: '中部時間 (CST/CDT)' },
      { name: 'America/Denver', description: '山地時間 (MST/MDT)' },
      { name: 'Europe/London', description: 'イギリス時間 (GMT/BST)' },
      { name: 'Europe/Paris', description: '中央ヨーロッパ時間 (CET/CEST)' },
      { name: 'Europe/Berlin', description: 'ドイツ時間 (CET/CEST)' },
      { name: 'Australia/Sydney', description: 'オーストラリア東部時間' },
      { name: 'UTC', description: '協定世界時' },
    ];
  }

  /**
   * 利用可能なタイムゾーンのヘルプテキストを生成
   * @returns {string}
   */
  getTimezoneHelp() {
    const examples = this.getCommonTimezoneExamples();
    let helpText = '一般的なタイムゾーン（IANA標準）:\n';
    examples.forEach(tz => {
      helpText += `  ${tz.name.padEnd(20)} : ${tz.description}\n`;
    });
    helpText += '\nその他のタイムゾーンも使用可能です。完全なリストは以下を参照:\n';
    helpText += 'https://en.wikipedia.org/wiki/List_of_tz_database_time_zones';
    return helpText;
  }
}

export default DateUtils;
