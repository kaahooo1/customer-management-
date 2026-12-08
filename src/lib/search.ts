import type { Customer } from '../types/customer'

/** カタカナ → ひらがな */
function toHiragana(s: string): string {
  return s.replace(/[ァ-ヶ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60))
}

/**
 * 検索用に文字列を正規化する
 * - 全角英数・半角カナを統一（NFKC）
 * - 大文字小文字を無視
 * - 空白（半角・全角）を無視：「大柏 恵理子」「大柏恵理子」どちらでもヒット
 * - カタカナとひらがなを同一視：「タマダ」「たまだ」どちらでもヒット
 * - 日付の区切り「-」「.」「年」「月」を「/」に統一
 */
export function normalizeForSearch(value: string): string {
  return toHiragana((value ?? '').normalize('NFKC').toLowerCase())
    .replace(/\s+/g, '')
    .replace(/[-.年月]/g, '/')
    .replace(/日/g, '')
}

/** 同じお客様かを判定するための名前キー（ふりがなの括弧書きは除く） */
export function nameKey(name: string): string {
  const withoutReading = (name ?? '').normalize('NFKC').replace(/\(.*?\)/g, '')
  return normalizeForSearch(withoutReading)
}

/** 診断日文字列を Date に変換（2025/3/1, 2025-03-01, 2025年3月1日 など） */
export function parseDiagnosisDate(value: string): Date | null {
  const raw = (value ?? '').trim()
  if (!raw) return null
  let normalized = raw.normalize('NFKC').replace(/[.-]/g, '/')
  if (/[年月日]/.test(normalized)) {
    normalized = normalized.replace(/年/g, '/').replace(/月/g, '/').replace(/日/g, '')
  }
  const m = normalized.match(/(\d{4})\/(\d{1,2})\/(\d{1,2})/)
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  const d = new Date(normalized)
  return Number.isNaN(d.getTime()) ? null : d
}

export function searchableText(c: Customer): string {
  return normalizeForSearch(
    [
      c.name,
      c.applicationType,
      c.staff,
      c.address,
      c.bookingSource,
      c.diagnosisDate,
      c.occupation,
      c.reasonForDiagnosis,
      c.desiredImage,
      c.favoriteBrandsStores,
      c.makeupConcerns,
      c.paymentMethod,
      c.diagnosticianMemo,
      c.memo,
    ].join('\u0001')
  )
}

/** 診断日の新しい順（日付なしは最後） */
export function sortByDiagnosisDateDesc(list: Customer[]): Customer[] {
  const time = (c: Customer) => parseDiagnosisDate(c.diagnosisDate)?.getTime() ?? -Infinity
  return [...list].sort((a, b) => time(b) - time(a))
}

export interface VisitInfo {
  /** 何回目の診断か（診断日の古い順） */
  nth: number
  /** そのお客様の診断回数の合計 */
  total: number
  /** そのお客様の全診断日（古い順） */
  dates: string[]
}

/** 同じ名前のお客様ごとに、何回目の診断かを計算する */
export function computeVisits(customers: Customer[]): Map<string, VisitInfo> {
  const groups = new Map<string, Customer[]>()
  for (const c of customers) {
    const key = nameKey(c.name)
    if (!key) continue
    const g = groups.get(key)
    if (g) g.push(c)
    else groups.set(key, [c])
  }
  const result = new Map<string, VisitInfo>()
  for (const group of groups.values()) {
    const sorted = sortByDiagnosisDateDesc(group).reverse()
    const dates = sorted.map((c) => c.diagnosisDate || '日付なし')
    sorted.forEach((c, i) => result.set(c.id, { nth: i + 1, total: sorted.length, dates }))
  }
  return result
}
