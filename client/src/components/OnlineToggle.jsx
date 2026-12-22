/**
 * components/OnlineToggle.jsx  -  Ashir
 *
 * The online/offline switch that lives in the Rider layout navbar.
 * Ahsan: put <OnlineToggle /> inside RiderLayout (see CHANGES_ON_INTEGRATION.md).
 *
 * After a successful change it fires a window event, so the "available orders"
 * page (a different component) can reload without sharing any state:
 *     window 'rider-online-changed'  { detail: { is_online } }
 */
import { useEffect, useState } from 'react';
import { API, api, errorMessage } from './ashirDeps';

export const ONLINE_EVENT = 'rider-online-changed';

export default function OnlineToggle() {
  const [online, setOnline] = useState(null); // null = still loading
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    api
      .get(`${API}/rider/online`)
      .then((d) => alive && setOnline(Boolean(d && d.is_online)))
      .catch((err) => {
        if (!alive) return;
        setOnline(false);
        setError(errorMessage(err, 'Could not load your status'));
      });
    return () => {
      alive = false;
    };
  }, []);

  async function toggle() {
    if (busy || online === null) return;
    const next = !online;
    setBusy(true);
    setError('');
    try {
      const res = await api.patch(`${API}/rider/online`, { is_online: next });
      const value = res && typeof res.is_online === 'boolean' ? res.is_online : next;
      setOnline(value);
      window.dispatchEvent(new CustomEvent(ONLINE_EVENT, { detail: { is_online: value } }));
    } catch (err) {
      setError(errorMessage(err, 'Could not change your status'));
    } finally {
      setBusy(false);
    }
  }

  const label = online === null ? 'Checking' : online ? 'Online' : 'Offline';

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        role="switch"
        aria-checked={Boolean(online)}
        aria-label="Online status"
        disabled={busy || online === null}
        onClick={toggle}
        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60 ${
          online ? 'bg-emerald-500' : 'bg-slate-500'
        }`}
      >
        <span
          className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform motion-reduce:transition-none ${
            online ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
      <span className="text-sm font-semibold" aria-live="polite">
        {label}
      </span>
      {error && (
        <span role="alert" className="text-xs text-red-300">
          {error}
        </span>
      )}
    </div>
  );
}
