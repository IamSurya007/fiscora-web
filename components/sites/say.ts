import toast from 'react-hot-toast';

/**
 * A short "done" message. One at a time, and never with an amount: it can still
 * be on screen when the user opens the client's statement.
 */
export const say = (message: string) => toast.success(message, { id: 'sites' });
