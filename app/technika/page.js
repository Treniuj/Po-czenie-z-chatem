'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AuthShell from '../AuthShell';
import { getSupabase } from '../../lib/supabase';

export default function TechnikaPage() {
  const router=useRouter(); const sb=useMemo(()=>getSupabase(),[]);
  const [items,setItems]=useState([]); const [categories,setCategories]=useState([]);
  const [query,setQuery]=useState(''); const [category,setCategory]=useState('all');
  const [loading,setLoading]=useState(true); const [error,setError]=useState(''); const [locked,setLocked]=useState(false);
  const checkoutUrl=process.env.NEXT_PUBLIC_ECOMFLY_CHECKOUT_URL||'https://ecomfly.shop/c/h7ktucjt';
  useEffect(()=>{(async()=>{
    const {data:{session}}=await sb.auth.getSession(); if(!session?.user)return router.replace('/logowanie/');
    const {data:adminRow,error:adminError}=await sb.from('admins').select('user_id').eq('user_id',session.user.id).maybeSingle();
    if(adminError){setError(adminError.message);setLoading(false);return;}
    if(!adminRow){
      const {error:syncError}=await sb.functions.invoke('ecomfly-access',{body:{}});
      if(syncError){setError('Nie udało się potwierdzić płatności. Odśwież stronę za chwilę.');setLoading(false);return;}
      const {data:accessRows,error:accessError}=await sb.from('access_periods').select('starts_at,ends_at').eq('user_id',session.user.id).order('ends_at',{ascending:false}).limit(10);
      if(accessError){setError(accessError.message);setLoading(false);return;}
      const now=Date.now();const hasAccess=(accessRows||[]).some(a=>new Date(a.starts_at).getTime()<=now&&new Date(a.ends_at).getTime()>now);
      if(!hasAccess){setLocked(true);setLoading(false);return;}
    }
    const [{data:ex,error:ee},{data:cats,error:ce}]=await Promise.all([
      sb.from('exercises').select('id,name,technique,rest_seconds,reps_min,reps_max,target_unit,photo1_url,photo2_url,video_url,category_id,category:categories(name)').eq('published',true).order('name'),
      sb.from('categories').select('id,name').order('name')
    ]);
    if(ee||ce)setError((ee||ce).message); else {setItems(ex||[]);setCategories(cats||[]);}
    setLoading(false);
  })();},[sb,router]);
  const filtered=items.filter(x=>(category==='all'||x.category_id===category)&&x.name.toLowerCase().includes(query.toLowerCase()));
  if(locked)return <AuthShell><section className="training-card"><p className="training-eyebrow">TREN!UJ / DOSTĘP</p><h1>Biblioteka ćwiczeń jest zablokowana</h1><p className="hint">Instrukcje i materiały treningowe są dostępne po wykupieniu dostępu. Po zakupie użyj tego samego adresu e-mail, co przy logowaniu, i odśwież stronę.</p>{checkoutUrl?<a className="btn" href={checkoutUrl} target="_blank" rel="noreferrer">Kup dostęp — 89 zł / 365 dni</a>:<p className="hint">Link do płatności jest chwilowo niedostępny.</p>}<p><Link href="/panel/">Wróć do panelu</Link></p></section></AuthShell>;
  return <AuthShell>
    <p className="training-eyebrow">TREN!UJ / TECHNIKA</p><h1>Biblioteka ćwiczeń</h1><p className="hint">Wyszukuj ćwiczenia i sprawdzaj technikę wykonania.</p><p><Link href="/panel/">← Panel główny</Link></p>
    {error&&<div className="msg err">{error}</div>}
    <section className="training-card">
      <div className="admin-grid"><label>Szukaj<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Nazwa ćwiczenia"/></label><label>Kategoria<select value={category} onChange={e=>setCategory(e.target.value)}><option value="all">Wszystkie</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label></div>
      {loading?<p className="hint">Ładuję ćwiczenia…</p>:filtered.length?filtered.map(x=><article key={x.id} style={{padding:'18px 0',borderTop:'1px solid var(--line)'}}>
        <h2>{x.name}</h2><p className="hint">{x.category?.name||'Bez kategorii'} · {x.reps_min}–{x.reps_max} {x.target_unit==='seconds'?'sekund':'powtórzeń'} · przerwa {x.rest_seconds}s</p>
        {x.photo1_url||x.photo2_url?<div className="training-media">{x.photo1_url&&<img src={x.photo1_url} alt={x.name}/ >}{x.photo2_url&&<img src={x.photo2_url} alt={x.name+' — drugi etap'}/>}</div>:null}
        {x.technique&&<p style={{whiteSpace:'pre-wrap'}}>{x.technique}</p>}{!x.technique&&!x.photo1_url&&!x.photo2_url&&!x.video_url&&<p className="hint">Opis techniki i materiały do tego ćwiczenia są w przygotowaniu.</p>}{x.video_url&&<p><a href={x.video_url} target="_blank" rel="noreferrer">Film instruktażowy ↗</a></p>}
      </article>):<p className="hint">Brak ćwiczeń pasujących do wyszukiwania. Biblioteka może być jeszcze uzupełniana.</p>}
    </section>
  </AuthShell>;
}
