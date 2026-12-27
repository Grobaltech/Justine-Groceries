import { db, run, ugx } from '../lib/supabase'
import { Card, useData, useAction } from '../components/ui'
export default function Today({ owner }) {
  const [data, refresh] = useData(async () => {
    const since = new Date(new Date().setHours(0, 0, 0, 0)).toISOString()
    return {
      sales: await run(db.from('sales').select('*, profiles(name), customers(name), sale_items(qty, products(name))').gte('at', since).order('at', { ascending: false })),
      payments: await run(db.from('payments').select().gte('at', since)),
    }
  })
  const [busy, act] = useAction()
  if (!data) return null
  const sum = (rows, pay, key) => rows.filter(r => r.pay === pay).reduce((t, r) => t + +r[key], 0)
  const undo = id => confirm('Cancel this sale?') && act(async () => { await run(db.rpc('void_sale', { p_sale: id })); await refresh() })
  return (
    <>
      <Card>
        <h2>Cash received: {ugx(sum(data.sales, 'cash', 'total') + sum(data.payments, 'cash', 'amount'))}</h2>
        <h2>Mobile money received: {ugx(sum(data.sales, 'momo', 'total') + sum(data.payments, 'momo', 'amount'))}</h2>
        <h2>Given on credit: {ugx(sum(data.sales, 'credit', 'total'))}</h2>
      </Card>
      {data.sales.map(s => (
        <Card key={s.id}>
          <b>{ugx(s.total)} ({s.pay}{s.customers && ', ' + s.customers.name})</b>
          <p className="text-sm">{s.sale_items.map(i => `${i.qty} ${i.products.name}`).join(', ')}. Sold by {s.profiles.name}</p>
          {owner && <button disabled={busy} onClick={() => undo(s.id)}>Cancel sale</button>}
        </Card>
      ))}
    </>
  )
}
