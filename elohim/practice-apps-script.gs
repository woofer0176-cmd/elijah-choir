/**
 * 엘로힘 중창단 · 연습 기록 저장용 Google Apps Script
 * 구글 시트 → 확장 프로그램 → Apps Script 에 이 내용을 통째로 붙여 넣고
 * "배포 → 새 배포 → 웹 앱 (액세스: 모든 사용자)" 로 배포하세요.
 * 자세한 방법: 연습기록-구글시트-연결.md
 */
const SHEET = '연습기록';

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET);
  if (!sh) {
    sh = ss.insertSheet(SHEET);
    sh.appendRow(['기록 시각', '연습한 날', '이름', '파트', '곡(월)', '곡 제목']);
    sh.setFrozenRows(1);
    sh.getRange('B:B').setNumberFormat('@'); // 날짜를 글자 그대로 저장
  }
  return sh;
}

function day_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  return String(v).trim();
}

function list_(sh) {
  const n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 2, n - 1, 4).getValues()
    .map(r => ({ d: day_(r[0]), n: String(r[1]).trim(), p: String(r[2]).trim(), s: Number(r[3]) || 0 }))
    .filter(r => r.n && /^\d{4}-\d{2}-\d{2}$/.test(r.d));
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const sh = sheet_();
    if (p.action === 'add' || p.action === 'remove') {
      const name = String(p.name || '').trim().slice(0, 20);
      const date = String(p.date || '').trim();
      const song = Number(p.song) || 0; // 몇 월 연주곡인지 (1~12)
      if (!name || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return out_({ ok: false, error: 'bad input' });
      const rows = list_(sh);
      if (p.action === 'add') {
        // 같은 사람·같은 날·같은 곡은 한 번만 기록
        if (!rows.some(r => r.n === name && r.d === date && r.s === song)) {
          sh.appendRow([new Date(), date, name, String(p.part || '').slice(0, 2), song, String(p.title || '').slice(0, 40)]);
          sh.getRange(sh.getLastRow(), 2).setNumberFormat('@').setValue(date);
        }
      } else {
        for (let i = rows.length - 1; i >= 0; i--) {
          if (rows[i].n === name && rows[i].d === date && rows[i].s === song) sh.deleteRow(i + 2);
        }
      }
    }
    return out_({ ok: true, records: list_(sh) });
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}
