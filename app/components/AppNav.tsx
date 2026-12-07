'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

const LINKS = [
    { href: '/', label: 'Chains', match: (p: string) => p === '/' || p.startsWith('/chains') },
    { href: '/runs', label: 'Runs', match: (p: string) => p.startsWith('/runs') },
];

// Nav with the cat mark and the single awning-red bar that slides under the active link
// (same approach as stray-opinions's Nav.tsx).
export function AppNav({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const linksRef = useRef<HTMLElement>(null);
    const barRef = useRef<HTMLSpanElement>(null);

    useEffect(() => {
        const place = () => {
            const links = linksRef.current, bar = barRef.current;
            if (!links || !bar) return;
            const active = links.querySelector<HTMLElement>('.nav-link.active');
            if (!active) { bar.style.opacity = '0'; return; }
            const width = Math.max(18, Math.round(active.offsetWidth * 0.35));
            bar.style.width = `${width}px`;
            bar.style.transform = `translateX(${active.offsetLeft + (active.offsetWidth - width) / 2}px)`;
            bar.style.opacity = '1';
        };
        place();
        const raf = requestAnimationFrame(() => barRef.current?.classList.add('ready'));
        document.fonts?.ready.then(place);
        window.addEventListener('resize', place);
        return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', place); };
    }, [pathname]);

    return (
        <header className="nav">
            <div className="nav-inner">
                <Link href="/" className="brand">
                    <svg className="brand-cat" width="28" height="24" viewBox="0 0 28 24" aria-hidden="true">
                        <path d="M3.5 13 L5 2.5 L10.5 7.4 Q14 6.6 17.5 7.4 L23 2.5 L24.5 13 Q24.5 22 14 22 Q3.5 22 3.5 13 Z" fill="var(--butter)" stroke="var(--ink)" strokeWidth="1.6" strokeLinejoin="round" />
                        <circle cx="10" cy="13" r="1.4" fill="var(--on-chip)" />
                        <circle cx="18" cy="13" r="1.4" fill="var(--on-chip)" />
                        <path d="M12.6 16 h2.8 l-1.4 1.7 z" fill="var(--red)" stroke="var(--on-chip)" strokeWidth="0.8" strokeLinejoin="round" />
                    </svg>
                    Stray Opinions Prompt Lab
                </Link>
                <nav className="nav-links" aria-label="Main" ref={linksRef}>
                    {LINKS.map((l) => {
                        const active = l.match(pathname);
                        return (
                            <Link key={l.href} href={l.href} className={`nav-link${active ? ' active' : ''}`} aria-current={active ? 'page' : undefined}>
                                {l.label}
                            </Link>
                        );
                    })}
                    <span className="nav-bar" ref={barRef} aria-hidden="true" />
                </nav>
                {children}
            </div>
        </header>
    );
}
