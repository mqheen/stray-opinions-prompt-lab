import type { SupabaseClient } from '@supabase/supabase-js';
import { keyEnvProblem, type ReadyStep } from '@/app/lib/pipeline';
import { needsImage } from '@/app/lib/format';

// Loads one chain's active steps with models and providers, and says exactly what's
// wrong if a step can't run (rather than silently falling back like the live mix does).
export async function loadChainSteps(
    supabase: SupabaseClient,
    chainId: number
): Promise<{ steps: ReadyStep[] } | { error: string }> {
    const { data, error } = await supabase
        .from('prompt_chain_steps')
        .select(`id, step_order, name, system_prompt, prompt_template, temperature, max_tokens, output_key, term_category, is_active,
            llm_models(id, model_id, kind, supports_temperature, is_active, llm_providers(base_url, api_key_env, is_active))`)
        .eq('chain_id', chainId)
        .eq('is_active', true)
        .order('step_order');
    if (error) return { error: error.message };
    const steps = (data ?? []) as unknown as ReadyStep[];
    if (!steps.length) return { error: 'This chain has no active steps.' };

    for (const s of steps) {
        const m = s.llm_models;
        if (!m) return { error: `Step "${s.name}" has no model.` };
        if (!m.is_active) return { error: `Step "${s.name}" uses an inactive model (${m.model_id}).` };
        const p = m.llm_providers;
        if (!p?.is_active || !p.base_url || !p.api_key_env) {
            return { error: `Step "${s.name}": the model's provider is inactive or missing a base URL / key env.` };
        }
        const keyProblem = keyEnvProblem(p.api_key_env);
        if (keyProblem) return { error: `Step "${s.name}": ${keyProblem}` };
    }
    return { steps };
}

// A step that needs a photo, with no image input and no earlier image-making step, would send an empty prompt.
export function imageProblem(steps: ReadyStep[], imageUrl: string | null) {
    let have = Boolean(imageUrl);
    for (const s of steps) {
        if (needsImage(s) && !have) return `Step "${s.name}" needs a photo. Add an image URL (or upload one) and run again.`;
        if (s.output_key === 'image_url') have = true;
    }
    return null;
}

// Loads one step (active or not) with its model and provider, and validates it can run.
export async function loadOneStep(
    supabase: SupabaseClient,
    chainId: number,
    stepId: number
): Promise<{ step: ReadyStep } | { error: string }> {
    const { data, error } = await supabase
        .from('prompt_chain_steps')
        .select(`id, step_order, name, system_prompt, prompt_template, temperature, max_tokens, output_key, term_category, is_active,
            llm_models(id, model_id, kind, supports_temperature, is_active, llm_providers(base_url, api_key_env, is_active))`)
        .eq('chain_id', chainId).eq('id', stepId).maybeSingle();
    if (error) return { error: error.message };
    if (!data) return { error: 'Step not found.' };
    const step = data as unknown as ReadyStep;
    const m = step.llm_models;
    if (!m) return { error: `Step "${step.name}" has no model.` };
    if (!m.is_active) return { error: `Step "${step.name}" uses an inactive model (${m.model_id}).` };
    const p = m.llm_providers;
    if (!p?.is_active || !p.base_url || !p.api_key_env) {
        return { error: `Step "${step.name}": the model's provider is inactive or missing a base URL / key env.` };
    }
    const keyProblem = keyEnvProblem(p.api_key_env);
    if (keyProblem) return { error: `Step "${step.name}": ${keyProblem}` };
    return { step };
}
