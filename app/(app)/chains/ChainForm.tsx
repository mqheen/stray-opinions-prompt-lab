'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { slugify } from '@/app/lib/format';
import { saveChain } from '../actions';
import type { Chain } from '@/app/lib/types';

export function ChainForm({ chain }: { chain?: Chain }) {
    const router = useRouter();
    const [name, setName] = useState(chain?.name ?? '');
    const [slug, setSlug] = useState(chain?.slug ?? '');
    // Slug follows the name until it's edited by hand (always manual for existing chains).
    const [slugTouched, setSlugTouched] = useState(Boolean(chain));
    const [error, setError] = useState<string | null>(null);
    const [saved, setSaved] = useState(false);
    const [pending, start] = useTransition();

    function onSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setError(null);
        setSaved(false);
        start(async () => {
            const res = await saveChain(chain?.id ?? null, fd);
            if (res.error) return setError(res.error);
            if (!chain && res.id) router.push(`/chains/${res.id}`);
            else {
                setSaved(true);
                router.refresh();
            }
        });
    }

    return (
        <form className="stack" onSubmit={onSubmit}>
            <div className="grid-2">
                <label className="field">Name
                    <input type="text" name="name" required value={name}
                        onChange={(e) => {
                            setName(e.target.value);
                            if (!slugTouched) setSlug(slugify(e.target.value));
                        }} />
                </label>
                <label className="field">Slug
                    <input type="text" name="slug" required value={slug}
                        onChange={(e) => { setSlugTouched(true); setSlug(e.target.value); }} />
                    <span className="hint">Must be unique.</span>
                </label>
            </div>
            <label className="field">Description
                <textarea name="description" defaultValue={chain?.description ?? ''} rows={2} />
            </label>
            <label className="check">
                <input type="checkbox" name="is_active" defaultChecked={chain?.is_active ?? true} /> Active
            </label>
            <div className="row">
                <button className="btn btn-primary" type="submit" disabled={pending}>
                    {pending ? 'Saving…' : chain ? 'Save chain' : 'Create chain'}
                </button>
                {saved && <span className="badge badge-ok" role="status">Saved</span>}
                {error && <span className="error" role="alert">{error}</span>}
            </div>
        </form>
    );
}
