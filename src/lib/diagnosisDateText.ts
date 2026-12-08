import { normalizeBirthDateWestern } from './birthDateText'

/**
 * 診断日を西暦 YYYY/MM/DD にそろえる（和暦・「2024年3月2日」・英語表記なども変換）。
 * 日付として読めない文字列はそのまま残す。
 * Googleフォーム・スプレッドシートの回答に付く「日本標準時」等を診断日文字列から除く
 */
export function cleanDiagnosisDateText(value: string): string {
  let t = (value ?? '').trim()
  if (!t) return ''
  t = t.replace(/\s*[（(]?\s*日本標準時\s*[）)]?/g, '')
  t = t.replace(/\s*[（(]?\s*JST\s*[）)]?/gi, '')
  t = t.replace(/\s*[（(]?\s*Asia\/Tokyo\s*[）)]?/gi, '')
  t = t.replace(/\u3000/g, ' ')
  t = t.replace(/\s{2,}/g, ' ').trim()
  return normalizeBirthDateWestern(t)
}
