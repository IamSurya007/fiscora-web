'use client';

import { useId, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import Button from './Button';
import { confirmStore, type OpenRequest } from './confirm';
import { Input } from './Field';
import { useLayer } from './Modal';

const none: OpenRequest[] = [];

/** Draws the questions asked with confirmAction and promptText. */
export default function ConfirmHost() {
  const requests = useSyncExternalStore(confirmStore.subscribe, confirmStore.get, () => none);
  return requests.map((r) => <Dialog key={r.id} request={r} />);
}

function Dialog({ request }: { request: OpenRequest }) {
  const { id, title, body, confirmLabel, cancelLabel = 'Cancel', danger, input } = request;
  const [text, setText] = useState(input?.value ?? '');
  const name = useId();
  const cancel = () => confirmStore.answer(id, null);
  const panelRef = useLayer(true, cancel);

  return createPortal(
    <div className="fixed inset-0 z-60 flex items-center justify-center p-6 print:hidden">
      <div aria-hidden className="animate-fade-in absolute inset-0 bg-navy/40" onClick={cancel} />
      <div
        ref={panelRef}
        tabIndex={-1}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`${name}-title`}
        aria-describedby={`${name}-body`}
        className="surface animate-pop-in relative w-full max-w-[400px] rounded-sheet bg-card p-5 shadow-modal outline-none"
      >
        <h2 id={`${name}-title`} className="text-heading wrap-anywhere">{title}</h2>
        <p id={`${name}-body`} className="mt-1 text-text-secondary wrap-anywhere">{body}</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (!input || text.trim()) confirmStore.answer(id, input ? text.trim() : '');
          }}
        >
          {input && (
            <Input
              data-autofocus
              className="mt-4"
              label={input.label}
              maxLength={input.maxLength}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          )}
          <div className="mt-6 flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={cancel} data-autofocus={input ? undefined : true}>
              {cancelLabel}
            </Button>
            <Button type="submit" variant={danger ? 'danger' : 'primary'} disabled={!!input && !text.trim()}>
              {confirmLabel}
            </Button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
