// Servicio de monedas y formato para Finanzas

export type CurrencyCode =
  | 'COP'
  | 'USD'
  | 'EUR'
  | 'MXN'
  | 'GBP'
  | 'JPY'
  | 'BRL'
  | 'CAD'
  | 'ARS'
  | 'CLP'
  | 'PEN'
  | 'CHF'

export interface CurrencyConfig {
  code: CurrencyCode
  symbol: string
  name: string
  flag: string
}

export const SUPPORTED_CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
  COP: { code: 'COP', symbol: 'COP $', name: 'Peso colombiano', flag: '🇨🇴' },
  USD: { code: 'USD', symbol: 'USD $', name: 'Dólar estadounidense', flag: '🇺🇸' },
  EUR: { code: 'EUR', symbol: '€', name: 'Euro', flag: '🇪🇺' },
  MXN: { code: 'MXN', symbol: 'MXN $', name: 'Peso mexicano', flag: '🇲🇽' },
  GBP: { code: 'GBP', symbol: '£', name: 'Libra esterlina', flag: '🇬🇧' },
  JPY: { code: 'JPY', symbol: '¥', name: 'Yen japonés', flag: '🇯🇵' },
  BRL: { code: 'BRL', symbol: 'R$', name: 'Real brasileño', flag: '🇧🇷' },
  CAD: { code: 'CAD', symbol: 'CAD $', name: 'Dólar canadiense', flag: '🇨🇦' },
  ARS: { code: 'ARS', symbol: 'ARS $', name: 'Peso argentino', flag: '🇦🇷' },
  CLP: { code: 'CLP', symbol: 'CLP $', name: 'Peso chileno', flag: '🇨🇱' },
  PEN: { code: 'PEN', symbol: 'S/', name: 'Sol peruano', flag: '🇵🇪' },
  CHF: { code: 'CHF', symbol: 'CHF', name: 'Franco suizo', flag: '🇨🇭' },
}

// Tasas referenciales con respecto a USD
const DEFAULT_RATES: Record<CurrencyCode, number> = {
  USD: 1,
  COP: 4150,
  EUR: 0.92,
  MXN: 20.1,
  GBP: 0.79,
  JPY: 150,
  BRL: 5.8,
  CAD: 1.4,
  ARS: 1010,
  CLP: 970,
  PEN: 3.75,
  CHF: 0.88,
}

const RATES_STORAGE_KEY = 'inven_exchange_rates'
const CURRENCY_STORAGE_KEY = 'inven_selected_currency'

export async function fetchExchangeRates(): Promise<Record<CurrencyCode, number>> {
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/USD')
    if (!res.ok) throw new Error('Network error')
    const data = await res.json()
    if (data && data.rates) {
      const rates: Record<CurrencyCode, number> = {
        USD: 1,
        COP: Number(data.rates.COP) || DEFAULT_RATES.COP,
        EUR: Number(data.rates.EUR) || DEFAULT_RATES.EUR,
        MXN: Number(data.rates.MXN) || DEFAULT_RATES.MXN,
        GBP: Number(data.rates.GBP) || DEFAULT_RATES.GBP,
        JPY: Number(data.rates.JPY) || DEFAULT_RATES.JPY,
        BRL: Number(data.rates.BRL) || DEFAULT_RATES.BRL,
        CAD: Number(data.rates.CAD) || DEFAULT_RATES.CAD,
        ARS: Number(data.rates.ARS) || DEFAULT_RATES.ARS,
        CLP: Number(data.rates.CLP) || DEFAULT_RATES.CLP,
        PEN: Number(data.rates.PEN) || DEFAULT_RATES.PEN,
        CHF: Number(data.rates.CHF) || DEFAULT_RATES.CHF,
      }
      localStorage.setItem(RATES_STORAGE_KEY, JSON.stringify(rates))
      return rates
    }
  } catch {
    const cached = localStorage.getItem(RATES_STORAGE_KEY)
    if (cached) {
      try {
        return JSON.parse(cached)
      } catch {
        // ignore
      }
    }
  }
  return DEFAULT_RATES
}

export function getSavedCurrency(): CurrencyCode {
  const saved = localStorage.getItem(CURRENCY_STORAGE_KEY) as CurrencyCode | null
  if (saved && saved in SUPPORTED_CURRENCIES) {
    return saved
  }
  return 'COP'
}

export function saveCurrency(c: CurrencyCode) {
  localStorage.setItem(CURRENCY_STORAGE_KEY, c)
}

/**
 * Convierte un monto entre dos monedas usando las tasas dadas.
 */
export function convertCurrency(
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode,
  rates: Partial<Record<CurrencyCode, number>>
): number {
  if (from === to) return amount
  const fromRate = rates[from] || 1
  const toRate = rates[to] || 1
  const inUSD = amount / fromRate
  return inUSD * toRate
}

/**
 * Formatea un número exactamente en la moneda solicitada sin multiplicar ni convertir
 */
export function formatCurrency(
  amount: number,
  currency: CurrencyCode
): string {
  const config = SUPPORTED_CURRENCIES[currency]
  if (currency === 'COP') {
    return `${config.symbol} ${Math.round(amount).toLocaleString('es-CO')}`
  } else if (currency === 'EUR') {
    return `${Number(amount).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${config.symbol}`
  } else {
    return `${config.symbol} ${Number(amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  }
}
