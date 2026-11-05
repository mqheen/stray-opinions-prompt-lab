import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient } from '@/app/lib/supabase/server';
import { IMAGE_PLACEHOLDER } from '@/app/lib/format';
import { RUN_SELECT, type Chain, type Model, type RunRow, type Step } from '@/app/lib/types';
import { ChainForm } from '../ChainForm';
import { DeleteChainButton } from '../../DeleteChainButton';
import { RunsList } from '../../RunsList';
import { StepList } from './StepList';
import { RunPanel } from './RunPanel';

export default async function ChainPage({ params }: PageProps<'/chains/[id]'>) {
    const { id } = await params;
    if (!/^\d+$/.test(id)) notFound();
    const chainId = Number(id);

    const supabase = await createClient();
    const [chainRes, stepsRes, modelsRes, termsRes, runsRes] = await Promise.all([
        supabase.from('prompt_chains').select('id, slug, name, description, is_active').eq('id', chainId).maybeSingle<Chain>(),
        supabase.from('prompt_chain_steps')
            .select('*, llm_models(display_name, model_id, supports_temperature, kind)')
            .eq('chain_id', chainId).order('step_order').overrideTypes<Step[], { merge: false }>(),
        supabase.from('llm_models')
            .select('id, model_id, display_name, kind, supports_temperature, is_active, llm_providers(id, name, is_active)')
            .order('display_name').overrideTypes<Model[], { merge: false }>(),
        supabase.from('terms').select('category'),
        supabase.from('generation_requests').select(RUN_SELECT).eq('chain_id', chainId)
            .order('started_at', { ascending: false }).limit(20).overrideTypes<RunRow[], { merge: false }>(),
    ]);

    const chain = chainRes.data;
    if (!chain) notFound();
    const steps = stepsRes.data ?? [];
    const categories = [...new Set((termsRes.data ?? []).map((t) => t.category))].sort();
    // A vision model attaches the photo even if the template never mentions {{image_url}}.
    const usesImage = steps.some((s) => s.is_active && (IMAGE_PLACEHOLDER.test(s.prompt_template) || s.llm_models?.kind === 'vision'));

    return (
        <>
            <div className="page-head">
                <div>
                    <p className="small"><Link href="/">← All chains</Link></p>
                    <h1>{chain.name}</h1>
                </div>
                <DeleteChainButton id={chain.id} name={chain.name} redirectTo="/" />
            </div>

            <details className="card">
                <summary>Chain settings</summary>
                <div style={{ marginTop: '0.75rem' }}><ChainForm chain={chain} /></div>
            </details>

            <div className="split">
                <StepList chainId={chain.id} steps={steps} models={modelsRes.data ?? []} categories={categories} />
                <div className="stack">
                    <RunPanel chainId={chain.id} usesImage={usesImage} />
                    <section className="stack" aria-labelledby="recent-h">
                        <h2 id="recent-h">Recent runs</h2>
                        <RunsList runs={runsRes.data ?? []} />
                    </section>
                </div>
            </div>
        </>
    );
}
