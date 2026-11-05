import { requireAdmin } from '@/app/lib/auth';
import { imageProblem, loadOneStep } from '@/app/lib/chain-run';
import { cleanText, makeResponseLogger, parseBio, runSteps, type StepLog } from '@/app/lib/pipeline';

export const maxDuration = 120;

type Body = { neighborhood?: string; vibe?: string; imageUrl?: string };

// Runs a single step. Earlier steps' outputs come from this chain's most recent
// successful run (blank if there is none), and the test is logged as a request
// with inputs.note = "step_test".
export async function POST(request: Request, ctx: RouteContext<'/api/chains/[id]/steps/[stepId]/test'>) {
    const admin = await requireAdmin();
    if (!admin) return Response.json({ error: 'Not authorized.' }, { status: 403 });

    const params = await ctx.params;
    const chainId = Number(params.id);
    const stepId = Number(params.stepId);
    if (!Number.isInteger(chainId) || !Number.isInteger(stepId)) return Response.json({ error: 'Bad id.' }, { status: 400 });

    const body = (await request.json().catch(() => ({}))) as Body;
    const neighborhood = body.neighborhood?.trim() || null;
    const vibe = body.vibe?.trim() || null;
    const imageUrl = body.imageUrl?.trim() || null;
    const { supabase, user } = admin;

    const loaded = await loadOneStep(supabase, chainId, stepId);
    if ('error' in loaded) return Response.json({ error: loaded.error }, { status: 422 });
    const { step } = loaded;

    // Seed {{prev.*}} from the latest successful run, using only steps before this one.
    const seed: Record<string, string> = {};
    const { data: lastRun } = await supabase
        .from('generation_requests')
        .select('id, llm_responses(step_id, response_text, error, created_at, prompt_chain_steps(step_order, output_key, is_active))')
        .eq('chain_id', chainId).eq('status', 'succeeded')
        .order('started_at', { ascending: false }).limit(1).maybeSingle();
    type Resp = { step_id: number | null; response_text: string | null; error: string | null; created_at: string;
        prompt_chain_steps: { step_order: number; output_key: string; is_active: boolean } | null };
    const responses = ((lastRun?.llm_responses ?? []) as unknown as Resp[]).sort((a, b) => a.created_at.localeCompare(b.created_at));
    for (const r of responses) {
        const earlier = r.prompt_chain_steps;
        if (!earlier || earlier.step_order >= step.step_order || r.error || !r.response_text) continue;
        if (earlier.output_key === 'bio') {
            const bio = parseBio(r.response_text);
            if (bio) { seed.name = bio.name; seed.bio = bio.bio; }
        } else {
            seed[earlier.output_key] = earlier.output_key === 'image_url' ? r.response_text : cleanText(r.response_text);
        }
    }

    const problem = imageProblem([step], imageUrl ?? seed.image_url ?? null);
    if (problem) return Response.json({ error: problem }, { status: 422 });

    const kind = imageUrl ? 'spotted' : 'generated';
    const started = Date.now();
    const { data: req, error: reqError } = await supabase.from('generation_requests').insert({
        user_id: user.id, chain_id: chainId, kind, status: 'running',
        inputs: { neighborhood, vibe, image_url: imageUrl, note: 'step_test', step_id: stepId },
    }).select('id').single();
    if (reqError || !req) return Response.json({ error: reqError?.message ?? 'Could not log the test.' }, { status: 500 });

    const logToDb = makeResponseLogger(supabase, req.id);
    let last: { text: string | null; latencyMs: number; error: string | null; promptTokens: number | null; completionTokens: number | null } | null = null;
    const log = async (entry: StepLog) => {
        await logToDb(entry);
        last = {
            text: entry.text ?? null, latencyMs: entry.call.latencyMs,
            error: entry.call.ok ? null : entry.call.detail.slice(0, 1000),
            promptTokens: entry.usage?.prompt_tokens ?? null, completionTokens: entry.usage?.completion_tokens ?? null,
        };
    };

    let failure: string | null = null;
    try {
        const result = await runSteps(supabase, [step], { neighborhood, vibe, location: null, inputImageUrl: imageUrl, extra: '' }, { seed, log });
        if (!result.ok) failure = [result.error, result.detail ?? result.raw].filter(Boolean).join(' — ');
    } catch (e) {
        failure = e instanceof Error ? e.message : 'Unexpected error';
    }

    await supabase.from('generation_requests').update({
        status: failure ? 'failed' : 'succeeded', error: failure?.slice(0, 4000) ?? null,
        finished_at: new Date().toISOString(), duration_ms: Date.now() - started,
    }).eq('id', req.id);

    const blanks = [...new Set([...(step.prompt_template + (step.system_prompt ?? '')).matchAll(/\{\{\s*prev\.([\w.]+)\s*\}\}/g)]
        .map((m) => m[1]))].filter((k) => !(k in seed));
    return Response.json({ ok: !failure, error: failure, result: last, seeded: Object.keys(seed), blanks, requestId: req.id });
}
