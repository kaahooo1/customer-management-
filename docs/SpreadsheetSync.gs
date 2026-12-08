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

  // ウェブアプリ実行時は「アクティブなスプレッドシート」がないため、必ず spreadsheetId で開く（getActiveSheet エラーを防ぐ）
  if (!spreadsheetId) {
    return respond({
      error: 'spreadsheetId が必要です。顧客管理システムの「スプレッドシートID」を入力するか、URL に ?spreadsheetId=（/d/ と /edit のあいだのID） を付けてください。'
    }, callback);
  }

  var spreadsheet;
  try {
    spreadsheet = SpreadsheetApp.openById(spreadsheetId);
  } catch (err) {
    return respond({ error: 'スプレッドシートを開けません。spreadsheetId を確認してください。' }, callback);
  }

  // 「お名前」列があるシートをすべて読む（「フォームの回答 1」「未入力」など）。
  // 「診断結果」のように「お名前」列がないシートは読み飛ばす。
  // 見出しはシートごとに違ってもよい（同じ見出し名の列どうしでまとめる）。
  var headers = [];
  var headerIndex = {};
  var rows = [];
  var sheets = spreadsheet.getSheets();
  for (var s = 0; s < sheets.length; s++) {
    // getDisplayValues: 日付をシートの表示どおり（例 2024/03/02）の文字列で取得する
    var data = sheets[s].getDataRange().getDisplayValues();
    if (!data || data.length < 2) continue;
    var sheetHeaders = data[0].map(function(cell) { return String(cell || '').trim(); });
    if (sheetHeaders.indexOf('お名前') === -1) continue;

    var colMap = sheetHeaders.map(function(h) {
      if (!h) return -1;
      if (!(h in headerIndex)) {
        headerIndex[h] = headers.length;
        headers.push(h);
      }
      return headerIndex[h];
    });

    for (var r = 1; r < data.length; r++) {
      var out = [];
      for (var c = 0; c < colMap.length; c++) {
        if (colMap[c] >= 0) out[colMap[c]] = String(data[r][c] || '');
      }
      rows.push(out);
    }
  }

  if (headers.length === 0) {
    return respond({ error: '「お名前」列のあるシートが見つかりません。' }, callback);
  }

  // 列数をそろえる（あとから増えた見出しの分を空文字で埋める）
  rows = rows.map(function(row) {
    var filled = [];
    for (var i = 0; i < headers.length; i++) filled.push(row[i] || '');
    return filled;
  });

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
