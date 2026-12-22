export const STATUS_COLORS = {
  Healthy: '#078875',
  Distressed: '#b56308',
  Failed: '#d73951',
}

export const statusOf = (value, start) =>
  value < 0 ? 'Failed' : value <= start * 0.25 ? 'Distressed' : 'Healthy'

export const formatMoney = (v, maxFractionDigits = 2) => {
  if (typeof v !== 'number' || Number.isNaN(v)) return '—'
  const sign = v < 0 ? '−' : ''
  return `${sign}₹${Math.abs(v).toLocaleString('en-IN', { maximumFractionDigits: maxFractionDigits })} Cr`
}

export const formatNum = (v, maxFractionDigits = 2) =>
  typeof v === 'number' && !Number.isNaN(v)
    ? v.toLocaleString('en-IN', { maximumFractionDigits: maxFractionDigits })
    : '—'

export const formatPct = (v, maxFractionDigits = 1) =>
  typeof v === 'number' && !Number.isNaN(v)
    ? `${formatNum(v * 100, maxFractionDigits)}%`
    : '—'

function parseErrorDetail(body, status) {
  if (!body) return `Request failed (HTTP ${status})`
  if (typeof body.detail === 'string') return body.detail
  if (Array.isArray(body.detail) && body.detail.length) {
    return body.detail
      .map(item => (item?.msg ? `${item.loc?.slice(1).join('.') || 'Input'}: ${item.msg}` : String(item)))
      .join('; ')
  }
  return `Request failed (HTTP ${status})`
}

export async function fetchJson(path, { signal, payload, method, timeoutMs = 20000 } = {}) {
  const controller = new AbortController()
  let timedOut = false
  const onParentAbort = () => controller.abort(signal?.reason)
  if (signal) {
    if (signal.aborted) throw signal.reason || new DOMException('Aborted', 'AbortError')
    signal.addEventListener('abort', onParentAbort, { once: true })
  }
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)

  try {
    const res = await fetch(path, {
      method: method || (payload !== undefined ? 'POST' : 'GET'),
      signal: controller.signal,
      cache: 'no-store',
      ...(payload !== undefined
        ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }
        : {}),
    })
    if (!res.ok) {
      let body = null
      try {
        body = await res.json()
      } catch {
        // Response body may not be JSON
      }
      const err = new Error(parseErrorDetail(body, res.status))
      err.status = res.status
      throw err
    }
    if (res.status === 204) return null
    return await res.json()
  } catch (err) {
    if (timedOut) {
      const timeoutErr = new Error('Request timed out. Please try again.')
      timeoutErr.isTimeout = true
      throw timeoutErr
    }
    throw err
  } finally {
    clearTimeout(timer)
    if (signal) signal.removeEventListener('abort', onParentAbort)
  }
}

export function isAbortError(err) {
  return err?.name === 'AbortError' && !err?.isTimeout
}

function escapeCsv(value) {
  const text = value === null || value === undefined ? '' : String(value)
  if (/[",\r\n]/.test(text)) return `"${text.replaceAll('"', '""')}"`
  return text
}

export function exportCsv(filename, columns, rows) {
  const lines = [
    columns.map(escapeCsv).join(','),
    ...rows.map(row => row.map(escapeCsv).join(',')),
  ]
  const url = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadJson(filename, data) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
