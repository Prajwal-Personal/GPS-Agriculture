import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { useApp } from '../../context/AppContext';
import { fetchShortestRoute, formatDistance, formatDuration, searchPlaces } from '../../utils/geoRouting';
import './GPSLocator.css';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({ iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png', iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png', shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png' });
const DEFAULT_CENTER = { lat: 12.9716, lng: 77.5946 };

export default function GPSLocator() {
  const { location, detectLocation, locationLoading, locationError, savedFarms, selectedFarm, setSelectedFarm, addFarm, removeFarm } = useApp();
  const mapContainerRef = useRef(null); const mapRef = useRef(null); const layersRef = useRef(L.layerGroup());
  const [route, setRoute] = useState(null); const [routing, setRouting] = useState(false); const [routeError, setRouteError] = useState('');
  const [draft, setDraft] = useState({ name: '', lat: '', lng: '', crop: '' }); const [query, setQuery] = useState(''); const [results, setResults] = useState([]); const [searching, setSearching] = useState(false);
  const origin = location || DEFAULT_CENTER;

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const map = L.map(mapContainerRef.current).setView([origin.lat, origin.lng], 13);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
    layersRef.current.addTo(map);
    map.on('click', (event) => setDraft((current) => ({ ...current, lat: event.latlng.lat.toFixed(6), lng: event.latlng.lng.toFixed(6) })));
    mapRef.current = map;
    return () => { map.remove(); mapRef.current = null; };
  }, []);

  useEffect(() => {
    const map = mapRef.current; if (!map) return;
    const layers = layersRef.current; layers.clearLayers();
    layers.addLayer(L.circleMarker([origin.lat, origin.lng], { radius: 9, color: '#fff', weight: 2, fillColor: '#3b82f6', fillOpacity: 1 }).bindPopup('<strong>Your current location</strong>'));
    savedFarms.forEach((farm) => { const marker = L.marker([farm.lat, farm.lng]).bindPopup(`<strong>🌾 ${farm.name}</strong><br>${farm.crop || 'Farm destination'}`); marker.on('click', () => setSelectedFarm(farm)); layers.addLayer(marker); });
    if (route?.coordinates?.length) layers.addLayer(L.polyline(route.coordinates, { color: '#22c55e', weight: 6, opacity: 0.85 }).bindPopup('Shortest road route'));
  }, [origin.lat, origin.lng, savedFarms, route, setSelectedFarm]);

  useEffect(() => {
    if (!selectedFarm || !location) { setRoute(null); return; }
    let active = true; setRouting(true); setRouteError('');
    fetchShortestRoute(location, selectedFarm).then((nextRoute) => { if (!active) return; setRoute(nextRoute); if (nextRoute?.mode === 'geodesic') setRouteError('Road routing is unavailable; showing the direct shortest path and estimate.'); }).catch(() => active && setRouteError('Unable to calculate a route right now.')).finally(() => active && setRouting(false));
    return () => { active = false; };
  }, [location, selectedFarm]);

  useEffect(() => { const map = mapRef.current; if (!map || !selectedFarm) return; const points = [[origin.lat, origin.lng], [selectedFarm.lat, selectedFarm.lng], ...(route?.coordinates || [])]; map.fitBounds(points, { padding: [40, 40], maxZoom: 15 }); }, [origin.lat, origin.lng, selectedFarm, route]);

  const saveFarm = (event) => { event.preventDefault(); const lat = Number(draft.lat); const lng = Number(draft.lng); if (!draft.name.trim() || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return; addFarm({ name: draft.name.trim(), lat, lng, crop: draft.crop.trim() }); setDraft({ name: '', lat: '', lng: '', crop: '' }); setResults([]); setQuery(''); };
  const findPlace = async (event) => { event.preventDefault(); if (!query.trim()) return; setSearching(true); try { setResults(await searchPlaces(query)); } catch { setResults([]); } finally { setSearching(false); } };
  const useSearchResult = (place) => { setDraft({ name: place.name, crop: '', lat: place.lat.toFixed(6), lng: place.lng.toFixed(6) }); setResults([]); mapRef.current?.setView([place.lat, place.lng], 15); };

  return <div className="gps-container animate-fade-in" id="gps-locator-page">
    <header className="page-header"><h1>Farm Locator & Route</h1><p>Add farm destinations and get the shortest available route from your current location.</p></header>
    <div className="gps-layout"><div className="card map-card"><div ref={mapContainerRef} className="farm-map" id="farm-gps-map" /><p className="map-hint">Click the map to fill a new farm’s coordinates.</p></div>
      <aside className="locator-side"><section className="card location-details-panel"><div className="panel-heading"><h2 className="panel-title">Current location</h2><span className="status-dot">Live GPS</span></div><div className="coord-rows"><div className="coord-row"><span className="coord-label">Latitude</span><span className="coord-value monospace">{location ? location.lat.toFixed(6) : '--'}</span></div><div className="coord-row"><span className="coord-label">Longitude</span><span className="coord-value monospace">{location ? location.lng.toFixed(6) : '--'}</span></div><div className="coord-row"><span className="coord-label">Area</span><span className="coord-value">{location?.district || 'Locating…'}</span></div></div>{locationError && <div className="location-error-alert">⚠️ {locationError}. Showing a demo location.</div>}<button className="btn btn-secondary locate-btn" disabled={locationLoading} onClick={detectLocation}>{locationLoading ? 'Finding location…' : 'Refresh current location'}</button></section>
        <section className="card route-card"><h2 className="panel-title">Shortest path</h2>{!selectedFarm ? <p className="empty-copy">Select a farm below to calculate its route.</p> : routing ? <p className="empty-copy">Calculating shortest route…</p> : <><div className="route-destination">To <strong>{selectedFarm.name}</strong></div><div className="route-stats"><div><span>Driving</span><strong>{formatDistance(route?.roadDistanceKm ?? route?.directDistanceKm)}</strong></div><div><span>ETA</span><strong>{formatDuration(route?.drivingDurationMin)}</strong></div><div><span>Direct</span><strong>{formatDistance(route?.directDistanceKm)}</strong></div></div>{routeError && <p className="route-note">{routeError}</p>}<ol className="route-steps">{route?.steps?.slice(0, 5).map((step, index) => <li key={`${step.instruction}-${index}`}><span>{step.icon}</span>{step.instruction}{step.distanceKm > 0 && <small>{formatDistance(step.distanceKm)}</small>}</li>)}</ol></>}</section></aside></div>
    <div className="farm-tools"><section className="card farm-list-card"><div className="section-heading"><h2>Your farms</h2><span>{savedFarms.length} saved</span></div>{savedFarms.length ? <div className="farm-list">{savedFarms.map((farm) => <button className={`farm-item ${selectedFarm?.id === farm.id ? 'selected' : ''}`} key={farm.id} onClick={() => setSelectedFarm(farm)}><span>🌾</span><span><strong>{farm.name}</strong><small>{farm.crop || 'Farm destination'}</small></span><span className="farm-actions"><em>{selectedFarm?.id === farm.id ? 'Route shown' : 'Route'}</em>{!farm.isDefault && <i role="button" aria-label={`Remove ${farm.name}`} onClick={(e) => { e.stopPropagation(); removeFarm(farm.id); }}>×</i>}</span></button>)}</div> : <p className="empty-copy">Add your first farm with the form.</p>}</section>
      <section className="card add-farm-card"><h2>Add a farm</h2><form className="place-search" onSubmit={findPlace}><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search an address or place" /><button className="btn btn-secondary btn-sm" disabled={searching}>{searching ? '…' : 'Search'}</button></form>{results.length > 0 && <div className="search-results">{results.map((place) => <button type="button" key={place.id} onClick={() => useSearchResult(place)}>{place.fullAddress}</button>)}</div>}<form className="farm-form" onSubmit={saveFarm}><input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Farm name *" required /><input value={draft.crop} onChange={(e) => setDraft({ ...draft, crop: e.target.value })} placeholder="Crop (optional)" /><div><input value={draft.lat} onChange={(e) => setDraft({ ...draft, lat: e.target.value })} placeholder="Latitude *" required /><input value={draft.lng} onChange={(e) => setDraft({ ...draft, lng: e.target.value })} placeholder="Longitude *" required /></div><button className="btn btn-primary" type="submit">Add farm & show route</button></form></section></div>
  </div>;
}
