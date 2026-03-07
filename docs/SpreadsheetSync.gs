/**
 * 顧客管理システム用：スプレッドシートの内容をJSONで返す
 * 
 * 使い方：
 * 1. フォームの回答が保存されているスプレッドシートで、拡張機能 → Apps Script を開く
 * 2. このファイルの内容をすべて貼り付けて保存
 * 3. デプロイ → 新しいデプロイ → ウェブアプリ
 *    - 「次のユーザーとして実行」: 自分
 *    - 「誰がアクセスできるか」: 全員
 * 4. 表示されたURLのうしろに ?spreadsheetId=スプレッドシートのID を付ける（下記）
 * 5. そのURLを顧客管理システムの「同期用URL」に貼り付ける
 *
 * スプレッドシートのIDの取り方：
 *   ブラウザでスプレッドシートを開いたときのURLの /d/ と /edit のあいだの英数字
 *   例: https://docs.google.com/spreadsheets/d/【ここがID】/edit  → spreadsheetId=【ここがID】
 *
 * 「Google hasn't verified this app」と出た場合（自分で作ったスクリプトではよく出ます）：
 *   [Advanced] → [Go to ○○ (unsafe)] で進めてかまいません。自分のスプレッドシートを読むだけのスクリプトなので安全です。
 *
 * ※ 顧客管理システムからは JSONP（callback パラメータ）で取得するため、
 *    ブラウザのセキュリティ制限（CORS）にかかりません。
 */
function doGet(e) {
  var params = e && e.parameter ? e.parameter : {};
  var callback = params.callback || '';
  var spreadsheetId = params.spreadsheetId || params.id || '';

  var spreadsheet = null;
  if (spreadsheetId) {
    try {
      spreadsheet = SpreadsheetApp.openById(spreadsheetId);
    } catch (err) {
      return respond({ error: 'スプレッドシートを開けません。spreadsheetId を確認してください。' }, callback);
    }
  } else {
    spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  }

  if (!spreadsheet) {
    return respond({
      error: '同期用URLに spreadsheetId を付けてください。例: …/exec?spreadsheetId=1ABC... （スプレッドシートのURLの /d/ と /edit のあいだの英数字）'
    }, callback);
  }

  var sheet = spreadsheet.getSheets()[0];
  if (!sheet) {
    return respond({ error: 'シートがありません。' }, callback);
  }

  var data = sheet.getDataRange().getValues();
  var headers = [];
  var rows = [];
  if (data && data.length > 0) {
    headers = data[0].map(function(cell) { return String(cell || ''); });
    rows = data.slice(1).map(function(row) {
      return row.map(function(cell) { return String(cell || ''); });
    });
  }

  var obj = { headers: headers, rows: rows };
  return respond(obj, callback);
}

function respond(obj, callback) {
  var body;
  if (callback) {
    body = callback + '(' + JSON.stringify(obj) + ')';
    return ContentService.createTextOutput(body).setMimeType(ContentService.MimeType.JAVASCRIPT);
  } else {
    return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
  }
}
