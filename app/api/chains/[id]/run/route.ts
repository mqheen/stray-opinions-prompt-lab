import { requireAdmin } from '@/app/lib/auth';
import { imageProblem, loadChainSteps } from '@/app/lib/chain-run';
import { TEXT_LIMITS } from '@/app/lib/nyc';
import { fitText, makeResponseLogger, runSteps, type StepLog } from '@/app/lib/pipeline';

export const maxDuration = 300;

type Body = { neighborhood?: string; vibe?: string; imageUrl?: string; saveDraft?: boolean };

// Streams newline-delimited JSON events:
//   start {requestId, steps[]} · begin {index, name} · log {index, text, latencyMs, promptTokens, completionTokens, error}
//   done {outputs, generationId, note} · error {error, detail}
export async function POST(request: Request, ctx: RouteContext<'/api/chains/[id]/run'>) {
    const admin = await requireAdmin();
    if (!admin) return Response.json({ error: 'Not authorized.' }, { status: 403 });

    const chainId = Number((await ctx.params).id);
    if (!Number.isInteger(chainId)) return Response.json({ error: 'Bad chain id.' }, { status: 400 });

    const body = (await request.json().catch(() => ({}))) as Body;
    const neighborhood = body.neighborhood?.trim() || null;
    const vibe = body.vibe?.trim() || null;
    const imageUrl = body.imageUrl?.trim() || null;

    const { supabase, user } = admin;
    const loaded = await loadChainSteps(supabase, chainId);
    if ('error' in loaded) return Response.json({ error: loaded.error }, { status: 422 });
    const { steps } = loaded;
    const missingImage = imageProblem(steps, imageUrl);
    if (missingImage) return Response.json({ error: missingImage }, { status: 422 });

    const kind = imageUrl ? 'spotted' : 'generated';
    const started = Date.now();
    const { data: req, error: reqError } = await supabase
        .from('generation_requests')
        .insert({
            user_id: user.id,
            chain_id: chainId,
            kind,
            inputs: { neighborhood, vibe, image_url: imageUrl },
            status: 'running',
        })
        .select('id')
        .single();
    if (reqError || !req) return Response.json({ error: reqError?.message ?? 'Could not log the run.' }, { status: 500 });

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
        async start(controller) {
            // If the browser disconnects, keep running so the request still gets finished and logged.
            const send = (event: object) => {
                try {
                    controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'));
                } catch { /* client went away */ }
            };
            const finish = async (fields: Record<string, unknown>) => {
                await supabase.from('generation_requests').update({
                    ...fields,
                    finished_at: new Date().toISOString(),
                    duration_ms: Date.now() - started,
                }).eq('id', req.id);
            };

            send({ type: 'start', requestId: req.id, steps: steps.map((s) => s.name) });

            let index = -1;
            const logToDb = makeResponseLogger(supabase, req.id);
            const log = async (entry: StepLog) => {
                await logToDb(entry);
                send({
                    type: 'log', index,
                    text: entry.text ?? null,
                    latencyMs: entry.call.latencyMs,
                    promptTokens: entry.usage?.prompt_tokens ?? null,
                    completionTokens: entry.usage?.completion_tokens ?? null,
                    error: entry.call.ok ? null : entry.call.detail.slice(0, 1000),
                });
            };

            try {
                const result = await runSteps(
                    supabase, steps,
                    { neighborhood, vibe, location: null, inputImageUrl: imageUrl, extra: '' },
                    { begin: (name) => { index += 1; send({ type: 'begin', index, name }); }, log }
                );

                if (!result.ok) {
                    const detail = result.detail ?? result.raw ?? null;
                    await finish({ status: 'failed', error: [result.error, detail].filter(Boolean).join(' — ').slice(0, 4000) });
                    send({ type: 'error', error: result.error, detail });
                    return;
                }

                let generationId: number | null = null;
                let note: string | null = null;
                if (body.saveDraft) {
                    const o = result.outputs;
                    const image = o.image_url || imageUrl;
                    if (!image || !o.name || !o.bio) {
                        note = "Draft not saved: a cat needs an image, a name and a bio, and this chain didn't produce all three (output keys image_url, name/bio).";
                    } else {
                        const { data, error } = await supabase.from('generations').insert({
                            user_id: user.id,
                            image_url: image,
                            kind,
                            neighborhood,
                            prompt: result.textPrompts.join('\n\n'),
                            image_prompt: result.imagePrompt,
                            model: result.textModel ?? 'unknown',
                            cat_name: o.name.slice(0, TEXT_LIMITS.cat_name),
                            bio: fitText(o.bio, TEXT_LIMITS.bio),
                            tip: o.tip ? fitText(o.tip, TEXT_LIMITS.tip) : null,
                            is_published: false,
                        }).select('id').single();
                        if (error) note = `Draft not saved: ${error.message}`;
                        else generationId = data.id;
                    }
                }

                await finish({ status: 'succeeded', generation_id: generationId });
                send({ type: 'done', outputs: result.outputs, generationId, note });
            } catch (e) {
                const message = e instanceof Error ? e.message : 'Unexpected error';
                await finish({ status: 'failed', error: message });
                send({ type: 'error', error: message, detail: null });
            } finally {
                try { controller.close(); } catch { /* already closed */ }
            }
        },
    });

    return new Response(stream, {
        headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' },
    });
}
