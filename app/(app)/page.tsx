import Link from 'next/link';
import { createClient } from '@/app/lib/supabase/server';
import { fmtDateTime, isProtectedSlug } from '@/app/lib/format';
import { DeleteChainButton } from './DeleteChainButton';
import { DuplicateChainButton } from './DuplicateChainButton';
import { TemplateButton } from './TemplateButton';

type Row = {
    id: number; slug: string; name: string; is_active: boolean;
    prompt_chain_steps: { count: number }[];
    generation_requests: { count: number }[];
};

export default async function ChainsPage({ searchParams }: PageProps<'/'>) {
    const sp = await searchParams;
    const q = typeof sp.q === 'string' ? sp.q.trim() : '';
    const active = sp.active === 'active' || sp.active === 'inactive' ? sp.active : 'all';

    const supabase = await createClient();
    let query = supabase
        .from('prompt_chains')
        .select('id, slug, name, is_active, prompt_chain_steps(count), generation_requests(count)')
        .order('name');
    if (q) query = query.ilike('name', `%${q.replace(/[%,]/g, ' ')}%`);
    if (active !== 'all') query = query.eq('is_active', active === 'active');
    const { data, error } = await query.overrideTypes<Row[], { merge: false }>();
    const chains = data ?? [];

    const lastRuns = await Promise.all(
        chains.map((c) =>
            supabase.from('generation_requests').select('started_at').eq('chain_id', c.id)
                .order('started_at', { ascending: false }).limit(1).maybeSingle()
        )
    );

    return (
        <>
            <div className="page-head">
                <h1>Prompt chains</h1>
                <span className="row">
                    <TemplateButton />
                    <Link href="/chains/new" className="btn btn-primary">New chain</Link>
                </span>
            </div>

            <form className="filters" action="/" method="get" role="search">
                <input type="search" name="q" defaultValue={q} placeholder="Search by name" aria-label="Search by name" />
                <select name="active" defaultValue={active} aria-label="Filter by active">
                    <option value="all">All</option>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                </select>
                <button className="btn" type="submit">Filter</button>
                {(q || active !== 'all') && <Link href="/" className="small">Clear</Link>}
            </form>

            {error && <p className="error">Couldn&apos;t load chains: {error.message}</p>}

            {!chains.length && !error && !q && active === 'all' ? (
                <div className="card empty">
                    <h2>No chains yet</h2>
                    <p className="muted">A chain is an ordered list of prompt steps. Start from the photo-captions example, or build your own.</p>
                    <span className="row">
                        <TemplateButton primary />
                        <Link href="/chains/new" className="btn">New chain</Link>
                    </span>
                </div>
            ) : (
            <div className="chain-grid">
                {chains.map((c, i) => {
                    const stepCount = c.prompt_chain_steps[0]?.count ?? 0;
                    return (
                        <article key={c.id} className="card chain-card">
                            <div className="row">
                                <h2><Link href={`/chains/${c.id}`}>{c.name}</Link></h2>
                                {isProtectedSlug(c.slug) && <span className="badge badge-warn">Live</span>}
                                <span className="spacer" />
                                <span className={`badge ${c.is_active ? 'badge-ok' : 'badge-off'}`}>{c.is_active ? 'Active' : 'Inactive'}</span>
                            </div>
                            <p className="slug">{c.slug}</p>
                            <div className="dots" role="img" aria-label={`${stepCount} steps`}>
                                {Array.from({ length: Math.min(stepCount, 12) }, (_, n) => <span key={n} className="dot">{n + 1}</span>)}
                                {stepCount > 12 && <span className="muted small">+{stepCount - 12}</span>}
                                {stepCount === 0 && <span className="muted small">No steps</span>}
                            </div>
                            <p className="muted small">
                                {c.generation_requests[0]?.count ?? 0} runs · last run {fmtDateTime(lastRuns[i].data?.started_at)}
                            </p>
                            <span className="row">
                                <DuplicateChainButton id={c.id} />
                                <DeleteChainButton id={c.id} name={c.name} locked={isProtectedSlug(c.slug)} />
                            </span>
                        </article>
                    );
                })}
                {!chains.length && <p className="card muted">No chains match.</p>}
            </div>
            )}
        </>
    );
}
