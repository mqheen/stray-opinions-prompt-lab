import { SignInButton } from './SignInButton';

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
    const { error } = await searchParams;

    return (
        <main className="center-screen">
            <div className="card center-card">
                <h1>Bodega Chains</h1>
                <SignInButton />
                <p className="muted">Admins only.</p>
                {error && <p className="error">Sign-in failed. Try again.</p>}
            </div>
        </main>
    );
}
