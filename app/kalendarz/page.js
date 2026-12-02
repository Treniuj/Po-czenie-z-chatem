'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AuthShell from '../AuthShell';
import { getSupabase } from '../../lib/supabase';

const dateLabel = value => value ? new Date(value).toLocaleString('pl-PL', { dateStyle:'medium', timeStyle:'short' }) : '—';
const durationLabel = value => value ? Math.floor(value/60)+' min' : '—';

export default function KalendarzPage() {
  const router = useRouter();
  const sb = useMemo(() => getSupabase(), []);
  const [rows,setRows] = useState([]);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState('');

  useEffect(() => {
    (async () => {
      const {data:{session}} = await sb.auth.getSession();
      if(!session?.user) return router.replace('/logowanie/');
      const {data,error:queryError} = await sb.from('workouts')
        .select('id,status,planned_for,started_at,completed_at,duration_seconds,note,plan_workout:plan_workouts(name)')
        .eq('user_id',session.user.id).order('created_at',{ascending:false}).limit(100);
      if(queryError) setError(queryError.message); else setRows(data||[]);
      setLoading(false);
    })();
  },[sb,router]);

  return <AuthShell>
    <p className="training-eyebrow">TREN!UJ / KALENDARZ</p><h1>Historia treningów</h1>
    <p className="hint">Tutaj znajdziesz wykonane, rozpoczęte i pominięte treningi.</p><p><Link href="/panel/">← Panel główny</Link></p>
    {error && <div className="msg err">{error}</div>}
    {loading ? <p className="hint">Ładuję historię…</p> : <section className="training-card">
      <h2>Ostatnie treningi</h2>
      {rows.length ? rows.map(row=><article key={row.id} className="admin-list-row" style={{alignItems:'flex-start'}}>
        <div><strong>{row.plan_workout?.name || 'Trening'}</strong><div className="hint">{dateLabel(row.completed_at || row.started_at || row.planned_for)}</div>{row.note && <p>{row.note}</p>}</div>
        <div><strong>{row.status==='completed'?'Wykonany':row.status==='in_progress'?'W trakcie':row.status==='skipped'?'Pominięty':'Zaplanowany'}</strong><div className="hint">{durationLabel(row.duration_seconds)}</div></div>
      </article>) : <p className="hint">Nie masz jeszcze zapisanych treningów.</p>}
    </section>}
  </AuthShell>;
}
