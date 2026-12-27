import { useMemo, useState } from 'react'
import { db, run, ugx } from '../lib/supabase'
import { Card, useData, useAction } from '../components/ui'
const pictures = ['🍅','🧅','🍌','🫑','🥕','🥬','🥔','🍍','🥑','🌶️','🥒','🍉']
export default function Sell({ english = false, speak }) {
  const [data, refresh] = useData(async () => ({
    products: await run(db.from('grocery_products').select().order('name')),
    customers: await run(db.from('grocery_customers').select().order('name')),
  }))
  const [cart, setCart] = useState({})
  const [pay, setPay] = useState('cash')
  const [customer, setCustomer] = useState('')
  const [due, setDue] = useState('')
  const [search, setSearch] = useState('')
  const [busy, act] = useAction()
  const products = data?.products || []
  const customers = data?.customers || []
  const selected = useMemo(() => Object.entries(cart).filter(([, q]) => Number(q) > 0).map(([id, q]) => ({ product_id: id, qty: Number(q) })), [cart])
  const total = selected.reduce((sum, item) => sum + item.qty * (products.find(p => p.id === item.product_id)?.price || 0), 0)
  const visible = products.filter(p => p.name.toLowerCase().includes(search.toLowerCase()))
  const setQty = (id, next) => setCart(old => ({ ...old, [id]: Math.max(0, Number(next) || 0) }))
  const save = () => act(async () => {
    await run(db.rpc('grocery_record_sale', { p_items: selected, p_pay: pay, p_customer: pay === 'credit' ? customer || null : null, p_due: pay === 'credit' ? due || null : null }))
    setCart({}); setCustomer(''); setDue(''); await refresh()
    const message = english ? 'Sale saved. Total ' + ugx(total) + '.' : 'Ettunzi ltereddwa. Omugatte ' + ugx(total) + '.'
    speak?.(message); alert(message)
  })
  if (!data) return <Card><p>{english ? 'Loading products…' : 'Tuleeta ebintu…'}</p></Card>
  return <div className="sell-layout">
    <section className="product-panel">
      <div className="sell-intro"><div><h3>{english ? 'What are you selling?' : 'Otunda ki leero?'}</h3><p>{english ? 'Tap an item to add it to the sale.' : 'Koona ku kintu okukiteeka mu tteeka.'}</p></div><span className="basket-icon">🧺</span></div>
      <input className="product-search" value={search} onChange={e => setSearch(e.target.value)} placeholder={english ? 'Search an item…' : 'Noonya ekintu…'} aria-label="Search products" />
      {visible.length ? <div className="product-grid">{visible.map((p, i) => {
        const qty = Number(cart[p.id] || 0)
        return <article key={p.id} className={qty ? 'product-tile chosen' : 'product-tile'}>
          <button className="product-pick" onClick={() => { setQty(p.id, qty + 1); speak?.(p.name) }} disabled={p.stock <= 0}>
            <span className="product-picture">{pictures[i % pictures.length]}</span><strong>{p.name}</strong><span className="product-price">{ugx(p.price)}</span><small>{p.stock} {p.unit} {english ? 'left' : 'bisigadde'}</small>
          </button>
          {qty > 0 && <div className="qty-stepper"><button onClick={() => setQty(p.id, qty - 1)} aria-label={'Remove one ' + p.name}>−</button><b>{qty}</b><button onClick={() => setQty(p.id, qty + 1)} disabled={qty >= p.stock} aria-label={'Add one ' + p.name}>+</button></div>}
        </article>
      })}</div> : <div className="empty-state">🥬<p>{english ? 'No items found.' : 'Tewali kintu kizuliddwa.'}</p></div>}
    </section>
    <section className="sale-summary">
      <div className="summary-title"><h3>{english ? 'This sale' : 'Ettunzi lino'}</h3><span>{selected.length} {english ? 'items' : 'ebintu'}</span></div>
      {selected.length ? <div className="sale-lines">{selected.map(item => { const p = products.find(x => x.id === item.product_id); return <div className="sale-line" key={item.product_id}><div><b>{p.name}</b><small>{item.qty} × {ugx(p.price)}</small></div><strong>{ugx(item.qty * p.price)}</strong></div> })}</div> : <div className="empty-cart"><span>🧺</span><p>{english ? 'Tap products to add them here.' : 'Koona ku bintu waggulu okubiteekamu.'}</p></div>}
      <div className="total-row"><span>{english ? 'TOTAL' : 'OMUGATTE'}</span><strong>{ugx(total)}</strong></div>
      <p className="payment-label">{english ? 'How are they paying?' : 'Asasula atya?'}</p>
      <div className="payment-options">{[{id:'cash',icon:'💵',label:english?'Cash':'Ssente'},{id:'momo',icon:'📱',label:'Mobile Money'},{id:'credit',icon:'🤝',label:english?'Credit':'Bbanja'}].map(o => <button key={o.id} className={pay === o.id ? 'pay-option selected' : 'pay-option'} onClick={() => setPay(o.id)}><span>{o.icon}</span>{o.label}</button>)}</div>
      {pay === 'credit' && <div className="credit-fields"><select value={customer} onChange={e => setCustomer(e.target.value)}><option value="">{english ? 'Choose customer' : 'Londa kasitoma'}</option>{customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select><label>{english ? 'Payment date (optional)' : 'Olunaku lw’okusasula (si lwetaagisa)'}<input type="date" value={due} onChange={e => setDue(e.target.value)} /></label></div>}
      <button className="complete-sale" disabled={busy || !selected.length || (pay === 'credit' && !customer)} onClick={save}>{busy ? '…' : '✓  ' + (english ? 'Complete sale' : 'Maliriza ettunzi')}</button>
      <button className="clear-sale" disabled={!selected.length || busy} onClick={() => setCart({})}>{english ? 'Clear sale' : 'Sangula byonna'}</button>
    </section>
    <style>{`
      .sell-layout{display:grid;gap:14px}.product-panel,.sale-summary{background:#fff;border:1px solid #e7ede3;border-radius:22px;padding:16px;box-shadow:0 5px 18px #233a2507}.sell-intro{display:flex;justify-content:space-between;align-items:center;margin-bottom:13px}.sell-intro h3,.summary-title h3{font:900 17px Nunito,sans-serif;margin:0;color:#253a29}.sell-intro p{font-size:12px;color:#89958a;margin:4px 0 0}.basket-icon{font-size:26px;background:#edf5e9;border-radius:14px;padding:8px}.product-search{margin-bottom:13px;background:#f8faf6}.product-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.product-tile{border:1px solid #e8eee4;border-radius:17px;overflow:hidden;background:#fff;min-width:0}.product-tile.chosen{border:2px solid #4b974e;background:#f5fbf2}.product-pick{width:100%;display:flex;flex-direction:column;align-items:flex-start;text-align:left;gap:4px;background:transparent;border:0;padding:11px;color:#25352b}.product-picture{height:62px;width:100%;display:grid;place-items:center;background:#f2f7ed;border-radius:12px;font-size:34px;margin-bottom:5px}.product-pick strong{font-size:13px;line-height:1.2}.product-price{font-weight:900;color:#2f7d32;font-size:13px}.product-pick small{font-size:10px;color:#89958a}.qty-stepper{display:flex;justify-content:center;align-items:center;gap:17px;padding:0 10px 10px}.qty-stepper button{width:30px;height:30px;border:0;border-radius:10px;background:#eaf4e7;color:#286b30;font-size:20px;font-weight:900;padding:0}.qty-stepper b{font-size:14px}.summary-title{display:flex;justify-content:space-between;align-items:center}.summary-title span{font-size:11px;color:#89958a;background:#f2f6ef;padding:5px 9px;border-radius:20px}.empty-cart,.empty-state{text-align:center;padding:20px 8px;color:#8b988c;font-size:12px}.empty-cart span{font-size:32px}.empty-cart p,.empty-state p{margin:6px 0}.sale-lines{margin:12px 0}.sale-line{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:10px 0;border-bottom:1px solid #edf1ea;font-size:12px}.sale-line small{display:block;color:#89958a;margin-top:3px}.sale-line>strong{white-space:nowrap}.total-row{display:flex;justify-content:space-between;align-items:center;border-top:1px dashed #dbe5d7;padding:14px 0;margin-top:4px}.total-row span{font-size:11px;font-weight:900;letter-spacing:1px;color:#859186}.total-row strong{font:900 22px Nunito,sans-serif;color:#286b30}.payment-label{font-size:12px;font-weight:800;margin:6px 0 9px}.payment-options{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}.pay-option{display:flex;flex-direction:column;align-items:center;gap:5px;border:1px solid #e3eae0;background:#fff;color:#5e6b60;padding:10px 4px;font-size:10px}.pay-option span{font-size:20px}.pay-option.selected{border:2px solid #398440;background:#f1f8ee;color:#286b30}.credit-fields{display:grid;gap:9px;margin-top:10px}.credit-fields label{font-size:11px;color:#758176}.credit-fields input{margin-top:4px}.complete-sale{width:100%;margin-top:14px;background:#2f7d32;color:#fff;border:0;padding:15px;font-size:14px;box-shadow:0 7px 15px #2f7d3225}.clear-sale{display:block;margin:8px auto 0;border:0;background:transparent;color:#829084;font-size:11px;padding:8px}.complete-sale:disabled{opacity:.45}.empty-state{padding:35px 8px;font-size:32px}@media(min-width:620px){.sell-layout{grid-template-columns:minmax(0,1.3fr) minmax(250px,.9fr);align-items:start}.sale-summary{position:sticky;top:15px}.product-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
    `}</style>
  </div>
}
