import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { DEFAULT_CENTER, label } from '../config.js';

export default function MapView({
  center = DEFAULT_CENTER,
  zoom = 13,
  hotspots = [],
  incidents = [],
  marker = null,
  radiusM = null,
  onMapClick = null,
  height = '65vh',
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);
  const clickRef = useRef(onMapClick);
  const [clat, clng] = center;

  useEffect(() => {
    clickRef.current = onMapClick;
  });

  // Create the map once.
  useEffect(() => {
    const map = L.map(containerRef.current).setView(center, zoom);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    map.on('click', (e) => clickRef.current && clickRef.current({ lat: e.latlng.lat, lng: e.latlng.lng }));
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-centre when the parent changes the centre (for example, Use my location).
  useEffect(() => {
    if (mapRef.current) mapRef.current.setView([clat, clng], mapRef.current.getZoom());
  }, [clat, clng]);

  // Redraw the layers whenever the data changes.
  useEffect(() => {
    const group = layerRef.current;
    if (!group) return;
    group.clearLayers();

    hotspots.forEach((h) => {
      L.circleMarker([h.lat, h.lng], {
        radius: 12 + Math.min(h.count, 20) * 2,
        color: '#b91c1c',
        weight: 1,
        fillColor: '#ef4444',
        fillOpacity: 0.35,
      })
        .bindPopup(`${h.count} verified incident(s) in this area`)
        .addTo(group);
    });

    incidents.forEach((p) => {
      L.circleMarker([p.lat, p.lng], {
        radius: 5,
        color: '#7f1d1d',
        weight: 1,
        fillColor: '#b91c1c',
        fillOpacity: 0.9,
      })
        .bindPopup(`${label(p.incident_type)}<br>${new Date(p.occurred_at).toLocaleString()}`)
        .addTo(group);
    });

    if (marker) {
      L.circleMarker([marker.lat, marker.lng], {
        radius: 8,
        color: '#1e3a8a',
        weight: 2,
        fillColor: '#3b82f6',
        fillOpacity: 0.9,
      }).addTo(group);
      if (radiusM) {
        L.circle([marker.lat, marker.lng], { radius: radiusM, color: '#2563eb', weight: 1, fillOpacity: 0.08 }).addTo(group);
      }
    }
  }, [hotspots, incidents, marker, radiusM]);

  return <div ref={containerRef} style={{ height, width: '100%', borderRadius: '10px' }} />;
}