'use client';

import { useEffect, useMemo, useRef } from 'react';
import type { ViewType } from '@/lib/format';
import styles from './TranscriptPane.module.css';

export interface Mark {
  id: string;
  type: ViewType;
  from: number;
  to: number;
}

interface Props {
  title: string;
  label: string;
  text: string;
  marks: Mark[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

/** The transcript with line numbers. Cited lines are tinted by finding type and can be clicked. */
export function TranscriptPane({ title, label, text, marks, selectedId, onSelect }: Props) {
  const body = useRef<HTMLDivElement>(null);
  const lines = useMemo(() => text.replace(/\r\n?/g, '\n').split('\n'), [text]);

  const markAt = useMemo(() => {
    const map = new Map<number, Mark>();
    for (const mark of marks) {
      for (let line = mark.from; line <= mark.to; line++) {
        if (!map.has(line) || mark.id === selectedId) map.set(line, mark);
      }
    }
    return map;
  }, [marks, selectedId]);

  const selected = marks.find((mark) => mark.id === selectedId);
  const target = selected?.from;

  useEffect(() => {
    const pane = body.current;
    if (!pane || target === undefined) return;
    const row = pane.querySelector<HTMLElement>(`[data-line="${target}"]`);
    if (row) pane.scrollTo({ top: row.offsetTop - pane.clientHeight / 3, behavior: 'smooth' });
  }, [target, selectedId]);

  return (
    <section className={styles.pane}>
      <header className={styles.head}>
        <h2>{title}</h2>
        {label && <span>{label}</span>}
      </header>
      <div className={styles.body} ref={body}>
        {lines.map((line, index) => {
          const number = index + 1;
          const mark = markAt.get(number);
          const content = (
            <>
              <span className={styles.number}>{number}</span>
              <span className={styles.content}>{line}</span>
            </>
          );
          return mark ? (
            <button
              type="button"
              key={number}
              className={styles.line}
              data-line={number}
              data-type={mark.type}
              data-selected={mark.id === selectedId || undefined}
              onClick={() => onSelect(mark.id)}
            >
              {content}
            </button>
          ) : (
            <div key={number} className={styles.line} data-line={number}>
              {content}
            </div>
          );
        })}
      </div>
    </section>
  );
}
