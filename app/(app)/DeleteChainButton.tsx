'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { deleteChain } from './actions';

export function DeleteChainButton({ id, name, redirectTo, locked }: { id: number; name: string; redirectTo?: string; locked?: boolean }) {
    const [pending, start] = useTransition();
    const [error, setError] = useState<string | null>(null);
    const router = useRouter();

    function onClick() {
        const ok = window.confirm(
            `Delete "${name}"?\n\nThis also deletes all of its steps. Past runs are kept: their logs stay, but they will no longer be linked to this chain.`
        );
        if (!ok) return;
        start(async () => {
            const res = await deleteChain(id);
            if (res.error) setError(res.error);
            else if (redirectTo) router.push(redirectTo);
        });
    }

    return (
        <>
            <button type="button" className="btn btn-sm btn-danger" onClick={onClick} disabled={pending || locked}
                title={locked ? 'Live in production: this chain is used by the apps and can’t be deleted here.' : undefined}>
                {pending ? 'Deleting…' : 'Delete'}
            </button>
            {error && <span className="error small" role="alert"> {error}</span>}
        </>
    );
}
