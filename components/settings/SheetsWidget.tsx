'use client';

import { useEffect, useState } from 'react';
import Button from '@/components/ui/Button';
import { SectionCard } from '@/components/ui/Card';
import { confirmAction } from '@/components/ui/confirm';
import { Input } from '@/components/ui/Field';
import { Async, RowsSkeleton } from '@/components/ui/States';
import api, { apiMessage } from '@/lib/api';
import { dayAndTime } from '@/lib/dates';
import { notify } from '@/lib/notify';
import { useGet } from '@/lib/useGet';

interface SheetsStatus {
  connected: boolean;
  sheetsId?: string;
  lastSyncedAt?: string | null;
}

export default function SheetsWidget() {
  const query = useGet<SheetsStatus>('/sheets/status');
  const [sheetsId, setSheetsId] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [working, setWorking] = useState<'sync' | 'disconnect'>();
  const [problem, setProblem] = useState<string>();

  const handleExchangeCode = async (authCode: string, state: string | null) => {
    setConnecting(true);

    try {
      // The state we sent to Google must come back unchanged (blocks login CSRF).
      const expectedState = sessionStorage.getItem('fiscora_oauth_state');
      sessionStorage.removeItem('fiscora_oauth_state');
      if (!state || !expectedState || state !== expectedState) {
        throw new Error('Google sign-in could not be verified. Please try connecting again.');
      }

      const savedSheetsId = localStorage.getItem('fiscora_sheets_id');
      if (!savedSheetsId) {
        throw new Error('Spreadsheet ID missing from session. Please try connecting again.');
      }

      // The API exchanges the code with Google, so the client secret never
      // reaches the browser. The redirect URI must match the authorize request.
      await api.post('/sheets/oauth/exchange', {
        sheetsId: savedSheetsId,
        code: authCode,
        redirectUri: `${window.location.origin}/settings`,
      });

      notify.success('Google Sheets connected');
      localStorage.removeItem('fiscora_sheets_id');
      query.reload();
    } catch (err: unknown) {
      notify.error(apiMessage(err, err instanceof Error && !('isAxiosError' in err) ? err.message : "Couldn't connect Google Sheets."));
    } finally {
      setConnecting(false);
    }
  };

  useEffect(() => {
    // Back from Google with a code to exchange.
    const searchParams = new URLSearchParams(window.location.search);
    const code = searchParams.get('code');
    const state = searchParams.get('state');

    if (code) {
      // Clear the code from the URL at once so a remount can't exchange it twice.
      window.history.replaceState({}, document.title, window.location.pathname);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      void handleExchangeCode(code, state);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleConnectInitiate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sheetsId.trim()) {
      setProblem('Enter the ID of your spreadsheet');
      return;
    }

    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!clientId) {
      notify.error('Google Sheets is not set up on this site.');
      return;
    }

    // Save sheetsId locally before redirecting so we can retrieve it upon return
    localStorage.setItem('fiscora_sheets_id', sheetsId.trim());

    const redirectUri = `${window.location.origin}/settings`;
    const scope = 'https://www.googleapis.com/auth/spreadsheets';

    const state = crypto.randomUUID();
    sessionStorage.setItem('fiscora_oauth_state', state);

    const oauthUrl =
      `https://accounts.google.com/o/oauth2/v2/auth?` +
      `client_id=${clientId}` +
      `&redirect_uri=${encodeURIComponent(redirectUri)}` +
      `&response_type=code` +
      `&scope=${encodeURIComponent(scope)}` +
      `&access_type=offline` +
      `&prompt=consent` +
      `&state=${encodeURIComponent(state)}`;

    // Redirect to Google Consent screen
    window.location.href = oauthUrl;
  };

  const handleSync = async () => {
    setWorking('sync');
    try {
      await api.post('/sheets/sync');
      notify.success('Copied to your spreadsheet');
      query.reload();
    } catch (err) {
      notify.error(apiMessage(err, "Couldn't sync Google Sheets."));
    } finally {
      setWorking(undefined);
    }
  };

  const handleDisconnect = async () => {
    const sure = await confirmAction({
      title: 'Disconnect Google Sheets?',
      body: 'Your spreadsheet keeps what is in it. New transactions will not be added.',
      confirmLabel: 'Disconnect',
      danger: true,
    });
    if (!sure) return;
    setWorking('disconnect');
    try {
      await api.delete('/sheets/disconnect');
      notify.success('Google Sheets disconnected');
      query.reload();
    } catch (err) {
      notify.error(apiMessage(err, "Couldn't disconnect Google Sheets."));
    } finally {
      setWorking(undefined);
    }
  };

  return (
    <SectionCard title="Google Sheets">
      <Async query={query} what="Google Sheets" skeleton={<RowsSkeleton rows={1} />}>
        {(status) => (
          <div className="px-4 pb-4 pt-1">
            {status.connected ? (
              <>
                <p className="font-medium">Connected</p>
                <p className="text-caption text-text-secondary">
                  {status.lastSyncedAt ? `Last synced ${dayAndTime(status.lastSyncedAt)}` : 'Not synced yet'}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2 pointer-coarse:gap-y-3">
                  <Button type="button" size="sm" variant="secondary" loading={working === 'sync'} disabled={!!working} onClick={() => void handleSync()} id="sync-now-btn">
                    Sync now
                  </Button>
                  {status.sheetsId && (
                    <a
                      href={`https://docs.google.com/spreadsheets/d/${encodeURIComponent(status.sheetsId)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="tap px-2 text-meta font-medium text-link hover:underline"
                    >
                      Open spreadsheet
                    </a>
                  )}
                  <Button type="button" size="sm" variant="danger-text" loading={working === 'disconnect'} disabled={!!working} onClick={() => void handleDisconnect()} id="sheets-disconnect-btn">
                    Disconnect
                  </Button>
                </div>
              </>
            ) : (
              <form noValidate onSubmit={handleConnectInitiate} className="space-y-3">
                <p className="text-text-secondary">Keep a copy of your transactions in your own spreadsheet. Google will ask you to allow this.</p>
                <Input
                  id="sheets-id-input"
                  label="Spreadsheet ID"
                  hint="The long code between /d/ and /edit in the spreadsheet's address."
                  autoComplete="off"
                  spellCheck={false}
                  value={sheetsId}
                  error={problem}
                  onChange={(e) => {
                    setSheetsId(e.target.value);
                    setProblem(undefined);
                  }}
                />
                <Button type="submit" variant="secondary" loading={connecting} id="sheets-connect-btn">
                  Connect
                </Button>
              </form>
            )}
          </div>
        )}
      </Async>
    </SectionCard>
  );
}
