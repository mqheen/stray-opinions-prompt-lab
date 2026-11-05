'use client';

import { useState } from 'react';

export function RunsTabs({ runs, media }: { runs: React.ReactNode; media: React.ReactNode }) {
    const [tab, setTab] = useState<'runs' | 'media'>('runs');
    return (
        <section className="stack" aria-label="Run history">
            <div className="row">
                <div className="segmented" role="tablist" aria-label="Run history views">
                    <button type="button" className="seg" role="tab" id="tab-runs" aria-selected={tab === 'runs'}
                        aria-controls="panel-runs" onClick={() => setTab('runs')}>Recent runs</button>
                    <button type="button" className="seg" role="tab" id="tab-media" aria-selected={tab === 'media'}
                        aria-controls="panel-media" onClick={() => setTab('media')}>Media</button>
                </div>
            </div>
            <div role="tabpanel" id="panel-runs" aria-labelledby="tab-runs" hidden={tab !== 'runs'}>{runs}</div>
            <div role="tabpanel" id="panel-media" aria-labelledby="tab-media" hidden={tab !== 'media'}>{media}</div>
        </section>
    );
}
