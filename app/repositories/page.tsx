'use client';

import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Code2, ExternalLink, Plus, Trash2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { LanguageToggle, useLanguage } from '@/components/language';

type Repository = { id: string; name: string; description: string; visibility: 'private' | 'public'; created_at: string };
type Project = { id: string; name: string };

export default function RepositoriesPage() {
  const { t } = useLanguage();
  const [userId, setUserId] = useState<string | null>(null);
  const [rows, setRows] = useState<Repository[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<'private' | 'public'>('private');
  const [projectId, setProjectId] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    if (!supabase) { setMessage('Supabase is not configured. Add the public URL and anon key to enable repository data.'); setLoading(false); return; }
    const { data: sessionData } = await supabase.auth.getSession();
    const currentUser = sessionData.session?.user;
    setUserId(currentUser?.id ?? null);
    if (!currentUser) { setRows([]); setLoading(false); return; }
    const [repos, projectResult] = await Promise.all([
      supabase.from('repositories').select('id,name,description,visibility,created_at').order('created_at', { ascending: false }),
      supabase.from('projects').select('id,name').order('name'),
    ]);
    if (repos.error) setMessage(`Could not load repositories: ${repos.error.message}. Confirm migration 0002 has been applied.`);
    else setRows(repos.data ?? []);
    if (!projectResult.error) setProjects(projectResult.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
    if (!supabase) return;
    const { data: auth } = supabase.auth.onAuthStateChange(() => { void load(); });
    return () => auth.subscription.unsubscribe();
  }, [load]);

  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!supabase || !userId) { setMessage('Sign in before creating a repository.'); return; }
    setBusy(true); setMessage('');
    const { data, error } = await supabase.from('repositories').insert({ owner_id: userId, project_id: projectId || null, name: name.trim(), description: description.trim(), visibility }).select('id,name,description,visibility,created_at').single();
    setBusy(false);
    if (error) { setMessage(`Repository was not saved: ${error.message}. Check that migration 0002 is applied.`); return; }
    setRows((current) => [data, ...current]); setName(''); setDescription(''); setProjectId(''); setVisibility('private');
  };

  const remove = async (repository: Repository) => {
    if (!supabase || !window.confirm(`Delete repository metadata “${repository.name}”? This does not delete associated project files.`)) return;
    const { error } = await supabase.from('repositories').delete().eq('id', repository.id);
    if (error) setMessage(`Delete failed: ${error.message}`); else setRows((current) => current.filter((item) => item.id !== repository.id));
  };

  return <main className="min-h-screen bg-[#f7f9f7] px-4 py-6 text-[#15231d] sm:px-8 sm:py-10"><div className="mx-auto max-w-5xl"><header className="flex flex-wrap items-center justify-between gap-4"><a href="/" className="inline-flex items-center gap-2 text-sm text-[#66746b]"><ArrowLeft size={16}/>{t('workspace')}</a><LanguageToggle/></header><div className="mt-9 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-widest text-[#13795b]">OpenBuild Hub</p><h1 className="mt-2 text-3xl font-bold">{t('repositories')}</h1><p className="mt-2 text-sm text-[#718078]">Repository records are stored in Supabase and protected by owner/public row-level security.</p></div><span className="rounded-full border border-[#dfe8e2] bg-white px-3 py-1.5 text-xs text-[#718078]">{rows.length} {t('repositories').toLowerCase()}</span></div>
    {!userId && !loading && <div role="status" className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{supabase ? t('signInRequired') : message} {supabase && <a href="/" className="ml-1 font-semibold underline">Return to sign in</a>}</div>}
    {message && userId && <div role="alert" className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{message}</div>}
    {userId && <div className="mt-7 grid gap-6 lg:grid-cols-[.8fr_1.2fr]"><form onSubmit={create} className="h-fit rounded-2xl border border-[#e4ebe6] bg-white p-5 shadow-sm"><h2 className="flex items-center gap-2 font-semibold"><Plus size={17} className="text-[#13795b]"/>{t('createRepository')}</h2><label className="mt-5 block text-xs font-semibold">{t('repositoryName')}<input required maxLength={100} minLength={1} value={name} onChange={(e) => setName(e.target.value)} className="mt-1.5 w-full rounded-lg border border-[#dfe8e2] px-3 py-2.5 text-sm outline-none focus:border-[#13795b]" placeholder="my-project"/></label><label className="mt-4 block text-xs font-semibold">{t('description')}<textarea maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} className="mt-1.5 min-h-20 w-full rounded-lg border border-[#dfe8e2] px-3 py-2.5 text-sm outline-none focus:border-[#13795b]"/></label><label className="mt-4 block text-xs font-semibold">{t('projects')}<select value={projectId} onChange={(e) => setProjectId(e.target.value)} className="mt-1.5 w-full rounded-lg border border-[#dfe8e2] bg-white px-3 py-2.5 text-sm"><option value="">No linked project</option>{projects.map((project) => <option value={project.id} key={project.id}>{project.name}</option>)}</select></label><label className="mt-4 block text-xs font-semibold">{t('visibility')}<select value={visibility} onChange={(e) => setVisibility(e.target.value as 'private' | 'public')} className="mt-1.5 w-full rounded-lg border border-[#dfe8e2] bg-white px-3 py-2.5 text-sm"><option value="private">{t('private')}</option><option value="public">{t('public')}</option></select></label><p className="mt-3 text-[11px] leading-5 text-[#849188]">Visibility affects repository metadata only. File storage and Git hosting are not connected in this release.</p><button disabled={busy || !supabase} className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#13795b] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? t('loading') : <><Plus size={15}/>{t('createRepository')}</>}</button></form>
    <section className="rounded-2xl border border-[#e4ebe6] bg-white p-5 shadow-sm"><h2 className="font-semibold">{t('repositories')}</h2>{loading ? <p className="py-10 text-center text-sm text-[#7b887f]">{t('loading')}</p> : rows.length === 0 ? <div className="py-12 text-center"><Code2 size={26} className="mx-auto text-[#8fa99a]"/><p className="mt-3 text-sm font-medium">No repositories yet</p><p className="mt-1 text-xs text-[#849188]">Create one to add a repository record to your account.</p></div> : <ul className="mt-4 divide-y divide-[#edf1ee]">{rows.map((repo) => <li key={repo.id} className="flex items-start gap-3 py-4"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#e8f4ed] text-[#13795b]"><Code2 size={18}/></div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{repo.name}<span className="ml-2 rounded-full bg-[#f1f4f2] px-2 py-0.5 text-[10px] font-medium text-[#718078]">{repo.visibility}</span></p><p className="mt-1 text-xs text-[#849188]">{repo.description || 'No description'} · Created {new Date(repo.created_at).toLocaleDateString()}</p></div><button onClick={() => void remove(repo)} aria-label={`Delete ${repo.name}`} className="rounded-lg p-2 text-[#89948d] hover:bg-red-50 hover:text-red-700"><Trash2 size={15}/></button></li>)}</ul>}<div className="mt-4 border-t border-[#edf1ee] pt-4"><a href="/editor" className="inline-flex items-center gap-2 text-xs font-semibold text-[#13795b]">Open local code editor <ExternalLink size={13}/></a></div></section></div>}
  </div></main>;
}
