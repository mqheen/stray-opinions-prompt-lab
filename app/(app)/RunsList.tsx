import Link from 'next/link';
import { fmtDateTime, fmtDuration, fullName } from '@/app/lib/format';
import type { RunRow } from '@/app/lib/types';

// Where cats are managed (bodega-admin). Override with NEXT_PUBLIC_ADMIN_URL.
const ADMIN_URL = process.env.NEXT_PUBLIC_ADMIN_URL ?? 'http://localhost:3001';

const STATUS_BADGE: Record<string, string> = { succeeded: 'badge-ok', failed: 'badge-bad', running: 'badge-warn' };

export function RunsList({ runs, showChain }: { runs: RunRow[]; showChain?: boolean }) {
    if (!runs.length) return <p className="card muted">No runs yet.</p>;

    return (
        <div className="stack">
            {runs.map((r) => {
                const responses = [...r.llm_responses].sort((a, b) => a.created_at.localeCompare(b.created_at));
                return (
                    <details key={r.id} className="card">
                        <summary>
                            <span className="row" style={{ display: 'inline-flex' }}>
                                <span>{fmtDateTime(r.started_at)}</span>
                                <span className={`badge ${STATUS_BADGE[r.status] ?? ''}`}>{r.status}</span>
                                <span className="muted small">{fmtDuration(r.duration_ms)}</span>
                                <span className="muted small">by {fullName(r.profiles)}</span>
                                {showChain && (
                                    r.chain_id && r.prompt_chains
                                        ? <Link href={`/chains/${r.chain_id}`}>{r.prompt_chains.name}</Link>
                                        : <span className="muted small">(chain deleted)</span>
                                )}
                            </span>
                        </summary>

                        <div className="stack" style={{ marginTop: '0.75rem' }}>
                            <p className="small muted">
                                {r.kind} · inputs: <code>{JSON.stringify(r.inputs ?? {})}</code>
                            </p>
                            {r.generations && (
                                <p>
                                    Cat: <a href={`${ADMIN_URL}/cats`} target="_blank" rel="noreferrer">
                                        #{r.generations.id} {r.generations.cat_name}
                                    </a> {r.generations.is_published ? '' : <span className="badge">draft</span>}
                                </p>
                            )}
                            {r.error && <p className="error small">{r.error}</p>}
                            {!responses.length && <p className="muted small">No step responses logged.</p>}
                            {responses.map((x) => (
                                <div key={x.id} className="run-step">
                                    <p><b>{x.prompt_chain_steps ? `${x.prompt_chain_steps.step_order}. ${x.prompt_chain_steps.name}` : 'Step (deleted)'}</b>{' '}
                                        <span className="muted small">{fmtDuration(x.latency_ms)}</span></p>
                                    <p className="small muted">Prompt sent</p>
                                    <pre className="pre mono">{x.prompt_sent ?? '—'}</pre>
                                    <p className="small muted">Response</p>
                                    <pre className="pre mono">{x.response_text ?? '—'}</pre>
                                    {x.error && <p className="error small">{x.error}</p>}
                                </div>
                            ))}
                        </div>
                    </details>
                );
            })}
        </div>
    );
}
