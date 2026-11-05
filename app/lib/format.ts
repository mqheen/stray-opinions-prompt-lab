type Named = { first_name?: string | null; last_name?: string | null } | null | undefined;

export function fullName(p: Named, fallback = '—') {
    const name = [p?.first_name, p?.last_name].filter(Boolean).join(' ').trim();
    return name || fallback;
}

export function fmtDateTime(iso: string | null | undefined) {
    if (!iso) return '—';
    return new Date(iso).toLocaleString('en-US', {
        month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
    });
}

export function fmtDuration(ms: number | null | undefined) {
    if (ms === null || ms === undefined) return '—';
    return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`;
}

export function slugify(s: string) {
    return s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

// Placeholders that make a step need a photo.
export const IMAGE_PLACEHOLDER = /\{\{\s*image_url\s*\}\}/;

// Chains the live apps read. Editable here, but never deletable from this tool.
export const PROTECTED_SLUGS = ['make_a_cat', 'spot_a_cat'];
export const isProtectedSlug = (slug: string) => PROTECTED_SLUGS.includes(slug);

export function needsImage(step: { prompt_template: string; system_prompt: string | null; llm_models: { kind: string } | null }) {
    return IMAGE_PLACEHOLDER.test(step.prompt_template) || IMAGE_PLACEHOLDER.test(step.system_prompt ?? '') || step.llm_models?.kind === 'vision';
}
