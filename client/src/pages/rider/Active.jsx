/**
 * pages/rider/Active.jsx  -  route /rider/active  -  Ashir (REAL FILE)
 *
 * The delivery in progress: details, cash to collect, map, GPS sharing,
 * "Mark delivered" (with a cash checkbox) and "Failed delivery" (with a reason).
 * GPS sharing starts automatically while this page is open and stops when the
 * order is delivered / failed or the page closes.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { API, api, errorMessage, useSocket } from '../../components/ashirDeps';
import RiderMap from './RiderMap';
import useGpsSharing from './useGpsSharing';
import { itemCount, mapsLink, money } from './format';

const GPS_TEXT = {
  idle: '',
  starting: 'Finding your position\u2026',
  sharing: 'Sharing your live location with the customer',
  denied: 'Location is blocked. Allow location for this site in your browser settings so the customer can follow you.',
  unsupported: 'This device cannot share its location.',
  error: 'Could not get your position. Check that GPS is on.',
};

function FailModal({ order, onClose, onConfirm, busy }) {
  const [reason, setReason] = useState('');
  const ref = useRef(null);

  // focus the text box once, when the dialog opens (not on every re-render,
  // the GPS updates re-render this page every few seconds)
  useEffect(() => {
    if (ref.current) ref.current.focus();
  }, []);

  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !busy && closeRef.current();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy]);

  return (
    <div className="fixed inset-0 z-[2000] flex items-end justify-center bg-slate-900/60 p-3 sm:items-center">
      <div role="dialog" aria-modal="true" aria-labelledby="fail-title" className="w-full max-w-md space-y-3 rounded-2xl bg-white p-5 shadow-xl">
        <h2 id="fail-title" className="text-xl font-bold text-slate-900">
          Report failed delivery for order #{order.id}
        </h2>
        <p className="text-sm text-slate-600">
          The food is already cooked, so this order is recorded as a loss and is not put back in stock.
        </p>
        <label className="block">
          <span className="text-sm font-medium text-slate-800">What happened?</span>
          <textarea
            ref={ref}
            rows={3}
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="For example: customer did not answer the phone"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 placeholder:text-slate-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700"
          />
        </label>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="flex-1 rounded-lg border border-slate-300 px-4 py-3 font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
          >
            Go back
          </button>
          <button
            type="button"
            onClick={() => onConfirm(reason.trim())}
            disabled={busy || reason.trim().length === 0}
            className="flex-1 rounded-lg bg-red-700 px-4 py-3 font-semibold text-white hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? 'Saving\u2026' : 'Report failed delivery'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Active() {
  const navigate = useNavigate();
  const socket = useSocket();

  const [order, setOrder] = useState(undefined); // undefined = loading, null = none
  const [error, setError] = useState('');
  const [cash, setCash] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failOpen, setFailOpen] = useState(false);
  const [simulate, setSimulate] = useState(false);

  const load = useCallback(async () => {
    try {
      const o = await api.get(`${API}/rider/orders/active`);
      setOrder(o || null);
      setError('');
    } catch (err) {
      setError(errorMessage(err, 'Could not load your delivery.'));
      setOrder((prev) => (prev === undefined ? null : prev));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const orderId = order ? order.id : null;

  /* if the order changes elsewhere (for example the kitchen), refresh */
  useEffect(() => {
    if (!socket || !orderId) return undefined;
    const join = () => socket.emit('track-order', orderId);
    const onStatus = (u) => {
      if (u && Number(u.orderId) === Number(orderId) && u.status !== 'out_for_delivery') load();
    };
    const onConnect = () => {
      join();
      load();
    };
    join();
    socket.on('status-update', onStatus);
    socket.on('connect', onConnect);
    return () => {
      socket.off('status-update', onStatus);
      socket.off('connect', onConnect);
    };
  }, [socket, orderId, load]);

  const gps = useGpsSharing({
    orderId,
    enabled: Boolean(order) && !busy,
    simulate,
    target: order ? { lat: order.delivery_lat, lng: order.delivery_lng } : null,
  });

  async function deliver() {
    setBusy(true);
    setError('');
    try {
      await api.post(`${API}/rider/orders/${order.id}/deliver`, { cash_collected: cash });
      const id = order.id;
      setOrder(null); // turns GPS sharing off
      navigate('/rider/history', { state: { justDelivered: id } });
    } catch (err) {
      setError(errorMessage(err, 'Could not mark this order as delivered.'));
      setBusy(false);
    }
  }

  async function fail(reason) {
    setBusy(true);
    setError('');
    try {
      await api.post(`${API}/rider/orders/${order.id}/fail`, { reason });
      setFailOpen(false);
      setOrder(null);
      navigate('/rider/available');
    } catch (err) {
      setFailOpen(false);
      setError(errorMessage(err, 'Could not report the failed delivery.'));
      setBusy(false);
    }
  }

  if (order === undefined) return <p className="p-8 text-center text-slate-600">Loading your delivery&hellip;</p>;

  if (order === null) {
    return (
      <div className="mx-auto w-full max-w-2xl space-y-4 p-4">
        {error && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
          </p>
        )}
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-center">
          <p className="text-lg font-semibold text-slate-900">No delivery in progress</p>
          <p className="mt-1 text-slate-600">Claim an order to start delivering.</p>
          <Link to="/rider/available" className="mt-4 inline-block rounded-lg bg-teal-700 px-5 py-3 font-semibold text-white hover:bg-teal-800">
            See ready orders
          </Link>
        </div>
      </div>
    );
  }

  const pending = order.payment_status === 'pending';
  const gpsProblem = gps.status === 'denied' || gps.status === 'unsupported' || gps.status === 'error';

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4 p-4 pb-10">
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Order #{order.id}</h1>
        <span className="rounded-full bg-teal-100 px-3 py-1 text-sm font-semibold text-teal-900">Out for delivery</span>
      </div>

      {/* the one thing that must not be forgotten: the money */}
      {pending ? (
        <section aria-label="Cash to collect" className="rounded-2xl bg-amber-300 p-5 text-slate-900">
          <p className="text-base font-medium">Collect from {order.customer_name}</p>
          <p className="mt-1 text-5xl font-extrabold tabular-nums tracking-tight">{money(order.total)}</p>
          <p className="mt-1 text-sm">Cash on delivery</p>
        </section>
      ) : (
        <section aria-label="Payment" className="rounded-2xl bg-emerald-100 p-5 text-emerald-950">
          <p className="text-2xl font-bold">Already paid</p>
          <p className="mt-1 text-sm">There is no cash to collect for this order.</p>
        </section>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <p className="text-sm font-medium text-slate-600">Deliver to</p>
        <p className="mt-0.5 text-lg font-semibold leading-snug text-slate-900">{order.delivery_address}</p>
        {Number.isFinite(order.delivery_lat) && Number.isFinite(order.delivery_lng) && (
          <a
            href={mapsLink(order.delivery_lat, order.delivery_lng)}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-block text-sm font-semibold text-teal-800 underline"
          >
            Open directions in Google Maps
          </a>
        )}
      </section>

      <RiderMap deliveryLat={order.delivery_lat} deliveryLng={order.delivery_lng} riderPos={gps.position} />

      <p
        role="status"
        className={`rounded-lg px-3 py-2 text-sm ${gpsProblem ? 'border border-red-200 bg-red-50 font-medium text-red-800' : 'bg-slate-100 text-slate-700'}`}
      >
        {simulate && gps.status === 'sharing' ? 'Demo mode: sending a simulated position' : GPS_TEXT[gps.status]}
      </p>

      {import.meta.env.DEV && (
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" checked={simulate} onChange={(e) => setSimulate(e.target.checked)} className="h-4 w-4" />
          Demo: simulate GPS (development only)
        </label>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <p className="text-sm font-medium text-slate-600">
          {itemCount(order)} item{itemCount(order) === 1 ? '' : 's'} for {order.customer_name}
        </p>
        <ul className="mt-2 divide-y divide-slate-100">
          {order.items.map((i) => (
            <li key={i.menu_item_id} className="flex justify-between gap-3 py-2">
              <span className="text-slate-900">
                <span className="font-semibold tabular-nums">{i.quantity} &times;</span> {i.name}
              </span>
              <span className="tabular-nums text-slate-600">{money(i.unit_price * i.quantity)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 flex justify-between border-t border-slate-200 pt-2 font-semibold text-slate-900">
          <span>Total</span>
          <span className="tabular-nums">{money(order.total)}</span>
        </p>
      </section>

      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-800">
          {error}
        </p>
      )}

      <section className="space-y-3">
        {pending && (
          <label className="flex items-start gap-3 rounded-xl border border-slate-300 bg-white p-4">
            <input type="checkbox" checked={cash} onChange={(e) => setCash(e.target.checked)} className="mt-1 h-5 w-5" />
            <span>
              <span className="block font-semibold text-slate-900">Cash collected ({money(order.total)})</span>
              <span className="block text-sm text-slate-600">
                If you deliver without collecting the cash, the order is added to the pending bill.
              </span>
            </span>
          </label>
        )}

        <button
          type="button"
          onClick={deliver}
          disabled={busy}
          className="w-full rounded-xl bg-teal-700 px-4 py-4 text-lg font-bold text-white hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-60"
        >
          {busy ? 'Saving\u2026' : 'Mark delivered'}
        </button>

        <button
          type="button"
          onClick={() => setFailOpen(true)}
          disabled={busy}
          className="w-full rounded-xl border-2 border-red-700 px-4 py-3 font-semibold text-red-800 hover:bg-red-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 disabled:opacity-60"
        >
          Failed delivery
        </button>
      </section>

      {failOpen && <FailModal order={order} busy={busy} onClose={() => setFailOpen(false)} onConfirm={fail} />}
    </div>
  );
}
