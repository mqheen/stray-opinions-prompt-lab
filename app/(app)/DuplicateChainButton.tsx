'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { duplicateChain } from './actions';

export function DuplicateChainButton({ id }: { id: number }) {
    const [pending, start] = useTransition();
    const [error, setError] = useState<string | null>(null);
    const router = useRouter();

    return (
        <>
            <button type="button" className="btn btn-sm" disabled={pending} onClick={() => {
                setError(null);
                start(async () => {
                    const res = await duplicateChain(id);
                    if (res.error) setError(res.error);
                    else router.push(`/chains/${res.id}`);
                });
            }}>
                {pending ? 'Copying…' : 'Duplicate'}
            </button>
            {error && <span className="error small" role="alert"> {error}</span>}
        </>
    );
}
