import { useEffect, useState } from 'react';
import { Link2 } from 'lucide-react';
import { authApi } from '../../services/api';

async function copyLink() {
  // Start the clipboard operation within the tap, including on mobile Safari.
  const url = authApi.magicAction('copy').then(({ data }) =>
    new URL('/api/auth/magic/open#' + data.data.secret, window.location.origin).href
  );
  if (window.ClipboardItem && navigator.clipboard.write) {
    const text = url.then(value => new Blob([value], { type: 'text/plain' }));
    await navigator.clipboard.write([new ClipboardItem({ 'text/plain': text })]);
  } else {
    await navigator.clipboard.writeText(await url);
  }
}

export function MagicLoginLink() {
  const [enabled, setEnabled] = useState(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let mounted = true;
    authApi.magicStatus().then(({ data }) => {
      if (!mounted) return;
      setNeedsSetup(data.data.configured === false);
      setEnabled(data.data.enabled ?? null);
    }).catch(() => {
      // The control is only available to the configured owner.
    });
    return () => { mounted = false; };
  }, []);

  if (enabled === null && !needsSetup) return null;

  async function run(action) {
    if (busy) return;
    if (action === 'regenerate' && !window.confirm('Replace the link? The current link will stop working immediately.')) return;
    if (action === 'disable' && !window.confirm('Disable this link? Existing sessions will stay signed in.')) return;
    setBusy(true);
    setMessage('');
    try {
      if (action === 'copy') {
        await copyLink();
        setMessage('Private link copied.');
      } else {
        const { data } = await authApi.magicAction(action);
        setEnabled(data.data.enabled);
        setMessage(data.data.enabled ? 'New link ready to copy.' : 'Link disabled.');
      }
    } catch {
      setMessage(action === 'copy' ? 'Could not copy. Check clipboard access and refresh.' : 'Refresh the dashboard and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="admin-card magic-login" aria-label="Magic Login Link">
      <div>
        <h3><Link2 size={18} /> Magic Login Link</h3>
        <p>{needsSetup ? 'Set the owner ID and encryption key on the server to enable this feature.'
          : 'Anyone with this link can sign in as you. Keep it private.'}</p>
        {message && <p role="status">{message}</p>}
      </div>
      <div className="magic-login-actions">
        {enabled ? (
          <>
            <button disabled={busy} className="admin-btn-primary" onClick={() => run('copy')}>Copy Link</button>
            <button disabled={busy} className="admin-btn-secondary" onClick={() => run('regenerate')}>Regenerate Link</button>
            <button disabled={busy} className="admin-btn-secondary" onClick={() => run('disable')}>Disable Link</button>
          </>
        ) : (
          <button disabled={busy || needsSetup} className="admin-btn-primary" onClick={() => run('generate')}>Generate Link</button>
        )}
      </div>
    </section>
  );
}
