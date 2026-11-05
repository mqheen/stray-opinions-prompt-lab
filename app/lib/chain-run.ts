import type { SupabaseClient } from '@supabase/supabase-js';
import type { ReadyStep } from '@/app/lib/pipeline';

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
    }
    return { steps };
}
