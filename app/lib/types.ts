export type Chain = { id: number; slug: string; name: string; description: string | null; is_active: boolean };

export type Model = {
    id: number;
    model_id: string;
    display_name: string | null;
    kind: string;
    supports_temperature: boolean;
    is_active: boolean;
    llm_providers: { id: number; name: string; is_active: boolean } | null;
};

export type Step = {
    id: number;
    chain_id: number;
    step_order: number;
    name: string;
    model_id: number | null;
    system_prompt: string | null;
    prompt_template: string;
    temperature: number | null;
    max_tokens: number | null;
    output_key: string;
    term_category: string | null;
    is_active: boolean;
    llm_models: { display_name: string | null; model_id: string; supports_temperature: boolean; kind: string } | null;
};

export type RunRow = {
    id: number;
    kind: string;
    status: string;
    error: string | null;
    started_at: string;
    duration_ms: number | null;
    generation_id: number | null;
    inputs: Record<string, unknown> | null;
    chain_id: number | null;
    prompt_chains: { name: string } | null;
    profiles: { first_name: string | null; last_name: string | null } | null;
    generations: { id: number; cat_name: string; is_published: boolean } | null;
    llm_responses: {
        id: number;
        step_id: number | null;
        prompt_sent: string | null;
        response_text: string | null;
        latency_ms: number | null;
        error: string | null;
        created_at: string;
        prompt_chain_steps: { name: string; step_order: number } | null;
    }[];
};

export const RUN_SELECT = `id, kind, status, error, started_at, duration_ms, generation_id, inputs, chain_id,
    prompt_chains(name), profiles(first_name, last_name), generations(id, cat_name, is_published),
    llm_responses(id, step_id, prompt_sent, response_text, latency_ms, error, created_at, prompt_chain_steps(name, step_order))`;

export const MEDIA_SELECT = `id, started_at, generation_id,
    generations(id, image_url),
    llm_responses(id, step_id, response_text, created_at, prompt_chain_steps(name, output_key, step_order))`;

export type MediaRun = {
    id: number;
    started_at: string;
    generation_id: number | null;
    generations: { id: number; image_url: string } | null;
    llm_responses: {
        id: number;
        step_id: number | null;
        response_text: string | null;
        created_at: string;
        prompt_chain_steps: { name: string; output_key: string; step_order: number } | null;
    }[];
};
