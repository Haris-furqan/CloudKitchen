/**
 * pages/rider/useGpsSharing.js  -  Ashir
 *
 * Shares the rider's phone position with the customer while a delivery is
 * active:
 *   navigator.geolocation.watchPosition(..., { enableHighAccuracy: true })
 *   -> socket event `rider-location` { orderId, lat, lng } about every 4 seconds
 *
 * Starts when `enabled` is true, stops (and releases the GPS) when it turns
 * false or the page closes. Also asks the browser to keep the screen awake
 * (Wake Lock) because most phones stop GPS when the screen turns off.
 *
 * `simulate` (DEMO ONLY): walks a fake rider from ~3 km away towards the
 * delivery pin, so the live map can be shown on a laptop that has no GPS.
 * The Active page only shows the checkbox in development builds.
 *
 * Geolocation needs HTTPS when deployed (localhost is fine in development).
 */
import { useEffect, useRef, useState } from 'react';
import { useSocket } from '../../components/ashirDeps';

export const SEND_EVERY_MS = 4000;
const SIM_STEP_MS = 2000;
const SIM_FRACTION = 0.08; // moves 8% of the remaining distance each step

export default function useGpsSharing({ orderId, enabled, simulate = false, target }) {
  const socket = useSocket();
  const socketRef = useRef(socket);
  socketRef.current = socket;

  const [position, setPosition] = useState(null); // { lat, lng, accuracy }
  const [status, setStatus] = useState('idle');   // idle | starting | sharing | denied | unsupported | error
  const targetLat = target && Number(target.lat);
  const targetLng = target && Number(target.lng);

  useEffect(() => {
    if (!enabled || !orderId) {
      setStatus('idle');
      return undefined;
    }

    let latest = null;
    let watchId = null;
    let simTimer = null;
    let wakeLock = null;
    let stopped = false;

    const send = () => {
      const s = socketRef.current;
      if (latest && s && s.connected) s.emit('rider-location', { orderId, lat: latest.lat, lng: latest.lng });
    };

    const accept = (p) => {
      const isFirst = latest === null;
      latest = p;
      setPosition(p);
      setStatus('sharing');
      if (isFirst) send(); // do not make the customer wait 4 s for the first dot
    };

    setStatus('starting');

    if (simulate && Number.isFinite(targetLat) && Number.isFinite(targetLng)) {
      let cur = { lat: targetLat - 0.027, lng: targetLng - 0.027, accuracy: 5 };
      accept(cur);
      simTimer = setInterval(() => {
        const dLat = targetLat - cur.lat;
        const dLng = targetLng - cur.lng;
        if (Math.abs(dLat) < 0.0003 && Math.abs(dLng) < 0.0003) return; // arrived
        cur = { lat: cur.lat + dLat * SIM_FRACTION, lng: cur.lng + dLng * SIM_FRACTION, accuracy: 5 };
        accept(cur);
      }, SIM_STEP_MS);
    } else if (!('geolocation' in navigator)) {
      setStatus('unsupported');
    } else {
      watchId = navigator.geolocation.watchPosition(
        (pos) => accept({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }),
        (err) => setStatus(err.code === 1 ? 'denied' : 'error'),
        { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 }
      );
    }

    const sendTimer = setInterval(send, SEND_EVERY_MS);

    // keep the screen on (best effort; unsupported browsers just skip it)
    const keepAwake = async () => {
      try {
        if ('wakeLock' in navigator && document.visibilityState === 'visible') {
          wakeLock = await navigator.wakeLock.request('screen');
          if (stopped && wakeLock) wakeLock.release().catch(() => {});
        }
      } catch {
        /* not allowed or not supported: ignore */
      }
    };
    keepAwake();
    const onVisible = () => {
      if (document.visibilityState === 'visible' && !stopped) keepAwake();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      stopped = true;
      clearInterval(sendTimer);
      if (simTimer) clearInterval(simTimer);
      if (watchId !== null) navigator.geolocation.clearWatch(watchId);
      document.removeEventListener('visibilitychange', onVisible);
      if (wakeLock) wakeLock.release().catch(() => {});
    };
  }, [enabled, orderId, simulate, targetLat, targetLng]);

  return { position, status };
}
