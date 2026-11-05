import { createClient } from '@/app/lib/supabase/server';
import { cleanText } from '@/app/lib/pipeline';
import { MEDIA_SELECT, RUN_SELECT, type MediaRun, type RunRow } from '@/app/lib/types';
import { RunsList } from '../../RunsList';
import { MediaGrid, type MediaItem } from './MediaGrid';
import { RunsTabs } from './RunsTabs';

const IS_URL = /^https?:\/\/\S+$/;
const IMAGE_EXT = /\.(png|jpe?g|webp|gif|avif)(\?|$)/i;

// Streams in behind a Suspense skeleton on the chain page.
export async function RunHistory({ chainId }: { chainId: number }) {
    const supabase = await createClient();
    const [runsRes, mediaRes] = await Promise.all([
        supabase.from('generation_requests').select(RUN_SELECT).eq('chain_id', chainId)
            .order('started_at', { ascending: false }).limit(20).overrideTypes<RunRow[], { merge: false }>(),
        supabase.from('generation_requests').select(MEDIA_SELECT).eq('chain_id', chainId)
            .order('started_at', { ascending: false }).limit(100).overrideTypes<MediaRun[], { merge: false }>(),
    ]);

    const items: MediaItem[] = [];
    for (const run of mediaRes.data ?? []) {
        const responses = [...run.llm_responses].sort((a, b) => a.created_at.localeCompare(b.created_at));
        const isImage = (r: MediaRun['llm_responses'][number]) => {
            const text = r.response_text?.trim() ?? '';
            if (!IS_URL.test(text)) return false;
            return r.prompt_chain_steps ? r.prompt_chain_steps.output_key === 'image_url' : IMAGE_EXT.test(text);
        };
        const outputs = responses
            .filter((r) => r.response_text && !isImage(r))
            .map((r) => ({ name: r.prompt_chain_steps?.name ?? 'Step (deleted)', text: cleanText(r.response_text!) }));
        const urls = new Set(responses.filter(isImage).map((r) => r.response_text!.trim()));
        if (run.generations?.image_url) urls.add(run.generations.image_url);
        for (const url of urls) {
            items.push({ key: `${run.id}-${url}`, url, runId: run.id, startedAt: run.started_at, generationId: run.generation_id, outputs });
        }
    }

    return (
        <RunsTabs
            runs={<>
                {runsRes.error && <p className="error">Couldn&apos;t load runs: {runsRes.error.message}</p>}
                <RunsList runs={runsRes.data ?? []} />
            </>}
            media={<MediaGrid items={items} />}
        />
    );
}

export function RunHistorySkeleton() {
    return (
        <section className="stack" aria-label="Loading run history" aria-busy="true">
            <div className="skeleton" style={{ height: 32, width: 220, borderRadius: 999 }} />
            {[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 56 }} />)}
        </section>
    );
}
