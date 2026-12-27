import { db, run } from '../lib/supabase'
import { Card, useAction } from '../components/ui'
export default function Login() {
  const [busy, act] = useAction()
  const submit = e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); act(() => run(db.auth.signInWithPassword(f))) }
  return (
    <form onSubmit={submit} className="mx-auto max-w-sm p-4"><Card>
      <h1 className="text-2xl text-leaf">Fresh stall</h1>
      <input name="email" type="email" placeholder="Email" required />
      <input name="password" type="password" placeholder="Password" required />
      <button disabled={busy}>Sign in</button>
    </Card></form>
  )
}
