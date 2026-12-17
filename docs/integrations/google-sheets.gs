/**
 * WTF Script → Google Sheets receiver (Google Apps Script)
 *
 * Use one copy per destination. For a form with "@store contact", make two
 * spreadsheets (e.g. "Survey answers" and "Survey contacts"), add this script
 * to each (Extensions → Apps Script), and deploy each as a web app:
 *   Deploy → New deployment → Web app → Execute as: Me → Who has access: Anyone
 * Paste the answers URL after "action:" and the contacts URL after
 * "action-contact:" in the form's frontmatter.
 *
 * Columns are created automatically from the field names.
 * Only the date is recorded (no time), so rows in the two sheets
 * can't be matched up by timestamp.
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
    const params = e.parameters || {};

    // Header row: keep existing columns, add new field names at the end
    let headers = sheet.getLastColumn() > 0
      ? sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]
      : [];
    if (headers.length === 0) headers = ['date'];
    Object.keys(params).forEach(key => {
      if (headers.indexOf(key) === -1) headers.push(key);
    });
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);

    const date = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
    const row = headers.map(h => h === 'date' ? date : (params[h] ? params[h].join(', ') : ''));
    sheet.appendRow(row);

    return ContentService.createTextOutput('ok');
  } finally {
    lock.releaseLock();
  }
}
