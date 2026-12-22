/**
 * components/TrackingMap.jsx  -  Ashir
 *
 * Props:  orderId, deliveryLat, deliveryLng        (optional: height, default 320)
 *
 * Leaflet + OpenStreetMap. Shows the customer's pin and the rider's marker.
 *   - on load:      GET /api/tracking/:orderId  -> last known position, so the
 *                   map is not empty after a page refresh
 *   - then live:    socket event `rider-moved` for this order
 *   - on reconnect: socket rooms are lost when a socket reconnects, so it asks
 *                   to join the order room again and reloads the last position
 *
 * Ahsan: render it on the order page while the status is `out_for_delivery`.
 */
import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { API, api, useSocket } from './ashirDeps';
import { DEFAULT_CENTER, TILE_ATTRIBUTION, TILE_URL, customerIcon, riderIcon, validPoint } from './mapIcons';
import { timeAgo } from '../pages/rider/format';

export default function TrackingMap({ orderId, deliveryLat, deliveryLng, height = 320 }) {
  const socket = useSocket();
  const boxRef = useRef(null);
  const mapRef = useRef(null);
  const customerRef = useRef(null);
  const riderMarkerRef = useRef(null);
  const fittedRef = useRef(false);

  const [rider, setRider] = useState(null); // { lat, lng, updatedAt }
  const [now, setNow] = useState(Date.now());

  const customer = { lat: Number(deliveryLat), lng: Number(deliveryLng) };
  const hasCustomer = validPoint(customer);

  /* 1. create the map once */
  useEffect(() => {
    const start = hasCustomer ? customer : DEFAULT_CENTER;
    const map = L.map(boxRef.current, { zoomControl: true, attributionControl: true }).setView([start.lat, start.lng], 14);
    L.tileLayer(TILE_URL, { maxZoom: 19, attribution: TILE_ATTRIBUTION }).addTo(map);
    mapRef.current = map;
    fittedRef.current = false;
    return () => {
      map.remove();
      mapRef.current = null;
      customerRef.current = null;
      riderMarkerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* 2. customer pin */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !hasCustomer) return;
    if (!customerRef.current) {
      customerRef.current = L.marker([customer.lat, customer.lng], {
        icon: customerIcon(),
        title: 'Delivery address',
        keyboard: false,
      }).addTo(map);
    } else {
      customerRef.current.setLatLng([customer.lat, customer.lng]);
    }
    if (!riderMarkerRef.current) map.setView([customer.lat, customer.lng], map.getZoom());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customer.lat, customer.lng]);

  /* 3. last known position (so a refresh does not start with an empty map) */
  useEffect(() => {
    if (!orderId) return undefined;
    let alive = true;
    const load = () =>
      api
        .get(`${API}/tracking/${orderId}`)
        .then((p) => {
          if (alive && p && validPoint(p)) setRider({ lat: Number(p.lat), lng: Number(p.lng), updatedAt: p.updated_at });
        })
        .catch(() => {}); // an empty map is fine; live events will fill it
    load();
    return () => {
      alive = false;
    };
  }, [orderId]);

  /* 4. live updates */
  useEffect(() => {
    if (!socket || !orderId) return undefined;

    const join = () => socket.emit('track-order', orderId);
    const onMoved = (p) => {
      if (!p || Number(p.orderId) !== Number(orderId) || !validPoint(p)) return;
      setRider({ lat: Number(p.lat), lng: Number(p.lng), updatedAt: new Date().toISOString() });
    };
    const onReconnect = () => {
      join();
      api
        .get(`${API}/tracking/${orderId}`)
        .then((p) => p && validPoint(p) && setRider({ lat: Number(p.lat), lng: Number(p.lng), updatedAt: p.updated_at }))
        .catch(() => {});
    };

    join(); // socket.io holds the message until the socket is connected
    socket.on('rider-moved', onMoved);
    socket.on('connect', onReconnect);
    return () => {
      socket.off('rider-moved', onMoved);
      socket.off('connect', onReconnect);
    };
  }, [socket, orderId]);

  /* 5. draw the rider marker and keep both pins in view */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !rider) return;
    const pos = [rider.lat, rider.lng];

    if (!riderMarkerRef.current) {
      riderMarkerRef.current = L.marker(pos, { icon: riderIcon(), title: 'Your rider', keyboard: false, zIndexOffset: 500 }).addTo(map);
    } else {
      riderMarkerRef.current.setLatLng(pos);
    }

    const points = hasCustomer ? [pos, [customer.lat, customer.lng]] : [pos];
    if (!fittedRef.current) {
      fittedRef.current = true;
      map.fitBounds(points, { padding: [48, 48], maxZoom: 16 });
    } else if (!map.getBounds().contains(pos)) {
      map.fitBounds(points, { padding: [48, 48], maxZoom: 16 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rider]);

  /* "updated 12 seconds ago" label */
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 10000);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="isolate overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
      <div className="relative">
        <div ref={boxRef} style={{ height }} className="w-full" role="img" aria-label="Map showing your delivery address and the rider" />
        {!rider && (
          <div role="status" className="pointer-events-none absolute inset-x-0 top-3 z-[500] flex justify-center px-3">
            <span className="rounded-full bg-white/95 px-4 py-1.5 text-sm font-medium text-slate-800 shadow">
              Waiting for the rider&rsquo;s location
            </span>
          </div>
        )}
      </div>
      <p className="px-3 py-2 text-sm text-slate-700" aria-live="polite">
        {rider ? `Rider location updated ${timeAgo(rider.updatedAt, now)}` : 'The rider\u2019s position will appear here once they start moving.'}
      </p>
    </div>
  );
}
