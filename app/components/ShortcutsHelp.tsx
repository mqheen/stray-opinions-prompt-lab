'use client';

import { useEffect, useRef, useState } from 'react';

const SHORTCUTS: [string, string][] = [
    ['j / k', 'Select next / previous step'],
    ['Enter', 'Edit the selected step'],
    ['⌘/Ctrl + ↑ / ↓', 'Move the selected step'],
    ['Esc', 'Close a dialog'],
];

export function ShortcutsHelp() {
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
        document.addEventListener('mousedown', onDown);
        document.addEventListener('keydown', onKey);
        return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
    }, [open]);

    return (
        <div className="popover-wrap" ref={ref}>
            <button type="button" className="btn btn-sm icon-btn" aria-label="Keyboard shortcuts" aria-expanded={open}
                aria-controls="shortcuts-pop" onClick={() => setOpen(!open)}>?</button>
            {open && (
                <div id="shortcuts-pop" className="card popover" role="dialog" aria-label="Keyboard shortcuts">
                    <h3>Chain page shortcuts</h3>
                    <dl className="shortcuts">
                        {SHORTCUTS.map(([k, d]) => (<div key={k}><dt><kbd>{k}</kbd></dt><dd>{d}</dd></div>))}
                    </dl>
                </div>
            )}
        </div>
    );
}
