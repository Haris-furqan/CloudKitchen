/**
 * components/AddressPicker.jsx  -  Ashir
 *
 * Props:  value: { lat, lng }     onChange({ lat, lng })     (optional: height, default 300)
 *
 * A map with a draggable pin. The customer drags the pin, taps the map, or
 * presses "Use my current location". Starts at Islamabad (33.6844, 73.0479).
 *
 * Note for Ahsan (checkout): if `value` is empty, the pin is shown at the
 * Islamabad default AND onChange is called once with that default, so the
 * form never holds a pin the customer can see but the code cannot.
 */
import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { DEFAULT_CENTER, TILE_ATTRIBUTION, TILE_URL, customerIcon, validPoint } from './mapIcons';

const round = (n) => Math.round(n * 1e6) / 1e6;

export default function AddressPicker({ value, onChange, height = 300 }) {
  const boxRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const onChangeRef = useRef(onChange);
  const [geoMessage, setGeoMessage] = useState('');
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const hasValue = validPoint(value);
  const current = hasValue ? { lat: Number(value.lat), lng: Number(value.lng) } : DEFAULT_CENTER;

  const emit = (lat, lng) => {
    if (onChangeRef.current) onChangeRef.current({ lat: round(lat), lng: round(lng) });
  };

  /* create the map and the draggable pin once */
  useEffect(() => {
    const map = L.map(boxRef.current).setView([current.lat, current.lng], hasValue ? 16 : 13);
    L.tileLayer(TILE_URL, { maxZoom: 19, attribution: TILE_ATTRIBUTION }).addTo(map);

    const marker = L.marker([current.lat, current.lng], {
      icon: customerIcon(),
      draggable: true,
      autoPan: true,
      title: 'Drag to your door',
      alt: 'Delivery pin. Drag it to your door.',
    }).addTo(map);

    marker.on('dragend', () => {
      const { lat, lng } = marker.getLatLng();
      emit(lat, lng);
    });
    map.on('click', (e) => {
      marker.setLatLng(e.latlng);
      emit(e.latlng.lat, e.latlng.lng);
    });

    mapRef.current = map;
    markerRef.current = marker;

    if (!hasValue) emit(current.lat, current.lng); // report the default once

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* follow `value` when the parent changes it (reset, saved address, ...) */
  useEffect(() => {
    const marker = markerRef.current;
    const map = mapRef.current;
    if (!marker || !map || !hasValue) return;
    const here = marker.getLatLng();
    if (Math.abs(here.lat - current.lat) > 1e-7 || Math.abs(here.lng - current.lng) > 1e-7) {
      marker.setLatLng([current.lat, current.lng]);
      map.panTo([current.lat, current.lng]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value && value.lat, value && value.lng]);

  function locateMe() {
    setGeoMessage('');
    if (!('geolocation' in navigator)) {
      setGeoMessage('This browser cannot find your location. Drag the pin instead.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const { latitude, longitude } = pos.coords;
        markerRef.current && markerRef.current.setLatLng([latitude, longitude]);
        mapRef.current && mapRef.current.setView([latitude, longitude], 17);
        emit(latitude, longitude);
      },
      (err) => {
        setLocating(false);
        setGeoMessage(
          err.code === 1
            ? 'Location is blocked. Allow it in your browser settings, or drag the pin.'
            : 'Could not find your location. Drag the pin instead.'
        );
      },
      { enableHighAccuracy: true, timeout: 15000 }
    );
  }

  return (
    <div className="space-y-2">
      <div className="isolate overflow-hidden rounded-xl border border-slate-300">
        <div ref={boxRef} style={{ height }} className="w-full" role="application" aria-label="Map. Drag the pin to your delivery address." />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-700">
          Drag the pin to your door, or tap the map.
          <span className="ml-1 tabular-nums text-slate-500">
            ({current.lat.toFixed(5)}, {current.lng.toFixed(5)})
          </span>
        </p>
        <button
          type="button"
          onClick={locateMe}
          disabled={locating}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-60"
        >
          {locating ? 'Finding you\u2026' : 'Use my current location'}
        </button>
      </div>

      {geoMessage && (
        <p role="alert" className="text-sm text-red-700">
          {geoMessage}
        </p>
      )}
    </div>
  );
}
