/** 和暦の年を西暦に（簡易表記用。境界日は日付までは厳密に扱わない） */
function eraToGregorianYear(era: string, yearInEra: number): number | null {
  if (!Number.isFinite(yearInEra) || yearInEra < 1) return null
  if (era === '令和') return 2018 + yearInEra
  if (era === '平成') return 1988 + yearInEra
  if (era === '昭和') return 1925 + yearInEra
  if (era === '大正') return 1911 + yearInEra
  if (era === '明治') return 1867 + yearInEra
  return null
}

const EN_MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const ERA_ABBR: Record<string, string> = { R: '令和', H: '平成', S: '昭和', 令: '令和', 平: '平成', 昭: '昭和' }

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function parseEraYearPart(raw: string): number {
  if (raw === '元') return 1
  const n = parseInt(raw, 10)
  return Number.isFinite(n) ? n : NaN
}

/**
 * 生年月日を西暦 YYYY/MM/DD のシンプル表記に整える。
 * Googleフォーム回答の「○年○月○日」「日本標準時」等に対応。
 */
export function normalizeBirthDateWestern(value: string): string {
  let t = (value ?? '').normalize('NFKC').trim()
  if (!t) return ''

  t = t.replace(/\s*[（(]?\s*日本標準時\s*[）)]?/g, '')
  t = t.replace(/\s*[（(]?\s*JST\s*[）)]?/gi, '')
  t = t.replace(/\s*[（(]?\s*Asia\/Tokyo\s*[）)]?/gi, '')
  t = t.replace(/\u3000/g, ' ')
  t = t.replace(/\s{2,}/g, ' ').trim()
  if (!t) return ''

  // ISO 日時: 2000-01-15T10:00:00
  const isoT = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})T/)
  if (isoT) {
    return `${isoT[1]}/${pad2(parseInt(isoT[2], 10))}/${pad2(parseInt(isoT[3], 10))}`
  }

  // 時刻以降を落とす（日付だけ使う）
  const cutTime = t.match(/^(.+?)(?:\s+\d{1,2}:\d{2}|T\d{1,2}:)/)
  if (cutTime) t = cutTime[1].trim()

  // 英語表記: Sat Mar 02 2024（旧バージョンの同期で入った形式）
  const en = t.match(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})/i)
  if (en) {
    const m = EN_MONTHS.indexOf(en[1].slice(0, 3).toLowerCase()) + 1
    return `${en[3]}/${pad2(m)}/${pad2(parseInt(en[2], 10))}`
  }

  // 和暦の略記: R6.3.2 / H10/1/5 / 令6.3.2
  const eraShort = t.match(/^(R|H|S|令|平|昭)\s*(元|\d{1,2})[./年](\d{1,2})[./月](\d{1,2})日?/i)
  if (eraShort) {
    const eraName = ERA_ABBR[eraShort[1].toUpperCase()]
    const gy = eraToGregorianYear(eraName, parseEraYearPart(eraShort[2]))
    if (gy !== null) return `${gy}/${pad2(parseInt(eraShort[3], 10))}/${pad2(parseInt(eraShort[4], 10))}`
  }

  // 和暦: 令和3年1月5日 / 平成元年4月1日 / 令和6/3/2
  const era = t.match(/^(令和|平成|昭和|大正|明治)\s*(元|\d{1,2})[年./](\d{1,2})[月./](\d{1,2})日?/)
  if (era) {
    const yIn = parseEraYearPart(era[2])
    const gy = eraToGregorianYear(era[1], yIn)
    if (gy !== null) {
      const m = parseInt(era[3], 10)
      const d = parseInt(era[4], 10)
      if (Number.isFinite(m) && Number.isFinite(d)) return `${gy}/${pad2(m)}/${pad2(d)}`
    }
  }

  // 西暦: 2000年1月31日 / 2000年01月31日
  const jpWest = t.match(/^(\d{4})年(\d{1,2})月(\d{1,2})日?/)
  if (jpWest) {
    const y = parseInt(jpWest[1], 10)
    const m = parseInt(jpWest[2], 10)
    const d = parseInt(jpWest[3], 10)
    if (Number.isFinite(y) && Number.isFinite(m) && Number.isFinite(d)) return `${y}/${pad2(m)}/${pad2(d)}`
  }

  // 2000/1/31 / 2000-01-31
  const num = t.match(/^(\d{4})[-/.／](\d{1,2})[-/.／](\d{1,2})/)
  if (num) {
    const y = parseInt(num[1], 10)
    const m = parseInt(num[2], 10)
    const d = parseInt(num[3], 10)
    if (Number.isFinite(y) && Number.isFinite(m) && Number.isFinite(d)) return `${y}/${pad2(m)}/${pad2(d)}`
  }

  return t
}
