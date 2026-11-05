import { ChainForm } from '../ChainForm';

export default function NewChainPage() {
    return (
        <>
            <h1>New chain</h1>
            <div className="card" style={{ maxWidth: 720 }}>
                <ChainForm />
            </div>
        </>
    );
}
