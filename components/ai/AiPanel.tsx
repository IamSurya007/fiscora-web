'use client';

import clsx from 'clsx';
import { ArrowLeft, ArrowUp, History, Maximize2, MessageSquare, Minimize2, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import Button, { IconButton } from '@/components/ui/Button';
import { confirmAction, promptText } from '@/components/ui/confirm';
import Menu from '@/components/ui/Menu';
import { useLayer } from '@/components/ui/Modal';
import { EmptyState, ErrorState, RowsSkeleton, Skeleton } from '@/components/ui/States';
import { useHideAmounts } from '@/context/HideAmountsContext';
import { daysUntil, istDate } from '@/lib/dates';
import { maskAmounts, mayHoldAmounts } from '@/lib/maskAmounts';
import { notify } from '@/lib/notify';
import {
  askRagQuestion, deleteConversation, getConversationMessages, listConversations, RagError, renameConversation,
  type ChatConversationSummary, type RagChatMessage, type RagSource,
} from '@/lib/rag';
import { useMedia } from '@/lib/useGet';
import FormattedMarkdown from './FormattedMarkdown';

const LAST_CONVERSATION_KEY = 'fiscora.ai.lastConversationId';
/** What the API accepts. */
const MIN_LENGTH = 3;
const MAX_LENGTH = 500;

function readLastConversationId(): string | null {
  try {
    return window.localStorage.getItem(LAST_CONVERSATION_KEY);
  } catch {
    return null;
  }
}

function writeLastConversationId(id: string | null) {
  try {
    if (id) window.localStorage.setItem(LAST_CONVERSATION_KEY, id);
    else window.localStorage.removeItem(LAST_CONVERSATION_KEY);
  } catch {
    // Storage unavailable (private mode): history still works, just not restored.
  }
}

const reason = (err: unknown, fallback: string) => (err instanceof RagError ? err.message : fallback);

function groupLabel(iso: string): string {
  const days = -daysUntil(iso);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return 'Previous 7 days';
  if (days < 30) return 'Previous 30 days';
  return new Date(`${istDate(iso)}T00:00:00Z`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

const QUICK_PROMPTS = [
  'What is the 50/30/20 budgeting rule?',
  'How much should I save in an emergency fund?',
  'What is the difference between debt snowball and avalanche?',
  'How do high-yield savings accounts work?',
];

/** One chat on screen. `key` tells a late reply whether its chat is still open. */
interface Chat {
  key: number;
  id: string | null;
  title: string | null;
  messages: RagChatMessage[];
  /** A question on its way to the server. */
  asking?: boolean;
  /** The last question got no answer. */
  failed?: { question: string; reason: string };
  loading?: boolean;
  loadError?: string;
}

const emptyChat = (key: number): Chat => ({ key, id: null, title: null, messages: [] });

export default function AiPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const desktop = useMedia('(min-width: 1024px)');
  const [expanded, setExpanded] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [input, setInput] = useState('');
  const [chat, setChat] = useState<Chat>(() => emptyChat(0));
  const lastKey = useRef(0);
  const asking = useRef<Set<number>>(new Set());
  const restored = useRef(false);

  /** Changes the chat only if it is still the one on screen. */
  const change = useCallback((key: number, update: (c: Chat) => Chat) => setChat((c) => (c.key === key ? update(c) : c)), []);

  const openConversation = useCallback(
    async (id: string, title: string | null) => {
      const key = ++lastKey.current;
      setShowHistory(false);
      setChat({ key, id, title, messages: [], loading: true });
      try {
        const data = await getConversationMessages(id);
        change(key, (c) => ({ ...c, title: data.title, messages: data.messages, loading: false }));
        if (lastKey.current === key) writeLastConversationId(id);
      } catch (err) {
        // The last chat was deleted elsewhere: start fresh without a fuss.
        if (title === null) change(key, () => emptyChat(key));
        else change(key, (c) => ({ ...c, loading: false, loadError: reason(err, "Couldn't open this chat.") }));
      }
    },
    [change],
  );

  // Reopen the last conversation the first time the panel is opened.
  useEffect(() => {
    if (!open || restored.current) return;
    restored.current = true;
    const last = readLastConversationId();
    if (last) void openConversation(last, null);
  }, [open, openConversation]);

  const newChat = () => {
    setChat(emptyChat(++lastKey.current));
    setShowHistory(false);
    writeLastConversationId(null);
  };

  const ask = async (text: string, retry = false) => {
    const question = text.trim();
    const { key, id } = chat;
    if (question.length < MIN_LENGTH || question.length > MAX_LENGTH || asking.current.has(key)) return;
    asking.current.add(key);
    change(key, (c) => ({
      ...c,
      asking: true,
      failed: undefined,
      messages: retry
        ? c.messages
        : [...c.messages, { id: `user-${c.messages.length}`, sender: 'user', text: question, timestamp: new Date() }],
    }));
    if (!retry) setInput('');
    try {
      const data = await askRagQuestion(question, id ?? undefined);
      change(key, (c) => ({
        ...c,
        asking: false,
        id: data.conversationId ?? c.id,
        title: data.conversationTitle ?? c.title,
        messages: [
          ...c.messages,
          {
            id: `ai-${c.messages.length}`,
            sender: 'ai',
            text: data.answer || "I couldn't find an answer to that.",
            sources: data.sources ?? [],
            timestamp: new Date(),
          },
        ],
      }));
      if (data.conversationId && lastKey.current === key) writeLastConversationId(data.conversationId);
    } catch (err) {
      change(key, (c) => ({ ...c, asking: false, failed: { question, reason: reason(err, "Fiscora AI couldn't answer just now.") } }));
    } finally {
      asking.current.delete(key);
    }
  };

  const layer = useLayer(open && !desktop, onClose);
  if (!open) return null;

  const close = () => {
    onClose();
    if (desktop) document.getElementById('ask-ai-btn')?.focus();
  };

  return (
    <div className={clsx('fixed z-40 print:hidden', desktop ? 'bottom-4 right-4 top-4' : 'inset-0')}>
      {!desktop && <div aria-hidden className="animate-fade-in absolute inset-0 bg-navy/40" onClick={close} />}
      <div
        ref={layer}
        tabIndex={-1}
        role="dialog"
        aria-modal={desktop ? undefined : true}
        aria-label="Fiscora AI"
        onKeyDown={(e) => {
          if (desktop && e.key === 'Escape' && !e.defaultPrevented) close();
        }}
        className={clsx(
          'surface flex flex-col bg-card shadow-modal outline-none',
          desktop
            ? clsx('animate-panel-in h-full rounded-sheet', expanded ? 'w-[640px]' : 'w-[400px]')
            : 'animate-sheet-in absolute inset-x-0 bottom-0 top-3 rounded-t-sheet',
        )}
      >
        <div className="flex shrink-0 items-center gap-1 border-b border-border-light py-2 pl-4 pr-2 pointer-coarse:gap-2">
          {showHistory && (
            <IconButton label="Back to chat" className="-ml-2" onClick={() => setShowHistory(false)}>
              <ArrowLeft size={18} aria-hidden />
            </IconButton>
          )}
          <h2 className="min-w-0 flex-1 truncate text-heading">{showHistory ? 'Chat history' : 'Fiscora AI'}</h2>
          <IconButton label="New chat" onClick={newChat}>
            <Plus size={18} aria-hidden />
          </IconButton>
          {!showHistory && (
            <IconButton label="Chat history" onClick={() => setShowHistory(true)}>
              <History size={18} aria-hidden />
            </IconButton>
          )}
          {desktop && (
            <IconButton label="Wide panel" aria-pressed={expanded} onClick={() => setExpanded((e) => !e)}>
              {expanded ? <Minimize2 size={18} aria-hidden /> : <Maximize2 size={18} aria-hidden />}
            </IconButton>
          )}
          <IconButton label="Close" onClick={close}>
            <X size={18} aria-hidden />
          </IconButton>
        </div>

        {showHistory ? (
          <HistoryList
            currentId={chat.id}
            onOpen={(c) => void openConversation(c.id, c.title)}
            onRenamed={(id, title) => setChat((c) => (c.id === id ? { ...c, title } : c))}
            onDeleted={(id) => {
              if (id !== chat.id) return;
              setChat(emptyChat(++lastKey.current));
              writeLastConversationId(null);
            }}
          />
        ) : (
          <>
            <Messages
              chat={chat}
              onAsk={(q) => void ask(q)}
              onRetry={() => chat.failed && void ask(chat.failed.question, true)}
              onReload={() => chat.id && void openConversation(chat.id, chat.title)}
            />
            <Composer value={input} onChange={setInput} onSend={() => void ask(input)} busy={!!chat.asking || !!chat.loading} />
          </>
        )}
      </div>
    </div>
  );
}

function Messages({ chat, onAsk, onRetry, onReload }: { chat: Chat; onAsk: (q: string) => void; onRetry: () => void; onReload: () => void }) {
  const end = useRef<HTMLDivElement>(null);
  const last = useRef<HTMLDivElement>(null);
  const { messages, asking, failed, loading, loadError } = chat;

  useEffect(() => {
    // A long answer is read from its start; anything else shows the newest line.
    if (messages.at(-1)?.sender === 'ai' && !asking && !failed) last.current?.scrollIntoView({ block: 'start' });
    else end.current?.scrollIntoView({ block: 'end' });
  }, [messages, asking, failed]);

  return (
    <div data-body={loadError ? '' : undefined} className="thin-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
      {loadError && <ErrorState what="this chat" onRetry={onReload} />}
      {loading && (
        <div role="status" aria-label="Loading" className="space-y-3">
          <Skeleton className="ml-auto h-9 w-3/5 rounded-card!" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
        </div>
      )}
      {!loading && !loadError && messages.length === 0 && (
        <div>
          <p className="text-text-secondary">
            Ask about your spending, budgets and loans, or how money works. Answers draw on your records and our finance guides.
          </p>
          <ul aria-label="Suggested questions" className="mt-4 space-y-2">
            {QUICK_PROMPTS.map((prompt) => (
              <li key={prompt}>
                <button type="button" onClick={() => onAsk(prompt)} className="min-h-11 w-full rounded-field bg-input-fill px-3 py-2.5 text-left font-medium hover:bg-active-nav">
                  {prompt}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div role="log" aria-label="Chat" className="space-y-4">
        {messages.map((m, i) => (
          <div key={m.id} ref={i === messages.length - 1 ? last : undefined} className={clsx('scroll-mt-4', m.sender === 'user' && 'flex justify-end')}>
            <Message message={m} />
          </div>
        ))}
      </div>
      {asking && (
        <p role="status" className="mt-4 text-text-secondary">
          Looking through your records and guides...
        </p>
      )}
      {failed && (
        <div role="alert" className="mt-4 flex flex-col items-start gap-2">
          <p className="text-expense-red">{failed.reason}</p>
          <Button type="button" size="sm" variant="secondary" onClick={onRetry}>
            Try again
          </Button>
        </div>
      )}
      <div ref={end} />
    </div>
  );
}

function Message({ message: m }: { message: RagChatMessage }) {
  const { hidden } = useHideAmounts();
  const [shown, setShown] = useState(false);
  const covered = hidden && !shown && mayHoldAmounts(m.text);
  const mine = m.sender === 'user';
  return (
    <div className={mine ? 'max-w-[85%] rounded-card bg-navy px-3.5 py-2 text-white whitespace-pre-wrap wrap-anywhere' : 'min-w-0'}>
      {covered ? (
        <span className="flex flex-wrap items-center gap-2">
          <span className={mine ? undefined : 'text-text-secondary'}>{mine ? 'This question may show amounts.' : 'This answer may show amounts.'}</span>
          <button type="button" onClick={() => setShown(true)} className={clsx('tap rounded-full font-medium underline', !mine && 'text-link')}>
            Show
          </button>
        </span>
      ) : mine ? (
        m.text
      ) : (
        <FormattedMarkdown content={m.text} />
      )}
      {!mine && !!m.sources?.length && <Sources sources={m.sources} />}
    </div>
  );
}

function Sources({ sources }: { sources: RagSource[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const unique = sources.filter((s, i) => sources.findIndex((o) => o.docId === s.docId) === i);
  const chosen = unique.find((s) => s.docId === open);
  return (
    <div className="mt-2 text-caption text-text-secondary">
      <div className="flex flex-wrap gap-x-3 gap-y-1 pointer-coarse:gap-y-7">
        <span>Sources:</span>
        {unique.map((s) => (
          <button
            key={s.docId}
            type="button"
            aria-expanded={open === s.docId}
            onClick={() => setOpen(open === s.docId ? null : s.docId)}
            className="tap text-left underline wrap-anywhere hover:text-navy"
          >
            {s.title}
          </button>
        ))}
      </div>
      {chosen && (
        <p className="mt-1 wrap-anywhere">
          From the Fiscora guide &quot;{chosen.title}&quot;
          {chosen.category && `, about ${chosen.category.replace(/[-_]/g, ' ').toLowerCase()}`}.
        </p>
      )}
    </div>
  );
}

function Composer({ value, onChange, onSend, busy }: { value: string; onChange: (v: string) => void; onSend: () => void; busy: boolean }) {
  const box = useRef<HTMLTextAreaElement>(null);
  const length = value.trim().length;
  const note =
    length > MAX_LENGTH
      ? `Use at most ${MAX_LENGTH} characters. This is ${length}.`
      : length > 0 && length < MIN_LENGTH
        ? `Use at least ${MIN_LENGTH} characters.`
        : '';

  useEffect(() => {
    box.current?.focus();
  }, []);

  useEffect(() => {
    // Grows with the text, up to four lines (the max height).
    const el = box.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [value]);

  return (
    <form
      data-body
      onSubmit={(e) => {
        e.preventDefault();
        if (!note && !busy) onSend();
      }}
      className="shrink-0 border-t border-border-light px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3"
    >
      <div className="flex items-end gap-2">
        <textarea
          ref={box}
          rows={1}
          aria-label="Ask a question"
          aria-invalid={length > MAX_LENGTH || undefined}
          aria-describedby="ai-note"
          placeholder="Ask a question"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            e.currentTarget.form?.requestSubmit();
          }}
          className="field thin-scroll max-h-[98px] min-h-10 resize-none pointer-coarse:min-h-11"
        />
        <button
          type="submit"
          aria-label="Send question"
          disabled={length < MIN_LENGTH || length > MAX_LENGTH || busy}
          className="tap mb-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-navy text-white hover:bg-navy/90 disabled:opacity-40"
        >
          <ArrowUp size={18} aria-hidden />
        </button>
      </div>
      <p id="ai-note" role="status" className={clsx('text-caption', note && 'mt-1', length > MAX_LENGTH ? 'text-expense-red' : 'text-text-secondary')}>
        {note}
      </p>
    </form>
  );
}

function HistoryList({
  currentId, onOpen, onRenamed, onDeleted,
}: {
  currentId: string | null;
  onOpen: (c: ChatConversationSummary) => void;
  onRenamed: (id: string, title: string) => void;
  onDeleted: (id: string) => void;
}) {
  const { hidden } = useHideAmounts();
  const [items, setItems] = useState<ChatConversationSummary[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const show = (text: string) => (hidden ? maskAmounts(text) : text);

  const load = useCallback(async (from?: string) => {
    try {
      const page = await listConversations(from);
      setItems((prev) => (from ? [...prev, ...page.items.filter((i) => !prev.some((p) => p.id === i.id))] : page.items));
      setCursor(page.nextCursor);
      setState('ready');
    } catch {
      setState('failed');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const again = (from?: string) => {
    setState('loading');
    void load(from);
  };

  const rename = async (c: ChatConversationSummary) => {
    const title = await promptText({ title: 'Rename chat', body: 'Only you can see this name.', confirmLabel: 'Save', input: { label: 'Name', value: c.title, maxLength: 120 } });
    if (!title || title === c.title) return;
    try {
      await renameConversation(c.id, title);
      setItems((prev) => prev.map((h) => (h.id === c.id ? { ...h, title } : h)));
      onRenamed(c.id, title);
    } catch (err) {
      notify.error(reason(err, "Couldn't rename the chat."));
    }
  };

  const remove = async (c: ChatConversationSummary) => {
    const sure = await confirmAction({ title: `Delete "${show(c.title)}"?`, body: 'This chat will be removed from your history. It cannot be undone.', confirmLabel: 'Delete', danger: true });
    if (!sure) return;
    try {
      await deleteConversation(c.id);
      setItems((prev) => prev.filter((h) => h.id !== c.id));
      onDeleted(c.id);
      notify.success('Chat deleted');
    } catch (err) {
      notify.error(reason(err, "Couldn't delete the chat."));
    }
  };

  return (
    <div data-body className="thin-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain py-2">
      {items.map((c, i) => {
        const label = groupLabel(c.lastMessageAt);
        return (
          <div key={c.id}>
            {(i === 0 || groupLabel(items[i - 1].lastMessageAt) !== label) && (
              <h3 className="px-4 pb-1 pt-3 text-caption font-medium text-text-secondary">{label}</h3>
            )}
            <div className={clsx('flex items-center pr-2 hover:bg-row-hover', c.id === currentId && 'bg-active-nav')}>
              <button type="button" onClick={() => onOpen(c)} aria-current={c.id === currentId || undefined} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2 pl-4 text-left focus-visible:-outline-offset-2">
                <MessageSquare size={18} aria-hidden className="shrink-0 text-text-secondary" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{show(c.title)}</span>
                  {c.preview && <span className="block truncate text-caption text-text-secondary">{show(c.preview)}</span>}
                </span>
              </button>
              <Menu
                label={`Actions for ${show(c.title)}`}
                items={[
                  { label: 'Rename', icon: Pencil, onSelect: () => void rename(c) },
                  { label: 'Delete', icon: Trash2, danger: true, onSelect: () => void remove(c) },
                ]}
              />
            </div>
          </div>
        );
      })}
      {state === 'loading' && <RowsSkeleton rows={items.length ? 1 : 5} />}
      {state === 'failed' && <ErrorState what="your chats" onRetry={() => again(items.length ? (cursor ?? undefined) : undefined)} />}
      {state === 'ready' && items.length === 0 && <EmptyState icon={MessageSquare}>No saved chats yet. Your questions will appear here.</EmptyState>}
      {state === 'ready' && cursor && (
        <div className="flex justify-center p-3">
          <Button type="button" size="sm" variant="secondary" onClick={() => again(cursor)}>
            Load older chats
          </Button>
        </div>
      )}
    </div>
  );
}
