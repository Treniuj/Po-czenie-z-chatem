'use client';
import {useCallback,useEffect,useMemo,useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import AuthShell from '../AuthShell';
import {getSupabase} from '../../lib/supabase';
const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const same=(a,b)=>a===b;
export default function KalendarzPage(){
 const router=useRouter(),sb=useMemo(()=>getSupabase(),[]);
 const [month,setMonth]=useState(()=>new Date(new Date().getFullYear(),new Date().getMonth(),1));
 const [selected,setSelected]=useState(()=>iso(new Date()));
 const [plans,setPlans]=useState([]),[units,setUnits]=useState([]),[rows,setRows]=useState([]),[goals,setGoals]=useState([]);
 const [planId,setPlanId]=useState(''),[unitId,setUnitId]=useState(''),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState('');
 const load=useCallback(async()=>{
  const {data:{session}}=await sb.auth.getSession();if(!session?.user){router.replace('/logowanie/');return;}
  const {error:syncError}=await sb.functions.invoke('ecomfly-access',{body:{}});if(syncError)throw new Error('Nie udało się potwierdzić dostępu. Spróbuj ponownie.');
  const {data:access,error:ae}=await sb.from('access_periods').select('starts_at,ends_at').eq('user_id',session.user.id);if(ae)throw ae;
  const now=Date.now();if(!(access||[]).some(x=>new Date(x.starts_at).getTime()<=now&&new Date(x.ends_at).getTime()>now))throw new Error('Kalendarz jest dostępny po aktywowaniu dostępu do Tren!uj.');
  const [{data:p,error:pe},{data:w,error:we},{data:g,error:ge}]=await Promise.all([
   sb.from('plans').select('id,name').eq('published',true).order('sort_order'),
   sb.from('workouts').select('id,status,planned_for,plan_workout_id,plan_workout:plan_workouts(name,approx_minutes,plan:plans(name))').eq('user_id',session.user.id).not('planned_for','is',null).order('planned_for'),
   sb.from('goals').select('id,target_reps,due_date,achieved_at,exercise:exercises(name)').eq('user_id',session.user.id).not('due_date','is',null).order('due_date')
  ]);if(pe||we||ge)throw pe||we||ge;setPlans(p||[]);setPlanId(v=>v||p?.[0]?.id||'');setRows(w||[]);setGoals(g||[]);setLoading(false);
 },[sb,router]);
 useEffect(()=>{load().catch(e=>{setError(e.message||'Błąd kalendarza');setLoading(false);});},[load]);
 useEffect(()=>{if(!planId){setUnits([]);return;}sb.from('plan_workouts').select('id,name,approx_minutes').eq('plan_id',planId).order('position').then(({data,error:e})=>{if(e)setError(e.message);else{setUnits(data||[]);setUnitId(data?.[0]?.id||'');}});},[sb,planId]);
 const days=useMemo(()=>{const first=new Date(month.getFullYear(),month.getMonth(),1),offset=(first.getDay()+6)%7,count=new Date(month.getFullYear(),month.getMonth()+1,0).getDate(),total=Math.ceil((offset+count)/7)*7;return Array.from({length:total},(_,i)=>{const n=i-offset+1;return n<1||n>count?null:new Date(month.getFullYear(),month.getMonth(),n);});},[month]);
 const events=rows.filter(r=>r.planned_for===selected),monthRows=rows.filter(r=>{const d=new Date(r.planned_for+'T12:00:00');return d.getMonth()===month.getMonth()&&d.getFullYear()===month.getFullYear();}),dueGoals=goals.filter(g=>g.due_date===selected),monthGoals=goals.filter(g=>{const d=new Date(g.due_date+'T12:00:00');return d.getMonth()===month.getMonth()&&d.getFullYear()===month.getFullYear();});
 async function add(e){e.preventDefault();if(!unitId||saving)return;setSaving(true);setError('');try{const {data:{session}}=await sb.auth.getSession();const {error:e}=await sb.from('workouts').insert({user_id:session.user.id,plan_workout_id:unitId,planned_for:selected,status:'planned',mode:'standard',session_data:{}});if(e)throw e;await load();}catch(e){setError(e.message||'Nie udało się zaplanować treningu.');}finally{setSaving(false);}}
 async function remove(id){if(!window.confirm('Usunąć zaplanowany trening?'))return;const {error:e}=await sb.from('workouts').delete().eq('id',id).eq('status','planned');if(e)setError(e.message);else await load();}
 if(loading)return <AuthShell><p className="hint">Ładuję kalendarz…</p></AuthShell>;
 return <AuthShell><div className="calendar-head"><div><p className="training-eyebrow">TREN!UJ / PLANOWANIE</p><h1>Kalendarz</h1><p className="hint">Zaplanuj trening na konkretny dzień i trzymaj swój rytm.</p></div><Link href="/panel/" className="btn ghost small">Wróć do panelu →</Link></div>
 {error&&<div className="msg err" role="alert">{error}</div>}
 <div className="calendar-layout"><section className="calendar-card"><div className="calendar-monthbar"><button onClick={()=>setMonth(new Date(month.getFullYear(),month.getMonth()-1,1))} aria-label="Poprzedni miesiąc">‹</button><h2>{month.toLocaleDateString('pl-PL',{month:'long',year:'numeric'})}</h2><button onClick={()=>setMonth(new Date(month.getFullYear(),month.getMonth()+1,1))} aria-label="Następny miesiąc">›</button></div><div className="calendar-weekdays">{['Pn','Wt','Śr','Cz','Pt','Sb','Nd'].map(x=><span key={x}>{x}</span>)}</div><div className="calendar-days">{days.map((d,i)=>d?<button key={i} onClick={()=>setSelected(iso(d))} className={'calendar-day'+(same(iso(d),selected)?' selected':'')+(same(iso(d),iso(new Date()))?' today':'')}><span>{d.getDate()}</span>{monthRows.some(r=>r.planned_for===iso(d))&&<i/>}{monthGoals.some(g=>g.due_date===iso(d))&&<b className="calendar-goal-crown" title="Termin celu">♛</b>}</button>:<span key={i} className="calendar-day empty"/>)}</div><button className="calendar-today" onClick={()=>{const d=new Date();setMonth(new Date(d.getFullYear(),d.getMonth(),1));setSelected(iso(d));}}>Dzisiaj</button></section>
 <section className="calendar-card calendar-agenda"><p className="training-eyebrow">PLAN DNIA</p><h2>{new Date(selected+'T12:00:00').toLocaleDateString('pl-PL',{weekday:'long',day:'numeric',month:'long'})}</h2>
 {dueGoals.length>0&&<div className="calendar-goal-deadlines"><strong>♛ Terminy celów</strong>{dueGoals.map(g=><div key={g.id}>{g.exercise?.name||'Cel'} · {g.target_reps} powtórzeń {g.achieved_at?'· osiągnięty':''}</div>)}</div>}{events.length?events.map(r=><article className="calendar-event" key={r.id}><div className="calendar-event-dot"/><div><strong>{r.plan_workout?.name||'Trening'}</strong><span>{r.plan_workout?.plan?.name||'Twój plan'} · {r.plan_workout?.approx_minutes||'—'} min</span><small>{r.status==='completed'?'Wykonany':r.status==='in_progress'?'W trakcie':'Zaplanowany'}</small></div>{r.status==='planned'&&<button onClick={()=>remove(r.id)} aria-label="Usuń">×</button>}</article>):<div className="calendar-empty"><span>✦</span><strong>Masz wolny dzień</strong><p>Dodaj trening i zaplanuj kolejny krok.</p></div>}
 <form className="calendar-form" onSubmit={add}><h3>Dodaj trening</h3><label>Plan<select value={planId} onChange={e=>setPlanId(e.target.value)}>{plans.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label>Jednostka<select value={unitId} onChange={e=>setUnitId(e.target.value)}>{units.map(u=><option key={u.id} value={u.id}>{u.name} · {u.approx_minutes||'—'} min</option>)}</select></label><button className="btn" disabled={!unitId||saving}>{saving?'Zapisuję…':'Zaplanuj trening'}</button></form></section></div></AuthShell>;
}