'use client';

import { useEffect, useState } from 'react';
import { ArrowLeft, ShieldAlert, Users, Blocks, Code2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { LanguageToggle, useLanguage } from '@/components/language';

type Stats = { users: number; projects: number; repositories: number; role: 'admin' | 'super_admin' };
export default function AdminPage() {
  const { t } = useLanguage();
  const [stats, setStats] = useState<Stats | null>(null);
  const [message, setMessage] = useState('Checking your account permissions…');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!supabase) { if (active) { setMessage('Supabase client is not configured.'); setLoading(false); } return; }
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { if (active) { setMessage('Sign in is required.'); setLoading(false); } return; }
      const response = await fetch('/api/admin/stats', { headers: { Authorization: `Bearer ${session.access_token}` }, cache: 'no-store' });
      const data = await response.json().catch(() => ({}));
      if (!active) return;
      if (!response.ok) setMessage(data.error ?? `Admin request failed (${response.status}).`);
      else { setStats(data as Stats); setMessage(''); }
      setLoading(false);
    };
    void load();
    return () => { active = false; };
  }, []);
  return <main className="min-h-screen bg-[#f7f9f7] px-4 py-6 text-[#15231d] sm:px-8 sm:py-10"><div className="mx-auto max-w-5xl"><header className="flex items-center justify-between"><a href="/" className="inline-flex items-center gap-2 text-sm text-[#66746b]"><ArrowLeft size={16}/>{t('workspace')}</a><LanguageToggle/></header><div className="mt-9"><p className="text-xs font-semibold uppercase tracking-widest text-[#13795b]">Restricted area</p><h1 className="mt-2 text-3xl font-bold">{t('adminDashboard')}</h1><p className="mt-2 text-sm text-[#718078]">Every metric below is loaded from the server after token and role verification.</p></div>{message && <div role="status" className="mt-7 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"><ShieldAlert size={18} className="mt-0.5 shrink-0"/><div><p className="font-semibold">{loading ? 'Verifying access' : 'Admin data unavailable'}</p><p className="mt-1">{message}</p></div></div>}{stats && <><div className="mt-7 flex items-center justify-between rounded-xl border border-[#dce9df] bg-white p-4"><div><p className="text-sm font-semibold">{t('platformMetrics')}</p><p className="mt-1 text-xs text-[#718078]">Signed in with the {stats.role.replace('_', ' ')} role.</p></div><span className="rounded-full bg-[#e8f4ed] px-3 py-1 text-xs font-semibold text-[#13795b]">Verified server-side</span></div><div className="mt-5 grid gap-4 sm:grid-cols-3"><Metric icon={Users} label="Profiles" value={stats.users}/><Metric icon={Blocks} label="Projects" value={stats.projects}/><Metric icon={Code2} label="Repositories" value={stats.repositories}/></div><p className="mt-5 text-xs leading-5 text-[#849188]">This is a read-only metrics view. User moderation, administrator assignment, audit events, and platform settings are not implemented. Service-role credentials are required server-side and must never be exposed to the browser.</p></>}</div></main>;
}
function Metric({ icon: Icon, label, value }: { icon: typeof Users; label: string; value: number }) { return <article className="rounded-2xl border border-[#e4ebe6] bg-white p-5 shadow-sm"><div className="flex items-center justify-between text-sm text-[#718078]"><span>{label}</span><Icon size={17} className="text-[#13795b]"/></div><p className="mt-3 text-3xl font-bold">{value}</p></article>; }
