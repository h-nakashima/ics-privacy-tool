import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';

dayjs.extend(utc);
dayjs.extend(timezone);

/**
 * ICSファイル内のイベントを非公開化するためのユーティリティクラス
 */
export class PrivacyUtils {
  constructor() {
    this.dateFormats = [
      'YYYYMMDDTHHmmssZ',     // UTC: 20221225T090000Z
      'YYYYMMDD[T]HHmmss',    // Local: 20221225T090000
      'YYYYMMDD'              // Date only: 20221225
    ];
  }

  /**
   * イベントの開始日付を抽出する
   * @param {Array} eventLines - イベントの行配列
   * @returns {string|null} - YYYYMMDD形式の日付、または null
   */
  extractEventStartDate(eventLines) {
    try {
      for (const line of eventLines) {
        if (line.startsWith('DTSTART')) {
          return this.parseEventDate(line);
        }
      }
      return null;
    } catch (error) {
      console.error('日付抽出エラー:', error.message);
      return null;
    }
  }

  /**
   * DTSTART行から日付を解析する
   * @param {string} dtStartLine - DTSTART行
   * @returns {string|null} - YYYYMMDD形式の日付
   */
  parseEventDate(dtStartLine) {
    try {
      // DTSTART:20221225T090000Z -> 20221225T090000Z
      // DTSTART;VALUE=DATE:20221225 -> 20221225
      const colonIndex = dtStartLine.lastIndexOf(':');
      if (colonIndex === -1) return null;
      
      const dateTimeValue = dtStartLine.substring(colonIndex + 1);
      
      // UTC形式の特別処理: 20231225T090000Z -> 20231225
      if (dateTimeValue.endsWith('Z') && dateTimeValue.includes('T')) {
        const dateOnly = dateTimeValue.substring(0, 8);
        if (/^\d{8}$/.test(dateOnly)) {
          return dateOnly;
        }
      }
      
      // 各フォーマットで解析を試行
      for (const format of this.dateFormats) {
        const parsed = dayjs(dateTimeValue, format, true);
        if (parsed.isValid()) {
          return parsed.format('YYYYMMDD');
        }
      }
      
      return null;
    } catch (error) {
      console.error('日付解析エラー:', error.message, '-', dtStartLine);
      return null;
    }
  }

  /**
   * 指定した日付より前に開始するイベントかどうか判定
   * @param {string} eventStartDate - イベント開始日 (YYYYMMDD)
   * @param {string} privatizeBeforeDate - 比較基準日 (YYYY-MM-DD)
   * @returns {boolean} - 非公開化対象の場合 true
   */
  shouldPrivatizeEvent(eventStartDate, privatizeBeforeDate) {
    if (!privatizeBeforeDate || !eventStartDate) return false;
    
    // "2024-01-01" -> "20240101" に変換
    const compareDate = privatizeBeforeDate.replace(/-/g, '');
    
    return eventStartDate < compareDate;
  }

  /**
   * イベントを非公開化する（AWK処理のJavaScript版）
   * @param {Array} eventLines - イベントの行配列
   * @returns {Array} - 非公開化されたイベントの行配列
   */
  privatizeEvent(eventLines) {
    let classFound = false;
    const result = [];
    
    for (const line of eventLines) {
      if (line.startsWith('TRANSP:')) {
        // 透明度を不透明に設定
        result.push('TRANSP:OPAQUE');
      } else if (line.startsWith('CLASS:')) {
        // クラスをプライベートに設定
        result.push('CLASS:PRIVATE');
        classFound = true;
      } else if (line === 'END:VEVENT') {
        // イベント終了前にCLASS:PRIVATEを追加（存在しない場合）
        if (!classFound) {
          result.push('CLASS:PRIVATE');
        }
        result.push(line);
      } else {
        result.push(line);
      }
    }
    
    return result;
  }

  /**
   * 日付文字列の妥当性を検証
   * @param {string} dateString - YYYY-MM-DD形式の日付文字列
   * @returns {boolean} - 有効な日付の場合 true
   */
  isValidDate(dateString) {
    if (!dateString) return false;
    
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    if (!datePattern.test(dateString)) return false;
    
    // より厳密な日付検証：JavaScript Dateを使用
    const [year, month, day] = dateString.split('-').map(Number);
    const date = new Date(year, month - 1, day); // monthは0-indexedなので-1
    
    return date.getFullYear() === year && 
           date.getMonth() === month - 1 && 
           date.getDate() === day;
  }
}
