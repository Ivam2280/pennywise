import { useEffect, useRef, useState } from 'react'
import { allowedCategoryChanges, dataSchema, dateKey, demoData, shiftMonth, withDefaultCategories } from './model.js'

const storageKey = 'pennywise-demo-v1'
function freshDemo() {
  const month = shiftMonth(dateKey().slice(0, 7), -1)
  return { data: demoData(month), month }
}

function readDemo() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey))
    if (/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(saved?.month ?? '')) {
      const parsed = dataSchema.safeParse(saved.data)
      if (parsed.success) return { month: saved.month, data: withDefaultCategories(parsed.data) }
    }
  } catch {
    return freshDemo()
  }
  return freshDemo()
}

async function api(user, options) {
  const response = await fetch('/api/ledger', {
    ...options,
    headers: {
      Authorization: 'Bearer ' + await user.getIdToken(),
      ...(options?.body && { 'Content-Type': 'application/json' }),
    },
  })
  const payload = await response.json()
  if (!response.ok) throw Object.assign(new Error(payload.error ?? 'Не удалось загрузить данные.'), { status: response.status })
  return payload
}

export function useLedger() {
  const [demo, setDemo] = useState(readDemo)
  const [account, setAccount] = useState(null)
  const [record, setRecord] = useState(null)
  const [loadError, setLoadError] = useState('')
  const current = useRef(null)
  const saving = useRef(false)

  async function refresh(user) {
    setLoadError('')
    try {
      const result = await api(user)
      if (current.current === user) setRecord(result)
    } catch (error) {
      if (current.current === user) setLoadError(error.message)
    }
  }

  useEffect(() => {
    let active = true
    let stop
    import('./firebase.js').then(({ observeUser }) => {
      if (!active) return
      stop = observeUser(user => {
        current.current = user
        setAccount(user)
        setRecord(null)
        setLoadError('')
        if (user) refresh(user)
      })
    }).catch(() => {})
    function sync(event) {
      if (event.key === storageKey || event.key === null) setDemo(readDemo())
    }
    window.addEventListener('storage', sync)
    return () => {
      active = false
      stop?.()
      window.removeEventListener('storage', sync)
    }
  }, [])

  async function save(next) {
    const parsed = dataSchema.safeParse(next)
    if (!parsed.success) throw new Error('Проверьте данные и связи между записями.')
    if (!account) {
      if (!allowedCategoryChanges(demo.data, parsed.data)) throw new Error('Для новых записей доступны готовые категории.')
      const updated = { ...demo, data: parsed.data }
      try {
        localStorage.setItem(storageKey, JSON.stringify(updated))
      } catch {
        throw new Error('Не удалось сохранить данные в браузере.')
      }
      setDemo(updated)
      return
    }
    if (!record || saving.current) throw new Error('Дождитесь загрузки данных.')
    saving.current = true
    try {
      const result = await api(account, {
        method: 'PUT', body: JSON.stringify({ data: parsed.data, revision: record.revision }),
      })
      if (current.current === account) setRecord({ data: parsed.data, revision: result.revision })
    } catch (error) {
      if (error.status === 409 && current.current === account) await refresh(account)
      throw error
    } finally {
      saving.current = false
    }
  }

  function resetDemo() {
    const updated = freshDemo()
    updated.data.preferences = demo.data.preferences
    localStorage.setItem(storageKey, JSON.stringify(updated))
    setDemo(updated)
    return updated.month
  }

  return {
    user: account, key: account?.uid ?? 'demo',
    data: account ? record?.data : demo.data,
    initialMonth: account ? dateKey().slice(0, 7) : demo.month,
    loadError, refresh: () => account && refresh(account), save, resetDemo,
  }
}
