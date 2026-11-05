import { Suspense } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient } from '@/app/lib/supabase/server';
import { fmtDateTime, isProtectedSlug, needsImage } from '@/app/lib/format';
import type { Chain, Model, Step } from '@/app/lib/types';
import { ChainForm } from '../ChainForm';
import { DeleteChainButton } from '../../DeleteChainButton';
import { DuplicateChainButton } from '../../DuplicateChainButton';
import { RunInputsProvider } from '../../RunInputs';
import { RunHistory, RunHistorySkeleton } from './RunHistory';
import { StepList } from './StepList';
import { RunPanel } from './RunPanel';

export default async function ChainPage({ params }: PageProps<'/chains/[id]'>) {
    const { id } = await params;
    if (!/^\d+$/.test(id)) notFound();
    const chainId = Number(id);

    const supabase = await createClient();
    const [chainRes, stepsRes, modelsRes, termsRes, totalRes, okRes, failRes, lastRes] = await Promise.all([
        supabase.from('prompt_chains').select('id, slug, name, description, is_active').eq('id', chainId).maybeSingle<Chain>(),
        supabase.from('prompt_chain_steps')
            .select('*, llm_models(display_name, model_id, supports_temperature, kind)')
            .eq('chain_id', chainId).order('step_order').overrideTypes<Step[], { merge: false }>(),
        supabase.from('llm_models')
            .select('id, model_id, display_name, kind, supports_temperature, is_active, llm_providers(id, name, is_active)')
            .order('display_name').overrideTypes<Model[], { merge: false }>(),
        supabase.from('terms').select('category'),
        supabase.from('generation_requests').select('id', { count: 'exact', head: true }).eq('chain_id', chainId),
        supabase.from('generation_requests').select('id', { count: 'exact', head: true }).eq('chain_id', chainId).eq('status', 'succeeded'),
        supabase.from('generation_requests').select('id', { count: 'exact', head: true }).eq('chain_id', chainId).eq('status', 'failed'),
        supabase.from('generation_requests').select('started_at').eq('chain_id', chainId).order('started_at', { ascending: false }).limit(1).maybeSingle(),
    ]);

    const chain = chainRes.data;
    if (!chain) notFound();
    const steps = stepsRes.data ?? [];
    const categories = [...new Set((termsRes.data ?? []).map((t) => t.category))].sort();
    // A vision model attaches the photo even if the template never mentions {{image_url}}.
    const usesImage = steps.some((s) => s.is_active && needsImage(s));

    const ok = okRes.count ?? 0;
    const finished = ok + (failRes.count ?? 0);
    const stats = [
        { label: 'Steps', value: String(steps.length) },
        { label: 'Runs', value: String(totalRes.count ?? 0) },
        { label: 'Success rate', value: finished ? `${Math.round((ok / finished) * 100)}%` : '—' },
        { label: 'Last run', value: fmtDateTime(lastRes.data?.started_at) },
    ];

    return (
        <>
            <div className="page-head">
                <div>
                    <p className="small"><Link href="/">← All chains</Link></p>
                    <h1 className="display">{chain.name}</h1>
                    <p className="slug">{chain.slug}</p>
                </div>
                <span className="row">
                    <DuplicateChainButton id={chain.id} />
                    <DeleteChainButton id={chain.id} name={chain.name} redirectTo="/" locked={isProtectedSlug(chain.slug)} />
                </span>
            </div>

            <div className="stats" aria-label="Chain stats">
                {stats.map((st) => <div key={st.label} className="stat"><b>{st.value}</b><span>{st.label}</span></div>)}
            </div>

            {isProtectedSlug(chain.slug) && (
                <p className="banner" role="note">
                    <b>Live in production.</b> The apps read this chain, so edits here change what real users get. It can&apos;t be deleted from this tool.
                </p>
            )}

            <details className="card">
                <summary>Chain settings</summary>
                <div style={{ marginTop: '0.75rem' }}><ChainForm chain={chain} /></div>
            </details>

            <RunInputsProvider>
            <div className="split">
                <StepList chainId={chain.id} steps={steps} models={modelsRes.data ?? []} categories={categories} />
                <div className="stack">
                    <RunPanel chainId={chain.id} usesImage={usesImage} />
                    <Suspense fallback={<RunHistorySkeleton />}>
                        <RunHistory chainId={chain.id} />
                    </Suspense>
                </div>
            </div>
            </RunInputsProvider>
        </>
    );
}
