// Dan toan bo doan nay vao Google Sheet: Tien ich mo rong > Apps Script, thay het noi dung cu, roi Trien khai thanh Ung dung web.
// Web Flyworld Travel gui du lieu toi day. Chi nhan khi dung ma bi mat, khong bao gio tra du lieu trong file ra ngoai.
const MA = '__MA__';
const KIEU = { chu: '@', ngay: 'dd/MM/yyyy', tien: '#,##0' };

function doPost(e) {
  try {
    const o = JSON.parse(e.postData.contents);
    if (o.ma !== MA) return tra({ loi: 'sai ma bi mat' });
    const file = SpreadsheetApp.getActiveSpreadsheet();
    if (o.thu) return tra({ ok: true, ten: file.getName() });
    const khoa = LockService.getScriptLock();
    khoa.waitLock(60000);
    try {
      o.trang.forEach(t => ghi(file, t));
      SpreadsheetApp.flush();
    } finally {
      khoa.releaseLock();
    }
    return tra({ ok: true });
  } catch (x) {
    return tra({ loi: String(x).slice(0, 200) });
  }
}

function ghi(file, t) {
  const s = file.getSheetByName(t.ten) || file.insertSheet(t.ten);
  const hang = t.dong.length;
  const cot = t.kieu.length;
  if (s.getMaxRows() < hang) s.insertRowsAfter(s.getMaxRows(), hang - s.getMaxRows());
  if (s.getMaxColumns() < cot) s.insertColumnsAfter(s.getMaxColumns(), cot - s.getMaxColumns());
  // Dat kieu truoc khi ghi: o kieu chu thi "=..." hay "12/2026" van la chu, khong thanh cong thuc hay ngay
  s.getRange(1, 1, 1, cot).setNumberFormat('@').setFontWeight('bold').setBackground('#e9e8e4');
  if (hang > 1) t.kieu.forEach((k, i) => s.getRange(2, i + 1, hang - 1, 1).setNumberFormat(KIEU[k]));
  s.getRange(1, 1, hang, cot).setValues(t.dong.map(d => d.map(x => (x === null ? '' : x))));
  const thua = s.getMaxRows() - hang;
  if (thua > 0) s.getRange(hang + 1, 1, thua, s.getMaxColumns()).clearContent();
  if (s.getMaxColumns() > cot) s.getRange(1, cot + 1, s.getMaxRows(), s.getMaxColumns() - cot).clearContent();
  if (hang > 1) s.setFrozenRows(1);
}

function tra(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
