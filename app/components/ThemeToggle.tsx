'use client';

import { useSyncExternalStore } from 'react';

type Pref = 'light' | 'dark' | 'system';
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
        <div className="seg" role="group" aria-label="Theme">
            {OPTIONS.map((o) => (
                <button key={o.value} type="button" aria-pressed={pref === o.value} onClick={() => choose(o.value)}>
                    {o.label}
                </button>
            ))}
        </div>
    );
}
