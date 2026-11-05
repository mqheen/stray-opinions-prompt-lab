'use client';

import { useEffect, useOptimistic, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
    DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent,
} from '@dnd-kit/core';
import {
    SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Highlight } from '@/app/components/Highlight';
import PawIcon from '@/app/components/PawIcon';
import { deleteStep, reorderSteps } from '../../actions';
import { useRunInputs } from '../../RunInputs';
import { StepForm } from './StepForm';
import type { Model, Step } from '@/app/lib/types';

type Props = { chainId: number; steps: Step[]; models: Model[]; categories: string[] };

type TestResult = {
    ok: boolean; error: string | null;
    result: { text: string | null; latencyMs: number; error: string | null; promptTokens: number | null; completionTokens: number | null } | null;
    seeded: string[]; blanks: string[];
};

export function StepList({ chainId, steps, models, categories }: Props) {
    const [items, setItems] = useOptimistic(steps, (_current, next: Step[]) => next);
    const [editing, setEditing] = useState<Step | 'new' | null>(null);
    const [selectedId, setSelectedId] = useState<number | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [, start] = useTransition();

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
    );

    function move(from: number, to: number) {
        if (to < 0 || to >= items.length || from === to) return;
        const next = arrayMove(items, from, to);
        setError(null);
        start(async () => {
            setItems(next);
            const res = await reorderSteps(chainId, next.map((s) => s.id));
            if (res.error) setError(`Reorder failed: ${res.error}`);
        });
    }

    function onDragEnd(e: DragEndEvent) {
        if (!e.over || e.active.id === e.over.id) return;
        move(items.findIndex((s) => s.id === e.active.id), items.findIndex((s) => s.id === e.over!.id));
    }

    function remove(step: Step) {
        if (!window.confirm(`Delete step "${step.name}"?`)) return;
        setError(null);
        start(async () => {
            const res = await deleteStep(chainId, step.id);
            if (res.error) setError(res.error);
        });
    }

    // Keyboard: j/k select, Enter edits, Cmd/Ctrl+Up/Down moves the selected step.
    useEffect(() => {
        function onKey(e: KeyboardEvent) {
            if (editing || e.defaultPrevented) return;
            const el = e.target as HTMLElement | null;
            if (el?.closest('input, textarea, select, dialog, [contenteditable="true"]')) return;
            const index = items.findIndex((s) => s.id === selectedId);

            if ((e.metaKey || e.ctrlKey) && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
                if (index < 0) return;
                e.preventDefault();
                move(index, index + (e.key === 'ArrowUp' ? -1 : 1));
                return;
            }
            if (e.metaKey || e.ctrlKey || e.altKey) return;
            if (e.key === 'j' || e.key === 'k') {
                if (!items.length) return;
                const next = index < 0 ? 0 : Math.min(items.length - 1, Math.max(0, index + (e.key === 'j' ? 1 : -1)));
                setSelectedId(items[next].id);
                document.getElementById(`step-${items[next].id}`)?.scrollIntoView({ block: 'nearest' });
            } else if (e.key === 'Enter' && index >= 0 && !el?.closest('button, a, summary')) {
                e.preventDefault();
                setEditing(items[index]);
            }
        }
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    });

    return (
        <section className="stack" aria-labelledby="steps-h">
            <div className="page-head">
                <h2 id="steps-h">Steps</h2>
                <button className="btn btn-primary" type="button" onClick={() => setEditing('new')}>Add step</button>
            </div>
            {error && <p className="error" role="alert">{error}</p>}
            {!items.length && (
                <div className="card empty">
                    <h3>No steps yet</h3>
                    <p className="muted">Each step sends a prompt to a model; later steps can use earlier outputs as {'{{prev.<key>}}'}.</p>
                </div>
            )}

            <div className={items.length ? 'rail' : undefined}>
            <DndContext id={`steps-${chainId}`} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
                <SortableContext items={items.map((s) => s.id)} strategy={verticalListSortingStrategy}>
                    {items.map((s, i) => (
                        <StepCard key={s.id} chainId={chainId} step={s} index={i}
                            activeIndex={items.filter((x) => x.is_active).findIndex((x) => x.id === s.id)} last={i === items.length - 1}
                            selected={s.id === selectedId} onSelect={() => setSelectedId(s.id)}
                            onEdit={() => setEditing(s)} onDelete={() => remove(s)} onMove={(d) => move(i, i + d)} />
                    ))}
                </SortableContext>
            </DndContext>
            </div>

            {editing && (
                <StepForm
                    key={editing === 'new' ? 'new' : editing.id}
                    chainId={chainId}
                    step={editing === 'new' ? null : editing}
                    models={models}
                    categories={categories}
                    steps={items}
                    onClose={() => setEditing(null)}
                />
            )}
        </section>
    );
}

function StepCard({ chainId, step, index, activeIndex, last, selected, onSelect, onEdit, onDelete, onMove }: {
    chainId: number; step: Step; index: number; activeIndex: number; last: boolean; selected: boolean;
    onSelect: () => void; onEdit: () => void; onDelete: () => void; onMove: (delta: number) => void;
}) {
    const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: step.id });
    const router = useRouter();
    const inputs = useRunInputs();
    // Run progress is positional over the active steps, which is the order the runner uses.
    const activeSteps = inputs.steps;
    const [open, setOpen] = useState(false);
    const [testing, setTesting] = useState(false);
    const [test, setTest] = useState<TestResult | null>(null);
    const model = step.llm_models;
    const run = activeIndex >= 0 ? activeSteps[activeIndex]?.status : undefined;
    const nodeState = run === 'running' || run === 'done' || run === 'failed' ? run : '';

    async function runTest() {
        setTesting(true);
        setTest(null);
        try {
            const res = await fetch(`/api/chains/${chainId}/steps/${step.id}/test`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ neighborhood: inputs.neighborhood, vibe: inputs.vibe, imageUrl: inputs.imageUrl }),
            });
            const body = (await res.json().catch(() => ({}))) as Partial<TestResult>;
            setTest({ ok: false, error: null, result: null, seeded: [], blanks: [], ...body, ...(res.ok ? {} : { ok: false }) });
        } catch (e) {
            setTest({ ok: false, error: e instanceof Error ? e.message : 'Connection lost.', result: null, seeded: [], blanks: [] });
        } finally {
            setTesting(false);
            router.refresh(); // the test is logged as a run
        }
    }

    return (
        <article
            id={`step-${step.id}`}
            ref={setNodeRef}
            onClick={onSelect}
            aria-current={selected || undefined}
            className={`card step${step.is_active ? '' : ' inactive'}${isDragging ? ' dragging' : ''}${selected ? ' selected' : ''}`}
            style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 5 : undefined, position: 'relative' }}
        >
            <div className={`step-num ${nodeState}`} aria-label={`Step ${index + 1}${nodeState ? `, ${nodeState}` : ''}`}><PawIcon size={34} /><span>{index + 1}</span></div>
            <div>
                <div className="row">
                    <h3>{step.name}</h3>
                    {!step.is_active && <span className="badge badge-warn">Inactive</span>}
                    <span className="spacer" />
                    <button type="button" className="btn btn-sm icon-btn handle" ref={setActivatorNodeRef}
                        aria-label={`Drag to reorder ${step.name}`} {...attributes} {...listeners}>⋮⋮</button>
                </div>
                <div className="meta">
                    <span className="badge badge-accent">{model?.display_name ?? model?.model_id ?? 'No model'}</span>
                    <span className="badge mono">→ {step.output_key}</span>
                    <span className="badge">temp {model && !model.supports_temperature ? 'n/a' : step.temperature ?? 'default'}</span>
                </div>
                <pre className={`preview mono${open ? ' open' : ''}`}><Highlight text={step.prompt_template} /></pre>
                <div className="row" style={{ marginTop: '0.5rem' }}>
                    <button type="button" className="btn btn-sm" onClick={() => setOpen(!open)} aria-expanded={open}>
                        {open ? 'Collapse' : 'Expand'}
                    </button>
                    <button type="button" className="btn btn-sm" onClick={onEdit}>Edit</button>
                    <button type="button" className="btn btn-sm" onClick={() => onMove(-1)} disabled={index === 0}
                        aria-label={`Move ${step.name} up`}>↑ Up</button>
                    <button type="button" className="btn btn-sm" onClick={() => onMove(1)} disabled={last}
                        aria-label={`Move ${step.name} down`}>↓ Down</button>
                    <button type="button" className="btn btn-sm" onClick={runTest} disabled={testing}
                        title="Runs only this step, using the run inputs and earlier outputs from the last successful run">
                        {testing ? 'Testing…' : 'Test this step'}
                    </button>
                    <button type="button" className="btn btn-sm btn-danger" onClick={onDelete}>Delete</button>
                </div>

                {test && (
                    <div className={`run-step ${test.ok ? 'done' : 'failed'}`} style={{ marginTop: '0.6rem' }} aria-live="polite">
                        {test.error && <p className="error small">{test.error}</p>}
                        {test.result?.text && <pre className="pre mono">{test.result.text}</pre>}
                        {test.result?.error && <p className="error small">{test.result.error}</p>}
                        <p className="muted small">
                            {test.result && `${(test.result.latencyMs / 1000).toFixed(1)} s`}
                            {test.result && (test.result.promptTokens !== null || test.result.completionTokens !== null)
                                && ` · ${test.result.promptTokens ?? '?'} in / ${test.result.completionTokens ?? '?'} out`}
                            {test.blanks.length > 0 && ` · no earlier output for ${test.blanks.map((b) => `{{prev.${b}}}`).join(', ')} (blank)`}
                            {test.seeded.length > 0 && ` · earlier outputs from last successful run: ${test.seeded.join(', ')}`}
                        </p>
                    </div>
                )}
            </div>
        </article>
    );
}
