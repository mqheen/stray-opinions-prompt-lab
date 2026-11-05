const CLASS: Record<string, string> = {
    running: 'pill-running', succeeded: 'pill-succeeded', done: 'pill-succeeded', failed: 'pill-failed',
};

// pending / skipped fall through to the grey default.
export function StatusPill({ status }: { status: string }) {
    return <span className={`pill ${CLASS[status] ?? ''}`}>{status === 'running' ? 'running…' : status}</span>;
}
