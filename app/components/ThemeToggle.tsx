'use client';

import { useSyncExternalStore } from 'react';

type Pref = 'light' | 'dark' | 'system';
const svg = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
const ICONS: Record<Pref, React.ReactNode> = {
    light: <svg {...svg}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>,
    dark: <svg {...svg}><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>,
    system: <svg {...svg}><rect x="2" y="4" width="20" height="13" rx="2" /><path d="M8 21h8M12 17v4" /></svg>,
};
const OPTIONS: { value: Pref; label: string }[] = [
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
    { value: 'system', label: 'System' },
];
const EVENT = 'theme-change';

function read(): Pref {
    try {
        const t = localStorage.getItem('theme');
        return t === 'light' || t === 'dark' ? t : 'system';
    } catch {
        return 'system';
    }
}

function apply(pref: Pref) {
    const dark = pref === 'dark' || (pref === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.documentElement.dataset.themePref = pref;
}

function subscribe(onChange: () => void) {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const onSystem = () => {
        if (read() === 'system') apply('system');
    };
    mq.addEventListener('change', onSystem);
    window.addEventListener(EVENT, onChange);
    return () => {
        mq.removeEventListener('change', onSystem);
        window.removeEventListener(EVENT, onChange);
    };
}

export function ThemeToggle() {
    const pref = useSyncExternalStore(subscribe, read, () => 'system' as Pref);

    function choose(next: Pref) {
        try {
            localStorage.setItem('theme', next);
        } catch { /* private mode: still apply for this page */ }
        apply(next);
        window.dispatchEvent(new Event(EVENT));
    }

    return (
        <div className="chips" role="group" aria-label="Theme">
            {OPTIONS.map((o) => (
                <button key={o.value} type="button" className="chip" aria-pressed={pref === o.value} aria-label={o.label} title={o.label} onClick={() => choose(o.value)}>
                    {ICONS[o.value]}
                </button>
            ))}
        </div>
    );
}
