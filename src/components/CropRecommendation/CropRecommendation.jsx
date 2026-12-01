import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { getRecommendations } from '../../data/cropData';
import './CropRecommendation.css';

export default function CropRecommendation() {
  const { weather, weatherStatus } = useApp();
  const [inputs, setInputs] = useState({
    nitrogen: 50,
    phosphorus: 50,
    potassium: 50,
    temperature: 25,
    humidity: 60,
    ph: 6.5,
    rainfall: 100
  });

  const [results, setResults] = useState([]);
  const [expandedCrop, setExpandedCrop] = useState(null);
  const [weatherFillNotice, setWeatherFillNotice] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;
    setInputs((prev) => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const recommendations = getRecommendations(inputs);
    setResults(recommendations);
    if (recommendations.length > 0) {
      setExpandedCrop(recommendations[0].name);
    }
  };

  const autofillClimate = () => {
    if (weather && weather.current) {
      const today = weather.forecast?.[0];
      setInputs((prev) => ({
        ...prev,
        temperature: Math.round(weather.current.temp),
        humidity: weather.current.humidity,
        rainfall: Math.max(10, Math.round(today?.rainfall ?? 0))
      }));
      setWeatherFillNotice(
        weatherStatus?.source === 'live'
          ? 'Temperature, humidity, and today’s forecast rainfall were filled from live Bangalore weather.'
          : 'Weather inputs were filled from the available Bangalore weather data.'
      );
    }
  };

  return (
    <div className="crops-container animate-fade-in" id="crop-recommendation-page">
      <header className="page-header">
        <h1>Crop Recommendation Advisor</h1>
        <p>Input soil nutrients and weather conditions to get matching crop varieties.</p>
      </header>

      <div className="crops-layout">
        {/* Input Form Panel */}
        <div className="card form-card">
          <div className="form-card-header">
            <h2>Soil & Climate Factors</h2>
            <button
              type="button"
              className="btn btn-sm btn-secondary"
              id="autofill-climate-btn"
              onClick={autofillClimate}
              disabled={!weather || weatherStatus?.loading}
            >
              {weatherStatus?.loading ? 'Loading weather…' : '⚡ Fill from GPS weather'}
            </button>
          </div>
          {weatherFillNotice && <p className="weather-fill-notice">✓ {weatherFillNotice}</p>}

          <form onSubmit={handleSubmit} className="crops-form">
            <div className="form-section-title">NPK Soil Nutrients (mg/kg)</div>
            
            <div className="form-group">
              <div className="slider-label-row">
                <label htmlFor="nitrogen">Nitrogen (N)</label>
                <span className="slider-value">{inputs.nitrogen}</span>
              </div>
              <input
                type="range"
                id="nitrogen"
                name="nitrogen"
                min="0"
                max="140"
                value={inputs.nitrogen}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <div className="slider-label-row">
                <label htmlFor="phosphorus">Phosphorus (P)</label>
                <span className="slider-value">{inputs.phosphorus}</span>
              </div>
              <input
                type="range"
                id="phosphorus"
                name="phosphorus"
                min="5"
                max="145"
                value={inputs.phosphorus}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <div className="slider-label-row">
                <label htmlFor="potassium">Potassium (K)</label>
                <span className="slider-value">{inputs.potassium}</span>
              </div>
              <input
                type="range"
                id="potassium"
                name="potassium"
                min="5"
                max="205"
                value={inputs.potassium}
                onChange={handleChange}
              />
            </div>

            <div className="form-section-title mt-md">Ambient Climate & pH</div>

            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="temperature">Temperature (°C)</label>
                <input
                  type="number"
                  id="temperature"
                  name="temperature"
                  min="5"
                  max="45"
                  value={inputs.temperature}
                  onChange={handleChange}
                />
              </div>

              <div className="form-group">
                <label htmlFor="humidity">Humidity (%)</label>
                <input
                  type="number"
                  id="humidity"
                  name="humidity"
                  min="10"
                  max="100"
                  value={inputs.humidity}
                  onChange={handleChange}
                />
              </div>

              <div className="form-group">
                <label htmlFor="ph">Soil pH</label>
                <input
                  type="number"
                  id="ph"
                  name="ph"
                  min="3.5"
                  max="10"
                  step="0.1"
                  value={inputs.ph}
                  onChange={handleChange}
                />
              </div>

              <div className="form-group">
                <label htmlFor="rainfall">Rainfall (mm)</label>
                <input
                  type="number"
                  id="rainfall"
                  name="rainfall"
                  min="10"
                  max="350"
                  value={inputs.rainfall}
                  onChange={handleChange}
                />
              </div>
            </div>

            <button type="submit" className="btn btn-primary submit-btn mt-lg" id="recommend-crops-btn">
              Analyze Suitability
            </button>
          </form>
        </div>

        {/* Results Panel */}
        <div className="results-panel">
          {results.length === 0 ? (
            <div className="card empty-results">
              <span className="empty-icon">🌾</span>
              <h3>No Crop Recommendations Generated</h3>
              <p>Adjust soil/weather levels on the left and click "Analyze Suitability" to view predictions.</p>
            </div>
          ) : (
            <div className="results-list animate-fade-in" aria-label="Suitable Crop Varieties">
              <h2 className="results-title">Optimal Matching Crops</h2>
              {results.map((crop) => {
                const isExpanded = expandedCrop === crop.name;
                const scoreColor = crop.score > 80 ? 'green' : crop.score > 55 ? 'amber' : 'red';
                return (
                  <div
                    key={crop.name}
                    className={`card result-card ${isExpanded ? 'expanded' : ''}`}
                    onClick={() => setExpandedCrop(isExpanded ? null : crop.name)}
                    style={{ cursor: 'pointer' }}
                  >
                    <div className="result-card-header">
                      <div className="crop-title-block">
                        <span className="crop-emoji">{crop.icon}</span>
                        <div>
                          <h3 className="crop-name">{crop.name}</h3>
                          <span className="badge badge-blue">{crop.season} Season</span>
                        </div>
                      </div>

                      <div className="match-score-block">
                        <span className="match-label">Match Score</span>
                        <span className={`match-value text-${scoreColor}`}>{Math.round(crop.score)}%</span>
                      </div>
                    </div>

                    <div className="match-bar-container">
                      <div className={`progress-bar-fill match-bar bg-${scoreColor}`} style={{ width: `${crop.score}%` }} />
                    </div>

                    {isExpanded && (
                      <div className="crop-details-expanded mt-md animate-fade-in">
                        <div className="details-grid">
                          <div className="detail-item">
                            <strong>Growing Duration</strong>
                            <span>{crop.duration}</span>
                          </div>
                          <div className="detail-item">
                            <strong>Watering Level</strong>
                            <span>{crop.water}</span>
                          </div>
                        </div>
                        <div className="divider" />
                        <div className="tips-section">
                          <strong>💡 Agronomist Tips:</strong>
                          <p>{crop.tips}</p>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
