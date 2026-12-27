import { useEffect, useState } from 'react'
import { db } from './lib/supabase'
import Login from './pages/Login'
import Sell from './pages/Sell'
import Credit from './pages/Credit'
import Stock from './pages/Stock'
import Today from './pages/Today'

const pages = [
  { id: 'Sell', label: 'Tunda', english: 'Sell', icon: '🛍️' },
  { id: 'Stock', label: 'Ebintu', english: 'Stock', icon: '🥬' },
  { id: 'Credit', label: 'Amabanja', english: 'Debts', icon: '🤝' },
  { id: 'Today', label: 'Leero', english: 'Today', icon: '📊' },
]

export default function App() {
  const [session,setSession]=useState(null),[me,setMe]=useState(null),[profileChecked,setProfileChecked]=useState(false)
  const [tab,setTab]=useState('Sell'),[loading,setLoading]=useState(true),[english,setEnglish]=useState(false),[voiceMessage,setVoiceMessage]=useState('')
  useEffect(()=>{
    if(!db){setLoading(false);return}
    db.auth.getSession().then(r=>{setSession(r.data.session);setLoading(false)})
    const {data}=db.auth.onAuthStateChange((_,s)=>{setSession(s);setLoading(false)})
    return()=>data.subscription.unsubscribe()
  },[])
  const uid=session?.user.id
  useEffect(()=>{
    let active=true
    setMe(null);setProfileChecked(false)
    if(uid&&db)db.from('grocery_profiles').select().eq('id',uid).single().then(r=>{if(active){setMe(r.data);setProfileChecked(true)}})
    else setProfileChecked(true)
    return()=>{active=false}
  },[uid])
  const speak=message=>{
    setVoiceMessage(message)
    if('speechSynthesis'in window){window.speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(message);utterance.lang=english?'en-UG':'lg-UG';window.speechSynthesis.speak(utterance)}
  }
  const listen=()=>{
    const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition
    if(!SpeechRecognition){speak(english?'Voice input is not available on this phone. Please use the buttons.':'Okuyingiza eddoboozi tekuli ku ssimu eno. Kozesa obutambi.');return}
    const recognition=new SpeechRecognition();recognition.lang=english?'en-UG':'lg-UG';recognition.interimResults=false
    recognition.onresult=event=>{const words=event.results[0][0].transcript.toLowerCase();if(/tunda|gula|sell|sale/.test(words))setTab('Sell');else if(/ebintu|stock|inventory/.test(words))setTab('Stock');else if(/bbanja|banja|debt|credit/.test(words))setTab('Credit');else if(/leero|today/.test(words))setTab('Today');else speak(english?'I did not understand. Try saying sell, stock, debts or today.':'Sikitegedde bulungi. Ddamu oyogere oba kozesa obutambi.')}
    recognition.onerror=()=>speak(english?'I could not hear you. Please try again.':'Ssiwulidde bulungi. Gezaako nate.')
    recognition.start()
  }
  if(!db)return <div className="splash"><div className="brand-mark">🥬</div><h2>Justine’s Groceries</h2><p>Cloudflare Pages needs VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.</p></div>
  if(loading)return <div className="splash"><div className="brand-mark">🥬</div><p>Justine’s Groceries</p></div>
  if(!session)return <Login speak={speak} english={english} setEnglish={setEnglish}/>
  if(!profileChecked)return <div className="splash"><div className="loader"/><p>{english?'Loading your shop…':'Tuteekateeka edduuka lyo…'}</p></div>
  if(!me)return <div className="splash"><div className="brand-mark">🥬</div><h2>{english?'Shop access is not enabled':'Akawunti eno tennakkirizibwa'}</h2><p>{english?'Ask the owner to add your user to grocery_profiles.':'Saba nannyini dduuka akuteeke mu lukalala lw’abakozi.'}</p><button onClick={()=>db.auth.signOut()}>Sign out</button></div>
  const Page={Sell,Stock,Credit,Today}[tab],active=pages.find(p=>p.id===tab)
  return <div className="app-shell">
    <header className="topbar"><div className="brand"><div className="brand-mark">🥬</div><div><strong>Justine’s</strong><small>{english?'GROCERY SHOP':'EDDUUKA LY’EBY’OKULYA'}</small></div></div><button className="avatar" onClick={()=>db.auth.signOut()} aria-label="Sign out">{(me.name||'J').slice(0,1).toUpperCase()}</button></header>
    <section className="welcome-row"><div><p className="eyebrow">{english?'WELCOME BACK':'TUKUSANYUKIDDWA OKUDDAMU'}</p><h1>{english?'Hello, '+me.name:'Wasuze otya, '+me.name}</h1><p className="muted">{english?'Let’s make today a good one.':'Leero tukole bulungi.'}</p></div><button className="language-toggle" onClick={()=>setEnglish(!english)}>{english?'Luganda':'English'}</button></section>
    <main className="page-content"><div className="section-heading"><div><span className="eyebrow">{english?'YOUR SHOP':'EDDUUKA LYO'}</span><h2>{english?active.english:active.label}</h2></div><button className="voice-button" onClick={listen}><span>🎙️</span><span>{english?'Speak':'Yogera'}</span></button></div>
      {voiceMessage&&<div className="voice-hint" role="status">🔊 {voiceMessage}</div>}
      <Page owner={me.role==='owner'} english={english} speak={speak}/>
    </main>
    <nav className="bottom-nav" aria-label="Main navigation">{pages.map(p=><button key={p.id} className={tab===p.id?'nav-item active':'nav-item'} onClick={()=>setTab(p.id)}><span className="nav-icon">{p.icon}</span><span>{english?p.english:p.label}</span></button>)}</nav>
  </div>
}
