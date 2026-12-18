'use client';

import { useMemo, useState } from 'react';
import { cite, RULE_NAME, TYPE_NAME, type Deposition, type ViewType } from '@/lib/format';
import type { AnalysisResult, Finding } from '@/lib/types';
import { FindingCard } from './FindingCard';
import styles from './Review.module.css';
import { TranscriptPane, type Mark } from './TranscriptPane';

type Override = 'aside' | 'restored';

interface View {
  finding: Finding;
  type: ViewType;
  /** Why it is set aside. */
  tag: string | null;
  reason: string | null;
  restored: boolean;
  canRestore: boolean;
}

/** The tool's decision, unless the reviewer has overruled it. */
function toView(finding: Finding, override: Override | undefined): View {
  if (override === 'aside') {
    return { finding, type: 'aside', tag: 'Set aside by you', reason: null, restored: false, canRestore: true };
  }
  if (override === 'restored' && finding.kind) {
    return { finding, type: finding.kind, tag: null, reason: null, restored: true, canRestore: false };
  }
  if (finding.type === 'false_positive') {
    return {
      finding,
      type: 'aside',
      tag: finding.dismissal ? RULE_NAME[finding.dismissal.rule] : null,
      reason: finding.dismissal?.reason ?? null,
      restored: false,
      canRestore: finding.kind !== null,
    };
  }
  return { finding, type: finding.type, tag: null, reason: null, restored: false, canRestore: false };
}

const SECTIONS = [
  {
    type: 'direct',
    title: 'Direct contradictions',
    blurb: 'The two statements cannot both be true as spoken.',
  },
  {
    type: 'inferential',
    title: 'Inferential contradictions',
    blurb: 'Each statement is plausible alone. They conflict once the listed premises are accepted.',
  },
] as const;

interface Props {
  result: AnalysisResult;
  first: Deposition;
  second: Deposition;
}

export function Review({ result, first, second }: Props) {
  const [overrides, setOverrides] = useState<Record<string, Override>>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [asideOpen, setAsideOpen] = useState(false);

  const views = useMemo(
    () => result.findings.map((finding) => toView(finding, overrides[finding.id])),
    [result.findings, overrides],
  );
  const aside = views.filter((view) => view.type === 'aside');
  const count = (type: ViewType) => views.filter((view) => view.type === type).length;

  const marks = (which: 'first' | 'second'): Mark[] =>
    views.map((view) => ({
      id: view.finding.id,
      type: view.type,
      from: view.finding[which].startLine,
      to: view.finding[which].endLine,
    }));

  function override(id: string, value: Override | null) {
    setOverrides((current) => {
      const next = { ...current };
      if (value) next[id] = value;
      else delete next[id];
      return next;
    });
  }

  /** Clicking a line in a transcript brings its finding into view. */
  function reveal(id: string) {
    setSelectedId(id);
    if (views.find((view) => view.finding.id === id)?.type === 'aside') setAsideOpen(true);
    requestAnimationFrame(() =>
      document.getElementById(`finding-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }),
    );
  }

  function jump(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <div className={styles.review}>
      <header className={styles.summary}>
        <div>
          <p className="eyebrow">Comparison</p>
          <h1>
            {first.label.trim() || 'First deposition'} <span>against</span> {second.label.trim() || 'Second deposition'}
          </h1>
          <p className={styles.meta}>
            {result.exchanges.first} answers compared with {result.exchanges.second}.{' '}
            {result.mode === 'demo' ? 'Sample case: the model’s reply was recorded in advance. Nothing was sent to Anthropic.' : `Read by ${result.model}.`}
            {result.unverified > 0 &&
              ` ${result.unverified} reported ${result.unverified === 1 ? 'difference was' : 'differences were'} dropped because the quote could not be found in the transcript.`}
          </p>
        </div>
        <nav className={`${styles.counts} no-print`} aria-label="Findings by type">
          {(['direct', 'inferential', 'aside'] as const).map((type) => (
            <button
              key={type}
              className={styles.count}
              data-type={type}
              onClick={() => {
                if (type === 'aside') setAsideOpen(true);
                requestAnimationFrame(() => jump(`section-${type}`));
              }}
            >
              <strong>{count(type)}</strong>
              {type === 'aside' ? 'Not contradictions' : TYPE_NAME[type]}
            </button>
          ))}
        </nav>
      </header>

      <div className={styles.columns}>
        <div className={styles.findings}>
          {SECTIONS.map((section) => {
            const items = views.filter((view) => view.type === section.type);
            return (
              <section key={section.type} id={`section-${section.type}`} className={styles.section} data-type={section.type}>
                <div className={styles.sectionHead}>
                  <h2>
                    {section.title} <span>{items.length}</span>
                  </h2>
                  <p>{section.blurb}</p>
                </div>
                {items.length === 0 && <p className={styles.none}>None found.</p>}
                {items.map((view) => (
                  <FindingCard
                    key={view.finding.id}
                    finding={view.finding}
                    type={section.type}
                    restored={view.restored}
                    selected={view.finding.id === selectedId}
                    first={first}
                    second={second}
                    onSelect={() => setSelectedId(view.finding.id)}
                    onSetAside={() => override(view.finding.id, view.restored ? null : 'aside')}
                  />
                ))}
              </section>
            );
          })}

          <section id="section-aside" className={styles.section} data-type="aside">
            <button
              className={styles.asideToggle}
              aria-expanded={asideOpen}
              onClick={() => setAsideOpen((open) => !open)}
            >
              <span className={styles.caret} aria-hidden="true" />
              <span>
                <strong>
                  Not contradictions <span>{aside.length}</span>
                </strong>
                <small>
                  Each item shows the reason it was set aside.
                </small>
              </span>
            </button>

            {asideOpen && aside.length === 0 && <p className={styles.none}>Nothing was set aside.</p>}
            {asideOpen && aside.length > 0 && (
              <ul className={styles.asideList}>
                {aside.map((view) => (
                  <AsideRow
                    key={view.finding.id}
                    view={view}
                    selected={view.finding.id === selectedId}
                    onSelect={() => setSelectedId(view.finding.id)}
                    onRestore={() => override(view.finding.id, overrides[view.finding.id] === 'aside' ? null : 'restored')}
                  />
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className={`${styles.transcripts} no-print`} aria-label="Transcripts">
          <TranscriptPane
            title="First deposition"
            label={first.label}
            text={first.text}
            marks={marks('first')}
            selectedId={selectedId}
            onSelect={reveal}
          />
          <TranscriptPane
            title="Second deposition"
            label={second.label}
            text={second.text}
            marks={marks('second')}
            selectedId={selectedId}
            onSelect={reveal}
          />
        </aside>
      </div>
    </div>
  );
}

interface AsideRowProps {
  view: View;
  selected: boolean;
  onSelect: () => void;
  onRestore: () => void;
}

function AsideRow({ view, selected, onSelect, onRestore }: AsideRowProps) {
  const { finding } = view;
  return (
    <li id={`finding-${finding.id}`} className={styles.asideRow} data-selected={selected || undefined}>
      <div className={styles.asideHead}>
        <h3>{finding.topic}</h3>
        {view.tag && <span className="chip">{view.tag}</span>}
      </div>
      <p className={styles.asideQuote}>
        “{finding.first.quote}” <cite>First, {cite(finding.first)}</cite>
      </p>
      <p className={styles.asideQuote}>
        “{finding.second.quote}” <cite>Second, {cite(finding.second)}</cite>
      </p>
      {view.reason && <p className={styles.reason}>{view.reason}</p>}
      <div className={`${styles.asideActions} no-print`}>
        <button className="button button-quiet" onClick={onSelect}>
          Show in transcripts
        </button>
        {view.canRestore && (
          <button className="button button-quiet" onClick={onRestore}>
            Restore as a contradiction
          </button>
        )}
      </div>
    </li>
  );
}
