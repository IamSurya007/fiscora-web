'use client';

import { useState } from 'react';
import { Avatar, useAccount } from '@/components/layout/account';
import PageHeader from '@/components/layout/PageHeader';
import FCMToggle from '@/components/settings/FCMToggle';
import PrivacySection, { DeleteAccount } from '@/components/settings/PrivacySection';
import SheetsWidget from '@/components/settings/SheetsWidget';
import Button from '@/components/ui/Button';
import { SectionCard } from '@/components/ui/Card';
import { useAuth } from '@/context/AuthContext';
import { notify } from '@/lib/notify';

const memberSince = (created?: string | null) => {
  const date = created ? new Date(created) : undefined;
  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString('en-IN', { month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })
    : undefined;
};

export default function SettingsView() {
  const { user } = useAuth();
  const { name, email, photo, signOut } = useAccount();
  const since = memberSince(user?.metadata?.creationTime);
  return (
    <>
      <PageHeader title="Settings" />
      <div className="space-y-3 md:space-y-4">
        <section aria-label="Profile" className="card flex items-center gap-4 p-4">
          <Avatar name={name} photo={photo} size={56} />
          <div className="min-w-0">
            <p className="line-clamp-2 text-heading wrap-anywhere">{name}</p>
            <p className="truncate text-text-secondary" title={email}>{email}</p>
            {since && <p className="text-caption text-text-secondary">Member since {since}</p>}
          </div>
        </section>
        <div className="grid grid-cols-1 items-start gap-3 md:gap-4 lg:grid-cols-2">
          <div className="space-y-3 md:space-y-4">
            <SectionCard title="Notifications">
              <div className="px-4 pb-3"><FCMToggle /></div>
            </SectionCard>
            <SheetsWidget />
          </div>
          <div className="space-y-3 md:space-y-4">
            <PrivacySection />
            <SectionCard title="Security">
              <p className="px-4 pb-4 text-text-secondary">You sign in through Google Firebase. Fiscora never sees or stores your password.</p>
            </SectionCard>
            {/* Development builds only. The ID token is a live bearer credential. */}
            {process.env.NODE_ENV !== 'production' && <DeveloperToken />}
          </div>
        </div>
        <section aria-label="Sign out" className="card">
          <button type="button" onClick={signOut} id="settings-sign-out-btn" className="min-h-12 w-full rounded-card font-medium hover:bg-row-hover focus-visible:-outline-offset-2">
            Sign out
          </button>
        </section>
        <DeleteAccount />
      </div>
    </>
  );
}

function DeveloperToken() {
  const { user } = useAuth();
  const [copying, setCopying] = useState(false);
  const copy = async () => {
    if (!user) return;
    setCopying(true);
    try {
      await navigator.clipboard.writeText(await user.getIdToken(true));
      notify.success('Token copied');
    } catch {
      notify.error("Couldn't copy the token.");
    } finally {
      setCopying(false);
    }
  };
  return (
    <SectionCard title="Developer options">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 pb-4">
        <p className="min-w-0 flex-1 basis-40 text-text-secondary">Your Firebase ID token, for trying the API by hand.</p>
        <Button type="button" variant="secondary" size="sm" loading={copying} onClick={() => void copy()} id="copy-token-btn">
          Copy token
        </Button>
      </div>
    </SectionCard>
  );
}
