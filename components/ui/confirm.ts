export interface ConfirmRequest {
  /** Names the thing: "Delete HDFC Bank?" */
  title: string;
  /** What happens, and whether it can be undone. */
  body: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  /** Asks for a line of text as well; the answer is what was typed. */
  input?: { label: string; value: string; maxLength?: number };
}

export interface OpenRequest extends ConfirmRequest {
  id: number;
  resolve: (answer: string | null) => void;
}

let queue: OpenRequest[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const publish = (next: OpenRequest[]) => {
  queue = next;
  listeners.forEach((l) => l());
};

export const confirmStore = {
  get: () => queue,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  answer(id: number, answer: string | null) {
    const request = queue.find((r) => r.id === id);
    publish(queue.filter((r) => r.id !== id));
    request?.resolve(answer);
  },
};

const ask = (request: ConfirmRequest) =>
  new Promise<string | null>((resolve) => publish([...queue, { ...request, id: nextId++, resolve }]));

/** Asks in the shared dialog; true only when the user confirms. Replaces window.confirm. */
export const confirmAction = async (request: ConfirmRequest) => (await ask(request)) !== null;

/** Asks for a line of text; null when cancelled. Replaces window.prompt. */
export const promptText = (request: ConfirmRequest & { input: NonNullable<ConfirmRequest['input']> }) => ask(request);
