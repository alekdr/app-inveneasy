import { useState, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  IoAddSharp as Plus,
  IoArrowDownOutline as ArrowDownLeft,
  IoArrowUpOutline as ArrowUpRight,
  IoWalletOutline as PiggyBank,
  IoCheckmarkSharp as Check,
  IoTrashSharp as Trash,
  IoPencilSharp as Pencil,
  IoSearchSharp as SearchIcon,
  IoDownloadOutline as DownloadIcon,
  IoSwapHorizontalSharp as SwapIcon,
  IoSparklesSharp as SparklesIcon,
  IoAlertCircleOutline as AlertIcon,
  IoRefreshSharp as RefreshIcon,
} from 'react-icons/io5'
import { supabase } from '../services/supabase'
import { trashAndDelete } from '../services/trash'
import { cachedRead, readCache, writeCache } from '../services/offline/query-cache'
import { writeOnlineOrQueue } from '../services/offline/write'
import { triggerHaptic } from '../services/capacitor'
import { confirmDialog } from '../stores/confirmStore'
import CustomDatePicker from '../components/CustomDatePicker'
import { toast } from 'sonner'
import FinancesInsights from '../components/FinancesInsights'
import {
  formatCurrency,
  fetchExchangeRates,
  convertCurrency,
  type CurrencyCode,
  SUPPORTED_CURRENCIES,
} from '../services/currency'
import {
  fetchCategoryBudgets,
  saveCategoryBudget,
  deleteCategoryBudget,
  fetchFixedExpenses,
  saveFixedExpense,
  deleteFixedExpense,
  exportToCSV,
  computeMonthlyReport,
  type CategoryBudget,
  type FixedExpense,
  type MonthlyReportResult,
} from '../services/finances'
import type { FinancialTransaction, ShoppingItem, Saving } from '../types'
import { SkeletonLoader } from '../components/SkeletonLoader'

interface Debt {
  id: string
  user_id: string
  creditor: string
  amount: number
  due_date: string | null
  note: string | null
  paid: boolean
  created_at: string
}

function parseCOP(value: string): number {
  const v = value.trim().replace(/\./g, '').replace(/,/g, '.')
  return parseFloat(v) || 0
}

function display(num: number): string {
  return formatCurrency(num, 'COP')
}

export default function FinancesPage() {
  const [activeTab, setActiveTab] = useState<
    'overview' | 'transactions' | 'budgets' | 'monthly' | 'converter' | 'shopping' | 'savings' | 'debts'
  >('overview')

  // Datos principales
  const [transactions, setTransactions] = useState<FinancialTransaction[]>([])
  const [shoppingItems, setShoppingItems] = useState<ShoppingItem[]>([])
  const [savings, setSavings] = useState<Saving[]>([])
  const [debts, setDebts] = useState<Debt[]>([])
  const [budgets, setBudgets] = useState<CategoryBudget[]>([])
  const [fixedExpenses, setFixedExpenses] = useState<FixedExpense[]>([])
  const [loading, setLoading] = useState(true)

  // Filtros de transacciones
  const [filterType, setFilterType] = useState<'all' | 'income' | 'expense'>('all')
  const [filterCategory, setFilterCategory] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')

  // Conversor de divisas
  const [convAmount, setConvAmount] = useState('100000')
  const [fromCurrency, setFromCurrency] = useState<CurrencyCode>('COP')
  const [toCurrency, setToCurrency] = useState<CurrencyCode>('USD')
  const [rates, setRates] = useState<Partial<Record<CurrencyCode, number>>>({ USD: 1, COP: 4150, EUR: 0.92 })
  const [loadingRates, setLoadingRates] = useState(false)

  // Cierre mensual
  const now = new Date()
  const [reportYear, setReportYear] = useState(now.getFullYear())
  const [reportMonth, setReportMonth] = useState(now.getMonth() + 1)
  const [monthlyReport, setMonthlyReport] = useState<MonthlyReportResult | null>(null)

  // Modales
  const [isTransModalOpen, setIsTransModalOpen] = useState(false)
  const [privacyMode, setPrivacyMode] = useState(
    () =>
      localStorage.getItem('inven_privacy_default_hidden') === 'true' ||
      localStorage.getItem('inven_privacy_mode') === 'true'
  )
  const [editingTransactionId, setEditingTransactionId] = useState<string | null>(null)
  const [transType, setTransType] = useState<'income' | 'expense'>('expense')
  const [transAmount, setTransAmount] = useState('')
  const [transCategory, setTransCategory] = useState('General')
  const [transDesc, setTransDesc] = useState('')
  const [transWallet, setTransWallet] = useState('efectivo')
  const [transTags, setTransTags] = useState('')
  const [txWallets, setTxWallets] = useState<Record<string, string>>(() => {
    try {
      return JSON.parse(localStorage.getItem('inven_tx_wallets') || '{}')
    } catch {
      return {}
    }
  })
  const [txTags, setTxTags] = useState<Record<string, string[]>>(() => {
    try {
      return JSON.parse(localStorage.getItem('inven_tx_tags') || '{}')
    } catch {
      return {}
    }
  })
  const [transDate] = useState(new Date().toISOString().split('T')[0])

  const [isShopModalOpen, setIsShopModalOpen] = useState(false)
  const [shopName, setShopName] = useState('')
  const [shopPrice, setShopPrice] = useState('')

  const [isSavingModalOpen, setIsSavingModalOpen] = useState(false)
  const [editingSavingId, setEditingSavingId] = useState<string | null>(null)
  const [savingAmount, setSavingAmount] = useState('')
  const [savingType, setSavingType] = useState<'digital' | 'efectivo'>('digital')
  const [savingNotes, setSavingNotes] = useState('')

  const [isDebtModalOpen, setIsDebtModalOpen] = useState(false)
  const [debtCreditor, setDebtCreditor] = useState('')
  const [debtAmount, setDebtAmount] = useState('')
  const [debtDate, setDebtDate] = useState('')
  const [debtNote, setDebtNote] = useState('')

  // Préstamos hechos a otros
  const [loansGiven, setLoansGiven] = useState<
    { id: string; person: string; amount: number; promiseDate: string; paid: boolean }[]
  >(() => {
    try {
      return JSON.parse(localStorage.getItem('inven_loans_given') || '[]')
    } catch {
      return []
    }
  })
  const [loanPerson, setLoanPerson] = useState('')
  const [loanAmount, setLoanAmount] = useState('')
  const [loanDate, setLoanDate] = useState('')

  const saveLoansGiven = (
    next: { id: string; person: string; amount: number; promiseDate: string; paid: boolean }[]
  ) => {
    setLoansGiven(next)
    localStorage.setItem('inven_loans_given', JSON.stringify(next))
  }

  const handleAddLoanGiven = (e: React.FormEvent) => {
    e.preventDefault()
    const amt = parseCOP(loanAmount)
    if (!loanPerson.trim() || !amt) return
    saveLoansGiven([
      {
        id: `${Date.now()}`,
        person: loanPerson.trim(),
        amount: amt,
        promiseDate: loanDate,
        paid: false,
      },
      ...loansGiven,
    ])
    setLoanPerson('')
    setLoanAmount('')
    setLoanDate('')
    toast.success('Préstamo registrado')
  }

  const [isBudgetModalOpen, setIsBudgetModalOpen] = useState(false)
  const [budgetCategory, setBudgetCategory] = useState('Alimentación')
  const [budgetLimit, setBudgetLimit] = useState('')

  const [isFixedModalOpen, setIsFixedModalOpen] = useState(false)
  const [fixedTitle, setFixedTitle] = useState('')
  const [fixedAmount, setFixedAmount] = useState('')

  // Atajo de búsqueda: abre el formulario de gasto al llegar con { create: 'transaction' }
  const location = useLocation()
  const navigate = useNavigate()
  useEffect(() => {
    const state = location.state as { create?: string; type?: 'income' | 'expense' } | null
    if (!state?.create) return
    setActiveTab('transactions')
    if (state.type === 'income' || state.type === 'expense') setTransType(state.type)
    else setTransType('expense')
    setIsTransModalOpen(true)
    navigate(location.pathname, { replace: true, state: null })
  }, [location.state, location.pathname, navigate])
  const [fixedDay, setFixedDay] = useState('1')
  const [fixedCategory, setFixedCategory] = useState('Servicios')

  // ── Cargar datos ────────────────────────────────────────────────────────
  const loadData = async () => {
    setLoading(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const snapshot = await cachedRead(`finances:${user.id}`, async () => {
        const [{ data: trans }, { data: shops }, { data: savs }, { data: dbs }, bds, fxs] = await Promise.all([
          supabase.from('financial_transactions').select('*').eq('user_id', user.id).order('transaction_date', { ascending: false }),
          supabase.from('shopping_items').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
          supabase.from('savings').select('*').eq('user_id', user.id).order('saving_date', { ascending: false }),
          supabase.from('debts').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
          fetchCategoryBudgets(),
          fetchFixedExpenses(),
        ])

        return {
          transactions: trans || [],
          shopping: shops || [],
          savings: savs || [],
          debts: (dbs || []) as Debt[],
          budgets: bds || [],
          fixed: fxs || [],
        }
      })

      setTransactions(snapshot.transactions)
      setShoppingItems(snapshot.shopping)
      setSavings(snapshot.savings)
      setDebts(snapshot.debts)
      setBudgets(snapshot.budgets)
      setFixedExpenses(snapshot.fixed)
    } catch (err) {
      console.error('Error cargando finanzas:', err)
    } finally {
      setLoading(false)
    }
  }

  const loadExchangeRates = async () => {
    setLoadingRates(true)
    try {
      const r = await fetchExchangeRates()
      setRates(r)
    } catch {
      // ignore
    } finally {
      setLoadingRates(false)
    }
  }

  useEffect(() => {
    loadData()
    loadExchangeRates()
  }, [])

  // ── Métricas Globales ───────────────────────────────────────────────────
  const totalIncome = transactions.filter(t => t.type === 'income').reduce((s, t) => s + Number(t.amount || 0), 0)
  const totalExpense = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + Number(t.amount || 0), 0)
  const balance = totalIncome - totalExpense
  const todayStr = new Date().toISOString().split('T')[0]
  const todayExpense = transactions.filter(t => t.type === 'expense' && t.transaction_date === todayStr).reduce((s, t) => s + Number(t.amount || 0), 0)
  const totalSaved = savings.reduce((s, sv) => s + Number(sv.amount || 0), 0)
  const totalDebt = debts.filter(d => !d.paid).reduce((s, d) => s + Number(d.amount || 0), 0)

  // Gastos del mes actual agrupados por categoría (para presupuestos)
  const currentMonthPrefix = todayStr.substring(0, 7)
  const currentMonthExpensesByCategory: Record<string, number> = {}
  transactions
    .filter(t => t.type === 'expense' && t.transaction_date.startsWith(currentMonthPrefix))
    .forEach(t => {
      currentMonthExpensesByCategory[t.category] =
        (currentMonthExpensesByCategory[t.category] || 0) + Number(t.amount || 0)
    })

  // ── Filtrado de transacciones ───────────────────────────────────────────
  const filteredTransactions = transactions.filter(t => {
    if (filterType !== 'all' && t.type !== filterType) return false
    if (filterCategory !== 'all' && t.category !== filterCategory) return false
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      const descMatch = (t.description || '').toLowerCase().includes(q)
      const catMatch = t.category.toLowerCase().includes(q)
      if (!descMatch && !catMatch) return false
    }
    return true
  })

  // Lista única de categorías registradas
  const allCategories = Array.from(new Set(transactions.map(t => t.category))).filter(Boolean)

  // ── Exportar a Excel / CSV ──────────────────────────────────────────────
  const handleExportCSV = () => {
    const headers = ['ID', 'Fecha', 'Tipo', 'Categoría', 'Descripción', 'Monto (COP)']
    const rows = filteredTransactions.map(t => [
      t.id,
      t.transaction_date,
      t.type === 'income' ? 'Ingreso' : 'Gasto',
      t.category,
      t.description || '',
      t.amount,
    ])
    exportToCSV(`InvenEasy_Transacciones_${todayStr}`, headers, rows)
    toast.success('Archivo CSV descargado con éxito')
  }

  // ── Generar Cierre Mensual ──────────────────────────────────────────────
  const handleGenerateReport = () => {
    const report = computeMonthlyReport(transactions, savings, reportYear, reportMonth)
    setMonthlyReport(report)
    triggerHaptic()
    toast.success('Cierre mensual generado con éxito')
  }

  // Mantiene al día la copia del panel (Dashboard) cuando cambian las transacciones.
  const patchDashboardTransactions = async (uid: string, apply: (list: any[]) => any[]) => {
    try {
      const key = `dashboard:transactions:${uid}`
      const cached = await readCache<any[]>(key)
      if (Array.isArray(cached)) await writeCache(key, apply(cached))
      else await writeCache(key, apply([]))
    } catch {
      // la caché es opcional
    }
  }

  // ── Handlers Guardado ───────────────────────────────────────────────────
  const handleSaveTransaction = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!transAmount) return
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      await triggerHaptic()
      const rawValue = parseCOP(transAmount)
      const cacheKey = `finances:${user.id}`
      if (editingTransactionId) {
        const transId = editingTransactionId
        const nextWallets = { ...txWallets, [transId]: transWallet }
        setTxWallets(nextWallets)
        localStorage.setItem('inven_tx_wallets', JSON.stringify(nextWallets))
        const parsedTags = transTags
          .split(/[\s,]+/)
          .map((t) => t.trim().replace(/^#/, ''))
          .filter(Boolean)
        const nextTags = { ...txTags, [transId]: parsedTags }
        setTxTags(nextTags)
        localStorage.setItem('inven_tx_tags', JSON.stringify(nextTags))
        const payload = {
          type: transType,
          amount: rawValue,
          category: transCategory,
          description: transDesc || null,
          transaction_date: transDate,
        }
        await writeOnlineOrQueue<unknown>({
          userId: user.id,
          table: 'financial_transactions',
          action: 'update',
          recordId: transId,
          payload,
          cacheKey,
          updateCache: (cached) =>
            cached && Array.isArray(cached.transactions)
              ? {
                  ...cached,
                  transactions: cached.transactions.map((t: any) =>
                    t.id === transId ? { ...t, ...payload } : t
                  ),
                }
              : cached,
          fallback: () => ({ id: transId, ...payload }),
          online: async () => {
            const { error } = await supabase
              .from('financial_transactions')
              .update(payload)
              .eq('id', transId)
            if (error) throw error
            return true
          },
        })
        await patchDashboardTransactions(user.id, (list) =>
          list.map((t) => (t.id === transId ? { ...t, ...payload } : t))
        )
      } else {
        let newId = ''
        const payload = {
          user_id: user.id,
          type: transType,
          amount: rawValue,
          category: transCategory,
          description: transDesc || null,
          transaction_date: transDate,
        }
        await writeOnlineOrQueue<unknown>({
          userId: user.id,
          table: 'financial_transactions',
          action: 'insert',
          payload,
          cacheKey,
          updateCache: (cached, id) => {
            newId = id
            return cached && Array.isArray(cached.transactions)
              ? { ...cached, transactions: [{ ...payload, id }, ...cached.transactions] }
              : cached
          },
          fallback: (id) => {
            newId = id
            return { ...payload, id }
          },
          online: async () => {
            const { error } = await supabase.from('financial_transactions').insert(payload)
            if (error) throw error
            return true
          },
        })
        await patchDashboardTransactions(user.id, (list) => [
          ...list,
          { ...payload, id: newId || `pending-${Date.now()}` },
        ])
      }
      setIsTransModalOpen(false)
      setEditingTransactionId(null)
      setTransAmount('')
      setTransDesc('')
      setTransWallet('efectivo')
      setTransTags('')
      await loadData()
      toast.success(editingTransactionId ? 'Transacción actualizada' : 'Transacción registrada')
    } catch (err: any) {
      toast.error(err.message || 'Error al guardar transacción')
    }
  }

  const handleEditTransaction = (t: any) => {
    setEditingTransactionId(t.id)
    setTransType(t.type)
    setTransAmount(String(t.amount))
    setTransCategory(t.category)
    setTransDesc(t.description || '')
    setTransWallet(txWallets[t.id] || 'efectivo')
    setTransTags((txTags[t.id] || []).map((tg) => `#${tg}`).join(' '))
    setIsTransModalOpen(true)
  }

  const handleDeleteTransaction = async (id: string) => {
    const ok = await confirmDialog({
      title: 'Eliminar movimiento',
      message: '¿Seguro que deseas eliminar este movimiento financiero?',
      confirmText: 'Eliminar',
      danger: true,
    })
    if (!ok) return
    try {
      await triggerHaptic()
      const row = transactions.find((t) => t.id === id)
      await trashAndDelete('financial_transactions', id, row as unknown as Record<string, unknown>)
      await loadData()
      toast.success('Movimiento movido a la papelera')
    } catch (err: any) {
      toast.error(err.message || 'Error al eliminar movimiento')
    }
  }

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!budgetCategory.trim() || !budgetLimit) return
    try {
      await triggerHaptic()
      const limit = parseCOP(budgetLimit)
      await saveCategoryBudget(budgetCategory.trim(), limit)
      setIsBudgetModalOpen(false)
      setBudgetLimit('')
      const updated = await fetchCategoryBudgets()
      setBudgets(updated)
      toast.success('Presupuesto configurado')
    } catch {
      toast.error('Error al guardar presupuesto')
    }
  }

  const handleDeleteBudget = async (category: string) => {
    const ok = await confirmDialog({
      title: 'Eliminar Presupuesto',
      message: `¿Eliminar el presupuesto para "${category}"?`,
      confirmText: 'Eliminar',
      danger: true,
    })
    if (!ok) return
    try {
      await triggerHaptic()
      await deleteCategoryBudget(category)
      const updated = await fetchCategoryBudgets()
      setBudgets(updated)
      toast.success('Presupuesto eliminado')
    } catch {
      toast.error('Error al eliminar')
    }
  }

  const handleSaveFixedExpense = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!fixedTitle.trim() || !fixedAmount) return
    try {
      await triggerHaptic()
      const amt = parseCOP(fixedAmount)
      await saveFixedExpense({
        title: fixedTitle.trim(),
        amount: amt,
        category: fixedCategory,
        due_day: parseInt(fixedDay) || 1,
        is_active: true,
      })
      setIsFixedModalOpen(false)
      setFixedTitle('')
      setFixedAmount('')
      const updated = await fetchFixedExpenses()
      setFixedExpenses(updated)
      toast.success('Gasto fijo guardado')
    } catch {
      toast.error('Error al guardar gasto fijo')
    }
  }

  const handleDeleteFixedExpense = async (id: string) => {
    const ok = await confirmDialog({
      title: 'Eliminar Gasto Recurrente',
      message: '¿Estás seguro de que deseas eliminar este gasto recurrente?',
      confirmText: 'Eliminar',
      danger: true,
    })
    if (!ok) return
    try {
      await triggerHaptic()
      await deleteFixedExpense(id)
      const updated = await fetchFixedExpenses()
      setFixedExpenses(updated)
      toast.success('Gasto recurrente eliminado')
    } catch {
      toast.error('Error al eliminar')
    }
  }

  const handleSaveShoppingItem = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!shopName.trim()) return
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      await triggerHaptic()
      const rawPrice = shopPrice ? parseCOP(shopPrice) : 0
      const payload = {
        user_id: user.id,
        name: shopName.trim(),
        estimated_price: rawPrice,
        is_purchased: false,
      }
      await writeOnlineOrQueue<unknown>({
        userId: user.id,
        table: 'shopping_items',
        action: 'insert',
        payload,
        cacheKey: `finances:${user.id}`,
        updateCache: (cached, id) =>
          cached && Array.isArray(cached.shopping)
            ? { ...cached, shopping: [{ ...payload, id }, ...cached.shopping] }
            : cached,
        fallback: (id) => ({ ...payload, id }),
        online: async () => {
          const { error } = await supabase.from('shopping_items').insert(payload)
          if (error) throw error
          return true
        },
      })
      setIsShopModalOpen(false)
      setShopName('')
      setShopPrice('')
      await loadData()
      toast.success('Artículo añadido')
    } catch (err: any) {
      toast.error(err.message || 'Error al añadir artículo')
    }
  }

  const handleToggleShopItem = async (item: ShoppingItem) => {
    try {
      await triggerHaptic()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const nextStatus = !item.is_purchased
      const payload = {
        is_purchased: nextStatus,
        purchased_date: nextStatus ? todayStr : null,
      }
      await writeOnlineOrQueue<unknown>({
        userId: user.id,
        table: 'shopping_items',
        action: 'update',
        recordId: item.id,
        payload,
        cacheKey: `finances:${user.id}`,
        updateCache: (cached) =>
          cached && Array.isArray(cached.shopping)
            ? {
                ...cached,
                shopping: cached.shopping.map((i: any) =>
                  i.id === item.id ? { ...i, ...payload } : i
                ),
              }
            : cached,
        fallback: () => ({ id: item.id, ...payload }),
        online: async () => {
          const { error } = await supabase
            .from('shopping_items')
            .update(payload)
            .eq('id', item.id)
          if (error) throw error
          return true
        },
      })
      setShoppingItems(prev => prev.map(i => (i.id === item.id ? { ...i, is_purchased: nextStatus } : i)))
    } catch (err: any) {
      toast.error(err.message || 'Error al actualizar')
    }
  }

  const handleSaveSaving = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!savingAmount) return
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      await triggerHaptic()
      const rawSaving = parseCOP(savingAmount)
      if (editingSavingId) {
        const savingId = editingSavingId
        const payload = {
          amount: rawSaving,
          saving_type: savingType,
          notes: savingNotes.trim() || null,
        }
        await writeOnlineOrQueue<unknown>({
          userId: user.id,
          table: 'savings',
          action: 'update',
          recordId: savingId,
          payload,
          cacheKey: `finances:${user.id}`,
          updateCache: (cached) =>
            cached && Array.isArray(cached.savings)
              ? {
                  ...cached,
                  savings: cached.savings.map((s: any) =>
                    s.id === savingId ? { ...s, ...payload } : s
                  ),
                }
              : cached,
          fallback: () => ({ id: savingId, ...payload }),
          online: async () => {
            const { error } = await supabase
              .from('savings')
              .update(payload)
              .eq('id', savingId)
            if (error) throw error
            return true
          },
        })
      } else {
        const payload = {
          user_id: user.id,
          amount: rawSaving,
          saving_type: savingType,
          saving_date: todayStr,
          notes: savingNotes.trim() || null,
        }
        await writeOnlineOrQueue<unknown>({
          userId: user.id,
          table: 'savings',
          action: 'insert',
          payload,
          cacheKey: `finances:${user.id}`,
          updateCache: (cached, id) =>
            cached && Array.isArray(cached.savings)
              ? { ...cached, savings: [{ ...payload, id }, ...cached.savings] }
              : cached,
          fallback: (id) => ({ ...payload, id }),
          online: async () => {
            const { error } = await supabase.from('savings').insert(payload)
            if (error) throw error
            return true
          },
        })
      }
      setIsSavingModalOpen(false)
      setEditingSavingId(null)
      setSavingAmount('')
      setSavingType('digital')
      setSavingNotes('')
      await loadData()
      toast.success(editingSavingId ? 'Ahorro actualizado' : 'Ahorro registrado')
    } catch (err: any) {
      toast.error(err.message || 'Error al guardar ahorro')
    }
  }

  const handleEditSaving = (s: any) => {
    setEditingSavingId(s.id)
    setSavingAmount(String(s.amount))
    setSavingType(s.saving_type === 'efectivo' ? 'efectivo' : 'digital')
    setSavingNotes(s.notes || '')
    setIsSavingModalOpen(true)
  }

  const handleDeleteSaving = async (id: string) => {
    const ok = await confirmDialog({
      title: 'Eliminar ahorro',
      message: '¿Seguro que deseas eliminar este aporte de ahorro?',
      confirmText: 'Eliminar',
      danger: true,
    })
    if (!ok) return
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      await triggerHaptic()
      await writeOnlineOrQueue<unknown>({
        userId: user.id,
        table: 'savings',
        action: 'delete',
        recordId: id,
        payload: { id },
        cacheKey: `finances:${user.id}`,
        updateCache: (cached) =>
          cached && Array.isArray(cached.savings)
            ? { ...cached, savings: cached.savings.filter((s: any) => s.id !== id) }
            : cached,
        fallback: () => ({ id }),
        online: async () => {
          const { error } = await supabase.from('savings').delete().eq('id', id)
          if (error) throw error
          return true
        },
      })
      await loadData()
      toast.success('Ahorro eliminado')
    } catch (err: any) {
      toast.error(err.message || 'Error al eliminar ahorro')
    }
  }

  const handleSaveDebt = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!debtCreditor.trim() || !debtAmount) return
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      await triggerHaptic()
      const rawDebt = parseCOP(debtAmount)
      const payload = {
        user_id: user.id,
        creditor: debtCreditor.trim(),
        amount: rawDebt,
        due_date: debtDate || null,
        note: debtNote || null,
        paid: false,
      }
      await writeOnlineOrQueue<unknown>({
        userId: user.id,
        table: 'debts',
        action: 'insert',
        payload,
        cacheKey: `finances:${user.id}`,
        updateCache: (cached, id) =>
          cached && Array.isArray(cached.debts)
            ? { ...cached, debts: [{ ...payload, id }, ...cached.debts] }
            : cached,
        fallback: (id) => ({ ...payload, id }),
        online: async () => {
          const { error } = await supabase.from('debts').insert(payload)
          if (error) throw error
          return true
        },
      })
      setIsDebtModalOpen(false)
      setDebtCreditor('')
      setDebtAmount('')
      setDebtDate('')
      setDebtNote('')
      await loadData()
      toast.success('Deuda registrada')
    } catch (err: any) {
      toast.error(err.message || 'Error al guardar deuda')
    }
  }

  const handleToggleDebt = async (debt: Debt) => {
    try {
      await triggerHaptic()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const next = !debt.paid
      const payload = { paid: next }
      await writeOnlineOrQueue<unknown>({
        userId: user.id,
        table: 'debts',
        action: 'update',
        recordId: debt.id,
        payload,
        cacheKey: `finances:${user.id}`,
        updateCache: (cached) =>
          cached && Array.isArray(cached.debts)
            ? {
                ...cached,
                debts: cached.debts.map((d: any) => (d.id === debt.id ? { ...d, ...payload } : d)),
              }
            : cached,
        fallback: () => ({ id: debt.id, ...payload }),
        online: async () => {
          const { error } = await supabase.from('debts').update(payload).eq('id', debt.id)
          if (error) throw error
          return true
        },
      })
      setDebts(prev => prev.map(d => (d.id === debt.id ? { ...d, paid: next } : d)))
      toast.success(next ? '¡Deuda marcada como pagada!' : 'Deuda marcada como pendiente')
    } catch (err: any) {
      toast.error(err.message || 'Error al actualizar deuda')
    }
  }

  const handleDeleteDebt = async (id: string) => {
    const ok = await confirmDialog({
      title: 'Eliminar Registro de Deuda',
      message: '¿Estás seguro de que deseas eliminar este registro de deuda?',
      confirmText: 'Eliminar',
      danger: true,
    })
    if (!ok) return
    try {
      await triggerHaptic()
      const row = debts.find((d) => d.id === id)
      await trashAndDelete('debts', id, row as unknown as Record<string, unknown>)
      setDebts(prev => prev.filter(d => d.id !== id))
      toast.success('Deuda movida a la papelera')
    } catch (err: any) {
      toast.error(err.message || 'Error al eliminar')
    }
  }

  // Conversión de moneda en vivo
  const numericConvAmount = parseCOP(convAmount)
  const convertedResult = convertCurrency(numericConvAmount, fromCurrency, toCurrency, rates)

  return (
    <div className="flex flex-col gap-4 w-full min-w-0 max-w-full overflow-hidden">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between w-full min-w-0">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">Finanzas</h2>
          <p className="text-xs text-slate-400 font-medium">Control patrimonial, presupuestos y compras • COP</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => {
              setTransType('expense')
              setIsTransModalOpen(true)
            }}
            className="flex items-center gap-1.5 rounded-2xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-slate-800 active:scale-95 dark:bg-white dark:text-slate-900"
          >
            <Plus size={15} />
            <span>Transacción</span>
          </button>
        </div>
      </div>

      {/* Navegación por pestañas (Scroll horizontal táctil aislado) */}
      <div className="w-full max-w-full overflow-hidden rounded-2xl border border-slate-200/90 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
        <div className="tabs-scroll-container no-scrollbar">
          {(
            [
              ['overview', 'Panel General'],
              ['transactions', 'Historial & Filtros'],
              ['budgets', 'Presupuestos & Fijos'],
              ['monthly', 'Cierre con IA'],
              ['converter', 'Conversor'],
              ['shopping', 'Compras'],
              ['savings', 'Ahorros'],
              ['debts', 'Paz y Salvo'],
            ] as const
          ).map(([tab, label]) => (
            <button
              key={tab}
              onClick={() => {
                triggerHaptic()
                setActiveTab(tab)
              }}
              className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition whitespace-nowrap select-none ${
                activeTab === tab
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* ── 1. PANEL GENERAL ──────────────────────────────────────────────── */}
      {activeTab === 'overview' && (
        <>
          {(() => {
            const globalBudget = Number(localStorage.getItem('inven_global_monthly_budget') || '0')
            if (!globalBudget || globalBudget <= 0) return null
            const pct = Math.min(100, Math.round((totalExpense / globalBudget) * 100))
            const isOver = totalExpense >= globalBudget
            const isWarn = !isOver && pct >= 80
            return (
              <div className="mb-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-700 dark:text-slate-200">Presupuesto global mensual</span>
                  <span className={isOver ? 'text-rose-600' : isWarn ? 'text-amber-600' : 'text-slate-500 dark:text-slate-400'}>
                    {display(totalExpense)} / {display(globalBudget)} ({pct}%)
                  </span>
                </div>
                <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all ${
                      isOver ? 'bg-rose-500' : isWarn ? 'bg-amber-500' : 'bg-violet-600'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                {(isOver || isWarn) && (
                  <p className={`mt-1.5 text-[11px] font-semibold ${isOver ? 'text-rose-600' : 'text-amber-600'}`}>
                    {isOver
                      ? 'Has superado el 100% de tu presupuesto global mensual.'
                      : 'Atención: ya superaste el 80% de tu presupuesto global mensual.'}
                  </p>
                )}
              </div>
            )
          })()}
          <div className="grid grid-cols-2 gap-2 sm:gap-3 w-full min-w-0 max-w-full">
            <div className="rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-white p-3 sm:p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 min-w-0 max-w-full overflow-hidden flex flex-col justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block truncate">Saldo Disponible</span>
              <p
                className={`mt-1 text-sm sm:text-lg md:text-xl font-extrabold tracking-tight truncate ${
                  balance >= 0 ? 'text-slate-900 dark:text-white' : 'text-rose-600'
                }`}
                title={display(balance)}
              >
                {display(balance)}
              </p>
            </div>
            <div className="rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-[#fae8df]/40 p-3 sm:p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 min-w-0 max-w-full overflow-hidden flex flex-col justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#9c5936] dark:text-rose-300 block truncate">
                Gasto de Hoy
              </span>
              <p className="mt-1 text-sm sm:text-lg md:text-xl font-extrabold tracking-tight text-rose-600 dark:text-rose-400 truncate" title={display(todayExpense)}>
                {display(todayExpense)}
              </p>
            </div>
            <div className="rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-[#e2f4ec]/40 p-3 sm:p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 min-w-0 max-w-full overflow-hidden flex flex-col justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#2b7a5a] dark:text-emerald-300 flex items-center gap-1 truncate">
                <ArrowDownLeft size={13} className="text-emerald-600 shrink-0" /> Ingresos Totales
              </span>
              <p className="mt-1 text-xs sm:text-base font-extrabold tracking-tight text-emerald-600 truncate" title={`+${display(totalIncome)}`}>
                +{display(totalIncome)}
              </p>
            </div>
            <div className="rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-white p-3 sm:p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 min-w-0 max-w-full overflow-hidden flex flex-col justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1 truncate">
                <ArrowUpRight size={13} className="text-rose-500 shrink-0" /> Gastos Totales
              </span>
              <p className="mt-1 text-xs sm:text-base font-extrabold tracking-tight text-rose-600 truncate" title={`-${display(totalExpense)}`}>
                -{display(totalExpense)}
              </p>
            </div>
          </div>

          {/* Billeteras, Gastos Hormiga y Comparativa Mes a Mes */}
          {(() => {
            const walletDefs = [
              { id: 'efectivo', label: 'Efectivo' },
              { id: 'nequi', label: 'Nequi / Daviplata' },
              { id: 'ahorros', label: 'Cuenta de ahorros' },
              { id: 'credito', label: 'Tarjeta de crédito' },
            ]
            const walletBalances: Record<string, number> = {
              efectivo: 0,
              nequi: 0,
              ahorros: 0,
              credito: 0,
            }
            transactions.forEach((t) => {
              const w = txWallets[t.id] || 'efectivo'
              const amt = Number(t.amount) || 0
              walletBalances[w] = (walletBalances[w] || 0) + (t.type === 'income' ? amt : -amt)
            })

            const now = new Date()
            const curMonthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
            const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1)
            const prevMonthPrefix = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`

            const curExpenses = transactions.filter(
              (t) => t.type === 'expense' && (t.transaction_date || '').startsWith(curMonthPrefix)
            )
            const prevExpenses = transactions.filter(
              (t) => t.type === 'expense' && (t.transaction_date || '').startsWith(prevMonthPrefix)
            )

            const antExpenses = curExpenses.filter((t) => Number(t.amount) > 0 && Number(t.amount) <= 25000)
            const antTotal = antExpenses.reduce((s, t) => s + Number(t.amount), 0)

            const catCur: Record<string, number> = {}
            const catPrev: Record<string, number> = {}
            curExpenses.forEach((t) => {
              const c = t.category || 'General'
              catCur[c] = (catCur[c] || 0) + Number(t.amount)
            })
            prevExpenses.forEach((t) => {
              const c = t.category || 'General'
              catPrev[c] = (catPrev[c] || 0) + Number(t.amount)
            })
            const topCats = Array.from(new Set([...Object.keys(catCur), ...Object.keys(catPrev)]))
              .sort((a, b) => (catCur[b] || 0) - (catCur[a] || 0))
              .slice(0, 4)
            const maxCatVal = Math.max(
              1,
              ...topCats.map((c) => Math.max(catCur[c] || 0, catPrev[c] || 0))
            )

            return (
              <div className="mt-3 flex flex-col gap-3">
                {/* Billeteras */}
                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                  <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Cuentas y billeteras
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {walletDefs.map((w) => (
                      <div
                        key={w.id}
                        className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/60"
                      >
                        <p className="text-[10px] font-semibold text-slate-400 truncate">{w.label}</p>
                        <p className="mt-0.5 text-xs font-extrabold text-slate-900 dark:text-white truncate">
                          {display(walletBalances[w.id] || 0)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Detector de gastos hormiga */}
                {antExpenses.length >= 3 && (
                  <div className="rounded-2xl border border-amber-200/80 bg-amber-50/70 p-4 shadow-xs dark:border-amber-900/40 dark:bg-amber-950/20">
                    <p className="text-xs font-bold text-amber-800 dark:text-amber-300">
                      Detector de gastos hormiga
                    </p>
                    <p className="mt-1 text-[11px] text-amber-700 dark:text-amber-200/80">
                      Llevas <strong>{antExpenses.length} compras pequeñas</strong> (≤ $25.000) este mes que suman{' '}
                      <strong>{display(antTotal)}</strong>.
                    </p>
                  </div>
                )}

                {/* Comparativa mes a mes */}
                {topCats.length > 0 && (
                  <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                    <div className="mb-2.5 flex items-center justify-between">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Comparativa mes a mes
                      </p>
                      <div className="flex items-center gap-3 text-[10px] font-semibold text-slate-400">
                        <span className="flex items-center gap-1">
                          <span className="h-2 w-2 rounded-full bg-violet-600" /> Este mes
                        </span>
                        <span className="flex items-center gap-1">
                          <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-slate-600" /> Mes pasado
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-col gap-2.5">
                      {topCats.map((cat) => {
                        const cur = catCur[cat] || 0
                        const prev = catPrev[cat] || 0
                        return (
                          <div key={cat}>
                            <div className="mb-1 flex justify-between text-[11px] font-semibold">
                              <span className="text-slate-700 dark:text-slate-200">{cat}</span>
                              <span className="text-slate-500 dark:text-slate-400">
                                {display(cur)} vs {display(prev)}
                              </span>
                            </div>
                            <div className="flex flex-col gap-1">
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                                <div
                                  className="h-full rounded-full bg-violet-600"
                                  style={{ width: `${Math.round((cur / maxCatVal) * 100)}%` }}
                                />
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                                <div
                                  className="h-full rounded-full bg-slate-300 dark:bg-slate-600"
                                  style={{ width: `${Math.round((prev / maxCatVal) * 100)}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>
            )
          })()}

          <div className="rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 w-full min-w-0 overflow-hidden">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Últimos Movimientos</h3>
              <button
                onClick={() => setActiveTab('transactions')}
                className="text-xs font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                Ver todas →
              </button>
            </div>
            {loading ? (
              <div role="status" aria-label="Cargando movimientos" className="flex flex-col gap-2.5 py-2">
                <SkeletonLoader type="list" height={56} className="rounded-2xl" />
                <SkeletonLoader type="list" height={56} className="rounded-2xl" />
                <SkeletonLoader type="list" height={56} className="rounded-2xl" />
                <SkeletonLoader type="list" height={56} className="rounded-2xl" />
              </div>
            ) : transactions.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">No hay transacciones registradas.</p>
            ) : (
              <div className="flex flex-col divide-y divide-slate-100 dark:divide-slate-800">
                {transactions.slice(0, 7).map(t => (
                  <div key={t.id} className="flex items-center justify-between py-3 gap-2">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div
                        className={`rounded-2xl p-2.5 shrink-0 ${
                          t.type === 'income' ? 'bg-[#e2f4ec] text-[#2b7a5a]' : 'bg-[#fae8df] text-[#9c5936]'
                        }`}
                      >
                        {t.type === 'income' ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {t.description || t.category}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate">
                          {t.category} • {t.transaction_date}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-xs font-bold ${
                          t.type === 'income' ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {t.type === 'income' ? '+' : '-'}
                        {display(Number(t.amount))}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleEditTransaction(t)}
                        aria-label="Editar movimiento"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white transition-colors"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTransaction(t.id)}
                        aria-label="Eliminar movimiento"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 transition-colors"
                      >
                        <Trash size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <FinancesInsights
            transactions={transactions}
            balance={balance}
            formatAmount={display}
            privacyMode={privacyMode}
            onTogglePrivacy={() => {
              const next = !privacyMode
              setPrivacyMode(next)
              localStorage.setItem('inven_privacy_mode', String(next))
            }}
          />
        </>
      )}

      {/* ── 2. HISTORIAL & FILTROS DE TRANSACCIONES ───────────────────────── */}
      {activeTab === 'transactions' && (
        <div className="flex flex-col gap-4">
          {/* Barra de Filtros y Búsqueda */}
          <div className="flex flex-col gap-2.5 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <SearchIcon size={16} className="absolute left-3.5 top-3.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Buscar por descripción o categoría..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 pl-10 pr-4 py-2.5 text-xs font-medium outline-none focus:border-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-2 w-full sm:flex sm:w-auto">
                <select
                  value={filterType}
                  onChange={(e: any) => setFilterType(e.target.value)}
                  className="w-full sm:w-auto truncate rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="all">Todos los tipos</option>
                  <option value="expense">Solo Gastos</option>
                  <option value="income">Solo Ingresos</option>
                </select>

                <select
                  value={filterCategory}
                  onChange={e => setFilterCategory(e.target.value)}
                  className="w-full sm:w-auto truncate rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="all">Todas las categorías</option>
                  {allCategories.map(cat => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                onClick={() => {
                  setFilterType('all')
                  setFilterCategory('all')
                  setSearchQuery('')
                }}
                className="text-xs font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                Restablecer Filtros
              </button>

              <button
                onClick={handleExportCSV}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <DownloadIcon size={14} />
                <span>Exportar CSV / Excel</span>
              </button>
            </div>
          </div>

          {/* Tabla de Resultados */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex justify-between items-center mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Transacciones ({filteredTransactions.length})
              </span>
            </div>

            {filteredTransactions.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">No hay movimientos con los filtros aplicados.</p>
            ) : (
              <div className="flex flex-col divide-y divide-slate-100 dark:divide-slate-800">
                {filteredTransactions.map(t => (
                  <div key={t.id} className="flex items-center justify-between py-3 gap-2">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div
                        className={`rounded-2xl p-2.5 shrink-0 ${
                          t.type === 'income' ? 'bg-[#e2f4ec] text-[#2b7a5a]' : 'bg-[#fae8df] text-[#9c5936]'
                        }`}
                      >
                        {t.type === 'income' ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {t.description || t.category}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate">
                          {t.category} • {t.transaction_date}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-xs font-bold ${
                          t.type === 'income' ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {t.type === 'income' ? '+' : '-'}
                        {display(Number(t.amount))}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleEditTransaction(t)}
                        aria-label="Editar movimiento"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white transition-colors"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTransaction(t.id)}
                        aria-label="Eliminar movimiento"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 transition-colors"
                      >
                        <Trash size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── 3. PRESUPUESTOS & GASTOS FIJOS ─────────────────────────────────── */}
      {activeTab === 'budgets' && (
        <div className="flex flex-col gap-5">
          {/* Subsección: Presupuestos por Categoría */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Presupuestos del Mes</h3>
                <p className="text-[11px] text-slate-400">Límites mensuales con advertencia al superar el 80%</p>
              </div>
              <button
                onClick={() => setIsBudgetModalOpen(true)}
                className="flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white shadow-xs dark:bg-white dark:text-slate-900"
              >
                <Plus size={14} />
                <span>Presupuesto</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {budgets.map(b => {
                const spent = currentMonthExpensesByCategory[b.category] || 0
                const percent = Math.min(100, Math.round((spent / b.monthly_limit) * 100))
                const isWarning = percent >= 80 && percent < 100
                const isDanger = percent >= 100

                return (
                  <div
                    key={b.category}
                    className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-white">{b.category}</span>
                        {isDanger && (
                          <span className="flex items-center gap-0.5 rounded-full bg-rose-100 px-2 py-0.5 text-[9px] font-bold text-rose-600 dark:bg-rose-950/60 dark:text-rose-300">
                            <AlertIcon size={12} /> Excedido
                          </span>
                        )}
                        {isWarning && (
                          <span className="flex items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 text-[9px] font-bold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                            <AlertIcon size={12} /> {percent}%
                          </span>
                        )}
                      </div>
                      <button
                        onClick={() => handleDeleteBudget(b.category)}
                        className="text-slate-400 hover:text-rose-500"
                      >
                        <Trash size={13} />
                      </button>
                    </div>

                    <div className="flex items-baseline justify-between text-xs mb-1.5">
                      <span className="font-extrabold text-slate-800 dark:text-slate-200">{display(spent)}</span>
                      <span className="text-slate-400">Límite: {display(b.monthly_limit)}</span>
                    </div>

                    {/* Barra de progreso con color inteligente */}
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          isDanger ? 'bg-rose-500' : isWarning ? 'bg-amber-500' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Subsección: Gastos Fijos Recurrentes */}
          <div className="flex flex-col gap-3 pt-3 border-t border-slate-200/60 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Gastos Fijos & Suscripciones</h3>
                <p className="text-[11px] text-slate-400">Pagos recurrentes que se deben cubrir cada mes</p>
              </div>
              <button
                onClick={() => setIsFixedModalOpen(true)}
                className="flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white shadow-xs dark:bg-white dark:text-slate-900"
              >
                <Plus size={14} />
                <span>Gasto Fijo</span>
              </button>
            </div>

            <div className="flex flex-col gap-2.5">
              {fixedExpenses.map(f => (
                <div
                  key={f.id}
                  className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900 gap-2 min-w-0"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{f.title}</p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {f.category} • Se paga el día {f.due_day} de cada mes
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                      {display(f.amount)}
                    </span>
                    <button
                      onClick={() => handleDeleteFixedExpense(f.id)}
                      className="rounded-xl p-1.5 text-slate-400 hover:text-rose-500"
                    >
                      <Trash size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── 4. CIERRE MENSUAL & ASESOR CON IA ─────────────────────────────── */}
      {activeTab === 'monthly' && (
        <div className="flex flex-col gap-4">
          {/* Selector de Fecha */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Generador de Cierre Mensual</h3>
              <p className="text-xs text-slate-400 font-medium">Balance patrimonial y diagnóstico de ahorro</p>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={reportMonth}
                onChange={e => setReportMonth(parseInt(e.target.value))}
                className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {[
                  [1, 'Enero'],
                  [2, 'Febrero'],
                  [3, 'Marzo'],
                  [4, 'Abril'],
                  [5, 'Mayo'],
                  [6, 'Junio'],
                  [7, 'Julio'],
                  [8, 'Agosto'],
                  [9, 'Septiembre'],
                  [10, 'Octubre'],
                  [11, 'Noviembre'],
                  [12, 'Diciembre'],
                ].map(([m, name]) => (
                  <option key={m} value={m}>
                    {name}
                  </option>
                ))}
              </select>

              <select
                value={reportYear}
                onChange={e => setReportYear(parseInt(e.target.value))}
                className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {[2025, 2026, 2027].map(y => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>

              <button
                onClick={handleGenerateReport}
                className="flex items-center gap-1.5 rounded-2xl bg-violet-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-violet-700 active:scale-95"
              >
                <SparklesIcon size={15} />
                <span>Generar Cierre</span>
              </button>
            </div>
          </div>

          {/* Resultado del Cierre */}
          {monthlyReport && (
            <div className="flex flex-col gap-4 animate-in fade-in">
              {/* 4 Cuadros de Resumen */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full min-w-0 max-w-full">
                <div className="rounded-3xl border border-emerald-200/80 bg-emerald-50/50 p-4 shadow-xs dark:border-emerald-900/30 dark:bg-emerald-950/20 min-w-0 overflow-hidden">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 block truncate">Ingresos</span>
                  <p className="mt-1 text-sm sm:text-base font-extrabold text-emerald-700 dark:text-emerald-400 truncate">
                    +{display(monthlyReport.income)}
                  </p>
                </div>
                <div className="rounded-3xl border border-rose-200/80 bg-rose-50/50 p-4 shadow-xs dark:border-rose-900/30 dark:bg-rose-950/20 min-w-0 overflow-hidden">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600 block truncate">Gastos</span>
                  <p className="mt-1 text-sm sm:text-base font-extrabold text-rose-700 dark:text-rose-400 truncate">
                    -{display(monthlyReport.expense)}
                  </p>
                </div>
                <div className="rounded-3xl border border-indigo-200/80 bg-indigo-50/50 p-4 shadow-xs dark:border-indigo-900/30 dark:bg-indigo-950/20 min-w-0 overflow-hidden">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 block truncate">Ahorros</span>
                  <p className="mt-1 text-sm sm:text-base font-extrabold text-indigo-700 dark:text-indigo-400 truncate">
                    {display(monthlyReport.savings)}
                  </p>
                </div>
                <div className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 min-w-0 overflow-hidden">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block truncate">Saldo Neto</span>
                  <p
                    className={`mt-1 text-sm sm:text-base font-extrabold truncate ${
                      monthlyReport.balance >= 0 ? 'text-slate-900 dark:text-white' : 'text-rose-600'
                    }`}
                  >
                    {display(monthlyReport.balance)}
                  </p>
                </div>
              </div>

              {/* Tarjeta de Sugerencias y Diagnóstico con IA */}
              <div className="rounded-3xl border border-violet-200/80 bg-linear-to-br from-violet-50/50 to-white p-6 shadow-xs dark:border-violet-900/30 dark:bg-linear-to-br dark:from-violet-950/20 dark:to-slate-900">
                <div className="flex items-center gap-2 mb-3">
                  <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-violet-600 text-white">
                    <SparklesIcon size={15} />
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Diagnóstico Financiero Inteligente
                  </h4>
                </div>

                <div className="flex flex-col gap-3">
                  {monthlyReport.insights.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl border border-slate-200/70 bg-white/80 p-3.5 dark:border-slate-800 dark:bg-slate-800/50"
                    >
                      <p className="text-xs font-bold text-slate-900 dark:text-white mb-0.5">{item.title}</p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                        {item.message}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── 5. CONVERSOR DE MONEDAS ───────────────────────────────────────── */}
      {activeTab === 'converter' && (
        <div className="flex flex-col gap-4">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Conversor de Divisas en Vivo</h3>
                <p className="text-[11px] text-slate-400">Tasas oficiales del mercado con conversión instantánea</p>
              </div>
              <button
                onClick={loadExchangeRates}
                disabled={loadingRates}
                className="flex items-center gap-1 rounded-xl border border-slate-200 p-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                title="Actualizar tasas"
              >
                <RefreshIcon size={14} className={loadingRates ? 'animate-spin' : ''} />
              </button>
            </div>

            <div className="flex flex-col gap-4">
              {/* Monto de Origen */}
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-400">
                  Monto a convertir
                </label>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={convAmount}
                    onChange={e => setConvAmount(e.target.value)}
                    placeholder="Monto..."
                    className="w-full min-w-0 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-3 text-base font-bold outline-none focus:border-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                  <select
                    value={fromCurrency}
                    onChange={(e: any) => setFromCurrency(e.target.value)}
                    className="w-[96px] shrink-0 rounded-2xl border border-slate-200 bg-slate-50 px-2 py-3 text-xs font-bold outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {(Object.keys(SUPPORTED_CURRENCIES) as CurrencyCode[]).map(c => (
                      <option key={c} value={c}>
                        {SUPPORTED_CURRENCIES[c].flag} {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Botón Invertir */}
              <div className="flex justify-center -my-1">
                <button
                  type="button"
                  onClick={() => {
                    const temp = fromCurrency
                    setFromCurrency(toCurrency)
                    setToCurrency(temp)
                  }}
                  className="flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-slate-700 shadow-xs transition hover:bg-slate-100 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <SwapIcon size={18} />
                </button>
              </div>

              {/* Resultado Destino */}
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-400">
                  Resultado
                </label>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                  <div className="flex min-w-0 items-center truncate rounded-2xl border border-slate-200 bg-slate-100/70 px-3 py-3 text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800/60 dark:text-white">
                    {formatCurrency(convertedResult, toCurrency)}
                  </div>
                  <select
                    value={toCurrency}
                    onChange={(e: any) => setToCurrency(e.target.value)}
                    className="w-[96px] shrink-0 rounded-2xl border border-slate-200 bg-slate-50 px-2 py-3 text-xs font-bold outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {(Object.keys(SUPPORTED_CURRENCIES) as CurrencyCode[]).map(c => (
                      <option key={c} value={c}>
                        {SUPPORTED_CURRENCIES[c].flag} {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="rounded-2xl bg-slate-50 p-3 text-center text-xs text-slate-400 dark:bg-slate-800/40">
                1 USD = {formatCurrency(rates.COP || 4150, 'COP')} • 1 EUR ={' '}
                {formatCurrency((rates.COP || 4150) / (rates.EUR || 0.92), 'COP')}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── 6. COMPRAS ────────────────────────────────────────────────────── */}
      {activeTab === 'shopping' && (
        <div className="flex flex-col gap-4">
          <div className="flex justify-between items-center">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Por comprar ({shoppingItems.filter(i => !i.is_purchased).length})
            </span>
            <button
              onClick={() => setIsShopModalOpen(true)}
              className="text-xs font-bold text-slate-900 hover:underline dark:text-white"
            >
              + Añadir artículo
            </button>
          </div>
          <div className="flex flex-col gap-2.5">
            {shoppingItems
              .filter(i => !i.is_purchased)
              .map(item => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => handleToggleShopItem(item)}
                      className="flex h-6 w-6 items-center justify-center rounded-xl border border-slate-300 hover:border-emerald-500 text-transparent hover:text-emerald-500 transition"
                    >
                      <Check size={14} />
                    </button>
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">{item.name}</p>
                      {item.estimated_price > 0 && (
                        <p className="text-[11px] text-slate-400">Est: {display(Number(item.estimated_price))}</p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
          </div>

          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mt-2">
            Comprados ({shoppingItems.filter(i => i.is_purchased).length})
          </span>
          <div className="flex flex-col gap-2">
            {shoppingItems
              .filter(i => i.is_purchased)
              .map(item => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50/70 p-3 opacity-60 dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => handleToggleShopItem(item)}
                      className="flex h-5 w-5 items-center justify-center rounded-lg bg-emerald-500 text-white"
                    >
                      <Check size={12} />
                    </button>
                    <p className="text-xs font-medium line-through text-slate-500">{item.name}</p>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* ── 7. AHORROS ────────────────────────────────────────────────────── */}
      {activeTab === 'savings' && (
        <div className="flex flex-col gap-4">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 text-center">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Total Ahorrado</span>
            <p className="text-3xl font-extrabold text-slate-900 dark:text-white mt-1 tracking-tight">
              {display(totalSaved)}
            </p>
            <button
              onClick={() => {
                setEditingSavingId(null)
                setSavingAmount('')
                setSavingType('digital')
                setSavingNotes('')
                setIsSavingModalOpen(true)
              }}
              className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-slate-800 active:scale-95 dark:bg-white dark:text-slate-900"
            >
              <Plus size={16} /> Añadir Ahorro
            </button>
          </div>

          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Historial de aportes</h3>
          <div className="flex flex-col gap-2.5">
            {savings.map(s => (
              <div
                key={s.id}
                className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-white">+{display(Number(s.amount))}</p>
                  <p className="text-[11px] text-slate-400 capitalize">
                    {s.saving_type} • {s.saving_date}
                  </p>
                  {s.notes && (
                    <p className="mt-1 whitespace-pre-line text-[11px] font-medium text-slate-500 dark:text-slate-300">
                      {s.notes}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleEditSaving(s)}
                    aria-label="Editar ahorro"
                    className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    onClick={() => handleDeleteSaving(s.id)}
                    aria-label="Eliminar ahorro"
                    className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                  >
                    <Trash size={14} />
                  </button>
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#e9e5f5] text-[#5a48ab]">
                    <PiggyBank size={18} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── 8. PAZ Y SALVO ────────────────────────────────────────────────── */}
      {activeTab === 'debts' && (
        <div className="flex flex-col gap-4">
          <div className="rounded-3xl border border-rose-200/80 bg-rose-50/50 p-5 shadow-xs dark:border-rose-900/40 dark:bg-rose-950/20 text-center">
            <span className="text-[10px] font-bold uppercase tracking-wider text-rose-400">
              Total pendiente por pagar
            </span>
            <p className="text-3xl font-extrabold text-rose-600 dark:text-rose-400 mt-1">{display(totalDebt)}</p>
            <button
              onClick={() => setIsDebtModalOpen(true)}
              className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-rose-700 active:scale-95"
            >
              <Plus size={16} /> Registrar deuda
            </button>
          </div>

          {/* Préstamos hechos a otros */}
          <div className="rounded-3xl border border-emerald-200/80 bg-emerald-50/40 p-4 shadow-xs dark:border-emerald-900/40 dark:bg-emerald-950/20">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Préstamos hechos a otros (Me deben)
                </span>
                <p className="mt-0.5 text-xl font-extrabold text-emerald-700 dark:text-emerald-300">
                  {display(loansGiven.filter((l) => !l.paid).reduce((s, l) => s + l.amount, 0))}
                </p>
              </div>
            </div>
            <form onSubmit={handleAddLoanGiven} className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
              <input
                type="text"
                placeholder="¿A quién prestaste?"
                value={loanPerson}
                onChange={(e) => setLoanPerson(e.target.value)}
                className="rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs font-semibold outline-none dark:border-emerald-900/50 dark:bg-slate-900 dark:text-white"
              />
              <input
                type="text"
                inputMode="numeric"
                placeholder="Monto (COP)"
                value={loanAmount}
                onChange={(e) => setLoanAmount(e.target.value)}
                className="rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs font-semibold outline-none dark:border-emerald-900/50 dark:bg-slate-900 dark:text-white"
              />
              <div className="flex gap-2">
                <input
                  type="date"
                  value={loanDate}
                  onChange={(e) => setLoanDate(e.target.value)}
                  className="min-w-0 flex-1 rounded-xl border border-emerald-200 bg-white px-2.5 py-2 text-xs font-semibold outline-none dark:border-emerald-900/50 dark:bg-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  +
                </button>
              </div>
            </form>
            {loansGiven.length > 0 && (
              <div className="mt-3 flex flex-col gap-2">
                {loansGiven.map((l) => (
                  <div
                    key={l.id}
                    className="flex items-center justify-between rounded-2xl bg-white px-3 py-2.5 text-xs shadow-2xs dark:bg-slate-900"
                  >
                    <div className={l.paid ? 'opacity-50 line-through' : ''}>
                      <p className="font-bold text-slate-900 dark:text-white">{l.person}</p>
                      <p className="text-[10px] text-slate-400">
                        {display(l.amount)} {l.promiseDate ? `• Prometió: ${l.promiseDate}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {!l.paid && (
                        <button
                          type="button"
                          onClick={() =>
                            saveLoansGiven(
                              loansGiven.map((x) => (x.id === l.id ? { ...x, paid: true } : x))
                            )
                          }
                          className="rounded-lg bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                        >
                          Me pagó
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => saveLoansGiven(loansGiven.filter((x) => x.id !== l.id))}
                        className="rounded-lg px-2 py-1 text-[10px] font-bold text-rose-500 hover:bg-rose-50"
                      >
                        Borrar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Pendientes</h3>
          {debts.filter(d => !d.paid).length === 0 && (
            <p className="text-center text-xs text-slate-400 py-4">¡Estás al día! No tienes deudas pendientes.</p>
          )}
          <div className="flex flex-col gap-2.5">
            {debts
              .filter(d => !d.paid)
              .map(d => (
                <div
                  key={d.id}
                  className="rounded-2xl border border-rose-200/80 bg-white p-4 shadow-xs dark:border-rose-900/40 dark:bg-slate-900"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">{d.creditor}</p>
                      {d.due_date && <p className="text-[11px] text-slate-400 mt-0.5">Vence: {d.due_date}</p>}
                      {d.note && <p className="text-[11px] text-slate-400 italic">{d.note}</p>}
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <span className="text-sm font-extrabold text-rose-600">{display(Number(d.amount))}</span>
                      <div className="flex gap-1">
                        <button
                          onClick={() => handleToggleDebt(d)}
                          className="rounded-xl bg-emerald-500 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-emerald-600 transition"
                        >
                          Pagado
                        </button>
                        <button
                          onClick={() => handleDeleteDebt(d.id)}
                          className="rounded-xl bg-slate-100 p-1.5 text-slate-500 hover:bg-rose-100 hover:text-rose-600 transition dark:bg-slate-800"
                        >
                          <Trash size={12} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
          </div>

          {debts.filter(d => d.paid).length > 0 && (
            <>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mt-2">Pagados</h3>
              <div className="flex flex-col gap-2">
                {debts
                  .filter(d => d.paid)
                  .map(d => (
                    <div
                      key={d.id}
                      className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 opacity-60 dark:border-slate-800 dark:bg-slate-800/40 flex items-center justify-between"
                    >
                      <div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white line-through">{d.creditor}</p>
                        <p className="text-[11px] text-slate-400">{display(Number(d.amount))}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 rounded-full px-2 py-0.5">
                          ✓ Pagado
                        </span>
                        <button
                          onClick={() => handleToggleDebt(d)}
                          className="text-[10px] font-bold text-slate-400 hover:text-slate-600 transition"
                        >
                          Deshacer
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* ── MODALES ───────────────────────────────────────────────────────── */}
      {/* Modal Transacción */}
      {isTransModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-sm rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-4 font-bold text-slate-900 dark:text-white text-base">Añadir Transacción (COP)</h3>
            <form onSubmit={handleSaveTransaction} className="flex flex-col gap-3.5">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTransType('expense')}
                  className={`rounded-2xl py-2.5 text-xs font-bold transition ${
                    transType === 'expense'
                      ? 'bg-rose-500 text-white shadow-xs'
                      : 'border border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  Gasto
                </button>
                <button
                  type="button"
                  onClick={() => setTransType('income')}
                  className={`rounded-2xl py-2.5 text-xs font-bold transition ${
                    transType === 'income'
                      ? 'bg-emerald-500 text-white shadow-xs'
                      : 'border border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  Ingreso
                </button>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-400">
                  Monto (COP)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Ej. 20.000"
                  value={transAmount}
                  onChange={e => setTransAmount(e.target.value)}
                  required
                  autoFocus
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold outline-none focus:border-slate-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-400">
                  Categoría
                </label>
                <select
                  value={transCategory}
                  onChange={e => setTransCategory(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="Alimentación">Alimentación</option>
                  <option value="Ropa / Armario">Ropa / Armario</option>
                  <option value="Transporte">Transporte</option>
                  <option value="Servicios">Servicios</option>
                  <option value="Ocio y Salidas">Ocio y Salidas</option>
                  <option value="Sueldo / Ingreso">Sueldo / Ingreso</option>
                  <option value="General">General / Otro</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-400">
                  Descripción
                </label>
                <input
                  type="text"
                  placeholder="Ej. Almuerzo, Uber..."
                  value={transDesc}
                  onChange={e => setTransDesc(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold outline-none focus:border-slate-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-400">
                  Cuenta / Billetera
                </label>
                <select
                  value={transWallet}
                  onChange={(e) => setTransWallet(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="efectivo">Efectivo</option>
                  <option value="nequi">Nequi / Daviplata</option>
                  <option value="ahorros">Cuenta de ahorros</option>
                  <option value="credito">Tarjeta de crédito</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-400">
                  Etiquetas (opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ej. #vacaciones #trabajo"
                  value={transTags}
                  onChange={(e) => setTransTags(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold outline-none focus:border-slate-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsTransModalOpen(false)}
                  className="flex-1 rounded-2xl border border-slate-200 py-3 text-xs font-bold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 rounded-2xl bg-slate-900 py-3 text-xs font-bold text-white transition hover:bg-slate-800 dark:bg-white dark:text-slate-900"
                >
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Presupuesto */}
      {isBudgetModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-sm rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-4 font-bold text-slate-900 dark:text-white text-base">Fijar Presupuesto Mensual</h3>
            <form onSubmit={handleSaveBudget} className="flex flex-col gap-3.5">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-400">
                  Categoría
                </label>
                <select
                  value={budgetCategory}
                  onChange={e => setBudgetCategory(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="Alimentación">Alimentación</option>
                  <option value="Transporte">Transporte</option>
                  <option value="Servicios">Servicios</option>
                  <option value="Ocio y Salidas">Ocio y Salidas</option>
                  <option value="Ropa / Armario">Ropa / Armario</option>
                  <option value="General">General</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-400">
                  Límite Máximo Mensual (COP)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Ej. 500.000"
                  value={budgetLimit}
                  onChange={e => setBudgetLimit(e.target.value)}
                  required
                  autoFocus
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold outline-none focus:border-slate-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsBudgetModalOpen(false)}
                  className="flex-1 rounded-2xl border border-slate-200 py-3 text-xs font-bold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 rounded-2xl bg-slate-900 py-3 text-xs font-bold text-white transition hover:bg-slate-800 dark:bg-white dark:text-slate-900"
                >
                  Fijar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Gasto Fijo */}
      {isFixedModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-sm rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-4 font-bold text-slate-900 dark:text-white text-base">Nuevo Gasto Fijo / Recurrente</h3>
            <form onSubmit={handleSaveFixedExpense} className="flex flex-col gap-3.5">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-400">
                  Nombre del servicio
                </label>
                <input
                  type="text"
                  placeholder="Ej. Arriendo, Internet, Spotify..."
                  value={fixedTitle}
                  onChange={e => setFixedTitle(e.target.value)}
                  required
                  autoFocus
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold outline-none focus:border-slate-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-400">
                  Monto mensual (COP)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Ej. 120.000"
                  value={fixedAmount}
                  onChange={e => setFixedAmount(e.target.value)}
                  required
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold outline-none focus:border-slate-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-400">
                  Categoría
                </label>
                <select
                  value={fixedCategory}
                  onChange={e => setFixedCategory(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="Servicios">Servicios</option>
                  <option value="Vivienda / Arriendo">Vivienda / Arriendo</option>
                  <option value="Suscripciones">Suscripciones</option>
                  <option value="Educación">Educación</option>
                  <option value="Transporte">Transporte</option>
                  <option value="General">General</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-400">
                  Día de corte / pago (1 al 31)
                </label>
                <input
                  type="number"
                  min="1"
                  max="31"
                  value={fixedDay}
                  onChange={e => setFixedDay(e.target.value)}
                  required
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsFixedModalOpen(false)}
                  className="flex-1 rounded-2xl border border-slate-200 py-3 text-xs font-bold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 rounded-2xl bg-slate-900 py-3 text-xs font-bold text-white transition hover:bg-slate-800 dark:bg-white dark:text-slate-900"
                >
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Compra */}
      {isShopModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-sm rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-4 font-bold text-slate-900 dark:text-white text-base">Añadir a la lista (COP)</h3>
            <form onSubmit={handleSaveShoppingItem} className="flex flex-col gap-3.5">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-400">
                  Artículo
                </label>
                <input
                  type="text"
                  placeholder="Ej. Jeans, Zapatos..."
                  value={shopName}
                  onChange={e => setShopName(e.target.value)}
                  required
                  autoFocus
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold outline-none focus:border-slate-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-400">
                  Precio estimado (COP)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Ej. 150.000 (opcional)"
                  value={shopPrice}
                  onChange={e => setShopPrice(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold outline-none focus:border-slate-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsShopModalOpen(false)}
                  className="flex-1 rounded-2xl border border-slate-200 py-3 text-xs font-bold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 rounded-2xl bg-slate-900 py-3 text-xs font-bold text-white transition hover:bg-slate-800 dark:bg-white dark:text-slate-900"
                >
                  Añadir
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Ahorro */}
      {isSavingModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-sm rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-4 font-bold text-slate-900 dark:text-white text-base">
              {editingSavingId ? 'Editar Ahorro (COP)' : 'Registrar Ahorro (COP)'}
            </h3>
            <form onSubmit={handleSaveSaving} className="flex flex-col gap-3.5">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-400">
                  Monto (COP)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Ej. 50.000"
                  value={savingAmount}
                  onChange={e => setSavingAmount(e.target.value)}
                  required
                  autoFocus
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold outline-none focus:border-slate-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-400">Tipo</label>
                <select
                  value={savingType}
                  onChange={(e: any) => setSavingType(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="digital">Digital (Banco / Billetera)</option>
                  <option value="efectivo">Efectivo</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-400">
                  Descripción / Notas (opcional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Ej. Ahorro para el viaje, fondo de emergencia..."
                  value={savingNotes}
                  onChange={e => setSavingNotes(e.target.value)}
                  className="w-full resize-none rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold outline-none focus:border-slate-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsSavingModalOpen(false)
                    setEditingSavingId(null)
                    setSavingAmount('')
                    setSavingType('digital')
                    setSavingNotes('')
                  }}
                  className="flex-1 rounded-2xl border border-slate-200 py-3 text-xs font-bold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 rounded-2xl bg-slate-900 py-3 text-xs font-bold text-white transition hover:bg-slate-800 dark:bg-white dark:text-slate-900"
                >
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Deuda */}
      {isDebtModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-sm rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-4 font-bold text-slate-900 dark:text-white text-base">Registrar Deuda (COP)</h3>
            <form onSubmit={handleSaveDebt} className="flex flex-col gap-3.5">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-400">
                  ¿A quién le debo?
                </label>
                <input
                  type="text"
                  placeholder="Ej. Mamá, Banco XYZ..."
                  value={debtCreditor}
                  onChange={e => setDebtCreditor(e.target.value)}
                  required
                  autoFocus
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold outline-none focus:border-slate-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-400">
                  Cuánto debo (COP)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Ej. 200.000"
                  value={debtAmount}
                  onChange={e => setDebtAmount(e.target.value)}
                  required
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold outline-none focus:border-slate-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-400">
                  Fecha límite
                </label>
                <div className="w-full">
                  <CustomDatePicker
                    value={debtDate}
                    onChange={setDebtDate}
                    label="Fecha límite de pago"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-400">
                  Nota (opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ej. Préstamo para arriendo"
                  value={debtNote}
                  onChange={e => setDebtNote(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold outline-none focus:border-slate-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsDebtModalOpen(false)}
                  className="flex-1 rounded-2xl border border-slate-200 py-3 text-xs font-bold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 rounded-2xl bg-rose-600 py-3 text-xs font-bold text-white transition hover:bg-rose-700"
                >
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
