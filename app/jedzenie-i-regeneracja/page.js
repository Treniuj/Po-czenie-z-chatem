'use client';

import { useEffect,useMemo,useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AuthShell from '../AuthShell';
import { getSupabase } from '../../lib/supabase';

export default function JedzeniePage(){
 const router=useRouter();const sb=useMemo(()=>getSupabase(),[]);
 const [items,setItems]=useState([]);const [kind,setKind]=useState('all');const [loading,setLoading]=useState(true);const [error,setError]=useState('');
 useEffect(()=>{(async()=>{const {data:{session}}=await sb.auth.getSession();if(!session?.user)return router.replace('/logowanie/');
 const {data,error:err}=await sb.from('content_items').select('id,kind,title,body,created_at').eq('published',true).order('created_at',{ascending:false});
 if(err)setError(err.message);else setItems(data||[]);setLoading(false);})();},[sb,router]);
 const filtered=items.filter(x=>kind==='all'||x.kind===kind);
 return <AuthShell><p className="training-eyebrow">TREN!UJ / WIEDZA</p><h1>Jedzenie i regeneracja</h1><p className="hint">Materiały, wskazówki i przepisy dodawane przez administratora.</p><p><Link href="/panel/">← Panel główny</Link></p>
 <div className="admin-tabs"><button className={kind==='all'?'active':''} onClick={()=>setKind('all')}>Wszystko</button><button className={kind==='recipe'?'active':''} onClick={()=>setKind('recipe')}>Jedzenie</button><button className={kind==='recovery'?'active':''} onClick={()=>setKind('recovery')}>Regeneracja</button></div>
 {error&&<div className="msg err">{error}</div>}{loading?<p className="hint">Ładuję materiały…</p>:filtered.length?filtered.map(x=><article className="training-card" key={x.id}><span className="training-eyebrow">{x.kind==='recipe'?'JEDZENIE':'REGENERACJA'}</span><h2>{x.title}</h2><p style={{whiteSpace:'pre-wrap'}}>{x.body}</p></article>):<section className="training-card"><p className="hint">Nie dodano jeszcze materiałów. Pojawią się tutaj po publikacji w panelu administratora.</p></section>}
 </AuthShell>;
}
