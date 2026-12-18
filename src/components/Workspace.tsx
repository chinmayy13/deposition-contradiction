'use client';

import { useRef, useState } from 'react';
import type { Deposition } from '@/lib/format';
import type { AnalysisResult } from '@/lib/types';
import { Intake } from './Intake';
import { Review } from './Review';
import styles from './Workspace.module.css';

const EMPTY: Deposition = { label: '', text: '' };

export function Workspace({ live }: { live: boolean }) {
  const [first, setFirst] = useState(EMPTY);
  const [second, setSecond] = useState(EMPTY);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);

  async function compare() {
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ first: first.text, second: second.text }),
        signal: controller.signal,
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setError(data?.error ?? 'The server returned an unexpected response. Try again.');
        return;
      }
      setResult(data);
      window.scrollTo(0, 0);
    } catch {
      if (!controller.signal.aborted) setError('Could not reach the server. Check that the app is still running.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.app}>
      <header className={styles.topbar}>
        <div className={styles.brand}>
          <span className={styles.mark} aria-hidden="true">
            §
          </span>
          <span>Deposition Contradiction Review</span>
        </div>
        {result && (
          <div className={`${styles.topActions} no-print`}>
            <button className="button" onClick={() => setResult(null)}>
              Edit transcripts
            </button>
            <button className={`button ${styles.printButton}`} onClick={() => window.print()}>
              Print
            </button>
          </div>
        )}
      </header>

      {!live && (
        <p className={`${styles.notice} no-print`} role="status">
          <strong>Sample mode.</strong> No Anthropic API key is set, so this copy can only run the built-in sample case,
          replaying a model reply recorded in advance. Set <code>ANTHROPIC_API_KEY</code> and restart to analyze your own transcripts.
        </p>
      )}

      <main className={styles.main}>
        {result ? (
          <Review result={result} first={first} second={second} />
        ) : (
          <Intake
            first={first}
            second={second}
            onFirst={setFirst}
            onSecond={setSecond}
            busy={busy}
            error={error}
            onCompare={compare}
            onCancel={() => request.current?.abort()}
          />
        )}
      </main>

      <footer className={styles.footer}>
        Findings are leads for review. Check each one against the certified transcript before relying on it. Transcripts
        are sent to Anthropic for analysis and are not stored by this application.
      </footer>
    </div>
  );
}
