import { useState } from 'react'
import { db, run, ugx } from '../lib/supabase'
import { Card, useData, useAction } from '../components/ui'
export default function Sell() {
  const [data, refresh] = useData(async () => ({
    products: await run(db.from('products').select().order('name')),
    customers: await run(db.from('customers').select().order('name')),
  }))
  const [cart, setCart] = useState({})
  const [pay, setPay] = useState('cash')
  const [customer, setCustomer] = useState('')
  const [due, setDue] = useState('')
  const [busy, act] = useAction()
  if (!data) return null
  const items = Object.entries(cart).filter(([, q]) => q > 0).map(([id, q]) => ({ product_id: id, qty: +q }))
  const total = items.reduce((t, i) => t + i.qty * data.products.find(p => p.id === i.product_id).price, 0)
  const save = () => act(async () => {
    await run(db.rpc('record_sale', { p_items: items, p_pay: pay, p_customer: pay === 'credit' ? customer || null : null, p_due: pay === 'credit' ? due || null : null }))
    setCart({}); await refresh(); alert('Sale recorded')
  })
  return (
    <Card>
      {data.products.map(p => (
        <label key={p.id} className="flex items-center gap-2">
          <span className="flex-1">{p.name}<small className="block">{ugx(p.price)} per {p.unit}, {p.stock} left</small></span>
          <input className="!w-24" type="number" min="0" step="any" placeholder="Qty" value={cart[p.id] || ''} onChange={e => setCart({ ...cart, [p.id]: e.target.value })} />
        </label>
      ))}
      <select value={pay} onChange={e => setPay(e.target.value)}><option value="cash">Cash</option><option value="momo">Mobile money</option><option value="credit">Credit</option></select>
      {pay === 'credit' && <>
        <select value={customer} onChange={e => setCustomer(e.target.value)}><option value="">Choose customer</option>{data.customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <label className="block">Due date<input type="date" value={due} onChange={e => setDue(e.target.value)} /></label>
      </>}
      <h2 className="text-xl">Total: {ugx(total)}</h2>
      <button disabled={busy || !items.length || (pay === 'credit' && !customer)} onClick={save}>Record sale</button>
    </Card>
  )
}
