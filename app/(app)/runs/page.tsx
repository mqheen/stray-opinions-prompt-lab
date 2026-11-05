import { createClient } from '@/app/lib/supabase/server';
import { RUN_SELECT, type RunRow } from '@/app/lib/types';
import { RunsList } from '../RunsList';

export default async function RunsPage({ searchParams }: PageProps<'/runs'>) {
    const sp = await searchParams;
    const chain = typeof sp.chain === 'string' && /^\d+$/.test(sp.chain) ? Number(sp.chain) : null;
    const status = typeof sp.status === 'string' && ['running', 'succeeded', 'failed'].includes(sp.status) ? sp.status : '';

    const supabase = await createClient();
    let query = supabase.from('generation_requests').select(RUN_SELECT).order('started_at', { ascending: false }).limit(100);
    if (chain !== null) query = query.eq('chain_id', chain);
    if (status) query = query.eq('status', status);

    const [{ data, error }, { data: chains }] = await Promise.all([
        query.overrideTypes<RunRow[], { merge: false }>(),
        supabase.from('prompt_chains').select('id, name').order('name'),
    ]);

    return (
        <>
            <h1>Runs</h1>
            <form className="filters" action="/runs" method="get">
                <select name="chain" defaultValue={chain ?? ''} aria-label="Filter by chain">
                    <option value="">All chains</option>
                    {(chains ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <select name="status" defaultValue={status} aria-label="Filter by status">
                    <option value="">Any status</option>
                    <option value="running">Running</option>
                    <option value="succeeded">Succeeded</option>
                    <option value="failed">Failed</option>
                </select>
                <button className="btn" type="submit">Filter</button>
            </form>
            {error && <p className="error">Couldn&apos;t load runs: {error.message}</p>}
            <RunsList runs={data ?? []} showChain />
            <p className="muted small">Showing the latest 100 runs.</p>
        </>
    );
}
