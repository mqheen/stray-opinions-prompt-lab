'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createTemplateChain } from './actions';

export function TemplateButton({ primary }: { primary?: boolean }) {
    const [pending, start] = useTransition();
    const [error, setError] = useState<string | null>(null);
    const router = useRouter();

    return (
        <span className="row">
            <button type="button" className={`btn${primary ? ' btn-primary' : ''}`} disabled={pending} onClick={() => {
                setError(null);
                start(async () => {
                    const res = await createTemplateChain();
                    if (res.error) return setError(res.error);
                    if (res.warning) window.alert(res.warning);
                    router.push(`/chains/${res.id}`);
                });
            }}>
                {pending ? 'Creating…' : 'Start from template'}
            </button>
            {error && <span className="error small" role="alert">{error}</span>}
        </span>
    );
}
