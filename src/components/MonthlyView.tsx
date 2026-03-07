import { useMemo, useState } from 'react'
import type { Customer } from '../types/customer'
import './MonthlyView.css'

interface MonthlyViewProps {
  customers: Customer[]
}

interface DatedCustomer {
  customer: Customer
  date: Date
}

function parseDiagnosisDate(value: string): Date | null {
  if (!value) return null
  const raw = value.trim()
  if (!raw) return null

  // パターン1: 2025/3/1, 2025-03-01 など
  let normalized = raw.replace(/\./g, '/')
  // パターン2: 2025年3月1日 → 2025/3/1
  if (/[年月日]/.test(normalized)) {
    normalized = normalized
      .replace(/年/g, '/')
      .replace(/月/g, '/')
      .replace(/日/g, '')
  }

  const d = new Date(normalized)
  return Number.isNaN(d.getTime()) ? null : d
}

function formatMonthKey(d: Date): string {
  const y = d.getFullYear()
  const m = d.getMonth() + 1
  return `${y}-${String(m).padStart(2, '0')}`
}

function formatMonthLabel(key: string): string {
  const [y, m] = key.split('-')
  return `${Number(y)}年${Number(m)}月`
}

function formatDayLabel(d: Date): string {
  const weekday = ['日', '月', '火', '水', '木', '金', '土'][d.getDay()]
  const day = d.getDate()
  return `${day}日（${weekday}）`
}

export function MonthlyView({ customers }: MonthlyViewProps) {
  const datedCustomers = useMemo<DatedCustomer[]>(() => {
    return customers
      .map((c) => {
        const date = parseDiagnosisDate(c.diagnosisDate)
        return date ? { customer: c, date } : null
      })
      .filter((v): v is DatedCustomer => v !== null)
      .sort((a, b) => a.date.getTime() - b.date.getTime())
  }, [customers])

  const monthKeys = useMemo(() => {
    const set = new Set<string>()
    datedCustomers.forEach(({ date }) => {
      set.add(formatMonthKey(date))
    })
    return Array.from(set).sort()
  }, [datedCustomers])

  const [selectedMonth, setSelectedMonth] = useState<string | undefined>(() => {
    if (monthKeys.length === 0) return undefined
    const now = new Date()
    const currentKey = formatMonthKey(now)
    if (monthKeys.includes(currentKey)) return currentKey
    return monthKeys[monthKeys.length - 1]
  })

  if (customers.length === 0) {
    return (
      <div className="month-empty">
        <p>まだ顧客が登録されていません。</p>
      </div>
    )
  }

  if (datedCustomers.length === 0) {
    return (
      <div className="month-empty">
        <p>「診断日」が入力されている顧客がいません。診断日を入力すると月別に表示できます。</p>
      </div>
    )
  }

  const effectiveMonth = selectedMonth ?? monthKeys[0]

  const byDay = useMemo(() => {
    const map = new Map<string, { date: Date; items: Customer[] }>()
    datedCustomers.forEach(({ customer, date }) => {
      if (formatMonthKey(date) !== effectiveMonth) return
      const dayKey = date.toISOString().slice(0, 10)
      const existing = map.get(dayKey)
      if (existing) {
        existing.items.push(customer)
      } else {
        map.set(dayKey, { date, items: [customer] })
      }
    })
    return Array.from(map.values()).sort((a, b) => a.date.getTime() - b.date.getTime())
  }, [datedCustomers, effectiveMonth])

  const totalInMonth = byDay.reduce((sum, g) => sum + g.items.length, 0)

  return (
    <div className="month-view">
      <div className="month-header">
        <div className="month-header-left">
          <label htmlFor="month-select">月別表示</label>
          <select
            id="month-select"
            value={effectiveMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
          >
            {monthKeys.map((key) => (
              <option key={key} value={key}>
                {formatMonthLabel(key)}
              </option>
            ))}
          </select>
        </div>
        <div className="month-header-right">
          <span className="month-count">
            この月の顧客: <strong>{totalInMonth}</strong> 件
          </span>
        </div>
      </div>

      <div className="month-body">
        {byDay.length === 0 ? (
          <p className="month-empty">この月には診断日の登録がありません。</p>
        ) : (
          <ul className="month-day-list">
            {byDay.map(({ date, items }) => (
              <li key={date.toISOString()} className="month-day-item">
                <div className="month-day-header">
                  <span className="month-day-date">{formatDayLabel(date)}</span>
                  <span className="month-day-count">{items.length} 件</span>
                </div>
                <ul className="month-customer-list">
                  {items.map((c) => (
                    <li key={c.id} className="month-customer-item">
                      <span className="month-customer-name">{c.name || '（お名前未入力）'}</span>
                      {c.applicationType && (
                        <span className="month-customer-meta">{c.applicationType}</span>
                      )}
                      {c.paymentCompleted && (
                        <span className="month-customer-badge">振込済</span>
                      )}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

