import toast from 'react-hot-toast';

/** One short message at a time; a new one takes the place of the last. */
export const notify = {
  success: (message: string) => toast.success(message, { id: 'app' }),
  error: (message: string) => toast.error(message, { id: 'app' }),
  /** A message with something to press, such as Undo, for 8 seconds. */
  action: (message: string, label: string, onPress: () => void) =>
    toast.success(
      <span className="flex items-center gap-4">
        <span className="min-w-0 flex-1">{message}</span>
        <button
          type="button"
          data-toast-action
          onClick={() => {
            toast.dismiss('app');
            onPress();
          }}
          className="tap shrink-0 font-semibold text-white underline underline-offset-2 focus-visible:outline-white"
        >
          {label}
        </button>
      </span>,
      { id: 'app', duration: 8000 },
    ),
};
