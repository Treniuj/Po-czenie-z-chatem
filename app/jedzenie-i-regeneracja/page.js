'use client';

import { useEffect,useMemo,useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AuthShell from '../AuthShell';
import { getSupabase } from '../../lib/supabase';

export default function JedzeniePage(){
 const router=useRouter();const sb=useMemo(()=>getSupabase(),[]);
 const [items,setItems]=useState([]);const [kind,setKind]=useState('all');const [loading,setLoading]=useState(true);const [error,setError]=useState('');const [locked,setLocked]=useState(false);
 const checkoutUrl='https://ecomfly.shop/c/h7ktucjt';
 useEffect(()=>{(async()=>{const {data:{session}}=await sb.auth.getSession();if(!session?.user)return router.replace('/logowanie/');
 const {data:adminRow,error:adminError}=await sb.from('admins').select('user_id').eq('user_id',session.user.id).maybeSingle();if(adminError)throw adminError;
 if(!adminRow){const {error:syncError}=await sb.functions.invoke('ecomfly-access',{body:{}});if(syncError)throw new Error('Nie udało się potwierdzić płatności. Odśwież stronę za chwilę.');
 const {data:accessRows,error:accessError}=await sb.from('access_periods').select('starts_at,ends_at').eq('user_id',session.user.id).order('ends_at',{ascending:false}).limit(10);if(accessError)throw accessError;
 const now=Date.now();const hasAccess=(accessRows||[]).some(a=>new Date(a.starts_at).getTime()<=now&&new Date(a.ends_at).getTime()>now);if(!hasAccess){setLocked(true);setLoading(false);return;}}
 const {data,error:err}=await sb.from('content_items').select('id,kind,title,body,created_at').eq('published',true).order('created_at',{ascending:false});
 if(err)setError(err.message);else setItems(data||[]);setLoading(false);})().catch(e=>{setError(e.message||'Nie udało się wczytać materiałów.');setLoading(false);});},[sb,router]);
 const filtered=items.filter(x=>kind==='all'||x.kind===kind);
 if(locked)return <AuthShell wide><section className="training-card"><p className="training-eyebrow">TREN!UJ / DOSTĘP</p><h1>Materiały są zablokowane</h1><p className="hint">Udostępniam treści o jedzeniu i regeneracji po wykupieniu dostępu. Po zakupie użyj tego samego adresu e-mail co przy logowaniu, a następnie odśwież stronę.</p><a className="btn" href={checkoutUrl} target="_blank" rel="noreferrer">Kup dostęp — 89 zł / 365 dni</a><p><Link href="/panel/">Wróć do panelu</Link></p></section></AuthShell>;
 return <AuthShell wide><p className="training-eyebrow">TREN!UJ / WIEDZA</p><h1>Jedzenie i regeneracja</h1><p className="hint">Dodaję tu materiały, wskazówki i przepisy, które pomogą Ci zadbać o odżywianie i regenerację.</p><p><Link href="/panel/">← Panel główny</Link></p>
 <div className="admin-tabs"><button className={kind==='all'?'active':''} onClick={()=>setKind('all')}>Wszystko</button><button className={kind==='recipe'?'active':''} onClick={()=>setKind('recipe')}>Jedzenie</button><button className={kind==='recovery'?'active':''} onClick={()=>setKind('recovery')}>Regeneracja</button></div>
 {error&&<div className="msg err">{error}</div>}{loading?<p className="hint">Ładuję materiały…</p>:filtered.length?filtered.map(x=><article className="training-card" key={x.id}><span className="training-eyebrow">{x.kind==='recipe'?'JEDZENIE':'REGENERACJA'}</span><h2>{x.title}</h2><p style={{whiteSpace:'pre-wrap'}}>{x.body}</p></article>):<section className="training-card"><p className="hint">Nie dodałem jeszcze materiałów. Pojawią się tutaj, gdy je opublikuję.</p></section>}
 </AuthShell>;
}
