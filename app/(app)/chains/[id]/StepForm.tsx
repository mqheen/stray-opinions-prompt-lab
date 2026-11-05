'use client';

import { useState, useTransition } from 'react';
import { saveStep } from '../../actions';
import type { Model, Step } from '@/app/lib/types';

type Props = {
    chainId: number;
    step: Step | null; // null = create
    models: Model[];
    categories: string[];
    onClose: () => void;
};

export function StepForm({ chainId, step, models, categories, onClose }: Props) {
    const [modelId, setModelId] = useState<number | ''>(step?.model_id ?? models[0]?.id ?? '');
    const [error, setError] = useState<string | null>(null);
    const [pending, start] = useTransition();

    // Active models only, plus the step's current one if it has since been deactivated.
    const usable = models.filter((m) => (m.is_active && m.llm_providers?.is_active !== false) || m.id === step?.model_id);
    const groups = new Map<string, Model[]>();
    for (const m of usable) {
        const key = m.llm_providers?.name ?? 'Unknown provider';
        groups.set(key, [...(groups.get(key) ?? []), m]);
    }
    const selected = models.find((m) => m.id === modelId);
    const tempLocked = selected ? !selected.supports_temperature : false;

    function onSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setError(null);
        start(async () => {
            const res = await saveStep(chainId, step?.id ?? null, fd);
            if (res.error) setError(res.error);
            else onClose();
        });
    }

    return (
        <dialog
            ref={(el) => { if (el && !el.open) el.showModal(); }}
            onClose={onClose}
            aria-labelledby="step-form-title"
        >
            <form className="stack" onSubmit={onSubmit}>
                <h2 id="step-form-title">{step ? `Edit step ${step.step_order}` : 'Add step'}</h2>

                <div className="grid-2">
                    <label className="field">Name
                        <input type="text" name="name" required defaultValue={step?.name ?? ''} />
                    </label>
                    <label className="field">Output key
                        <input type="text" name="output_key" required defaultValue={step?.output_key ?? ''} />
                        <span className="hint">Later steps read it as {'{{prev.<key>}}'}.</span>
                    </label>
                </div>

                <label className="field">Model
                    <select name="model_id" required value={modelId} onChange={(e) => setModelId(Number(e.target.value))}>
                        {[...groups.entries()].map(([provider, list]) => (
                            <optgroup key={provider} label={provider}>
                                {list.map((m) => (
                                    <option key={m.id} value={m.id}>
                                        {m.display_name ?? m.model_id} ({m.kind}){m.is_active ? '' : ' — inactive'}
                                    </option>
                                ))}
                            </optgroup>
                        ))}
                    </select>
                </label>

                <label className="field">System prompt
                    <textarea name="system_prompt" rows={3} defaultValue={step?.system_prompt ?? ''} />
                </label>

                <label className="field">Prompt template
                    <textarea className="mono" name="prompt_template" required defaultValue={step?.prompt_template ?? ''} />
                    <span className="hint">
                        Placeholders: <code>{'{{neighborhood}}'}</code> <code>{'{{vibe}}'}</code> <code>{'{{image_url}}'}</code>{' '}
                        <code>{'{{tone}}'}</code> <code>{'{{prev.<output_key>}}'}</code> <code>{'{{examples.bio}}'}</code>{' '}
                        <code>{'{{examples.tip}}'}</code>
                    </span>
                </label>

                <div className="grid-2">
                    <label className="field">Temperature
                        <input type="number" name="temperature" min={0} max={2} step={0.1}
                            disabled={tempLocked} defaultValue={step?.temperature ?? 0.7} />
                        {tempLocked && <span className="hint">This model doesn&apos;t support temperature, so it&apos;s ignored.</span>}
                    </label>
                    <label className="field">Max tokens
                        <input type="number" name="max_tokens" min={1} step={1} defaultValue={step?.max_tokens ?? ''} />
                    </label>
                </div>

                <label className="field">Term category
                    <select name="term_category" defaultValue={step?.term_category ?? ''}>
                        <option value="">None</option>
                        {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <span className="hint">Picks a weighted random term from this category into {'{{tone}}'}.</span>
                </label>

                <label className="check">
                    <input type="checkbox" name="is_active" defaultChecked={step?.is_active ?? true} /> Active
                </label>

                {error && <p className="error" role="alert">{error}</p>}
                <div className="row">
                    <button className="btn btn-primary" type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save step'}</button>
                    <button className="btn" type="button" onClick={onClose}>Cancel</button>
                </div>
            </form>
        </dialog>
    );
}
