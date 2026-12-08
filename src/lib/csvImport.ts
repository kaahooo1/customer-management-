import { cleanDiagnosisDateText } from './diagnosisDateText'
import { normalizeBirthDateWestern } from './birthDateText'

/**
 * CSV 1行をパース（ダブルクォート内のカンマ・改行を考慮）
 */
function parseCSVLine(line: string): string[] {
  const result: string[] = []
  let current = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim())
      current = ''
    } else {
      current += ch
    }
  }
  result.push(current.trim())
  return result
}

/**
 * CSV文字列をパース（1行目をヘッダー、2行目以降をデータ。GoogleスプレッドシートのCSV形式を想定）
 */
export function parseCSV(csvText: string): { headers: string[]; rows: string[][] } {
  const normalized = csvText.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  const lines = normalized.split('\n').filter((line) => line.trim().length > 0)
  if (lines.length === 0) return { headers: [], rows: [] }
  const headers = parseCSVLine(lines[0])
  const rows = lines.slice(1).map((line) => parseCSVLine(line))
  return { headers, rows }
}

/** 顧客フィールド名に対応しうるCSV列名の候補（Googleフォームの質問文など） */
const COLUMN_MAP: Record<string, string[]> = {
  name: ['お名前', '名前', '氏名', 'name', 'Name'],
  staff: ['担当'],
  address: ['ご住所', '住所'],
  bookingSource: ['ご予約きっかけ', '予約きっかけ', 'きっかけ'],
  applicationType: ['申し込み項目', '申込項目', '項目'],
  diagnosisDate: ['診断日'],
  birthDate: ['生年月日', '誕生日', '生年月'],
  occupation: ['ご職業', '職業'],
  isMarried: ['ご結婚されていますか？', 'ご結婚されていますか', '結婚', '婚姻'],
  hasChildren: ['お子様はいらっしゃいますか？', 'お子様はいらっしゃいますか', 'お子様', '子供'],
  reasonForDiagnosis: ['診断受けたいとおもった理由', '診断を受けたいと思った理由', '理由'],
  desiredImage: ['なりたいイメージ', 'なりたいイメージは'],
  favoriteBrandsStores: ['お好きなブランドやよく買うお店はありますか？', 'お好きなブランドやよく買うお店はありますか', 'ブランド', 'お店'],
  makeupConcerns: ['メイクのお悩みはございますか？', 'メイクのお悩みはございますか', 'メイクのお悩み', 'お悩み'],
  paymentMethod: ['支払い方法', '支払方法', 'お支払い方法'],
  diagnosticianMemo: ['診断士からのメモ', '診断士メモ', '診断メモ'],
  memo: ['メモ', '備考', 'その他'],
  photoUpperBody: ['上半身の顔写真', '上半身の顔写真（任意）', '上半身', '顔写真'],
  photoFullBody: ['全身のお写真', '全身のお写真（任意）', '全身', '全身写真'],
}

/**
 * スプレッドシートに保存されるGoogleドライブのリンクを、imgで表示できる直接URLに変換する
 */
function normalizeImageUrl(value: string): string {
  const trimmed = value?.trim() ?? ''
  if (!trimmed || trimmed.startsWith('data:')) return trimmed
  // Google Drive: /file/d/FILE_ID/ または ?id=FILE_ID から ID を取得
  const driveMatch = trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/) ||
    trimmed.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/) ||
    trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/)
  if (driveMatch) {
    return `https://drive.google.com/uc?export=view&id=${driveMatch[1]}`
  }
  // その他のURLはそのまま（http/https なら有効な画像URLとして扱う）
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return trimmed
  return trimmed
}

/**
 * スプレッドシートに列が存在する顧客フィールドの一覧。
 * 同期時はこれ以外のフィールド（振込済み・診断士メモ・追加写真など、システム側だけで入力する項目）を上書きしない。
 */
export function getMappedFields(headers: string[]): (keyof ImportRow)[] {
  return (Object.keys(COLUMN_MAP) as (keyof typeof COLUMN_MAP)[]).filter(
    (f) => findColumnIndex(headers, f) !== -1
  ) as (keyof ImportRow)[]
}

function findColumnIndex(headers: string[], field: keyof typeof COLUMN_MAP): number {
  const candidates = COLUMN_MAP[field]
  for (const c of candidates) {
    const i = headers.findIndex((h) => {
      const t = h.trim()
      return t === c || t.toLowerCase() === c.toLowerCase() || t.includes(c)
    })
    if (i !== -1) return i
  }
  return -1
}

export interface ImportRow {
  name: string
  staff: string
  address: string
  bookingSource: string
  applicationType: string
  diagnosisDate: string
  birthDate: string
  occupation: string
  isMarried: string
  hasChildren: string
  reasonForDiagnosis: string
  desiredImage: string
  favoriteBrandsStores: string
  makeupConcerns: string
  photoUpperBody: string
  photoFullBody: string
  photoExtra1: string
  photoExtra2: string
  paymentMethod: string
  paymentCompleted: boolean
  diagnosticianMemo: string
  memo: string
}

/**
 * パース済みCSVから顧客用の行データを生成（列の自動マッピング）
 */
export function mapCSVToImportRows(headers: string[], rows: string[][]): ImportRow[] {
  const getIdx = (field: keyof typeof COLUMN_MAP) => findColumnIndex(headers, field)
  const result: ImportRow[] = []
  for (const row of rows) {
    const get = (field: keyof typeof COLUMN_MAP) => {
      const idx = getIdx(field)
      return (idx >= 0 ? row[idx] : '')?.trim() ?? ''
    }
    result.push({
      name: get('name'),
      staff: get('staff'),
      address: get('address'),
      bookingSource: get('bookingSource'),
      applicationType: get('applicationType'),
      diagnosisDate: cleanDiagnosisDateText(get('diagnosisDate')),
      birthDate: normalizeBirthDateWestern(get('birthDate')),
      occupation: get('occupation'),
      isMarried: get('isMarried'),
      hasChildren: get('hasChildren'),
      reasonForDiagnosis: get('reasonForDiagnosis'),
      desiredImage: get('desiredImage'),
      favoriteBrandsStores: get('favoriteBrandsStores'),
      makeupConcerns: get('makeupConcerns'),
      photoUpperBody: normalizeImageUrl(get('photoUpperBody')),
      photoFullBody: normalizeImageUrl(get('photoFullBody')),
      photoExtra1: '',
      photoExtra2: '',
      paymentMethod: get('paymentMethod'),
      paymentCompleted: false,
      diagnosticianMemo: get('diagnosticianMemo'),
      memo: get('memo'),
    })
  }
  return result
}

/**
 * ファイルをUTF-8テキストとして読み込む（BOM除去）
 */
export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      let text = (reader.result as string) ?? ''
      if (text.startsWith('\uFEFF')) text = text.slice(1)
      resolve(text)
    }
    reader.onerror = () => reject(reader.error)
    reader.readAsText(file, 'UTF-8')
  })
}
