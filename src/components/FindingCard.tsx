'use client';

import { useState } from 'react';
import { band, SCORE } from '@/lib/assess';
import { aroundPivot, asPlainText, cite, TYPE_NAME, type Deposition, type ViewType } from '@/lib/format';
import type { Finding, Statement } from '@/lib/types';
import styles from './FindingCard.module.css';

interface Props {
  finding: Finding;
  type: Exclude<ViewType, 'aside'>;
  restored: boolean;
  selected: boolean;
  first: Deposition;
  second: Deposition;
  onSelect: () => void;
  onSetAside: () => void;
}

export function FindingCard({ finding, type, restored, selected, first, second, onSelect, onSetAside }: Props) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(asPlainText(finding, type, first, second));
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }

  return (
    <article
      id={`finding-${finding.id}`}
      className={styles.card}
      data-type={type}
      data-selected={selected || undefined}
    >
      <header className={styles.head}>
        <div>
          <span className="chip">
            {TYPE_NAME[type]}
            {restored && ' · restored by you'}
          </span>
          <h3 className={styles.topic}>{finding.topic}</h3>
        </div>
        <Confidence value={finding.confidence} />
      </header>

      <p className={styles.summary}>{finding.summary}</p>

      <div className={styles.quotes}>
        <Quote name="First deposition" statement={finding.first} onShow={onSelect} />
        <Quote name="Second deposition" statement={finding.second} onShow={onSelect} />
      </div>

      {finding.gap && <p className={styles.note}>Measured from the two statements: {finding.gap}.</p>}

      {finding.premises.length > 0 && (
        <div className={styles.premises}>
          <h4>These conflict only if</h4>
          <ol>
            {finding.premises.map((premise) => (
              <li key={premise}>{premise}</li>
            ))}
          </ol>
        </div>
      )}

      {finding.innocentReading && (
        <p className={styles.note}>
          <strong>Possible explanation from the witness.</strong> {finding.innocentReading}
        </p>
      )}

      <details className={styles.score}>
        <summary>How this score was worked out</summary>
        <ScoreTable finding={finding} />
      </details>

      <footer className={`${styles.actions} no-print`}>
        <button className="button button-quiet" onClick={onSelect}>
          Show in transcripts
        </button>
        <button className="button button-quiet" onClick={copy}>
          {copied ? 'Copied' : 'Copy with citations'}
        </button>
        <button className="button button-quiet" onClick={onSetAside}>
          Set aside
        </button>
      </footer>
    </article>
  );
}

function Confidence({ value }: { value: number }) {
  return (
    <div className={styles.confidence} role="img" aria-label={`Confidence ${value} out of 100, ${band(value)}`}>
      <span className="eyebrow">Confidence</span>
      <span className={styles.value}>
        {value}
        <small>{band(value)}</small>
      </span>
      <span className={styles.meter}>
        <span style={{ width: `${value}%` }} />
      </span>
    </div>
  );
}

function Quote({ name, statement, onShow }: { name: string; statement: Statement; onShow: () => void }) {
  const [before, pivot, after] = aroundPivot(statement);
  return (
    <button type="button" className={styles.quote} onClick={onShow} title="Show in transcripts">
      <span className="eyebrow">
        {name} · {cite(statement)}
      </span>
      {statement.question && <span className={styles.question}>Q. {statement.question}</span>}
      <span className={styles.answer}>
        “{before}
        {pivot && <mark>{pivot}</mark>}
        {after}”
      </span>
    </button>
  );
}

function ScoreTable({ finding }: { finding: Finding }) {
  return (
    <table className={styles.table}>
      <tbody>
        <tr>
          <th scope="row">Every finding starts at</th>
          <td>{SCORE.start}</td>
        </tr>
        {finding.steps.map((step) => (
          <tr key={step.label}>
            <th scope="row">
              {step.label}
              <span className={styles.source}>{step.source === 'code' ? 'Checked in code' : 'Model’s reading'}</span>
              {step.detail && <small>{step.detail}</small>}
            </th>
            <td>−{Math.abs(step.points)}</td>
          </tr>
        ))}
        {finding.steps.length === 0 && (
          <tr>
            <th scope="row">No check found a weakness</th>
            <td>0</td>
          </tr>
        )}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row">Confidence</th>
          <td>{finding.confidence}</td>
        </tr>
      </tfoot>
    </table>
  );
}
