'use client';

import { useState } from 'react';
import { Switch } from '@/components/ui/Field';
import { notify } from '@/lib/notify';

const supported = () => typeof window !== 'undefined' && 'Notification' in window;

export default function FCMToggle() {
  const [busy, setBusy] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>(() => (supported() ? Notification.permission : 'default'));
  const on = permission === 'granted';

  const change = async (next: boolean) => {
    if (!supported()) return notify.error('This browser does not support notifications.');
    // A page can ask for this permission but cannot give it back.
    if (!next) return notify.error("To turn this off, open your browser's settings for this site.");
    if (permission === 'denied') return notify.error("Notifications are blocked. Allow them in your browser's settings for this site.");
    setBusy(true);
    try {
      // Web push isn't wired up yet. Don't PATCH a placeholder FCM token: the
      // user has one token slot, and overwriting it stopped alerts reaching
      // their phone.
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result === 'granted') notify.success('Notifications allowed');
      else notify.error('Notifications were not allowed.');
    } catch {
      notify.error("Couldn't turn on notifications.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Switch
      id="fcm-enable-btn"
      label="Browser notifications"
      hint="Budget and loan alerts arrive in the mobile app."
      checked={on}
      disabled={busy}
      onChange={(next) => void change(next)}
    />
  );
}
