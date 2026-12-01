import React from 'react';
import { useApp } from '../../context/AppContext';
import './Weather.css';

export default function Weather() {
  const { weather, weatherStatus, refreshBangaloreWeather } = useApp();

  if (!weather) {
    return (
      <div className="weather-container animate-fade-in" id="weather-page">
        <header className="page-header">
          <h1>Weather Intelligence</h1>
          <p>Weather intelligence is loading...</p>
        </header>
      </div>
    );
  }

  const { current, forecast, alerts } = weather;

  // Generate recommendations based on current parameters
  const generateAdvisories = () => {
    const list = [];
    if (current.humidity > 80) {
      list.push('High atmospheric humidity detected. Fungal spore activity is elevated. Inspect crop under-leaves.');
    }
    if (forecast[1] && forecast[1].rain_chance > 65) {
      list.push('Heavy rain likely tomorrow. Skip irrigation cycles to conserve water and prevent soil washing.');
    }
    if (current.temp > 35) {
      list.push('Intense summer heat detected. Crops are susceptible to heat stress. Increase soil mulching.');
    }
    if (current.wind_speed > 20) {
      list.push('High wind velocity predicted. Secure climbing support sticks for vegetable branches.');
    }
    if (current.temp < 15) {
      list.push('Cool soil temperatures can delay germination. Avoid sowing warm-weather seeds today.');
    }
    
    // Add default safety advisory if list is empty
    if (list.length === 0) {
      list.push('Optimal farm weather conditions. Ideal for transplanting, weeding, and normal organic fertilizer spreads.');
    }

    return list;
  };

  const advisories = generateAdvisories();

  return (
    <div className="weather-container animate-fade-in" id="weather-page">
      <header className="page-header">
        <h1>Weather Intelligence</h1>
        <p>Live weather intelligence for Bangalore, Karnataka, with weather-aware farming recommendations.</p>
      </header>

      {/* Weather Alerts if present */}
      {alerts && alerts.length > 0 && (
        <div className="weather-alerts-container" aria-label="Climate Warning Banners">
          {alerts.map((alert, idx) => (
            <div key={idx} className={`weather-alert-banner ${alert.severity}`}>
              <span className="alert-icon">⚠️</span>
              <div className="alert-text-content">
                <strong>{alert.type}:</strong> {alert.message}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="weather-main-grid">
        {/* Current Weather Card */}
        <section className="card current-weather-hero">
          <div className="current-header">
            <span className="location-tag">Bangalore, Karnataka</span>
            <button className="live-indicator refresh-weather-btn" onClick={refreshBangaloreWeather} disabled={weatherStatus?.loading} title="Refresh Bangalore weather">
              <span className="pulse-dot" /> LIVE
            </button>
          </div>

          <div className="hero-main-info">
            <span className="weather-large-icon">{current.icon}</span>
            <div className="temp-info">
              <span className="huge-temp">{current.temp}°C</span>
              <span className="weather-desc">{current.description}</span>
            </div>
          </div>

          <div className="feels-like">
            Feels like <strong>{current.feels_like}°C</strong> &bull; Solar UV Index is <strong>{current.uvi}</strong>
          </div>
          <p className="weather-source">{weatherStatus?.loading ? 'Refreshing live Bangalore data…' : weatherStatus?.error || `Live data updated: ${weatherStatus?.updatedAt || 'just now'} (IST)`}</p>
        </section>

        {/* Micro-climate Details Grid */}
        <section className="weather-details-grid" aria-label="Current Air Metrics">
          <div className="card detail-card" id="weather-metric-humidity">
            <div className="detail-header">
              <span className="detail-icon">💧</span>
              <span className="detail-label">Relative Humidity</span>
            </div>
            <div className="detail-value">{current.humidity}%</div>
            <div className="detail-progress">
              <div className="progress-bar-fill" style={{ width: `${current.humidity}%` }} />
            </div>
          </div>

          <div className="card detail-card" id="weather-metric-wind">
            <div className="detail-header">
              <span className="detail-icon">💨</span>
              <span className="detail-label">Wind Velocity</span>
            </div>
            <div className="detail-value">{current.wind_speed} km/h</div>
            <div className="detail-desc">Direction angle: {current.wind_deg}°</div>
          </div>

          <div className="card detail-card" id="weather-metric-pressure">
            <div className="detail-header">
              <span className="detail-icon">🎚️</span>
              <span className="detail-label">Atmosphere Pressure</span>
            </div>
            <div className="detail-value">{current.pressure} hPa</div>
            <div className="detail-desc">Normal sea level</div>
          </div>

          <div className="card detail-card" id="weather-metric-visibility">
            <div className="detail-header">
              <span className="detail-icon">👁️</span>
              <span className="detail-label">Visibility</span>
            </div>
            <div className="detail-value">{(current.visibility / 1000).toFixed(1)} km</div>
            <div className="detail-desc">Clear air vision</div>
          </div>
        </section>
      </div>

      {/* 5-Day Forecast Row */}
      <section className="weather-section mt-lg">
        <h2 className="section-title mb-md">5-Day Agricultural Forecast</h2>
        <div className="forecast-scroll-container" aria-label="Climate outlook calendar">
          {forecast.map((f, index) => (
            <div key={index} className="card forecast-card" id={`forecast-day-${index}`}>
              <span className="forecast-day-name">{f.day}</span>
              <span className="forecast-day-icon">{f.icon}</span>
              <div className="forecast-day-temps">
                <span className="forecast-max">{f.high}°</span>
                <span className="forecast-min">{f.low}°</span>
              </div>
              <span className="forecast-day-desc">{f.description}</span>
              {f.rain_chance > 0 && (
                <div className="forecast-rain-chance">
                  💧 {f.rain_chance}% Rain
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Crop Advisories Panel */}
      <section className="card advisories-panel mt-lg">
        <h2 className="advisory-title">
          <span>🌾</span> Weather-Aware Farming Advisories
        </h2>
        <ul className="advisories-list">
          {advisories.map((advisory, idx) => (
            <li key={idx} className="advisory-item">
              <span className="advisory-bullet">⚡</span>
              <p className="advisory-text">{advisory}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
