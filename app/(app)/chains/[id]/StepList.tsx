'use client';

import { useOptimistic, useState, useTransition } from 'react';
import {
    DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent,
} from '@dnd-kit/core';
import {
    SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { deleteStep, reorderSteps } from '../../actions';
import { StepForm } from './StepForm';
import type { Model, Step } from '@/app/lib/types';

type Props = { chainId: number; steps: Step[]; models: Model[]; categories: string[] };

export function StepList({ chainId, steps, models, categories }: Props) {
    const [items, setItems] = useOptimistic(steps, (_current, next: Step[]) => next);
    const [editing, setEditing] = useState<Step | 'new' | null>(null);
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

    return (
        <section className="stack" aria-labelledby="steps-h">
            <div className="page-head">
                <h2 id="steps-h">Steps</h2>
                <button className="btn btn-primary" type="button" onClick={() => setEditing('new')}>Add step</button>
            </div>
            {error && <p className="error" role="alert">{error}</p>}
            {!items.length && <p className="card muted">No steps yet. Add one to get started.</p>}

            <DndContext id={`steps-${chainId}`} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
                <SortableContext items={items.map((s) => s.id)} strategy={verticalListSortingStrategy}>
                    {items.map((s, i) => (
                        <StepCard key={s.id} step={s} index={i} last={i === items.length - 1}
                            onEdit={() => setEditing(s)} onDelete={() => remove(s)} onMove={(d) => move(i, i + d)} />
                    ))}
                </SortableContext>
            </DndContext>

            {editing && (
                <StepForm
                    key={editing === 'new' ? 'new' : editing.id}
                    chainId={chainId}
                    step={editing === 'new' ? null : editing}
                    models={models}
                    categories={categories}
                    onClose={() => setEditing(null)}
                />
            )}
        </section>
    );
}

function StepCard({ step, index, last, onEdit, onDelete, onMove }: {
    step: Step; index: number; last: boolean;
    onEdit: () => void; onDelete: () => void; onMove: (delta: number) => void;
}) {
    const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: step.id });
    const [open, setOpen] = useState(false);
    const model = step.llm_models;

    return (
        <article
            ref={setNodeRef}
            className={`card step${step.is_active ? '' : ' inactive'}${isDragging ? ' dragging' : ''}`}
            style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 5 : undefined, position: 'relative' }}
        >
            <div className="step-num" aria-label={`Step ${index + 1}`}>{index + 1}</div>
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
                <pre className={`preview mono${open ? ' open' : ''}`}>{step.prompt_template}</pre>
                <div className="row" style={{ marginTop: '0.5rem' }}>
                    <button type="button" className="btn btn-sm" onClick={() => setOpen(!open)} aria-expanded={open}>
                        {open ? 'Collapse' : 'Expand'}
                    </button>
                    <button type="button" className="btn btn-sm" onClick={onEdit}>Edit</button>
                    <button type="button" className="btn btn-sm" onClick={() => onMove(-1)} disabled={index === 0}
                        aria-label={`Move ${step.name} up`}>↑ Up</button>
                    <button type="button" className="btn btn-sm" onClick={() => onMove(1)} disabled={last}
                        aria-label={`Move ${step.name} down`}>↓ Down</button>
                    <button type="button" className="btn btn-sm btn-danger" onClick={onDelete}>Delete</button>
                </div>
            </div>
        </article>
    );
}
