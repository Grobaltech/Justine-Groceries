import { db, run, ugx } from '../lib/supabase'
import { Card, useData, useAction } from '../components/ui'
export default function Stock({ owner }) {
  const [products, refresh] = useData(() => run(db.from('products').select().order('name')))
  const [busy, act] = useAction()
  const submit = fn => async e => { e.preventDefault(); const form = e.target; const f = Object.fromEntries(new FormData(form)); if (await act(() => run(fn(f)))) { form.reset(); refresh() } }
  return (
    <>
      {products?.map(p => (
        <Card key={p.id}>
          <h2>{p.name}: {p.stock} {p.unit} {p.stock <= 5 && <span className="rounded-full bg-sun px-2 text-sm">low</span>}</h2>
          <form className="flex gap-2" onSubmit={submit(f => db.rpc('move_stock', { p_product: p.id, p_qty: +f.qty, p_reason: f.reason, p_cost: +f.cost || 0 }))}>
            <select name="reason"><option value="delivery">Delivery</option><option value="spoilage">Spoilt</option></select>
            <input name="qty" type="number" min="0.01" step="any" placeholder="Qty" required />
            <input name="cost" type="number" min="0" placeholder="Total cost" />
            <button disabled={busy}>Save</button>
          </form>
          {owner && <form className="flex gap-2" onSubmit={submit(f => db.from('products').update({ price: +f.price }).eq('id', p.id))}>
            <input name="price" type="number" min="0" placeholder={'Price now ' + ugx(p.price)} required /><button disabled={busy}>Set price</button>
          </form>}
        </Card>
      ))}
      {owner && <form onSubmit={submit(f => db.from('products').insert(f))}><Card>
        <h2>New item</h2><input name="name" placeholder="Name" required /><input name="unit" placeholder="Unit (kg, bunch)" required /><button disabled={busy}>Add item</button>
      </Card></form>}
    </>
  )
}
