const STORAGE_KEY = 'inven_daily_quotes'
export const QUOTES_CHANGED_EVENT = 'inven_quotes_changed'

export function getQuotes(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
    if (!Array.isArray(parsed)) return []
    return parsed.filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
  } catch {
    return []
  }
}

export function saveQuotes(quotes: string[]): string[] {
  const clean = quotes.map((q) => q.trim()).filter(Boolean)
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(clean))
  } catch {
    // sin almacenamiento local: se mantiene en memoria en quien llama
  }
  window.dispatchEvent(new CustomEvent(QUOTES_CHANGED_EVENT))
  return clean
}

export function addQuote(text: string): string[] {
  const value = text.trim()
  const quotes = getQuotes()
  if (!value) return quotes
  return saveQuotes([...quotes, value])
}

export function updateQuote(index: number, text: string): string[] {
  const value = text.trim()
  const quotes = getQuotes()
  if (!value) return quotes
  return saveQuotes(quotes.map((q, i) => (i === index ? value : q)))
}

export function removeQuote(index: number): string[] {
  const quotes = getQuotes()
  return saveQuotes(quotes.filter((_, i) => i !== index))
}

/** Día del año (1-366) para rotar una frase distinta cada día. */
function dayOfYear(date: Date): number {
  const start = new Date(date.getFullYear(), 0, 0)
  return Math.floor((date.getTime() - start.getTime()) / 86400000)
}

/** Frase que corresponde a la fecha local del dispositivo. */
export function getTodayQuote(date: Date = new Date()): string {
  const quotes = getQuotes()
  if (quotes.length === 0) return ''
  return quotes[(dayOfYear(date) - 1) % quotes.length]
}
