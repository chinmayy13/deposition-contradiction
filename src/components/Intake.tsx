'use client';

import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import type { Deposition } from '@/lib/format';
import { SAMPLE } from '@/lib/sample';
import { parseTranscript } from '@/lib/transcript';
import styles from './Intake.module.css';

interface Props {
  first: Deposition;
  second: Deposition;
  onFirst: (value: Deposition) => void;
  onSecond: (value: Deposition) => void;
  busy: boolean;
  error: string | null;
  onCompare: () => void;
  onCancel: () => void;
}

export function Intake({ first, second, onFirst, onSecond, busy, error, onCompare, onCancel }: Props) {
  const ready = first.text.trim() !== '' && second.text.trim() !== '';
  const hasText = first.text !== '' || second.text !== '';
  const seconds = useElapsed(busy);

  return (
    <div className={styles.intake}>
      <div className={styles.intro}>
        <h1>Compare two depositions of the same witness</h1>
        <p>
          Paste or upload both transcripts. Every place where the testimony changed is checked against the text and
          sorted into direct contradictions, inferential contradictions, and differences that are not contradictions.
        </p>
      </div>

      <div className={styles.panels}>
        <TranscriptField which="first" title="First deposition" value={first} onChange={onFirst} disabled={busy} />
        <TranscriptField which="second" title="Second deposition" value={second} onChange={onSecond} disabled={busy} />
      </div>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      <div className={styles.actions}>
        {busy ? (
          <>
            <span className={styles.progress} role="status">
              <span className={styles.spinner} aria-hidden="true" />
              Comparing the testimony. {seconds}s
            </span>
            <button className="button" onClick={onCancel}>
              Cancel
            </button>
          </>
        ) : (
          <>
            <button className="button button-primary" onClick={onCompare} disabled={!ready}>
              Compare depositions
            </button>
            <button
              className="button"
              onClick={() => {
                onFirst(SAMPLE.first);
                onSecond(SAMPLE.second);
              }}
            >
              Load sample case
            </button>
            {hasText && (
              <button
                className="button button-quiet"
                onClick={() => {
                  onFirst({ label: '', text: '' });
                  onSecond({ label: '', text: '' });
                }}
              >
                Clear both
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

interface FieldProps {
  which: 'first' | 'second';
  title: string;
  value: Deposition;
  onChange: (value: Deposition) => void;
  disabled: boolean;
}

function TranscriptField({ which, title, value, onChange, disabled }: FieldProps) {
  const picker = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const answers = useMemo(
    () => (value.text.trim() ? parseTranscript(which, value.text).exchanges.length : 0),
    [which, value.text],
  );

  async function load(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith('text/') && !/\.(txt|text)$/i.test(file.name)) {
      setProblem('Only plain-text files can be uploaded. For a PDF or Word transcript, paste the text instead.');
      return;
    }
    setProblem(null);
    onChange({ label: value.label || file.name.replace(/\.[^.]+$/, ''), text: await file.text() });
  }

  function drop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    if (!disabled) void load(event.dataTransfer.files[0]);
  }

  return (
    <section
      className={styles.panel}
      data-dragging={dragging || undefined}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={drop}
    >
      <div className={styles.panelHead}>
        <h2>{title}</h2>
        <input
          className={styles.label}
          value={value.label}
          onChange={(event) => onChange({ ...value, label: event.target.value })}
          placeholder="Date or label (optional)"
          aria-label={`${title}: date or label`}
          disabled={disabled}
        />
      </div>

      <textarea
        className={styles.text}
        value={value.text}
        onChange={(event) => onChange({ ...value, text: event.target.value })}
        placeholder={'Q. Where were you on the night of March 3rd?\nA. I was home all night.'}
        aria-label={`${title}: transcript text`}
        spellCheck={false}
        disabled={disabled}
      />

      <div className={styles.panelFoot}>
        <button className="button button-quiet" onClick={() => picker.current?.click()} disabled={disabled}>
          Upload a .txt file
        </button>
        <input
          ref={picker}
          type="file"
          accept=".txt,text/plain"
          hidden
          onChange={(event) => {
            void load(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
        <span className={styles.count}>
          {problem ?? (answers > 0 ? `${answers} ${answers === 1 ? 'answer' : 'answers'} found` : 'or drop one here')}
        </span>
      </div>
    </section>
  );
}

function useElapsed(running: boolean): number {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!running) return;
    setSeconds(0);
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [running]);
  return seconds;
}
