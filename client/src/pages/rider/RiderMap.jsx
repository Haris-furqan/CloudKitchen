/**
 * pages/rider/RiderMap.jsx  -  Ashir
 *
 * The map on the rider's Active page: the customer's pin and the rider's OWN
 * position (taken from the phone GPS, not from the server).
 * (TrackingMap is the customer's view; it reads the position from the server.)
 */
import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { DEFAULT_CENTER, TILE_ATTRIBUTION, TILE_URL, customerIcon, riderIcon, validPoint } from '../../components/mapIcons';

export default function RiderMap({ deliveryLat, deliveryLng, riderPos, height = 300 }) {
  const boxRef = useRef(null);
  const mapRef = useRef(null);
  const customerRef = useRef(null);
  const riderRef = useRef(null);
  const fittedRef = useRef(false);

  const customer = { lat: Number(deliveryLat), lng: Number(deliveryLng) };
  const hasCustomer = validPoint(customer);

  useEffect(() => {
    const start = hasCustomer ? customer : DEFAULT_CENTER;
    const map = L.map(boxRef.current).setView([start.lat, start.lng], 14);
    L.tileLayer(TILE_URL, { maxZoom: 19, attribution: TILE_ATTRIBUTION }).addTo(map);
    mapRef.current = map;
    fittedRef.current = false;
    return () => {
      map.remove();
      mapRef.current = null;
      customerRef.current = null;
      riderRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !hasCustomer) return;
    if (!customerRef.current) {
      customerRef.current = L.marker([customer.lat, customer.lng], { icon: customerIcon(), title: 'Customer', keyboard: false }).addTo(map);
    } else {
      customerRef.current.setLatLng([customer.lat, customer.lng]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customer.lat, customer.lng]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !validPoint(riderPos)) return;
    const pos = [riderPos.lat, riderPos.lng];

    if (!riderRef.current) {
      riderRef.current = L.marker(pos, { icon: riderIcon(), title: 'You', keyboard: false, zIndexOffset: 500 }).addTo(map);
    } else {
      riderRef.current.setLatLng(pos);
    }

    const points = hasCustomer ? [pos, [customer.lat, customer.lng]] : [pos];
    if (!fittedRef.current || !map.getBounds().contains(pos)) {
      fittedRef.current = true;
      map.fitBounds(points, { padding: [48, 48], maxZoom: 16 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [riderPos && riderPos.lat, riderPos && riderPos.lng]);

  return (
    <div className="isolate overflow-hidden rounded-xl border border-slate-200">
      <div ref={boxRef} style={{ height }} className="w-full" role="img" aria-label="Map with the customer address and your position" />
    </div>
  );
}
