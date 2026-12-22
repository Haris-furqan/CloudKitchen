/**
 * components/RatingForm.jsx  -  Ashir
 *
 * Props:  order      the order object (needs order.id and order.items[])
 *         onDone     called after the ratings were saved (or were already saved)
 *
 * One star rating (1 to 5) and an optional comment per item. The customer may
 * skip items; at least one star is needed to send. Items that were already
 * rated are shown locked, using GET /api/ratings/order/:id.
 *
 * Ahsan: show it once the order is `delivered` or `completed`.
 */
import { useEffect, useMemo, useState } from 'react';
import { API, api, errorMessage, isConflict } from './ashirDeps';

function Stars({ value, onChange, disabled, label }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => {
        const on = n <= value;
        return (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} star${n === 1 ? '' : 's'}`}
            disabled={disabled}
            onClick={() => onChange(value === n ? 0 : n)}
            className={`h-10 w-10 rounded-lg text-2xl leading-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-700 disabled:cursor-not-allowed ${
              on ? 'text-amber-500' : 'text-slate-300 hover:text-amber-300'
            }`}
          >
            {on ? '\u2605' : '\u2606'}
          </button>
        );
      })}
    </div>
  );
}

export default function RatingForm({ order, onDone }) {
  const items = useMemo(() => {
    const seen = new Set();
    return ((order && order.items) || []).filter((i) => (seen.has(i.menu_item_id) ? false : seen.add(i.menu_item_id)));
  }, [order]);

  const [stars, setStars] = useState({});      // menu_item_id -> 1..5
  const [comments, setComments] = useState({}); // menu_item_id -> text
  const [locked, setLocked] = useState({});    // menu_item_id -> { rating, comment } (already rated)
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  useEffect(() => {
    if (!order || !order.id) return undefined;
    let alive = true;
    setLoading(true);
    api
      .get(`${API}/ratings/order/${order.id}`)
      .then((rows) => {
        if (!alive) return;
        const map = {};
        (rows || []).forEach((r) => {
          map[r.menu_item_id] = r;
        });
        setLocked(map);
      })
      .catch(() => {}) // not fatal: a duplicate is still caught by the server (409)
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [order && order.id]);

  const open = items.filter((i) => !locked[i.menu_item_id]);
  const toSend = open.filter((i) => stars[i.menu_item_id] > 0);

  async function submit(e) {
    e.preventDefault();
    if (toSend.length === 0) {
      setError('Tap at least one star before sending.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api.post(`${API}/ratings`, {
        order_id: order.id,
        ratings: toSend.map((i) => ({
          menu_item_id: i.menu_item_id,
          rating: stars[i.menu_item_id],
          comment: (comments[i.menu_item_id] || '').trim() || null,
        })),
      });
      setDone('Thanks for rating your order.');
      if (onDone) onDone();
    } catch (err) {
      if (isConflict(err)) {
        setDone('You already rated this order.');
        if (onDone) onDone();
      } else {
        setError(errorMessage(err, 'Could not save your rating. Please try again.'));
      }
    } finally {
      setBusy(false);
    }
  }

  if (!order || items.length === 0) return null;

  if (done) {
    return (
      <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-900">
        {done}
      </p>
    );
  }

  if (!loading && open.length === 0) {
    return (
      <p role="status" className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-700">
        You already rated every item in this order.
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
      <h3 className="text-lg font-semibold text-slate-900">How was your food?</h3>

      <ul className="space-y-4">
        {items.map((item) => {
          const id = item.menu_item_id;
          const already = locked[id];
          return (
            <li key={id} className="space-y-2">
              <p className="font-medium text-slate-900">{item.name}</p>
              {already ? (
                <p className="text-sm text-slate-600">
                  You rated this {already.rating} out of 5{already.comment ? `: ${already.comment}` : '.'}
                </p>
              ) : (
                <>
                  <Stars
                    label={`Rating for ${item.name}`}
                    value={stars[id] || 0}
                    onChange={(n) => setStars((s) => ({ ...s, [id]: n }))}
                    disabled={busy}
                  />
                  <label className="block">
                    <span className="sr-only">Comment about {item.name}</span>
                    <textarea
                      rows={2}
                      maxLength={500}
                      value={comments[id] || ''}
                      onChange={(e) => setComments((c) => ({ ...c, [id]: e.target.value }))}
                      disabled={busy}
                      placeholder="Add a comment (optional)"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700"
                    />
                  </label>
                </>
              )}
            </li>
          );
        })}
      </ul>

      {error && (
        <p role="alert" className="text-sm font-medium text-red-700">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy || loading}
        className="w-full rounded-lg bg-teal-700 px-4 py-3 font-semibold text-white hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-60"
      >
        {busy ? 'Sending\u2026' : 'Send rating'}
      </button>
    </form>
  );
}
