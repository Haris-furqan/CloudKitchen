/**
 * pages/rider/Available.jsx  -  route /rider/available  -  Ashir (REAL FILE)
 *
 * Cards for orders that are `ready` and unclaimed, with a Claim button.
 *
 * Golden rule (README section 7): load from the API FIRST, then let socket
 * events only UPDATE that list:
 *     order-ready  -> add a card          order-taken -> remove it
 * After a reconnect the list is loaded from the API again.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { API, api, errorMessage, isConflict, isForbidden, useSocket } from '../../components/ashirDeps';
import { ONLINE_EVENT } from '../../components/OnlineToggle';
import { itemCount, money, timeAgo } from './format';

export default function Available() {
  const socket = useSocket();
  const navigate = useNavigate();

  const [orders, setOrders] = useState(null); // null = loading
  const [offline, setOffline] = useState(false);
  const [live, setLive] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [claimingId, setClaimingId] = useState(null);
  const [hasActive, setHasActive] = useState(false);
  const [now, setNow] = useState(Date.now());

  const offlineRef = useRef(false);
  const loadedRef = useRef(false);
  const missedEventRef = useRef(false);
  offlineRef.current = offline;

  const load = useCallback(async () => {
    try {
      const list = await api.get(`${API}/rider/orders/available`);
      setOffline(false);
      setError('');
      setOrders(Array.isArray(list) ? list : []);
    } catch (err) {
      if (isForbidden(err) || /online/i.test(errorMessage(err, ''))) {
        setOffline(true);
        setOrders([]);
      } else {
        setError(errorMessage(err, 'Could not load orders.'));
        setOrders((prev) => prev || []);
      }
    }
    try {
      const active = await api.get(`${API}/rider/orders/active`);
      setHasActive(Boolean(active));
    } catch {
      /* the banner is a nicety, ignore */
    }
    loadedRef.current = true;
    if (missedEventRef.current) {
      // a socket event arrived while we were loading: ask the API again
      missedEventRef.current = false;
      load();
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  /* live updates */
  useEffect(() => {
    if (!socket) return undefined;

    const onReady = (order) => {
      if (!order || !order.id || offlineRef.current) return;
      if (!loadedRef.current) missedEventRef.current = true;
      setOrders((prev) => {
        if (prev === null) return prev;
        return prev.some((o) => o.id === order.id) ? prev : [...prev, order];
      });
    };
    const onTaken = ({ orderId } = {}) => {
      setOrders((prev) => (prev ? prev.filter((o) => o.id !== orderId) : prev));
    };
    const onConnect = () => {
      setLive(true);
      load(); // rooms and missed events are gone after a reconnect: trust the API
    };
    const onDisconnect = () => setLive(false);

    socket.on('order-ready', onReady);
    socket.on('order-taken', onTaken);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    setLive(socket.connected !== false);
    return () => {
      socket.off('order-ready', onReady);
      socket.off('order-taken', onTaken);
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
    };
  }, [socket, load]);

  /* the OnlineToggle (in the navbar) tells us when the rider goes on/off line */
  useEffect(() => {
    const onChange = (e) => {
      if (e.detail && e.detail.is_online) {
        setNotice('');
        load();
      } else {
        setOffline(true);
        setOrders([]);
      }
    };
    window.addEventListener(ONLINE_EVENT, onChange);
    return () => window.removeEventListener(ONLINE_EVENT, onChange);
  }, [load]);

  /* "ready 5 minutes ago" labels */
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  async function claim(order) {
    setClaimingId(order.id);
    setNotice('');
    try {
      await api.post(`${API}/rider/orders/${order.id}/claim`);
      navigate('/rider/active');
    } catch (err) {
      const msg = errorMessage(err, '');
      if (isConflict(err)) {
        setNotice(/active delivery/i.test(msg) ? msg : /taken/i.test(msg) || !msg ? 'Taken by another rider' : msg);
        await load();
      } else if (isForbidden(err)) {
        setOffline(true);
        setOrders([]);
      } else {
        setNotice(msg || 'Could not claim this order.');
      }
    } finally {
      setClaimingId(null);
    }
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4 p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Orders ready for pickup</h1>
        {orders && !offline && <span className="text-sm tabular-nums text-slate-600">{orders.length} waiting</span>}
      </div>

      {!live && (
        <p role="status" className="rounded-lg bg-amber-100 px-3 py-2 text-sm text-amber-900">
          Live updates paused. Reconnecting&hellip;
        </p>
      )}

      {hasActive && (
        <p className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-sm text-teal-900">
          You have a delivery in progress.{' '}
          <Link to="/rider/active" className="font-semibold underline">
            Open it
          </Link>
          . Finish it before you claim another order.
        </p>
      )}

      {notice && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-800">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}{' '}
          <button type="button" onClick={load} className="font-semibold underline">
            Try again
          </button>
        </p>
      )}

      {orders === null && <p className="py-8 text-center text-slate-600">Loading orders&hellip;</p>}

      {offline && (
        <div className="rounded-xl border border-slate-300 bg-white p-6 text-center">
          <p className="text-lg font-semibold text-slate-900">You are offline</p>
          <p className="mt-1 text-slate-600">Switch to Online at the top of the screen to see orders waiting for a rider.</p>
        </div>
      )}

      {!offline && orders && orders.length === 0 && !error && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-center">
          <p className="text-lg font-semibold text-slate-900">No orders waiting</p>
          <p className="mt-1 text-slate-600">New orders appear here the moment the kitchen marks them ready.</p>
        </div>
      )}

      {!offline && orders && orders.length > 0 && (
        <ul className="space-y-3">
          {orders.map((o) => (
            <li key={o.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-600">Order #{o.id}</p>
                  <p className="mt-0.5 text-lg font-semibold leading-snug text-slate-900">{o.delivery_address}</p>
                  <p className="mt-1 text-sm text-slate-600">
                    For {o.customer_name}, placed {timeAgo(o.created_at, now)}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-lg font-bold tabular-nums text-slate-900">{money(o.total)}</p>
                  <p className="text-sm text-slate-600">
                    {itemCount(o)} item{itemCount(o) === 1 ? '' : 's'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => claim(o)}
                disabled={claimingId !== null || hasActive}
                className="mt-4 w-full rounded-lg bg-teal-700 px-4 py-3 text-base font-semibold text-white hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {claimingId === o.id ? 'Claiming\u2026' : 'Claim this order'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
