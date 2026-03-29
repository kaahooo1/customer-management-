/**
 * Vercel Serverless: Apps Script の URL をサーバー側で取得し JSON を返す。
 * ブラウザの JSONP / CORS 制限を避け、本番（vercel.app）でも同期しやすくする。
 */
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  if (req.method === 'OPTIONS') {
    return res.status(204).end()
  }

  const targetUrl = typeof req.query?.url === 'string' ? req.query.url : ''
  if (!targetUrl) {
    return res.status(400).json({ error: 'クエリ url が必要です。' })
  }

  let parsed
  try {
    parsed = new URL(targetUrl)
  } catch {
    return res.status(400).json({ error: 'URL の形式が正しくありません。' })
  }

  if (parsed.hostname !== 'script.google.com') {
    return res.status(400).json({ error: 'script.google.com の URL のみ許可されています。' })
  }
  if (!parsed.pathname.includes('/macros/s/')) {
    return res.status(400).json({ error: 'Apps Script のウェブアプリURL（/macros/s/…）を指定してください。' })
  }

  try {
    // Google Apps Script は行数が多いと応答が遅い。タイムアウトを長めに取る（Vercel の maxDuration も延ばす）
    const controller = new AbortController()
    const t = setTimeout(() => controller.abort(), 55000)
    const r = await fetch(targetUrl, { redirect: 'follow', signal: controller.signal })
    clearTimeout(t)
    const text = await r.text()
    const trimmed = text.trim()
    if (trimmed.startsWith('<')) {
      return res.status(502).json({
        error:
          'Google が HTML を返しました。ウェブアプリを「全員」にデプロイし直し、/exec の URL とスプレッドシートIDを確認してください。',
      })
    }
    const json = JSON.parse(trimmed)
    return res.status(200).json(json)
  } catch (e) {
    const aborted = e instanceof Error && e.name === 'AbortError'
    if (aborted) {
      return res.status(504).json({
        error:
          'Google からの応答がタイムアウトしました。スプレッドシートの行数が多いと時間がかかります。数分待って再試行するか、一度 CSV でダウンロードして「CSV取り込み」を使ってください。',
      })
    }
    const msg = e instanceof Error ? e.message : '取得に失敗しました'
    return res.status(500).json({ error: msg })
  }
}
