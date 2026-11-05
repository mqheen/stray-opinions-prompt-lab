export default function Loading() {
    return (
        <div className="stack" aria-busy="true" aria-label="Loading">
            <div className="skeleton" style={{ height: 40, width: 260 }} />
            <div className="skeleton" style={{ height: 36, width: 380, maxWidth: '100%' }} />
            <div className="stack">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="skeleton" style={{ height: 48 }} />)}</div>
        </div>
    );
}
