'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/app/lib/supabase/server';
import { requireAdmin } from '@/app/lib/auth';
import { isProtectedSlug, slugify } from '@/app/lib/format';

export type ActionResult = { error?: string; id?: number };

const NOT_ADMIN = { error: 'Not authorized.' };

export async function signOut() {
    const supabase = await createClient();
    await supabase.auth.signOut();
    redirect('/login');
}

function dbError(message: string, code?: string) {
    return code === '23505' ? 'That value is already taken (slug or step order must be unique).' : message;
}

// ---- Chains ----

export async function saveChain(chainId: number | null, fd: FormData): Promise<ActionResult> {
    const admin = await requireAdmin();
    if (!admin) return NOT_ADMIN;

    const name = String(fd.get('name') ?? '').trim();
    const slug = slugify(String(fd.get('slug') ?? '')) || slugify(name);
    if (!name) return { error: 'Name is required.' };
    if (!slug) return { error: 'Slug is required.' };

    const values = {
        name,
        slug,
        description: String(fd.get('description') ?? '').trim() || null,
        is_active: fd.get('is_active') === 'on',
    };

    if (chainId === null) {
        const { data, error } = await admin.supabase.from('prompt_chains').insert(values).select('id').single();
        if (error) return { error: dbError(error.message, error.code) };
        revalidatePath('/');
        return { id: data.id };
    }
    const { error } = await admin.supabase.from('prompt_chains').update(values).eq('id', chainId);
    if (error) return { error: dbError(error.message, error.code) };
    revalidatePath('/');
    revalidatePath(`/chains/${chainId}`);
    return { id: chainId };
}

export async function deleteChain(chainId: number): Promise<ActionResult> {
    const admin = await requireAdmin();
    if (!admin) return NOT_ADMIN;
    const { data: chain } = await admin.supabase.from('prompt_chains').select('slug').eq('id', chainId).maybeSingle();
    if (chain && isProtectedSlug(chain.slug)) return { error: 'This chain is live in production and can\'t be deleted here.' };
    const { error } = await admin.supabase.from('prompt_chains').delete().eq('id', chainId);
    if (error) return { error: error.message };
    revalidatePath('/');
    return {};
}

// ---- Steps ----

export async function saveStep(chainId: number, stepId: number | null, fd: FormData): Promise<ActionResult> {
    const admin = await requireAdmin();
    if (!admin) return NOT_ADMIN;

    const name = String(fd.get('name') ?? '').trim();
    const promptTemplate = String(fd.get('prompt_template') ?? '');
    const outputKey = String(fd.get('output_key') ?? '').trim();
    const modelId = Number(fd.get('model_id'));
    if (!name) return { error: 'Name is required.' };
    if (!outputKey) return { error: 'Output key is required.' };
    if (!promptTemplate.trim()) return { error: 'Prompt template is required.' };
    if (!Number.isInteger(modelId) || modelId <= 0) return { error: 'Pick a model.' };

    const { data: model } = await admin.supabase.from('llm_models').select('supports_temperature').eq('id', modelId).maybeSingle();
    if (!model) return { error: 'That model no longer exists.' };

    const rawTemp = String(fd.get('temperature') ?? '').trim();
    const temperature = model.supports_temperature && rawTemp !== '' ? Number(rawTemp) : null;
    if (temperature !== null && (!Number.isFinite(temperature) || temperature < 0 || temperature > 2)) {
        return { error: 'Temperature must be between 0 and 2.' };
    }
    const rawTokens = String(fd.get('max_tokens') ?? '').trim();
    const maxTokens = rawTokens === '' ? null : Number(rawTokens);
    if (maxTokens !== null && (!Number.isInteger(maxTokens) || maxTokens < 1)) {
        return { error: 'Max tokens must be a positive whole number.' };
    }

    const values = {
        name,
        model_id: modelId,
        system_prompt: String(fd.get('system_prompt') ?? '').trim() || null,
        prompt_template: promptTemplate,
        temperature,
        max_tokens: maxTokens,
        output_key: outputKey,
        term_category: String(fd.get('term_category') ?? '') || null,
        is_active: fd.get('is_active') === 'on',
    };

    if (stepId === null) {
        const { data: last } = await admin.supabase
            .from('prompt_chain_steps').select('step_order').eq('chain_id', chainId)
            .order('step_order', { ascending: false }).limit(1).maybeSingle();
        const { error } = await admin.supabase
            .from('prompt_chain_steps').insert({ ...values, chain_id: chainId, step_order: (last?.step_order ?? 0) + 1 });
        if (error) return { error: dbError(error.message, error.code) };
    } else {
        const { error } = await admin.supabase.from('prompt_chain_steps').update(values).eq('id', stepId).eq('chain_id', chainId);
        if (error) return { error: dbError(error.message, error.code) };
    }
    revalidatePath(`/chains/${chainId}`);
    revalidatePath('/');
    return {};
}

export async function deleteStep(chainId: number, stepId: number): Promise<ActionResult> {
    const admin = await requireAdmin();
    if (!admin) return NOT_ADMIN;
    const { error } = await admin.supabase.from('prompt_chain_steps').delete().eq('id', stepId).eq('chain_id', chainId);
    if (error) return { error: error.message };
    revalidatePath(`/chains/${chainId}`);
    revalidatePath('/');
    return {};
}

// Always sends the full id array in the new order; the RPC handles the unique constraint.
export async function reorderSteps(chainId: number, stepIds: number[]): Promise<ActionResult> {
    const admin = await requireAdmin();
    if (!admin) return NOT_ADMIN;
    const { error } = await admin.supabase.rpc('reorder_chain_steps', { p_chain_id: chainId, p_step_ids: stepIds });
    revalidatePath(`/chains/${chainId}`);
    if (error) return { error: error.message };
    return {};
}

// ---- Duplicate and template ----

async function freeSlug(supabase: Awaited<ReturnType<typeof createClient>>, base: string) {
    const { data } = await supabase.from('prompt_chains').select('slug').like('slug', `${base}%`);
    const taken = new Set((data ?? []).map((r) => r.slug));
    if (!taken.has(base)) return base;
    for (let n = 2; ; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
}

export async function duplicateChain(chainId: number): Promise<ActionResult> {
    const admin = await requireAdmin();
    if (!admin) return NOT_ADMIN;
    const { supabase } = admin;

    const { data: chain } = await supabase.from('prompt_chains').select('slug, name, description, is_active').eq('id', chainId).maybeSingle();
    if (!chain) return { error: 'Chain not found.' };
    const { data: steps, error: stepsError } = await supabase
        .from('prompt_chain_steps')
        .select('step_order, name, model_id, system_prompt, prompt_template, temperature, max_tokens, output_key, term_category, is_active')
        .eq('chain_id', chainId).order('step_order');
    if (stepsError) return { error: stepsError.message };

    const { data: copy, error } = await supabase.from('prompt_chains')
        .insert({ ...chain, slug: await freeSlug(supabase, `${chain.slug}-copy`), name: `${chain.name} (copy)` })
        .select('id').single();
    if (error) return { error: dbError(error.message, error.code) };

    if (steps?.length) {
        const { error: copyError } = await supabase.from('prompt_chain_steps').insert(steps.map((s) => ({ ...s, chain_id: copy.id })));
        if (copyError) {
            await supabase.from('prompt_chains').delete().eq('id', copy.id); // don't leave a half-copied chain
            return { error: copyError.message };
        }
    }
    revalidatePath('/');
    return { id: copy.id };
}

// The "Photo captions" example: describe a photo, find the funny, write five captions.
export async function createTemplateChain(): Promise<ActionResult & { warning?: string }> {
    const admin = await requireAdmin();
    if (!admin) return NOT_ADMIN;
    const { supabase } = admin;

    const { data: models } = await supabase
        .from('llm_models').select('id, kind, is_active, display_name, model_id').in('kind', ['vision', 'text']).order('id');
    const pick = (kind: string) => models?.find((m) => m.kind === kind && m.is_active) ?? models?.find((m) => m.kind === kind);
    const text = pick('text');
    if (!text) return { error: 'Needs an active text model in llm_models.' };

    // Step 1 reuses whatever model spot_a_cat's first step uses right now (looked up at click time).
    const { data: spot } = await supabase
        .from('prompt_chains')
        .select('prompt_chain_steps(step_order, model_id, llm_models(id, display_name, model_id, is_active))')
        .eq('slug', 'spot_a_cat').maybeSingle();
    type SpotStep = { step_order: number; model_id: number | null; llm_models: { id: number; display_name: string | null; model_id: string; is_active: boolean } | null };
    const first = ((spot?.prompt_chain_steps ?? []) as unknown as SpotStep[]).sort((a, b) => a.step_order - b.step_order)[0];
    const vision = first?.llm_models;
    if (!vision) return { error: 'Couldn’t find spot_a_cat’s first step or its model, so there is no model to copy for step 1.' };

    const { data: chain, error } = await supabase.from('prompt_chains')
        .insert({
            slug: await freeSlug(supabase, 'photo-captions'),
            name: 'Photo captions',
            description: 'Describe a photo, find the funny angle, then write five captions.',
            is_active: true,
        }).select('id').single();
    if (error) return { error: dbError(error.message, error.code) };

    const { error: stepsError } = await supabase.from('prompt_chain_steps').insert([
        { chain_id: chain.id, step_order: 1, name: 'Describe the photo', model_id: vision.id, prompt_template: '{{image_url}}', output_key: 'description', temperature: 0.4, max_tokens: 400 },
        { chain_id: chain.id, step_order: 2, name: 'Find the funny', model_id: text.id, prompt_template: 'Here is a photo description: {{prev.description}}. Say one funny thing about it, under 30 words.', output_key: 'angle', temperature: 0.8, max_tokens: 200 },
        { chain_id: chain.id, step_order: 3, name: 'Five captions', model_id: text.id, prompt_template: 'Based on this: {{prev.angle}}. Write five short, funny captions, one per line.', output_key: 'captions', temperature: 0.9, max_tokens: 300 },
    ]);
    if (stepsError) {
        await supabase.from('prompt_chains').delete().eq('id', chain.id);
        return { error: stepsError.message };
    }
    revalidatePath('/');
    return {
        id: chain.id,
        warning: vision.is_active ? undefined
            : `Step 1 uses ${vision.display_name ?? vision.model_id}, which is inactive, so runs will fail there until you activate it or pick another model.`,
    };
}
