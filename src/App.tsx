import { useState, useMemo, useCallback } from 'react'
import { loadCustomers, createCustomer, updateCustomer, deleteCustomer } from './lib/storage'
import type { Customer, CustomerInput } from './types/customer'
import { CustomerList } from './components/CustomerList'
import { CustomerForm } from './components/CustomerForm'
import { ImportCSV } from './components/ImportCSV'
import { SpreadsheetSync } from './components/SpreadsheetSync'
import { MonthlyView } from './components/MonthlyView'
import './App.css'

function searchableText(c: Customer): string {
  return [
    c.name,
    c.applicationType,
    c.diagnosisDate,
    c.occupation,
    c.reasonForDiagnosis,
    c.desiredImage,
    c.paymentMethod,
    c.diagnosticianMemo,
    c.memo,
  ].join(' ').toLowerCase()
}

export default function App() {
  const [customers, setCustomers] = useState<Customer[]>(loadCustomers)
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<Customer | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [showImport, setShowImport] = useState(false)
  const [showSync, setShowSync] = useState(false)
  const [viewMode, setViewMode] = useState<'list' | 'month'>('list')

  const filtered = useMemo(() => {
    if (!search.trim()) return customers
    const q = search.trim().toLowerCase()
    return customers.filter((c) => searchableText(c).includes(q))
  }, [customers, search])

  const handleSave = useCallback(
    (data: CustomerInput) => {
      if (editing) {
        const updated = updateCustomer(editing.id, data)
        if (updated) {
          setCustomers(loadCustomers())
          setEditing(null)
          setShowForm(false)
        }
      } else {
        createCustomer(data)
        setCustomers(loadCustomers())
        setShowForm(false)
      }
    },
    [editing]
  )

  const handleEdit = useCallback((customer: Customer) => {
    setEditing(customer)
    setShowForm(true)
  }, [])

  const handleDelete = useCallback((id: string) => {
    if (window.confirm('この顧客を削除してもよろしいですか？')) {
      deleteCustomer(id)
      setCustomers(loadCustomers())
      if (editing?.id === id) {
        setEditing(null)
        setShowForm(false)
      }
    }
  }, [editing?.id])

  const handleCloseForm = useCallback(() => {
    setShowForm(false)
    setEditing(null)
  }, [])

  return (
    <div className="app">
      <header className="header">
        <h1 className="title">顧客管理システム</h1>
        <div className="header-actions">
          <input
            type="search"
            className="search"
            placeholder="お名前・申し込み項目・診断日・支払い方法などで検索..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="view-toggle">
            <button
              type="button"
              className={`view-toggle-btn ${viewMode === 'list' ? 'is-active' : ''}`}
              onClick={() => setViewMode('list')}
            >
              一覧
            </button>
            <button
              type="button"
              className={`view-toggle-btn ${viewMode === 'month' ? 'is-active' : ''}`}
              onClick={() => setViewMode('month')}
            >
              月別
            </button>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setShowSync(true)}
          >
            スプレッドシートと同期
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setShowImport(true)}
          >
            CSV取り込み
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setEditing(null)
              setShowForm(true)
            }}
          >
            新規登録
          </button>
        </div>
      </header>

      <main className="main">
        {viewMode === 'list' ? (
          <CustomerList
            customers={filtered}
            onEdit={handleEdit}
            onDelete={handleDelete}
            onAdd={() => setShowForm(true)}
          />
        ) : (
          <MonthlyView customers={filtered} />
        )}
      </main>

      {showForm && (
        <CustomerForm
          initial={editing ?? undefined}
          onSave={handleSave}
          onClose={handleCloseForm}
        />
      )}

      {showImport && (
        <ImportCSV
          onClose={() => setShowImport(false)}
          onImported={() => setCustomers(loadCustomers())}
        />
      )}

      {showSync && (
        <SpreadsheetSync
          onClose={() => setShowSync(false)}
          onSynced={() => setCustomers(loadCustomers())}
        />
      )}
    </div>
  )
}
