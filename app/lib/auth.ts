import { cache } from 'react';
import { createClient } from '@/app/lib/supabase/server';

// One lookup per request, shared by the layout and its pages.
export const getSessionProfile = cache(async () => {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { supabase, user: null, profile: null };

    const { data: profile } = await supabase
        .from('profiles')
        .select('first_name, last_name, avatar_url, is_superadmin')
        .eq('id', user.id)
        .maybeSingle();

    return { supabase, user, profile };
});

// Server Actions and route handlers re-check the flag themselves instead of
// trusting that the caller came through the layout.
export async function requireAdmin() {
    const { supabase, user, profile } = await getSessionProfile();
    if (!user || profile?.is_superadmin !== true) return null;
    return { supabase, user };
}
