'use client';

import { useRef, useState } from 'react';
import { say } from './say';
import { Download, Upload } from 'lucide-react';
import { parseBook, serialise, type Book } from '@/lib/sites/book';
import { formatDay, toDay, today } from '@/lib/sites/format';
import { store } from '@/lib/sites/store';
import { button, Confirm, Notice } from './ui';
import { count } from './words';

const MAX_FILE_BYTES = 10_000_000;

export function saveFile(content: string, name: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  // Some phones start reading the file a moment after the click.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function BackupButton({ book, label = 'Save a backup file' }: { book: Book; label?: string }) {
  return (
    <button
      type="button"
      className={button()}
      onClick={() => saveFile(serialise(book, new Date().toISOString()), `site-money-book-${today()}.json`)}
    >
      <Download size={20} aria-hidden /> {label}
    </button>
  );
}

const contents = (book: Book) =>
  `${count(book.sites.length, 'site')} and ${count(book.sites.reduce((n, s) => n + s.entries.length, 0), 'entry', 'entries')}`;

function savedOn(savedAt?: string): string {
  const date = new Date(savedAt ?? '');
  return Number.isNaN(date.getTime()) ? '' : `, saved on ${formatDay(toDay(date))}`;
}

/** `current` is null when the saved data is damaged. */
export function RestoreButton({ current }: { current: Book | null }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const [found, setFound] = useState<{ book: Book; savedAt?: string } | null>(null);

  const read = async (file: File) => {
    const fail = (reason: string) => setError(`“${file.name}” could not be restored. ${reason}. Nothing was changed.`);
    if (file.size > MAX_FILE_BYTES) return fail('It is too large to be a Site money book file');
    let raw: string;
    try {
      raw = await file.text();
    } catch {
      return fail('The file could not be opened');
    }
    const parsed = parseBook(raw);
    if (parsed.ok) setFound(parsed);
    else fail(parsed.reason);
  };

  return (
    <>
      <button type="button" className={button()} onClick={() => input.current?.click()}>
        <Upload size={20} aria-hidden /> Restore from a backup file
      </button>
      <input
        ref={input}
        type="file"
        hidden
        aria-label="Backup file"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ''; // so the same file can be chosen again
          setError('');
          if (file) void read(file);
        }}
      />
      {error && <Notice tone="error">{error}</Notice>}
      {found && (
        <Confirm
          title={current?.sites.length ? 'Replace everything?' : 'Restore this backup?'}
          confirmLabel={current?.sites.length ? 'Replace with the backup' : 'Restore the backup'}
          onClose={() => setFound(null)}
          onConfirm={() => {
            const result = store.replaceAll(found.book);
            if (!result.ok) return result.message;
            say('Backup restored');
          }}
        >
          <p>The backup has {contents(found.book)}{savedOn(found.savedAt)}.</p>
          {current === null && <p>It will replace the damaged data. A copy of the damaged data stays in this browser.</p>}
          {!!current?.sites.length && (
            <>
              <p>It will replace what is here now: <strong>{contents(current)}</strong>. Entries that are not in the backup will be lost.</p>
              <BackupButton book={current} label="Save what is here now" />
            </>
          )}
        </Confirm>
      )}
    </>
  );
}
