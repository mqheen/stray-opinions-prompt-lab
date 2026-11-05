import type { Step } from '@/app/lib/types';

export const BASE_PLACEHOLDERS = ['neighborhood', 'vibe', 'image_url', 'tone', 'examples.bio', 'examples.tip'];

export function parsePlaceholders(text: string) {
    return [...text.matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)].map((m) => m[1]);
}

// What an earlier step makes available to later ones. The bio step also fills `name`
// (see runSteps in pipeline.ts), so {{prev.name}} works after it.
export function keysFrom(steps: Pick<Step, 'output_key' | 'is_active'>[]) {
    const keys = new Set<string>();
    for (const s of steps) {
        if (!s.is_active) continue;
        keys.add(s.output_key);
        if (s.output_key === 'bio') keys.add('name');
    }
    return [...keys];
}

export function availablePlaceholders(earlier: Pick<Step, 'output_key' | 'is_active'>[]) {
    return [...BASE_PLACEHOLDERS, ...keysFrom(earlier).map((k) => `prev.${k}`)];
}

// Inline warnings for the step form.
export function validatePlaceholders(opts: {
    texts: string[];
    earlier: Pick<Step, 'output_key' | 'is_active'>[];
    hasTermCategory: boolean;
}) {
    const available = new Set(availablePlaceholders(opts.earlier));
    const used = [...new Set(opts.texts.flatMap(parsePlaceholders))];
    const earlierKeys = keysFrom(opts.earlier);
    const warnings: string[] = [];

    for (const p of used) {
        if (p.startsWith('prev.')) {
            if (!available.has(p)) {
                warnings.push(`{{${p}}} refers to "${p.slice(5)}", but no earlier active step has that output key. It will be empty.`);
            }
        } else if (!available.has(p)) {
            warnings.push(`{{${p}}} isn't a known placeholder. It will be empty.`);
        }
    }
    if (used.includes('tone') && !opts.hasTermCategory) {
        warnings.push('{{tone}} is used but no term category is selected, so it will be empty.');
    }
    if (used.includes('image_url') && !earlierKeys.includes('image_url')) {
        warnings.push('{{image_url}} is used but no earlier step makes an image. It comes from the image URL you give when running, and runs without one are rejected.');
    }
    return warnings;
}
