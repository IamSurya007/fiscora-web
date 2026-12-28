import { confirmAction } from '@/components/ui/confirm';
import api, { apiMessage } from './api';
import { notify } from './notify';

/** Asks, deletes and reports. True once the item is gone, so the caller can refresh. */
export async function removeItem({ url, title, body, done, failed }: {
  url: string;
  /** "Delete HDFC Bank?" */
  title: string;
  body: string;
  done: string;
  failed: string;
}): Promise<boolean> {
  if (!(await confirmAction({ title, body, confirmLabel: 'Delete', danger: true }))) return false;
  try {
    await api.delete(url);
  } catch (err) {
    notify.error(apiMessage(err, failed));
    return false;
  }
  notify.success(done);
  return true;
}
