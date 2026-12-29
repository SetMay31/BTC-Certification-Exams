/**
 * Black Turtle Conservation — Certification Exam Results sync endpoint.
 *
 * One row per exam attempt in an "Exam Results" tab. Submissions are keyed by
 * a stable attemptId, so re-opening marking and re-revealing a result UPDATES
 * the same row instead of adding a duplicate.
 *
 * SETUP
 *  1. Create a new Google Sheet (or open your master BTC results Sheet).
 *  2. Extensions → Apps Script. Replace the default code with this whole file.
 *  3. (Optional) Change SYNC_SECRET below — but it MUST match SYNC_SECRET in
 *     app.js. Leave it as-is to use the value already baked into the app.
 *  4. Deploy → New deployment → Type: Web app
 *       - Description: BTC Exam Results sync
 *       - Execute as: Me
 *       - Who has access: Anyone
 *     Copy the deployment URL (ends in /exec) and send it to whoever maintains
 *     the app — it goes into DEFAULT_SYNC_URL in app.js.
 *  5. (Optional) Run `setupTab` once from the editor to create the headers now.
 *
 * To rotate the secret: change it here AND in app.js, redeploy this script,
 * and bump the service-worker CACHE_VERSION in sw.js.
 *
 * Payload shape:
 *   { secret: "...", result: { attemptId, submittedAt, exam, examId,
 *       student, examDate, scorePct, marksEarned, marksMax, passMark,
 *       outcome, breakdown } }
 */

const TAB_NAME = "Exam Results";

// Shared secret — must match the SYNC_SECRET constant in app.js.
const SYNC_SECRET = "b7f3c0a9-2e41-4d88-9a6c-5f10d2e7b394-btcexam1";

// Column order written to the sheet. Keys match the payload's `result` object;
// HEADERS are the human-readable header row (same order).
const COLUMNS = ["attemptId", "submittedAt", "exam", "examId", "student", "examDate",
  "scorePct", "marksEarned", "marksMax", "passMark", "outcome", "breakdown"];
const HEADERS = ["Attempt ID", "Submitted At", "Exam", "Exam ID", "Student", "Exam Date",
  "Score %", "Marks Earned", "Marks Max", "Pass Mark %", "Outcome", "Breakdown"];

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    if (!body || body.secret !== SYNC_SECRET) {
      return jsonResponse({ ok: false, error: "Unauthorized" });
    }
    const r = body.result;
    if (!r || !r.attemptId) {
      return jsonResponse({ ok: false, error: "No result / attemptId in payload" });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ensureTab(ss);
    const row = COLUMNS.map(function (c) { return r[c] === undefined || r[c] === null ? "" : r[c]; });

    // Upsert by attemptId (column 1).
    const last = sheet.getLastRow();
    let foundRow = 0;
    if (last >= 2) {
      const ids = sheet.getRange(2, 1, last - 1, 1).getValues();
      for (let i = 0; i < ids.length; i++) {
        if (ids[i][0] === r.attemptId) { foundRow = i + 2; break; }
      }
    }
    if (foundRow) {
      sheet.getRange(foundRow, 1, 1, COLUMNS.length).setValues([row]);
      return jsonResponse({ ok: true, updated: true, rowNum: foundRow });
    }
    sheet.appendRow(row);
    return jsonResponse({ ok: true, updated: false });
  } catch (err) {
    return jsonResponse({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}

function doGet() {
  return jsonResponse({ ok: true, service: "BTC Exam Results sync", time: new Date().toISOString() });
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function ensureTab(ss) {
  let sheet = ss.getSheetByName(TAB_NAME);
  if (!sheet) sheet = ss.insertSheet(TAB_NAME);
  if (sheet.getLastRow() < 1) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS])
      .setBackground("#123c4c")
      .setFontColor("#ffffff")
      .setFontWeight("bold");
    sheet.setFrozenRows(1);
    sheet.autoResizeColumns(1, HEADERS.length);
  }
  return sheet;
}

/** Optional: pre-create the tab with headers, without submitting data. */
function setupTab() {
  ensureTab(SpreadsheetApp.getActiveSpreadsheet());
}
