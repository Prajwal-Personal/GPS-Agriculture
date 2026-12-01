import { calculateDistance } from '../data/alertsData';

export { calculateDistance };

const CARDINAL_DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

/**
 * Calculate initial compass bearing in degrees and cardinal direction from origin to destination.
 */
export function calculateBearing(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const toDeg = (rad) => (rad * 180) / Math.PI;

  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const deltaLambda = toRad(lng2 - lng1);

  const y = Math.sin(deltaLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(deltaLambda);

  const degrees = Math.round((toDeg(Math.atan2(y, x)) + 360) % 360);
  const cardinal = CARDINAL_DIRS[Math.round(degrees / 45) % 8];

  return { degrees, cardinal };
}

/**
 * Format distance in km into a readable string (meters under 1 km, km otherwise).
 */
export function formatDistance(km) {
  if (km == null || Number.isNaN(km)) return '--';
  if (km < 1) {
    return `${Math.round(km * 1000)} m`;
  }
  return `${km.toFixed(2)} km`;
}

/**
 * Format duration in minutes into a readable string.
 */
export function formatDuration(minutes) {
  if (minutes == null || Number.isNaN(minutes)) return '--';
  const rounded = Math.max(1, Math.round(minutes));
  if (rounded < 60) return `${rounded} min`;
  const hrs = Math.floor(rounded / 60);
  const mins = rounded % 60;
  return mins > 0 ? `${hrs} hr ${mins} min` : `${hrs} hr`;
}

/**
 * Bangalore, Karnataka sample farms for testing the locator and routing UI.
 * These are deliberately fixed rather than derived from the device location.
 */
export function buildDefaultFarms() {
  return [
    {
      id: 'bangalore_hoskote_plot',
      name: 'Hoskote Vegetable Plot',
      crop: 'Tomato & Capsicum',
      areaAcres: 4.5,
      lat: 13.0716,
      lng: 77.7982,
      isDefault: true
    },
    {
      id: 'bangalore_devanahalli_orchard',
      name: 'Devanahalli Mango Orchard',
      crop: 'Mango & Marigold',
      areaAcres: 7.2,
      lat: 13.2467,
      lng: 77.7118,
      isDefault: true
    },
    {
      id: 'bangalore_anekal_polyhouse',
      name: 'Anekal Polyhouse',
      crop: 'Chili & Bell Pepper',
      areaAcres: 2.8,
      lat: 12.7082,
      lng: 77.6963,
      isDefault: true
    }
  ];
}

/**
 * Map an OSRM maneuver type/modifier to a concise directional icon and readable instruction.
 */
function formatStepInstruction(step) {
  const { maneuver = {}, name, distance } = step;
  const type = maneuver.type || 'continue';
  const modifier = maneuver.modifier || '';
  const roadName = name ? ` onto ${name}` : '';

  const iconMap = {
    depart: '🚩',
    arrive: '🌾',
    turn: modifier.includes('left') ? '↰' : modifier.includes('right') ? '↱' : '⬆️',
    'new name': '⬆️',
    roundabout: '🔄',
    rotary: '🔄',
    fork: modifier.includes('left') ? '↖️' : '↗️',
    merge: '🔀',
    'end of road': modifier.includes('left') ? '↰' : '↱',
    continue: '⬆️'
  };

  let text;
  if (type === 'depart') {
    text = `Start from current location${roadName}`;
  } else if (type === 'arrive') {
    text = `Arrive at farm destination${roadName}`;
  } else if (type === 'roundabout' || type === 'rotary') {
    text = `Take roundabout${maneuver.exit ? ` (exit ${maneuver.exit})` : ''}${roadName}`;
  } else if (type === 'turn' || type === 'end of road' || type === 'fork') {
    const dir = modifier ? `${modifier} ` : '';
    text = `Turn ${dir.trim()}${roadName}`;
  } else {
    const dir = modifier ? `${modifier} ` : '';
    text = `Continue ${dir.trim()}${roadName}`.trim();
  }

  return {
    icon: iconMap[type] || '➡️',
    instruction: text,
    distanceKm: (distance || 0) / 1000
  };
}

/**
 * Fetch the shortest road path between origin and destination using OSRM.
 * Falls back cleanly to a direct Haversine geodesic path if OSRM is unavailable
 * or cannot find a drivable route.
 */
export async function fetchShortestRoute(origin, destination) {
  if (!origin || !destination) return null;

  const directDistanceKm = calculateDistance(
    origin.lat,
    origin.lng,
    destination.lat,
    destination.lng
  );
  const bearing = calculateBearing(origin.lat, origin.lng, destination.lat, destination.lng);

  // Guard against identical coordinates
  if (directDistanceKm < 0.005) {
    return {
      mode: 'arrived',
      coordinates: [
        [origin.lat, origin.lng],
        [destination.lat, destination.lng]
      ],
      directPath: [
        [origin.lat, origin.lng],
        [destination.lat, destination.lng]
      ],
      roadDistanceKm: 0,
      directDistanceKm: 0,
      drivingDurationMin: 0,
      walkingDurationMin: 0,
      bearing,
      steps: [
        {
          icon: '🌾',
          instruction: 'You are already at the selected farm location.',
          distanceKm: 0
        }
      ]
    };
  }

  const directPath = [
    [origin.lat, origin.lng],
    [destination.lat, destination.lng]
  ];

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson&steps=true`;
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`OSRM HTTP ${response.status}`);
    }

    const data = await response.json();
    if (data.code !== 'Ok' || !data.routes?.length) {
      throw new Error(data.message || 'No drivable route found');
    }

    const route = data.routes[0];
    const coordinates = route.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
    const roadDistanceKm = route.distance / 1000;
    const drivingDurationMin = route.duration / 60;
    const walkingDurationMin = (roadDistanceKm / 4.8) * 60;

    const rawSteps = route.legs?.flatMap((leg) => leg.steps || []) || [];
    const steps = rawSteps.map(formatStepInstruction);

    return {
      mode: 'road',
      coordinates,
      directPath,
      roadDistanceKm,
      directDistanceKm,
      drivingDurationMin,
      walkingDurationMin,
      bearing,
      steps
    };
  } catch (err) {
    clearTimeout(timeoutId);
    // Graceful geodesic shortest-path fallback
    const estimatedRoadKm = directDistanceKm * 1.25;
    return {
      mode: 'geodesic',
      fallbackReason: err.name === 'AbortError' ? 'Routing request timed out' : err.message,
      coordinates: directPath,
      directPath,
      roadDistanceKm: null,
      directDistanceKm,
      drivingDurationMin: (estimatedRoadKm / 35) * 60,
      walkingDurationMin: (directDistanceKm / 4.8) * 60,
      bearing,
      steps: [
        {
          icon: '🧭',
          instruction: `Head ${bearing.cardinal} (${bearing.degrees}°) directly toward ${destination.name || 'the farm'}`,
          distanceKm: directDistanceKm
        },
        {
          icon: '🌾',
          instruction: `Arrive at ${destination.name || 'Farm Destination'}`,
          distanceKm: 0
        }
      ]
    };
  }
}

/**
 * Search for places/addresses using OpenStreetMap Nominatim.
 */
export async function searchPlaces(query) {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(trimmed)}&format=json&limit=5`;
  const resp = await fetch(url, { headers: { 'Accept-Language': 'en' } });
  if (!resp.ok) {
    throw new Error('Location search failed');
  }
  const results = await resp.json();
  return results.map((item) => ({
    id: `search_${item.place_id}`,
    name: item.display_name.split(',')[0],
    fullAddress: item.display_name,
    lat: parseFloat(item.lat),
    lng: parseFloat(item.lon)
  }));
}
