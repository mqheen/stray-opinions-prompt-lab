'use client';

import { useState } from 'react';
import { fmtDateTime } from '@/app/lib/format';

export type MediaItem = {
    key: string; url: string; runId: number; startedAt: string; generationId: number | null;
    outputs: { name: string; text: string }[];
};

export function MediaGrid({ items }: { items: MediaItem[] }) {
    const [open, setOpen] = useState<MediaItem | null>(null);

    if (!items.length) return <p className="card muted empty">Run the chain to see media here.</p>;

    return (
        <>
            <ul className="media-grid">
                {items.map((m) => (
                    <li key={m.key}>
                        <button type="button" className="media-tile" onClick={() => setOpen(m)} aria-label={`Open image from run ${m.runId}`}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={m.url} alt={`Produced by run ${m.runId}`} loading="lazy" />
                        </button>
                    </li>
                ))}
            </ul>

            {open && (
                <dialog className="media-dialog" ref={(el) => { if (el && !el.open) el.showModal(); }}
                    onClose={() => setOpen(null)} onClick={(e) => { if (e.target === e.currentTarget) setOpen(null); }}
                    aria-label={`Run ${open.runId} media`}>
                    <div className="media-detail">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img className="run-img" src={open.url} alt={`Produced by run ${open.runId}`} />
                        <div className="stack">
                            <div className="row">
                                <h3>Run #{open.runId}</h3>
                                <span className="spacer" />
                                <button type="button" className="btn btn-sm" onClick={() => setOpen(null)}>Close</button>
                            </div>
                            <p className="muted small">{fmtDateTime(open.startedAt)}</p>
                            {open.outputs.length === 0 && <p className="muted small">This run logged no text outputs.</p>}
                            {open.outputs.map((o, i) => (
                                <div key={i}>
                                    <p className="small muted">{o.name}</p>
                                    <pre className="pre mono">{o.text}</pre>
                                </div>
                            ))}
                        </div>
                    </div>
                </dialog>
            )}
        </>
    );
}
