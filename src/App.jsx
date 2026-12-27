import { useEffect, useState } from 'react'
import { db } from './lib/supabase'
import Login from './pages/Login'
import Sell from './pages/Sell'
import Credit from './pages/Credit'
import Stock from './pages/Stock'
import Today from './pages/Today'
const pages = { Sell, Credit, Stock, Today }

export default function App() {
  const [session, setSession] = useState(null)
  const [me, setMe] = useState(null)
  const [tab, setTab] = useState('Sell')
  useEffect(() => {
    db.auth.getSession().then(r => setSession(r.data.session))
    const { data } = db.auth.onAuthStateChange((_, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])
  const uid = session?.user.id
  useEffect(() => { setMe(null); if (uid) db.from('profiles').select().eq('id', uid).single().then(r => setMe(r.data)) }, [uid])
  if (!session) return <Login />
  if (!me) return <p className="p-4">Loading…</p>
  const Page = pages[tab]
  return (
    <main className="mx-auto max-w-xl p-4">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl text-leaf">Fresh stall</h1>
        <button onClick={() => db.auth.signOut()}>Sign out {me.name}</button>
      </header>
      <nav className="my-3 grid grid-cols-4 gap-2">
        {Object.keys(pages).map(p => <button key={p} className={p === tab ? '' : '!bg-white'} onClick={() => setTab(p)}>{p}</button>)}
      </nav>
      <Page owner={me.role === 'owner'} />
    </main>
  )
}
