import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { buildDefaultFarms } from '../utils/geoRouting';

const AppContext = createContext(null);

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within AppProvider');
  return context;
}

const DEMO_WEATHER = {
  current: {
    temp: 28.5,
    feels_like: 31.2,
    humidity: 72,
    pressure: 1012,
    wind_speed: 12.4,
    wind_deg: 180,
    description: 'Partly Cloudy',
    icon: '⛅',
    visibility: 8000,
    uvi: 6.2,
    dew_point: 22.1
  },
  forecast: [
    { day: 'Today', high: 32, low: 24, icon: '⛅', description: 'Partly Cloudy', humidity: 72, rain_chance: 20, wind: 12 },
    { day: 'Tomorrow', high: 30, low: 23, icon: '🌧️', description: 'Light Rain', humidity: 85, rain_chance: 75, wind: 18 },
    { day: 'Day 3', high: 29, low: 22, icon: '🌧️', description: 'Moderate Rain', humidity: 90, rain_chance: 90, wind: 22 },
    { day: 'Day 4', high: 31, low: 24, icon: '🌤️', description: 'Mostly Sunny', humidity: 65, rain_chance: 10, wind: 10 },
    { day: 'Day 5', high: 33, low: 25, icon: '☀️', description: 'Clear Sky', humidity: 55, rain_chance: 5, wind: 8 }
  ],
  alerts: [
    { type: 'Rain Advisory', message: 'Heavy rainfall expected in next 48 hours. Delay irrigation and outdoor activities.', severity: 'warning' },
  ]
};

const DEMO_LOCATION = {
  lat: 12.9716,
  lng: 77.5946,
  district: 'Bangalore Rural',
  state: 'Karnataka',
  country: 'India'
};

const BANGALORE_COORDINATES = { lat: 12.9716, lng: 77.5946 };

function getWeatherPresentation(code = 0) {
  if (code === 0) return { description: 'Clear Sky', icon: '☀️' };
  if (code <= 3) return { description: code === 3 ? 'Overcast' : 'Partly Cloudy', icon: code === 3 ? '☁️' : '⛅' };
  if (code <= 48) return { description: 'Foggy', icon: '🌫️' };
  if (code <= 57) return { description: 'Drizzle', icon: '🌦️' };
  if (code <= 67 || code <= 82) return { description: 'Rain Showers', icon: '🌧️' };
  if (code <= 77) return { description: 'Snow', icon: '❄️' };
  return { description: 'Thunderstorms', icon: '⛈️' };
}

export function AppProvider({ children }) {
  const [location, setLocation] = useState(() => {
    const saved = localStorage.getItem('agriguard_location');
    return saved ? JSON.parse(saved) : null;
  });
  const [weather, setWeather] = useState(DEMO_WEATHER);
  const [weatherStatus, setWeatherStatus] = useState({ loading: false, error: null, source: 'demo', updatedAt: null });
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationError, setLocationError] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [diseaseHistory, setDiseaseHistory] = useState(() => {
    const saved = localStorage.getItem('agriguard_disease_history');
    return saved ? JSON.parse(saved) : [];
  });
  const [savedFarms, setSavedFarms] = useState(() => {
    const saved = localStorage.getItem('agriguard_farms');
    return saved ? JSON.parse(saved) : [];
  });
  const [selectedFarm, setSelectedFarm] = useState(() => {
    const saved = localStorage.getItem('agriguard_selected_farm');
    return saved ? JSON.parse(saved) : null;
  });
  const [alerts, setAlerts] = useState([]);

  const refreshBangaloreWeather = useCallback(async () => {
    setWeatherStatus((previous) => ({ ...previous, loading: true, error: null }));
    const params = new URLSearchParams({
      latitude: String(BANGALORE_COORDINATES.lat),
      longitude: String(BANGALORE_COORDINATES.lng),
      current: 'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,pressure_msl,wind_speed_10m,wind_direction_10m,visibility,uv_index',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum',
      timezone: 'Asia/Kolkata',
      forecast_days: '5',
      wind_speed_unit: 'kmh'
    });

    try {
      const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
      if (!response.ok) throw new Error(`Weather service responded with ${response.status}`);
      const data = await response.json();
      const currentDisplay = getWeatherPresentation(data.current.weather_code);
      const forecast = data.daily.time.map((date, index) => {
        const display = getWeatherPresentation(data.daily.weather_code[index]);
        return {
          day: index === 0 ? 'Today' : new Date(`${date}T12:00:00`).toLocaleDateString('en-IN', { weekday: 'short' }),
          high: Math.round(data.daily.temperature_2m_max[index]),
          low: Math.round(data.daily.temperature_2m_min[index]),
          icon: display.icon,
          description: display.description,
          humidity: data.current.relative_humidity_2m,
          rain_chance: data.daily.precipitation_probability_max[index] || 0,
          rainfall: data.daily.precipitation_sum[index] || 0,
          wind: data.current.wind_speed_10m
        };
      });
      setWeather({
        current: {
          temp: data.current.temperature_2m,
          feels_like: data.current.apparent_temperature,
          humidity: data.current.relative_humidity_2m,
          pressure: Math.round(data.current.pressure_msl),
          wind_speed: data.current.wind_speed_10m,
          wind_deg: data.current.wind_direction_10m,
          description: currentDisplay.description,
          icon: currentDisplay.icon,
          visibility: data.current.visibility,
          uvi: data.current.uv_index ?? 0,
          dew_point: 0
        },
        forecast,
        alerts: []
      });
      setWeatherStatus({ loading: false, error: null, source: 'live', updatedAt: data.current.time });
    } catch (error) {
      setWeatherStatus({ loading: false, error: 'Live Bangalore weather is unavailable; showing the last available values.', source: 'fallback', updatedAt: null });
    }
  }, []);

  useEffect(() => { refreshBangaloreWeather(); }, [refreshBangaloreWeather]);

  // Replace old location-derived demo farms, while retaining farms explicitly added by the user.
  useEffect(() => {
    const hasLegacyDefaults = savedFarms.some((farm) =>
      farm.isDefault && !farm.id.startsWith('bangalore_')
    );
    const hasBangaloreDefaults = savedFarms.some((farm) => farm.id.startsWith('bangalore_'));
    if (!hasBangaloreDefaults && (savedFarms.length === 0 || hasLegacyDefaults)) {
      const customFarms = savedFarms.filter((farm) => !farm.isDefault);
      const defaults = buildDefaultFarms();
      setSavedFarms([...defaults, ...customFarms]);
      setSelectedFarm(defaults[0]);
    }
  }, [savedFarms]);

  useEffect(() => {
    if (savedFarms.length > 0) {
      localStorage.setItem('agriguard_farms', JSON.stringify(savedFarms));
    }
  }, [savedFarms]);

  useEffect(() => {
    if (selectedFarm) {
      localStorage.setItem('agriguard_selected_farm', JSON.stringify(selectedFarm));
    }
  }, [selectedFarm]);

  // Detect GPS location
  const detectLocation = useCallback(() => {
    setLocationLoading(true);
    setLocationError(null);

    if (!navigator.geolocation) {
      // Fallback to demo location
      setLocation(DEMO_LOCATION);
      localStorage.setItem('agriguard_location', JSON.stringify(DEMO_LOCATION));
      setLocationLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        // Reverse geocode using Nominatim
        let district = 'Unknown District';
        let state = 'Unknown State';
        let country = 'Unknown';
        try {
          const resp = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json&zoom=10`,
            { headers: { 'Accept-Language': 'en' } }
          );
          const data = await resp.json();
          district = data.address?.county || data.address?.city || data.address?.town || 'Unknown District';
          state = data.address?.state || 'Unknown State';
          country = data.address?.country || 'Unknown';
        } catch (e) {
          console.warn('Reverse geocoding failed, using coords only');
        }
        const loc = { lat: latitude, lng: longitude, district, state, country };
        setLocation(loc);
        localStorage.setItem('agriguard_location', JSON.stringify(loc));
        setLocationLoading(false);
      },
      (err) => {
        console.warn('Geolocation error, using demo:', err.message);
        setLocation(DEMO_LOCATION);
        localStorage.setItem('agriguard_location', JSON.stringify(DEMO_LOCATION));
        setLocationError(err.message);
        setLocationLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 }
    );
  }, []);

  // Initialize location on mount
  useEffect(() => {
    if (!location) {
      detectLocation();
    }
  }, [location, detectLocation]);

  // Save disease history
  useEffect(() => {
    localStorage.setItem('agriguard_disease_history', JSON.stringify(diseaseHistory));
  }, [diseaseHistory]);

  const addDiseaseRecord = useCallback((record) => {
    setDiseaseHistory(prev => [{ ...record, id: Date.now(), date: new Date().toISOString() }, ...prev]);
  }, []);

  const addFarm = useCallback((farm) => {
    const newFarm = {
      ...farm,
      id: farm.id || `farm_${Date.now()}`,
      isDefault: false
    };
    setSavedFarms((prev) => {
      const filtered = prev.filter((f) => f.id !== newFarm.id);
      return [newFarm, ...filtered];
    });
    setSelectedFarm(newFarm);
    return newFarm;
  }, []);

  const removeFarm = useCallback((farmId) => {
    const next = savedFarms.filter((f) => f.id !== farmId);
    setSavedFarms(next);
    if (selectedFarm?.id === farmId) {
      setSelectedFarm(next[0] || null);
    }
    if (next.length === 0) {
      localStorage.setItem('agriguard_farms', JSON.stringify([]));
      localStorage.removeItem('agriguard_selected_farm');
    }
  }, [savedFarms, selectedFarm]);

  const updateCurrentCoordinates = useCallback((lat, lng, label) => {
    const loc = {
      lat,
      lng,
      district: label || 'Custom Origin',
      state: location?.state || 'Manual',
      country: location?.country || 'GPS'
    };
    setLocation(loc);
    localStorage.setItem('agriguard_location', JSON.stringify(loc));
    setLocationError(null);
  }, [location]);

  const value = {
    location,
    setLocation,
    detectLocation,
    updateCurrentCoordinates,
    locationLoading,
    locationError,
    weather,
    setWeather,
    weatherStatus,
    refreshBangaloreWeather,
    sidebarOpen,
    setSidebarOpen,
    diseaseHistory,
    addDiseaseRecord,
    savedFarms,
    selectedFarm,
    setSelectedFarm,
    addFarm,
    removeFarm,
    alerts,
    setAlerts,
    DEMO_WEATHER,
    DEMO_LOCATION
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export default AppContext;
