import { db, run, ugx } from '../lib/supabase'
import { Card, useData, useAction } from '../components/ui'
export default function Credit() {
  const [rows, refresh] = useData(() => run(db.from('balances').select().order('balance', { ascending: false })))
  const [busy, act] = useAction()
  const submit = fn => async e => { e.preventDefault(); const form = e.target; const f = Object.fromEntries(new FormData(form)); if (await act(() => run(fn(f)))) { form.reset(); refresh() } }
  return (
    <>
      <form onSubmit={submit(f => db.from('customers').insert(f))}><Card>
        <h2>New customer</h2><input name="name" placeholder="Name" required /><input name="phone" placeholder="Phone" />
        <button disabled={busy}>Add customer</button>
      </Card></form>
      {rows?.map(c => (
        <Card key={c.id}>
          <h2>{c.name}: {ugx(c.balance)}</h2>
          <p className="text-sm">{c.phone} {c.due && c.balance > 0 && `Earliest due date given: ${c.due}`}</p>
          {c.balance > 0 && <form className="flex gap-2" onSubmit={submit(f => db.from('payments').insert({ ...f, customer_id: c.id }))}>
            <input name="amount" type="number" min="1" max={c.balance} placeholder="Amount paid" required />
            <select name="pay"><option value="cash">Cash</option><option value="momo">Mobile money</option></select>
            <button disabled={busy}>Save</button>
          </form>}
        </Card>
      ))}
    </>
  )
}
