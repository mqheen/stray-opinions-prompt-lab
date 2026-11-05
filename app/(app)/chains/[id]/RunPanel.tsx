'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/app/lib/supabase/client';
import { NEIGHBORHOODS } from '@/app/lib/nyc';

type StepState = { name: string; status: 'pending' | 'running' | 'done' | 'failed'; text?: string | null; latencyMs?: number; error?: string | null };
type Event =
    | { type: 'start'; requestId: number; steps: string[] }
    | { type: 'begin'; index: number; name: string }
    | { type: 'log'; index: number; text: string | null; latencyMs: number; error: string | null }
    | { type: 'done'; outputs: Record<string, string>; generationId: number | null; note: string | null }
    | { type: 'error'; error: string; detail: string | null };

const isUrl = (s: string | null | undefined) => !!s && /^https?:\/\/\S+$/.test(s.trim());

export function RunPanel({ chainId, usesImage }: { chainId: number; usesImage: boolean }) {
    const router = useRouter();
    const [neighborhood, setNeighborhood] = useState<string>(NEIGHBORHOODS[0]);
    const [vibe, setVibe] = useState('');
    const [imageUrl, setImageUrl] = useState('');
    const [saveDraft, setSaveDraft] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [running, setRunning] = useState(false);
    const [steps, setSteps] = useState<StepState[]>([]);
    const [outcome, setOutcome] = useState<{ ok: boolean; message: string; generationId?: number | null } | null>(null);

    async function upload(file: File) {
        setUploading(true);
        setOutcome(null);
        const supabase = createClient();
        const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const path = `chains/${crypto.randomUUID()}-${safe}`;
        const { error } = await supabase.storage.from('spots').upload(path, file, { contentType: file.type });
        setUploading(false);
        if (error) return setOutcome({ ok: false, message: `Upload failed: ${error.message}` });
        setImageUrl(supabase.storage.from('spots').getPublicUrl(path).data.publicUrl);
    }

    function apply(ev: Event) {
        if (ev.type === 'start') setSteps(ev.steps.map((name) => ({ name, status: 'pending' })));
        else if (ev.type === 'begin') setSteps((s) => s.map((x, i) => (i === ev.index ? { ...x, status: 'running' } : x)));
        else if (ev.type === 'log') {
            setSteps((s) => s.map((x, i) => i === ev.index
                ? { ...x, status: ev.error ? 'failed' : 'done', text: ev.text, latencyMs: ev.latencyMs, error: ev.error }
                : x));
        } else if (ev.type === 'done') {
            setOutcome({ ok: true, message: ev.note ?? 'Run succeeded.', generationId: ev.generationId });
        } else if (ev.type === 'error') {
            setOutcome({ ok: false, message: ev.detail ? `${ev.error} ${ev.detail.slice(0, 300)}` : ev.error });
        }
    }

    async function run() {
        setRunning(true);
        setOutcome(null);
        setSteps([]);
        try {
            const res = await fetch(`/api/chains/${chainId}/run`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ neighborhood, vibe, imageUrl: usesImage ? imageUrl : '', saveDraft }),
            });
            if (!res.ok || !res.body) {
                const body = (await res.json().catch(() => ({}))) as { error?: string };
                setOutcome({ ok: false, message: body.error ?? `Request failed (${res.status}).` });
                return;
            }
            const reader = res.body.getReader();
            const decoder = new TextDecoder();
            let buffer = '';
            for (;;) {
                const { value, done } = await reader.read();
                if (done) break;
                buffer += decoder.decode(value, { stream: true });
                const lines = buffer.split('\n');
                buffer = lines.pop() ?? '';
                for (const line of lines) if (line.trim()) apply(JSON.parse(line) as Event);
            }
        } catch (e) {
            setOutcome({ ok: false, message: e instanceof Error ? e.message : 'Connection lost.' });
        } finally {
            setRunning(false);
            router.refresh(); // updates "Recent runs"
        }
    }

    return (
        <section className="card stack" aria-labelledby="run-h">
            <h2 id="run-h">Run this chain</h2>
            <label className="field">Neighborhood
                <select value={neighborhood} onChange={(e) => setNeighborhood(e.target.value)}>
                    {NEIGHBORHOODS.map((n) => <option key={n}>{n}</option>)}
                </select>
            </label>
            <label className="field">Vibe
                <input type="text" value={vibe} onChange={(e) => setVibe(e.target.value)} placeholder="e.g. sleepy, judgmental" />
            </label>
            {usesImage && (
                <div className="stack">
                    <label className="field">Image URL
                        <input type="url" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://…" />
                    </label>
                    <label className="field">…or upload a photo
                        <input type="file" accept="image/*" disabled={uploading}
                            onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); }} />
                        {uploading && <span className="hint">Uploading…</span>}
                    </label>
                </div>
            )}
            <label className="check">
                <input type="checkbox" checked={saveDraft} onChange={(e) => setSaveDraft(e.target.checked)} /> Save result as a draft cat
            </label>
            <div className="row">
                <button className="btn btn-primary" type="button" onClick={run} disabled={running || uploading}>
                    {running ? 'Running…' : 'Run'}
                </button>
            </div>

            {steps.length > 0 && (
                <ol className="stack" style={{ listStyle: 'none', padding: 0, margin: 0 }} aria-live="polite">
                    {steps.map((s, i) => (
                        <li key={i} className={`run-step ${s.status}`}>
                            <p><b>{i + 1}. {s.name}</b>{' '}
                                <span className="badge">{s.status === 'running' ? 'running…' : s.status}</span>{' '}
                                {s.latencyMs !== undefined && <span className="muted small">{(s.latencyMs / 1000).toFixed(1)} s</span>}
                            </p>
                            {isUrl(s.text) ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img className="run-img" src={s.text!.trim()} alt={`Output of ${s.name}`} />
                            ) : s.text ? <pre className="pre mono">{s.text}</pre> : null}
                            {s.error && <p className="error small">{s.error}</p>}
                        </li>
                    ))}
                </ol>
            )}
            {outcome && (
                <p className={outcome.ok ? '' : 'error'} role={outcome.ok ? 'status' : 'alert'}>
                    {outcome.message}
                    {outcome.generationId ? ` Saved as draft cat #${outcome.generationId}.` : ''}
                </p>
            )}
        </section>
    );
}
