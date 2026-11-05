import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/app/lib/auth';
import { fullName } from '@/app/lib/format';
import { ShortcutsHelp } from '@/app/components/ShortcutsHelp';
import { ThemeToggle } from '@/app/components/ThemeToggle';
import { signOut } from './actions';

/*
 * Gate layers: proxy.ts only checks that a session exists; this layout checks
 * profiles.is_superadmin; server actions and the run route re-check it; RLS is the backstop.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
    const { user, profile } = await getSessionProfile();
    if (!user) redirect('/login');

    if (profile?.is_superadmin !== true) {
        return (
            <main className="center-screen">
                <div className="card center-card">
                    <h1>Not authorized</h1>
                    <p>
                        You&apos;re signed in as <b>{user.email}</b>, which isn&apos;t an admin account.
                    </p>
                    <form action={signOut}>
                        <button className="btn btn-primary" type="submit">Sign out</button>
                    </form>
                </div>
            </main>
        );
    }

    return (
        <>
            <header className="topbar">
                <Link href="/" className="brand">Bodega <span>Chains</span></Link>
                <nav className="nav" aria-label="Main">
                    <Link href="/">Chains</Link>
                    <Link href="/runs">Runs</Link>
                </nav>
                <span className="spacer" />
                <ShortcutsHelp />
                <ThemeToggle />
                <span className="who">{fullName(profile, user.email ?? 'Admin')}</span>
                <form action={signOut}>
                    <button className="btn btn-sm" type="submit">Sign out</button>
                </form>
            </header>
            <main className="page">{children}</main>
        </>
    );
}
