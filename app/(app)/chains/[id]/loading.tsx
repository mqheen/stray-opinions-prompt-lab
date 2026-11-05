export default function Loading() {
    return (
        <div className="stack" aria-busy="true" aria-label="Loading chain">
            <div className="skeleton" style={{ height: 40, width: 280 }} />
            <div className="split">
                <div className="stack">{[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 140 }} />)}</div>
                <div className="stack"><div className="skeleton" style={{ height: 280 }} /><div className="skeleton" style={{ height: 120 }} /></div>
            </div>
        </div>
    );
}
