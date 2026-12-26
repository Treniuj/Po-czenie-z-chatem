'use client';
import {useCallback,useEffect,useMemo,useState} from 'react';
import {createPortal} from 'react-dom';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import AuthShell from '../AuthShell';
import {getSupabase} from '../../lib/supabase';
import {canAccessPlatform} from '../../lib/access-control.mjs';
import {getCalendarMonthRange,toLocalDateString} from '../../lib/tracking-pagination.mjs';
import {getCalendarSummary} from '../../lib/calendar-dashboard.mjs';
const iso=toLocalDateString;
const same=(a,b)=>a===b;
const workoutDate=r=>r.planned_for||(r.completed_at?iso(new Date(r.completed_at)):r.started_at?iso(new Date(r.started_at)):null);
const durationLabel=value=>{const n=Math.max(0,Number(value)||0);return `${Math.floor(n/60)} min ${n%60} s`;};
export default function KalendarzPage(){
 const router=useRouter(),sb=useMemo(()=>getSupabase(),[]);
 const [month,setMonth]=useState(()=>new Date(new Date().getFullYear(),new Date().getMonth(),1));
 const [selected,setSelected]=useState(()=>iso(new Date()));
 const [plans,setPlans]=useState([]),[units,setUnits]=useState([]),[rows,setRows]=useState([]),[goals,setGoals]=useState([]),[userId,setUserId]=useState('');
 const [planId,setPlanId]=useState(''),[unitId,setUnitId]=useState(''),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(''),[hasAccess,setHasAccess]=useState(false);
 const [detailWorkout,setDetailWorkout]=useState(null),[detailExercises,setDetailExercises]=useState([]),[detailLoading,setDetailLoading]=useState(false),[duplicateWarning,setDuplicateWarning]=useState(false);
 const [deleteConfirmWorkout,setDeleteConfirmWorkout]=useState(null),[deletingWorkout,setDeletingWorkout]=useState(false);
 useEffect(()=>{
  if(!deleteConfirmWorkout&&!duplicateWarning&&!detailWorkout)return;
  const bodyOverflow=document.body.style.overflow,htmlOverflow=document.documentElement.style.overflow;
  const bodyOverscroll=document.body.style.overscrollBehavior,htmlOverscroll=document.documentElement.style.overscrollBehavior;
  document.body.style.overflow='hidden';document.documentElement.style.overflow='hidden';
  document.body.style.overscrollBehavior='none';document.documentElement.style.overscrollBehavior='none';
  return()=>{document.body.style.overflow=bodyOverflow;document.documentElement.style.overflow=htmlOverflow;document.body.style.overscrollBehavior=bodyOverscroll;document.documentElement.style.overscrollBehavior=htmlOverscroll;};
 },[deleteConfirmWorkout,duplicateWarning,detailWorkout]);
 const load=useCallback(async()=>{
  const {data:{session}}=await sb.auth.getSession();if(!session?.user){router.replace('/logowanie/');return;}
  const {data:adminRow,error:adminError}=await sb.from('admins').select('user_id').eq('user_id',session.user.id).maybeSingle();if(adminError)throw adminError;
  let access=[];
  if(!adminRow){
   const {error:syncError}=await sb.functions.invoke('ecomfly-access',{body:{}});
   if(!syncError){const {data,error:accessError}=await sb.from('access_periods').select('starts_at,ends_at,source').eq('user_id',session.user.id);if(accessError)throw accessError;access=data||[];}
   else setError('Nie udało się potwierdzić płatności. Kalendarz pozostaje dostępny tylko do odczytu.');
  }
  const allowed=canAccessPlatform({isAdmin:Boolean(adminRow),accessRows:access,now:Date.now()});
  const [{data:p,error:pe},{data:g,error:ge}]=await Promise.all([
   allowed?sb.from('plans').select('id,name').eq('published',true).order('sort_order'):Promise.resolve({data:[],error:null}),
   sb.from('goals').select('id,target_reps,due_date,achieved_at,exercise:exercises(name)').eq('user_id',session.user.id).not('due_date','is',null).order('due_date')
  ]);if(pe||ge)throw pe||ge;setHasAccess(allowed);setUserId(session.user.id);setPlans(p||[]);setPlanId(v=>v||p?.[0]?.id||'');setGoals(g||[]);setLoading(false);
 },[sb,router]);
 useEffect(()=>{load().catch(e=>{setError(e.message||'Błąd kalendarza');setLoading(false);});},[load]);
 useEffect(()=>{
  if(!userId)return;
  let cancelled=false;
  const {startDate:start,endDate:end,startDateTime:startTime,endDateTime:endTime}=getCalendarMonthRange(month.getFullYear(),month.getMonth());
  (async()=>{
   const selectFields='id,status,planned_for,completed_at,started_at,duration_seconds,note,mode,session_data,plan_workout_id,plan_workout:plan_workouts(name,approx_minutes,plan:plans(name))';
   const today=iso(new Date());
   const [monthResult,upcomingResult]=await Promise.all([
    sb.from('workouts').select(selectFields).eq('user_id',userId)
     .or(`and(planned_for.gte.${start},planned_for.lt.${end}),and(completed_at.gte.${startTime},completed_at.lt.${endTime}),and(started_at.gte.${startTime},started_at.lt.${endTime})`)
     .order('created_at',{ascending:false}),
    sb.from('workouts').select(selectFields).eq('user_id',userId).eq('status','planned')
     .gte('planned_for',today).order('planned_for',{ascending:true}).limit(1)
   ]);
   if(monthResult.error)throw monthResult.error;
   if(upcomingResult.error)throw upcomingResult.error;
   const byId=new Map((monthResult.data||[]).map(row=>[row.id,row]));
   (upcomingResult.data||[]).forEach(row=>byId.set(row.id,row));
   if(!cancelled)setRows([...byId.values()]);
  })().catch(e=>{if(!cancelled)setError(e.message||'Nie udało się pobrać treningów z tego miesiąca.');});
  return()=>{cancelled=true;};
 },[sb,userId,month]);
 useEffect(()=>{if(!hasAccess||!planId){setUnits([]);return;}sb.from('plan_workouts').select('id,name,approx_minutes').eq('plan_id',planId).order('position').then(({data,error:e})=>{if(e)setError(e.message);else{setUnits(data||[]);setUnitId(data?.[0]?.id||'');}});},[sb,planId,hasAccess]);
 const days=useMemo(()=>{const first=new Date(month.getFullYear(),month.getMonth(),1),offset=(first.getDay()+6)%7,count=new Date(month.getFullYear(),month.getMonth()+1,0).getDate(),total=Math.ceil((offset+count)/7)*7;return Array.from({length:total},(_,i)=>{const n=i-offset+1;return n<1||n>count?null:new Date(month.getFullYear(),month.getMonth(),n);});},[month]);
 const events=rows.filter(r=>workoutDate(r)===selected),monthRows=rows.filter(r=>{const date=workoutDate(r);if(!date)return false;const d=new Date(date+'T12:00:00');return d.getMonth()===month.getMonth()&&d.getFullYear()===month.getFullYear();}),summary=getCalendarSummary(monthRows,iso(new Date())),completedCount=summary.completed,plannedCount=summary.planned,missedCount=summary.missed,skippedCount=summary.skipped,monthMinutes=summary.durationSeconds,dueGoals=goals.filter(g=>g.due_date===selected),monthGoals=goals.filter(g=>{const d=new Date(g.due_date+'T12:00:00');return d.getMonth()===month.getMonth()&&d.getFullYear()===month.getFullYear();});
 async function openWorkoutDetails(workout){
  setDetailWorkout(workout);setDetailExercises([]);setDetailLoading(true);
  try{
   const [{data:sets,error:setsError},{data:planned,error:plannedError}]=await Promise.all([
    sb.from('workout_sets').select('id,plan_workout_exercise_id,exercise_id,set_number,reps,value_unit,exercise:exercises(name)').eq('workout_id',workout.id).order('set_number'),
    sb.from('plan_workout_exercises').select('id,position,sets,exercise_id,exercise:exercises(name)').eq('plan_workout_id',workout.plan_workout_id).order('position')
   ]);
   if(setsError)throw setsError;if(plannedError)throw plannedError;
   const overrides=workout.session_data?.exerciseOverrides||{};
   const overrideIds=Object.values(overrides).filter(Boolean);
   let overrideNames={};
   if(overrideIds.length){const {data,error:e}=await sb.from('exercises').select('id,name').in('id',overrideIds);if(e)throw e;overrideNames=Object.fromEntries((data||[]).map(x=>[x.id,x.name]));}
   const saved=sets||[];
   setDetailExercises((planned||[]).map(item=>({id:item.id,name:overrideNames[overrides[item.id]]||item.exercise?.name||saved.find(x=>x.plan_workout_exercise_id===item.id)?.exercise?.name||'Ćwiczenie',sets:saved.filter(x=>x.plan_workout_exercise_id===item.id),skipped:(workout.session_data?.skippedIds||[]).includes(item.id)})));
  }catch(e){setError(e.message||'Nie udało się pobrać szczegółów treningu.');}
  finally{setDetailLoading(false);}
 }
 async function add(e,allowDuplicate=false){if(e)e.preventDefault();if(!hasAccess||!unitId||saving)return;const alreadyPlanned=rows.some(r=>r.planned_for===selected&&r.status==='planned');if(alreadyPlanned&&!allowDuplicate){setDuplicateWarning(true);return;}setSaving(true);setError('');try{if(!allowDuplicate){const {data:existing,error:duplicateError}=await sb.from('workouts').select('id').eq('user_id',userId).eq('planned_for',selected).eq('status','planned').limit(1);if(duplicateError)throw duplicateError;if(existing?.length){setDuplicateWarning(true);return;}}const {data:{session}}=await sb.auth.getSession();const {data:created,error:insertError}=await sb.from('workouts').insert({user_id:session.user.id,plan_workout_id:unitId,planned_for:selected,status:'planned',mode:'standard',session_data:{}}).select('id,status,planned_for,completed_at,started_at,duration_seconds,note,mode,session_data,plan_workout_id,plan_workout:plan_workouts(name,approx_minutes,plan:plans(name))').single();if(insertError)throw insertError;setRows(current=>[...current,created]);setDuplicateWarning(false);}catch(e){setError(e.message||'Nie udało się zaplanować treningu.');}finally{setSaving(false);}}
 async function remove(id){if(!hasAccess)return;if(!window.confirm('Oznaczyć ten trening jako pominięty? Zostanie w historii kalendarza.'))return;const {error:e}=await sb.from('workouts').update({status:'skipped'}).eq('id',id).eq('user_id',userId).eq('status','planned');if(e)setError(e.message);else{setDetailWorkout(null);await load();}}
 async function deleteCompletedWorkout(){if(!hasAccess)return;if(!deleteConfirmWorkout||deletingWorkout)return;setDeletingWorkout(true);setError('');try{const {error:e}=await sb.from('workouts').delete().eq('id',deleteConfirmWorkout.id).eq('user_id',userId).eq('status','completed');if(e)throw e;setDeleteConfirmWorkout(null);if(detailWorkout?.id===deleteConfirmWorkout.id)setDetailWorkout(null);await load();}catch(e){setError(e.message||'Nie udało się usunąć treningu.');}finally{setDeletingWorkout(false);}}
 async function reschedule(workout,date){if(!hasAccess)return;if(!date||date===workout.planned_for)return;setSaving(true);setError('');try{const {error:e}=await sb.from('workouts').update({planned_for:date}).eq('id',workout.id).eq('user_id',userId).eq('status','planned');if(e)throw e;setSelected(date);setMonth(new Date(new Date(date+'T12:00:00').getFullYear(),new Date(date+'T12:00:00').getMonth(),1));await load();}catch(e){setError(e.message||'Nie udało się przełożyć treningu.');}finally{setSaving(false);}}
 if(loading)return <AuthShell wide><p className="hint">Ładuję kalendarz…</p></AuthShell>;
 return <AuthShell wide><div className="calendar-head"><div><h1>Kalendarz</h1><p className="hint">{hasAccess?'Pomogę Ci zaplanować trening na konkretny dzień i utrzymać regularność.':'Przeglądasz swoje dotychczasowe treningi i historię. Kalendarz jest dostępny w trybie tylko do odczytu.'}</p></div><Link href="/panel/" className="btn ghost small">Wróć do panelu →</Link></div>
 {!hasAccess&&<div className="dashboard-access-detail"><div><h3>Dostęp do treningów jest nieaktywny</h3><p>Możesz nadal przeglądać kalendarz, ukończone treningi i zapisane wyniki. Planowanie i edycja są zablokowane.</p></div><Link className="btn ghost small" href="/postepy/">Zobacz postępy →</Link></div>}{error&&<div className="msg err" role="alert">{error}</div>}
 <section className="calendar-summary-grid calendar-summary-compact"><article><strong>{completedCount}</strong><span>Treningi wykonane</span></article><article><strong>{plannedCount}</strong><span>Treningi zaplanowane</span></article></section>
 <div className="calendar-layout"><section className="calendar-card"><div className="calendar-monthbar"><button onClick={()=>setMonth(new Date(month.getFullYear(),month.getMonth()-1,1))} aria-label="Poprzedni miesiąc">‹</button><h2>{month.toLocaleDateString('pl-PL',{month:'long',year:'numeric'})}</h2><button onClick={()=>setMonth(new Date(month.getFullYear(),month.getMonth()+1,1))} aria-label="Następny miesiąc">›</button></div><div className="calendar-weekdays">{['Pn','Wt','Śr','Cz','Pt','Sb','Nd'].map(x=><span key={x}>{x}</span>)}</div><div className="calendar-days">{days.map((d,i)=>d?<button key={i} onClick={()=>{setSelected(iso(d));setDuplicateWarning(false);if(d.getMonth()!==month.getMonth()||d.getFullYear()!==month.getFullYear())setMonth(new Date(d.getFullYear(),d.getMonth(),1));}} className={'calendar-day'+(same(iso(d),selected)?' selected':'')+(same(iso(d),iso(new Date()))?' today':'')}><span>{d.getDate()}</span>{monthRows.some(r=>workoutDate(r)===iso(d)&&r.status==='completed')&&<span className="calendar-day-mark completed" title="Trening wykonany" aria-label="Trening wykonany"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6M6 7v10M9 10v4M15 10v4M18 7v10M21 9v6M9 12h6"/></svg></span>}{monthRows.some(r=>r.planned_for===iso(d)&&r.status==='planned')&&<span className="calendar-day-mark planned" title="Trening zaplanowany" aria-label="Trening zaplanowany"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6M6 7v10M9 10v4M15 10v4M18 7v10M21 9v6M9 12h6"/></svg></span>}{monthGoals.some(g=>g.due_date===iso(d))&&<span className="calendar-goal-mark" title="Termin celu" aria-label="Termin celu"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1v3M23 12h-3"/></svg></span>}</button>:<span key={i} className="calendar-day empty"/>)}</div><div className="calendar-legend"><span><i className="completed"/><b>Trening wykonany</b></span><span><i className="planned"/><b>Trening zaplanowany</b></span><span><i className="goal"/><b>Termin celu</b></span></div><button className="calendar-today" onClick={()=>{const d=new Date();setMonth(new Date(d.getFullYear(),d.getMonth(),1));setSelected(iso(d));}}>Dzisiaj</button></section>
 <section className="calendar-card calendar-agenda"><h2>{new Date(selected+'T12:00:00').toLocaleDateString('pl-PL',{weekday:'long',day:'numeric',month:'long'})}</h2>
 {dueGoals.length>0&&<div className="calendar-goal-deadlines"><strong>♛ Terminy celów</strong>{dueGoals.map(g=><div key={g.id}>{g.exercise?.name||'Cel'} · {g.target_reps} powtórzeń {g.achieved_at?'· osiągnięty':''}</div>)}</div>}{events.length?events.map(r=><article className="calendar-event" key={r.id}><div className="calendar-event-dot"/><div><strong>{r.plan_workout?.name||'Trening'}</strong><span>{r.plan_workout?.plan?.name||'Twój plan'} · {r.plan_workout?.approx_minutes||'—'} min</span><small className={'calendar-status '+(r.status==='completed'?'done':r.status==='in_progress'?'progress':r.status==='skipped'?'skipped':'planned')}>{r.status==='completed'?'Wykonany':r.status==='in_progress'?'W trakcie':r.status==='skipped'?'Pominięty':workoutDate(r)<iso(new Date())?'Nieukończony':'Zaplanowany'}</small>{r.status==='completed'&&<><button className="calendar-details-link" onClick={()=>openWorkoutDetails(r)}>Zobacz szczegóły treningu →</button>{hasAccess&&<button className="calendar-details-link calendar-delete-link" onClick={()=>setDeleteConfirmWorkout(r)}>Usuń trening</button>}</>}</div>{hasAccess&&r.status==='planned'&&<div className="calendar-event-actions"><label className="calendar-reschedule">Przełóż<input aria-label="Nowa data treningu" type="date" min={iso(new Date())} value={r.planned_for||''} onChange={e=>reschedule(r,e.target.value)} disabled={saving}/></label><button onClick={()=>remove(r.id)} aria-label="Pomiń trening" title="Pomiń trening">Pomiń</button></div>}</article>):<div className="calendar-empty"><span>✦</span><strong>Masz wolny dzień</strong><p>Dodaj trening, a pomogę Ci zaplanować kolejny krok.</p></div>}
 {deleteConfirmWorkout&&typeof document!=='undefined'&&createPortal(<div className="calendar-duplicate-backdrop" role="presentation" onClick={()=>!deletingWorkout&&setDeleteConfirmWorkout(null)}><section className="calendar-duplicate-modal" role="dialog" aria-modal="true" aria-labelledby="calendar-delete-title" onClick={e=>e.stopPropagation()}><div className="calendar-duplicate-icon" aria-hidden="true">!</div><h3 id="calendar-delete-title">Czy na pewno chcesz usunąć trening?</h3><p>Trening „{deleteConfirmWorkout.plan_workout?.name||'Trening'}” zostanie usunięty z historii kalendarza. Tej operacji nie można cofnąć.</p><div className="calendar-duplicate-actions"><button type="button" className="btn ghost small" disabled={deletingWorkout} onClick={()=>setDeleteConfirmWorkout(null)}>Anuluj</button><button type="button" className="btn danger small" disabled={deletingWorkout} onClick={deleteCompletedWorkout}>{deletingWorkout?'Usuwam…':'Usuń trening'}</button></div></section></div>,document.body)}
 {duplicateWarning&&<div className="calendar-duplicate-backdrop" role="presentation" onClick={()=>setDuplicateWarning(false)}><section className="calendar-duplicate-modal" role="dialog" aria-modal="true" aria-labelledby="calendar-duplicate-title" onClick={e=>e.stopPropagation()}><div className="calendar-duplicate-icon" aria-hidden="true">💪</div><h3 id="calendar-duplicate-title">Masz już zaplanowany trening</h3><p>Na ten dzień masz już jeden trening. Możesz mimo to zaplanować drugi — to tylko przypomnienie.</p><div className="calendar-duplicate-actions"><button type="button" className="btn ghost small" onClick={()=>setDuplicateWarning(false)}>Wróć</button><button type="button" className="btn small" disabled={saving} onClick={()=>add(null,true)}>{saving?'Zapisuję…':'Zaplanuj drugi trening'}</button></div></section></div>}
 {detailWorkout&&typeof document!=='undefined'&&createPortal(<div className="calendar-detail-backdrop" role="presentation" onClick={()=>setDetailWorkout(null)}>
  <section className="calendar-detail-modal" role="dialog" aria-modal="true" aria-labelledby="calendar-detail-title" onClick={e=>e.stopPropagation()}>
   <div className="calendar-detail-nav"><button type="button" onClick={()=>setDetailWorkout(null)}>← Wróć do kalendarza</button></div>
   <div className="calendar-history-top">
    <div className="calendar-history-session-card">
     <div className="calendar-history-session-copy">
      <h2>{detailWorkout.plan_workout?.name||'Trening'}</h2>
      <p>{detailWorkout.plan_workout?.plan?.name||'Trening'} · {detailWorkout.plan_workout?.approx_minutes||'—'} min (plan) · {durationLabel(detailWorkout.duration_seconds)} (wykonany)</p>
      <span className="calendar-history-complete"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4.5 10.2 3.4 3.4 7.6-7.8"/></svg>Wykonany</span>
      <span className="calendar-history-detail-label">Szczegóły zakończonego treningu</span>
     </div>
    </div>
    <div className="calendar-history-heading">
     <div className="calendar-history-heading-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="16" rx="3"/><path d="M7.5 3v4M16.5 3v4M4 9.5h16"/></svg></div>
     <div><h3 id="calendar-detail-title">{detailWorkout.plan_workout?.name||'Trening'}</h3><p className="calendar-detail-meta">{detailWorkout.completed_at?new Date(detailWorkout.completed_at).toLocaleString('pl-PL',{dateStyle:'long',timeStyle:'short'}):'Trening'} <span>·</span> {durationLabel(detailWorkout.duration_seconds)} <span>·</span> {detailWorkout.mode==='circuit'?'Obwodowy':'Standardowy'}</p></div>
    </div>
   </div>
   {detailLoading?<p className="hint calendar-history-loading">Ładuję szczegóły treningu…</p>:<div className="calendar-detail-exercises">
    {detailExercises.map((item,index)=><details className={'calendar-history-exercise'+(item.sets.length?' is-complete':'')} key={item.id} open={index===0}>
     <summary>
      <span className="calendar-history-number">{index+1}</span>
      <strong>{item.name}</strong>
      <span className={'calendar-history-status'+(item.sets.length?' done':'')}>{item.sets.length?<><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4.5 10.2 3.4 3.4 7.6-7.8"/></svg>Wykonane</>:item.skipped?'Pominięte':'Nie wykonano'}</span>
      <svg className="calendar-history-chevron" viewBox="0 0 20 20" aria-hidden="true"><path d="m4 7 6 6 6-6"/></svg>
     </summary>
     {item.sets.length>0?<div className="calendar-history-table-wrap"><table className="calendar-history-table"><thead><tr><th>Seria</th><th>Powtórzenia</th></tr></thead><tbody>{item.sets.map(set=><tr key={set.id}><td>{set.set_number}</td><td>{set.reps} {set.value_unit==='seconds'?'s':'powt.'}</td></tr>)}</tbody></table></div>:<p className="calendar-history-empty-row">{item.skipped?'To ćwiczenie zostało pominięte.':'Nie zapisano wykonanych serii.'}</p>}
    </details>)}
    {detailExercises.length===0&&<p className="hint">Brak zapisanych ćwiczeń w tym treningu.</p>}
   </div>}
   {detailWorkout.note&&<div className="calendar-detail-note"><strong>Notatka do treningu</strong><p>{detailWorkout.note}</p></div>}
   <button className="btn calendar-history-close" onClick={()=>setDetailWorkout(null)}>Zamknij</button>
  </section>
 </div>,document.body)}
 {hasAccess&&<details className="calendar-add-details"><summary>+ Zaplanuj trening</summary><form className="calendar-form" onSubmit={add}><h3>Wybierz trening</h3><label>Data treningu<input type="date" value={selected} onChange={e=>{const value=e.target.value;if(!value)return;setSelected(value);const d=new Date(value+'T12:00:00');setMonth(new Date(d.getFullYear(),d.getMonth(),1));setDuplicateWarning(false);}} /></label><label>Plan<select value={planId} onChange={e=>setPlanId(e.target.value)}>{plans.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label>Jednostka<select value={unitId} onChange={e=>setUnitId(e.target.value)}>{units.map(u=><option key={u.id} value={u.id}>{u.name} · {u.approx_minutes||'—'} min</option>)}</select></label><button className="btn" disabled={!unitId||saving}>{saving?'Zapisuję…':'Zaplanuj trening'}</button></form></details>}</section></div></AuthShell>;
}