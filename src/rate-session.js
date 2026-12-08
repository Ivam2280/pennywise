import { useCallback, useEffect, useRef, useState } from 'react'
import { rateRefresh, validSnapshot } from './exchange.js'

const cacheKey = 'pennywise-exchange-v1'
const cacheLifetime = 7 * 24 * 60 * 60 * 1000

function cachedRates() {
  try {
    const stored = JSON.parse(localStorage.getItem(cacheKey))
    return validSnapshot(stored) && Date.now() - stored.fetchedAt <= cacheLifetime ? stored : null
  } catch {
    return null
  }
}

async function loadRates() {
  if (import.meta.env.MODE === 'pages') {
    const { exchangeRates } = await import('./reference-rates.js')
    return exchangeRates()
  }
  const response = await fetch('/api/rates')
  if (!response.ok) throw new Error('exchange-unavailable')
  return response.json()
}

export function useRates() {
  const [snapshot, setSnapshot] = useState(cachedRates)
  const [error, setError] = useState(false)
  const [loading, setLoading] = useState(false)
  const running = useRef(false)
  const refresh = useCallback(async () => {
    if (running.current) return
    running.current = true
    setLoading(true)
    try {
      const result = await loadRates()
      if (!validSnapshot(result)) throw new Error('exchange-format')
      setSnapshot(result)
      setError(false)
      try { localStorage.setItem(cacheKey, JSON.stringify(result)) } catch { /* Rates remain available for this session. */ }
    } catch {
      setError(true)
      setSnapshot(value => value && Date.now() - value.fetchedAt <= cacheLifetime ? value : null)
    } finally {
      setLoading(false)
      running.current = false
    }
  }, [])

  useEffect(() => {
    refresh()
    const timer = setInterval(refresh, rateRefresh)
    return () => clearInterval(timer)
  }, [refresh])

  return { snapshot, loading, error, refresh }
}
