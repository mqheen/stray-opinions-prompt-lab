'use client';

import { useState } from 'react';
import { createClient } from '@/app/lib/supabase/client';

export function SignInButton() {
    const [pending, setPending] = useState(false);

    async function signIn() {
        setPending(true);
        const supabase = createClient();
        const { error } = await supabase.auth.signInWithOAuth({
            provider: 'google',
            options: { redirectTo: `${window.location.origin}/auth/callback` },
        });
        if (error) setPending(false);
    }

    return (
        <button className="btn btn-primary" onClick={signIn} disabled={pending}>
            {pending ? 'Redirecting…' : 'Sign in with Google'}
        </button>
    );
}
