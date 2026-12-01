'use client';

import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, FileUp, Plus, ShieldAlert, Upload } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { LanguageToggle } from '@/components/language';

type AppRow = { id: string; slug: string; name: string; description: string; status: string; created_at: string };
type ReleaseRow = { id: string; app_id: string; version_name: string; version_code: number; artifact_kind: string; status: string; scan_status: string; signature_status: string; sha256: string; created_at: string };
const MAX_BYTES = 100 * 1024 * 1024;
const validPackage = (value: string) => /^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$/.test(value);
const validSlug = (value: string) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);

export default function PublisherPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [apps, setApps] = useState<AppRow[]>([]);
  const [selectedApp, setSelectedApp] = useState('');
  const [releases, setReleases] = useState<ReleaseRow[]>([]);
  const [name, setName] = useState(''); const [slug, setSlug] = useState(''); const [description, setDescription] = useState('');
  const [developer, setDeveloper] = useState(''); const [support, setSupport] = useState(''); const [privacy, setPrivacy] = useState('');
  const [version, setVersion] = useState('1.0.0'); const [versionCode, setVersionCode] = useState('1'); const [packageId, setPackageId] = useState('app.example.product'); const [notes, setNotes] = useState(''); const [kind, setKind] = useState<'apk'|'aab'>('apk'); const [file, setFile] = useState<File|null>(null);
  const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');

  const reload = async (id?: string) => {
    if (!supabase) { setMessage('Supabase is not configured.'); return; }
    const { data: session } = await supabase.auth.getSession(); const current = session.session?.user;
    setUserId(current?.id ?? null); if (!current) return;
    const { data, error } = await supabase.from('published_apps').select('id,slug,name,description,status,created_at').eq('owner_id', current.id).order('created_at', { ascending: false });
    if (error) { setMessage(`Could not load publishing data: ${error.message}. Apply migration 0003 after review.`); return; }
    setApps(data ?? []);
    const active = id || selectedApp || data?.[0]?.id || ''; setSelectedApp(active);
    if (active) { const result = await supabase.from('app_releases').select('id,app_id,version_name,version_code,artifact_kind,status,scan_status,signature_status,sha256,created_at').eq('app_id', active).order('version_code', { ascending: false }); if (result.error) setMessage(result.error.message); else setReleases(result.data ?? []); }
  };
  useEffect(() => { void reload(); if (!supabase) return; const { data } = supabase.auth.onAuthStateChange(() => { void reload(); }); return () => data.subscription.unsubscribe(); }, []);

  const createApp = async (event: React.FormEvent) => {
    event.preventDefault(); if (!supabase || !userId) return setMessage('Sign in and configure Supabase first.');
    if (!validSlug(slug)) return setMessage('Use a lowercase URL slug with letters, numbers and single hyphens.');
    setBusy(true); setMessage('');
    const { data, error } = await supabase.from('published_apps').insert({ owner_id: userId, slug, name: name.trim(), description: description.trim(), developer_name: developer.trim() || null, support_email: support.trim() || null, privacy_url: privacy.trim() || null, status: 'draft' }).select('id,slug,name,description,status,created_at').single();
    setBusy(false); if (error) return setMessage(`App listing was not saved: ${error.message}`);
    setApps((items) => [data, ...items]); setSelectedApp(data.id); setMessage('Draft listing created. Add a release, then submit it for review.');
  };

  const uploadRelease = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!supabase || !userId || !selectedApp || !file) return setMessage('Sign in, select an app and choose a package file.');
    const ext = kind === 'apk' ? '.apk' : '.aab';
    if (!file.name.toLowerCase().endsWith(ext) || file.size < 1 || file.size > MAX_BYTES) return setMessage(`Select a non-empty ${ext.toUpperCase()} up to 100 MiB.`);
    if (!validPackage(packageId)) return setMessage('Enter a valid Android package ID, such as org.example.app.');
    const code = Number(versionCode); if (!Number.isSafeInteger(code) || code <= 0) return setMessage('Version code must be a positive integer.');
    setBusy(true); setMessage('Calculating SHA-256 and uploading privately…');
    try {
      const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
      const sha = Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, '0')).join('');
      const path = `${userId}/${selectedApp}/${crypto.randomUUID()}${ext}`;
      const uploaded = await supabase.storage.from('app-artifacts').upload(path, file, { contentType: 'application/octet-stream', upsert: false });
      if (uploaded.error) throw new Error(uploaded.error.message);
      const { error } = await supabase.from('app_releases').insert({ app_id: selectedApp, owner_id: userId, version_name: version.trim(), version_code: code, package_id: packageId.trim(), release_notes: notes.trim(), artifact_path: path, artifact_kind: kind, file_size: file.size, sha256: sha, signature_status: 'unverified', scan_status: 'not_scanned', status: 'draft' });
      if (error) { await supabase.storage.from('app-artifacts').remove([path]); throw new Error(error.message); }
      setFile(null); setMessage(`Private draft uploaded. SHA-256: ${sha}. Signature and malware status remain unverified; this file is not publicly downloadable.`); await reload(selectedApp);
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Upload failed.'); }
    finally { setBusy(false); }
  };

  const submitReview = async () => {
    if (!supabase || !selectedApp) return;
    setBusy(true); setMessage('');
    const { error } = await supabase.from('published_apps').update({ status: 'pending_review' }).eq('id', selectedApp).in('status', ['draft','unpublished']);
    if (error) setMessage(`Review request failed: ${error.message}`);
    else { setMessage('Submitted for review. It will remain private until an authorized reviewer approves verified APK releases.'); await reload(selectedApp); }
    setBusy(false);
  };

  const current = apps.find((app) => app.id === selectedApp);
  return <main className="min-h-screen bg-[#f7f9f7] px-4 py-6 text-[#15231d] sm:px-8 sm:py-10"><div className="mx-auto max-w-6xl"><header className="flex items-center justify-between"><a href="/" className="inline-flex items-center gap-2 text-sm text-[#66746b]"><ArrowLeft size={16}/>Workspace</a><LanguageToggle/></header><div className="mt-9"><p className="text-xs font-semibold uppercase tracking-widest text-[#13795b]">Publisher center</p><h1 className="mt-2 text-3xl font-bold">App distribution</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[#718078]">Manage app metadata and privately upload APK/AAB files. Direct downloads stay disabled until a trusted review process verifies the release.</p></div>
    {!userId && <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">{supabase ? 'Sign in through the workspace before publishing.' : 'Supabase is not configured. Add the public URL and anon key to enable publisher records.'}</div>}
    {message && <div role="status" className="mt-5 flex gap-2 rounded-xl border border-[#dce9df] bg-white p-4 text-sm text-[#526258]"><ShieldAlert size={17} className="shrink-0 text-[#13795b]"/>{message}</div>}
    {userId && <div className="mt-7 grid gap-6 lg:grid-cols-[.85fr_1.15fr]"><section className="space-y-5"><form onSubmit={createApp} className="rounded-2xl border border-[#e4ebe6] bg-white p-5 shadow-sm"><h2 className="font-semibold"><Plus size={16} className="mr-2 inline text-[#13795b]"/>New app listing</h2><label className="mt-4 block text-xs font-semibold">App name<input required maxLength={100} value={name} onChange={(e)=>setName(e.target.value)} className="mt-1.5 w-full rounded-lg border p-2.5 text-sm"/></label><label className="mt-3 block text-xs font-semibold">Public URL slug<input required minLength={3} maxLength={60} value={slug} onChange={(e)=>setSlug(e.target.value.toLowerCase())} placeholder="my-app" className="mt-1.5 w-full rounded-lg border p-2.5 text-sm"/></label><label className="mt-3 block text-xs font-semibold">Description<textarea maxLength={5000} value={description} onChange={(e)=>setDescription(e.target.value)} className="mt-1.5 min-h-20 w-full rounded-lg border p-2.5 text-sm"/></label><label className="mt-3 block text-xs font-semibold">Developer name<input maxLength={100} value={developer} onChange={(e)=>setDeveloper(e.target.value)} className="mt-1.5 w-full rounded-lg border p-2.5 text-sm"/></label><label className="mt-3 block text-xs font-semibold">Support email<input type="email" value={support} onChange={(e)=>setSupport(e.target.value)} className="mt-1.5 w-full rounded-lg border p-2.5 text-sm"/></label><label className="mt-3 block text-xs font-semibold">Privacy policy URL<input type="url" value={privacy} onChange={(e)=>setPrivacy(e.target.value)} className="mt-1.5 w-full rounded-lg border p-2.5 text-sm"/></label><button disabled={busy} className="mt-4 w-full rounded-lg bg-[#13795b] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">Create private draft</button></form>
      <section className="rounded-2xl border border-[#e4ebe6] bg-white p-5 shadow-sm"><h2 className="font-semibold">Your app listings</h2>{apps.length === 0 ? <p className="py-6 text-sm text-[#849188]">No app listings yet.</p> : <ul className="mt-3 divide-y">{apps.map((app)=><li key={app.id} className="flex items-center gap-3 py-3"><button onClick={()=>{setSelectedApp(app.id);void reload(app.id);}} className={`min-w-0 flex-1 text-left ${selectedApp===app.id?'font-semibold text-[#13795b]':''}`}><span className="block truncate text-sm">{app.name}</span><span className="text-xs text-[#849188]">/{app.slug} · {app.status}</span></button></li>)}</ul>}</section></section>
      <section className="space-y-5"><form onSubmit={uploadRelease} className="rounded-2xl border border-[#e4ebe6] bg-white p-5 shadow-sm"><h2 className="font-semibold"><FileUp size={17} className="mr-2 inline text-[#13795b]"/>Upload release</h2><label className="mt-4 block text-xs font-semibold">Selected app<select required value={selectedApp} onChange={(e)=>setSelectedApp(e.target.value)} className="mt-1.5 w-full rounded-lg border bg-white p-2.5 text-sm"><option value="">Select app</option>{apps.map((app)=><option key={app.id} value={app.id}>{app.name}</option>)}</select></label><div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold">Version name<input required maxLength={40} value={version} onChange={(e)=>setVersion(e.target.value)} className="mt-1.5 w-full rounded-lg border p-2.5 text-sm"/></label><label className="text-xs font-semibold">Version code<input required type="number" min="1" step="1" value={versionCode} onChange={(e)=>setVersionCode(e.target.value)} className="mt-1.5 w-full rounded-lg border p-2.5 text-sm"/></label></div><label className="mt-3 block text-xs font-semibold">Android package ID<input required value={packageId} onChange={(e)=>setPackageId(e.target.value)} placeholder="org.example.app" className="mt-1.5 w-full rounded-lg border p-2.5 text-sm"/></label><label className="mt-3 block text-xs font-semibold">Package type<select value={kind} onChange={(e)=>setKind(e.target.value as 'apk'|'aab')} className="mt-1.5 w-full rounded-lg border bg-white p-2.5 text-sm"><option value="apk">APK · direct install format</option><option value="aab">AAB · Play Console upload format, not directly installable</option></select></label><label className="mt-3 block text-xs font-semibold">Release notes<textarea maxLength={5000} value={notes} onChange={(e)=>setNotes(e.target.value)} className="mt-1.5 min-h-16 w-full rounded-lg border p-2.5 text-sm"/></label><label className="mt-3 block text-xs font-semibold">Select {kind.toUpperCase()} (max 100 MiB)<input required type="file" accept={kind==='apk'?'.apk,application/vnd.android.package-archive':'.aab,application/octet-stream'} onChange={(e)=>setFile(e.target.files?.[0]??null)} className="mt-1.5 block w-full text-xs"/></label><p className="mt-2 text-[11px] leading-5 text-[#849188]">File extension and size are checked in the browser. SHA-256 is calculated, but this does not verify package structure, signing, or malware status. Uploads are stored privately.</p><button disabled={busy||!selectedApp||!file} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#173d2d] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"><Upload size={15}/>{busy?'Working…':'Upload private draft'}</button></form>
      {current && <div className="rounded-2xl border border-[#e4ebe6] bg-white p-5 shadow-sm"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">{current.name}</h2><p className="mt-1 text-xs text-[#849188]">Status: {current.status}</p></div><button disabled={busy||!releases.length||!['draft','unpublished'].includes(current.status)} onClick={()=>void submitReview()} className="rounded-lg border border-[#dfe8e2] px-3 py-2 text-xs font-semibold disabled:opacity-40">Submit for review</button></div><div className="mt-4 divide-y">{releases.map((release)=><div key={release.id} className="py-3"><div className="flex flex-wrap items-center justify-between gap-2 text-sm"><span className="font-medium">{release.version_name} · {release.artifact_kind.toUpperCase()}</span><span className="text-xs text-[#849188]">{release.status}</span></div><p className="mt-1 text-xs text-[#718078]">SHA-256 {release.sha256}</p><p className="mt-1 text-[10px] text-amber-800">Signature: {release.signature_status} · Malware scan: {release.scan_status}</p></div>)}</div><p className="mt-3 flex gap-2 rounded-lg bg-[#f5f7f5] p-3 text-[11px] leading-5 text-[#718078]"><CheckCircle2 size={15} className="shrink-0 text-[#13795b]"/>Publishing and public downloads require a trusted server-side reviewer to mark the release verified and clean. This repo does not yet include malware scanning or signing verification.</p>{current.status==='published'&&<a href={`/apps/${current.slug}`} className="mt-4 inline-block text-sm font-semibold text-[#13795b]">View public download page</a>}</div>}</section></div>}
  </div></main>;
}
