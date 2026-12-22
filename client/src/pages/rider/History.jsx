/**
 * pages/rider/History.jsx  -  route /rider/history  -  Ashir (REAL FILE)
 * Orders this rider delivered, newest first.
 */
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { API, api, errorMessage } from '../../components/ashirDeps';
import { dateTime, itemsSummary, money } from './format';

export default function History() {
  const location = useLocation();
  const justDelivered = location.state && location.state.justDelivered;

  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    api
      .get(`${API}/rider/orders/history`)
      .then((list) => alive && setOrders(Array.isArray(list) ? list : []))
      .catch((err) => {
        if (!alive) return;
        setError(errorMessage(err, 'Could not load your history.'));
        setOrders([]);
      });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4 p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Your deliveries</h1>
        {orders && <span className="text-sm tabular-nums text-slate-600">{orders.length} delivered</span>}
      </div>

      {justDelivered && (
        <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 font-medium text-emerald-900">
          Order #{justDelivered} marked as delivered.
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}
      {orders === null && <p className="py-8 text-center text-slate-600">Loading&hellip;</p>}

      {orders && orders.length === 0 && !error && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-center">
          <p className="text-lg font-semibold text-slate-900">No deliveries yet</p>
          <p className="mt-1 text-slate-600">Orders you deliver show up here.</p>
        </div>
      )}

      {orders && orders.length > 0 && (
        <ul className="space-y-3">
          {orders.map((o) => (
            <li key={o.id} className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-600">
                    Order #{o.id}, {dateTime(o.delivered_at)}
                  </p>
                  <p className="mt-0.5 font-semibold text-slate-900">{o.delivery_address}</p>
                  <p className="mt-1 text-sm text-slate-600">{itemsSummary(o)}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-bold tabular-nums text-slate-900">{money(o.total)}</p>
                  <span
                    className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      o.payment_status === 'paid' ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-200 text-amber-950'
                    }`}
                  >
                    {o.payment_status === 'paid' ? 'Paid' : 'Cash pending'}
                  </span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
