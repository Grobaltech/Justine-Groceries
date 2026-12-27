import { useCallback, useEffect, useState } from 'react'
export const Card = ({ children }) => <div className="my-3 space-y-2 rounded-2xl border border-slate-200 bg-white p-4">{children}</div>
export function useData(load) {
  const [data, setData] = useState(null)
  const refresh = useCallback(() => load().then(setData).catch(e => alert(e.message)), [])
  useEffect(() => { refresh() }, [refresh])
  return [data, refresh]
}
// runs an action once, shows any error, and returns true when it worked
export function useAction() {
  const [busy, setBusy] = useState(false)
  const act = async fn => { setBusy(true); try { await fn(); return true } catch (e) { alert(e.message); return false } finally { setBusy(false) } }
  return [busy, act]
}
