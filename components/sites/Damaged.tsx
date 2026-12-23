'use client';

import { useState } from 'react';
import { EMPTY_BOOK } from '@/lib/sites/book';
import { today } from '@/lib/sites/format';
import { store } from '@/lib/sites/store';
import { RestoreButton, saveFile } from './Backup';
import { button, Confirm, Notice, Title } from './ui';

/** Shown instead of any figures when the saved data cannot be read. */
export default function Damaged({ raw, reason }: { raw: string; reason: string }) {
  const [asking, setAsking] = useState(false);
  return (
    <div className="space-y-4">
      <Title>Your saved data could not be read</Title>
      <Notice tone="error">
        <p>{reason}.</p>
        <p>Nothing has been deleted or changed. The damaged data is still in this browser.</p>
      </Notice>
      <p>If you have a backup file, restore it. Before that, you can save a copy of the damaged data, so someone can try to repair it.</p>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <RestoreButton current={null} />
        <button type="button" className={button()} onClick={() => saveFile(raw, `site-money-book-damaged-${today()}.json`)}>
          Save a copy of the damaged data
        </button>
        <button type="button" className={button('danger')} onClick={() => setAsking(true)}>Start with an empty book</button>
      </div>
      {asking && (
        <Confirm
          title="Start with an empty book?"
          confirmLabel="Start empty"
          onClose={() => setAsking(false)}
          onConfirm={() => {
            const result = store.replaceAll(EMPTY_BOOK);
            if (!result.ok) return result.message;
          }}
        >
          <p>Your earlier sites will no longer show here. A copy of the damaged data stays in this browser, but this page cannot open it.</p>
        </Confirm>
      )}
    </div>
  );
}
