import { useState, useEffect, useCallback } from "react";

// ── MOCK DATA (demo when no real API key) ──
const getMockData = (city) => ({
  name: city.charAt(0).toUpperCase() + city.slice(1),
  coord: { lat: 34.08, lon: 74.79 },
  sys: { country: "IN", sunrise: 1741316400, sunset: 1741360800 },
  timezone: 19800,
  weather: [{ id: 801, description: "few clouds" }],
  main: { temp: 12, feels_like: 10, temp_max: 15, temp_min: 8, humidity: 72, pressure: 1012 },
  wind: { speed: 3.2 },
  visibility: 9000,
  clouds: { all: 25 },
});

const API_KEY = "YOUR_API_KEY_HERE"; // Replace with real key from openweathermap.org
const BASE_URL = "https://api.openweathermap.org/data/2.5/weather";

// ── HELPERS ──
function getWeatherIcon(code) {
  const id = parseInt(code);
  if (id >= 200 && id < 300) return "⛈";
  if (id >= 300 && id < 400) return "🌦";
  if (id >= 500 && id < 600) return "🌧";
  if (id >= 600 && id < 700) return "❄️";
  if (id >= 700 && id < 800) return "🌫";
  if (id === 800) return "☀️";
  if (id === 801) return "🌤";
  if (id === 802) return "⛅";
  if (id >= 803) return "☁️";
  return "🌡";
}

function fmtTime(unix, tz) {
  return new Date((unix + tz) * 1000).toUTCString().slice(17, 22);
}

function sunProgress(sunrise, sunset) {
  const now = Math.floor(Date.now() / 1000);
  const total = sunset - sunrise;
  const elapsed = now - sunrise;
  return Math.max(0, Math.min(100, Math.round((elapsed / total) * 100)));
}

// ══════════════════════════════════════════
// SUB-COMPONENTS
// ══════════════════════════════════════════

// ── STAT CARD ──
function StatCard({ icon, label, value, unit }) {
  return (
    <div style={{
      padding: "1.25rem 1.5rem",
      borderRight: "1px solid rgba(255,255,255,0.06)",
      transition: "background 0.15s",
    }}
      onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.02)"}
      onMouseLeave={e => e.currentTarget.style.background = "transparent"}
    >
      <div style={{ fontSize: "1.1rem", marginBottom: "0.4rem" }}>{icon}</div>
      <div style={{ fontSize: "0.57rem", letterSpacing: "0.12em", textTransform: "uppercase", color: "#4b5568", marginBottom: "0.25rem" }}>{label}</div>
      <div style={{ fontFamily: "'Cabinet Grotesk', sans-serif", fontSize: "1.1rem", fontWeight: 700, color: "#e2e8f0" }}>{value}</div>
      <div style={{ fontSize: "0.65rem", color: "#4b5568" }}>{unit}</div>
    </div>
  );
}

// ── LOADING STATE ──
function LoadingState({ city }) {
  return (
    <div style={{
      textAlign: "center", padding: "3.5rem 2rem",
      background: "#111820", border: "1px solid rgba(255,255,255,0.06)",
      borderRadius: "16px", animation: "riseUp 0.45s ease both",
    }}>
      <div style={{
        width: 44, height: 44, borderRadius: "50%",
        border: "3px solid rgba(255,255,255,0.06)",
        borderTopColor: "#60a5fa",
        animation: "spin 0.8s linear infinite",
        margin: "0 auto 1.25rem",
      }} />
      <div style={{ fontFamily: "'Cabinet Grotesk', sans-serif", fontSize: "1rem", fontWeight: 700, color: "#94a3b8" }}>
        Fetching weather data...
      </div>
      <div style={{ fontSize: "0.68rem", color: "#4b5568", marginTop: "0.3rem" }}>
        Connecting to OpenWeatherMap API for "{city}"
      </div>
    </div>
  );
}

// ── ERROR STATE ──
function ErrorState({ title, message, onRetry }) {
  return (
    <div style={{
      textAlign: "center", padding: "3rem 2rem",
      background: "#111820", border: "1px solid rgba(248,113,113,0.2)",
      borderRadius: "16px", animation: "riseUp 0.45s ease both",
    }}>
      <div style={{ fontSize: "2.5rem", marginBottom: "0.9rem" }}>⚠️</div>
      <div style={{ fontFamily: "'Cabinet Grotesk', sans-serif", fontSize: "1.1rem", fontWeight: 700, color: "#f87171", marginBottom: "0.4rem" }}>{title}</div>
      <div style={{ fontSize: "0.72rem", color: "#94a3b8", lineHeight: 1.6, maxWidth: 340, margin: "0 auto" }}>{message}</div>
      <button onClick={onRetry} style={{
        marginTop: "1.25rem", padding: "0.5rem 1.5rem",
        background: "none", border: "1px solid rgba(248,113,113,0.3)",
        borderRadius: "8px", color: "#f87171",
        fontFamily: "'DM Mono', monospace", fontSize: "0.7rem",
        cursor: "pointer",
      }}>↺ Try Again</button>
    </div>
  );
}

// ── IDLE STATE ──
function IdleState({ onQuickSearch }) {
  const cities = ["Srinagar", "Bangalore", "Mumbai", "Delhi", "London", "Dubai"];
  return (
    <div style={{
      textAlign: "center", padding: "3.5rem 2rem",
      background: "#111820", border: "1px solid rgba(255,255,255,0.06)",
      borderRadius: "16px", animation: "riseUp 0.6s 0.2s ease both",
    }}>
      <div style={{ fontSize: "3.5rem", marginBottom: "1rem", animation: "float 4s ease-in-out infinite" }}>🌍</div>
      <div style={{ fontFamily: "'Cabinet Grotesk', sans-serif", fontSize: "1.2rem", fontWeight: 700, color: "#94a3b8", marginBottom: "0.4rem" }}>
        Search for a city to get started
      </div>
      <div style={{ fontSize: "0.7rem", color: "#4b5568", lineHeight: 1.6 }}>
        Live weather data · Loading · Error · Success states
      </div>
      <div style={{ display: "flex", justifyContent: "center", gap: "0.5rem", flexWrap: "wrap", marginTop: "1.25rem" }}>
        {cities.map(c => (
          <button key={c} onClick={() => onQuickSearch(c)} style={{
            fontSize: "0.65rem", padding: "0.3rem 0.9rem",
            background: "#0d1117", border: "1px solid rgba(255,255,255,0.06)",
            borderRadius: "100px", color: "#94a3b8", cursor: "pointer",
            transition: "all 0.15s",
          }}
            onMouseEnter={e => { e.target.style.borderColor = "#60a5fa"; e.target.style.color = "#60a5fa"; }}
            onMouseLeave={e => { e.target.style.borderColor = "rgba(255,255,255,0.06)"; e.target.style.color = "#94a3b8"; }}
          >{c}</button>
        ))}
      </div>
    </div>
  );
}

// ── WEATHER CARD ──
function WeatherCard({ data, unit }) {
  const u = unit === "metric" ? "°C" : "°F";
  const wUnit = unit === "metric" ? "m/s" : "mph";
  const prog = sunProgress(data.sys.sunrise, data.sys.sunset);

  return (
    <div style={{
      background: "#111820", border: "1px solid rgba(255,255,255,0.06)",
      borderRadius: "16px", overflow: "hidden", animation: "riseUp 0.5s ease both",
    }}>
      {/* TOP */}
      <div style={{
        padding: "2rem 2rem 1.5rem",
        background: "linear-gradient(135deg,#131b25 0%,#0d1a2a 100%)",
        borderBottom: "1px solid rgba(255,255,255,0.06)", position: "relative", overflow: "hidden",
      }}>
        <div style={{
          position: "absolute", top: -60, right: -60, width: 250, height: 250,
          borderRadius: "50%",
          background: "radial-gradient(circle,rgba(96,165,250,0.08),transparent 70%)",
          pointerEvents: "none",
        }} />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "1rem" }}>
          <div>
            <div style={{ fontSize: "0.6rem", letterSpacing: "0.15em", textTransform: "uppercase", color: "#60a5fa", marginBottom: "0.3rem" }}>
              📍 {data.sys.country} · {data.coord.lat.toFixed(2)}°N, {data.coord.lon.toFixed(2)}°E
            </div>
            <div style={{ fontFamily: "'Cabinet Grotesk', sans-serif", fontSize: "2rem", fontWeight: 800, color: "#e2e8f0", lineHeight: 1 }}>
              {data.name}
            </div>
            <div style={{ fontSize: "0.62rem", color: "#4b5568", marginTop: "0.3rem" }}>
              Local time: {fmtTime(Math.floor(Date.now() / 1000), data.timezone)}
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <span style={{ fontSize: "4rem", lineHeight: 1, display: "block", animation: "float 5s ease-in-out infinite" }}>
              {getWeatherIcon(data.weather[0].id)}
            </span>
            <div style={{ fontFamily: "'Cabinet Grotesk', sans-serif", fontSize: "0.85rem", fontWeight: 500, color: "#94a3b8", marginTop: "0.2rem", textTransform: "capitalize" }}>
              {data.weather[0].description}
            </div>
          </div>
        </div>

        {/* TEMP ROW */}
        <div style={{ display: "flex", alignItems: "flex-end", gap: "1.5rem", marginTop: "1.5rem", flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "flex-end" }}>
            <span style={{ fontFamily: "'Cabinet Grotesk', sans-serif", fontSize: "5rem", fontWeight: 800, lineHeight: 1, color: "#e2e8f0" }}>
              {Math.round(data.main.temp)}
            </span>
            <span style={{ fontSize: "1.5rem", color: "#4b5568", marginBottom: "0.5rem" }}>{u}</span>
          </div>
          <div>
            <div style={{ fontSize: "0.72rem", color: "#4b5568", marginBottom: "0.3rem" }}>
              Feels like <strong style={{ color: "#94a3b8" }}>{Math.round(data.main.feels_like)}{u}</strong>
            </div>
            <div style={{ fontSize: "0.7rem" }}>
              <span style={{ color: "#f87171" }}>▲ {Math.round(data.main.temp_max)}{u}</span>
              &nbsp;&nbsp;
              <span style={{ color: "#60a5fa" }}>▼ {Math.round(data.main.temp_min)}{u}</span>
            </div>
          </div>
        </div>
      </div>

      {/* STAT GRID */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
        <StatCard icon="💧" label="Humidity"   value={data.main.humidity}           unit="%" />
        <StatCard icon="💨" label="Wind"        value={data.wind.speed}              unit={wUnit} />
        <StatCard icon="👁"  label="Visibility"  value={(data.visibility/1000).toFixed(1)} unit="km" />
        <StatCard icon="🌡" label="Pressure"    value={data.main.pressure}           unit="hPa" />
      </div>

      {/* EXTRA ROW */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
        <div style={{ padding: "1.1rem 1.5rem", borderRight: "1px solid rgba(255,255,255,0.06)" }}>
          <div style={{ fontSize: "0.57rem", letterSpacing: "0.12em", textTransform: "uppercase", color: "#4b5568", marginBottom: "0.3rem" }}>🌅 Sunrise / 🌇 Sunset</div>
          <div style={{ fontFamily: "'Cabinet Grotesk', sans-serif", fontSize: "0.9rem", fontWeight: 700, color: "#e2e8f0" }}>
            {fmtTime(data.sys.sunrise, data.timezone)} / {fmtTime(data.sys.sunset, data.timezone)}
          </div>
          <div style={{ marginTop: "0.5rem", height: 3, background: "rgba(255,255,255,0.06)", borderRadius: 100, overflow: "hidden" }}>
            <div style={{ height: "100%", width: prog + "%", background: "linear-gradient(90deg,#fbbf24,#f97316)", borderRadius: 100, transition: "width 0.8s ease" }} />
          </div>
        </div>
        <div style={{ padding: "1.1rem 1.5rem" }}>
          <div style={{ fontSize: "0.57rem", letterSpacing: "0.12em", textTransform: "uppercase", color: "#4b5568", marginBottom: "0.3rem" }}>☁️ Cloud Cover</div>
          <div style={{ fontFamily: "'Cabinet Grotesk', sans-serif", fontSize: "0.9rem", fontWeight: 700, color: "#e2e8f0" }}>{data.clouds.all}%</div>
          <div style={{ marginTop: "0.5rem", height: 3, background: "rgba(255,255,255,0.06)", borderRadius: 100, overflow: "hidden" }}>
            <div style={{ height: "100%", width: data.clouds.all + "%", background: "linear-gradient(90deg,#94a3b8,#64748b)", borderRadius: 100, transition: "width 0.8s ease" }} />
          </div>
        </div>
      </div>

      {/* FOOTER */}
      <div style={{
        padding: "0.75rem 1.5rem", background: "#0d1117",
        display: "flex", justifyContent: "space-between", alignItems: "center",
      }}>
        <div style={{ fontSize: "0.6rem", color: "#4b5568" }}>
          Data from OpenWeatherMap API · Assignment 8
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "0.35rem", fontSize: "0.6rem", color: "#4b5568" }}>
          <div style={{ width: 5, height: 5, borderRadius: "50%", background: "#4ade80", animation: "blink 2s infinite" }} />
          Updated just now
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════
// MAIN APP COMPONENT
// ══════════════════════════════════════════
export default function WeatherDashboard() {
  const [query, setQuery]       = useState("");
  const [status, setStatus]     = useState("idle"); // idle | loading | error | success
  const [weather, setWeather]   = useState(null);
  const [error, setError]       = useState({ title: "", message: "" });
  const [unit, setUnit]         = useState("metric");
  const [recent, setRecent]     = useState([]);
  const [lastCity, setLastCity] = useState("");
  const [inputErr, setInputErr] = useState("");
  const [clock, setClock]       = useState(new Date());

  // live clock
  useEffect(() => {
    const t = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const addRecent = (city) => {
    setRecent(prev => [city, ...prev.filter(x => x.toLowerCase() !== city.toLowerCase())].slice(0, 5));
  };

  const fetchWeather = useCallback(async (city, currentUnit) => {
    if (!city.trim()) { setInputErr("Please enter a city name."); return; }
    setInputErr("");
    setLastCity(city.trim());
    setStatus("loading");

    try {
      let data;
      if (API_KEY === "YOUR_API_KEY_HERE") {
        // Demo mode — simulate network delay
        await new Promise(r => setTimeout(r, 900));
        data = getMockData(city);
      } else {
        const url = `${BASE_URL}?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=${currentUnit}`;
        const res = await fetch(url);
        data = await res.json();
        if (!res.ok) {
          const msg = data.cod === "404"
            ? `City "${city}" not found. Check the spelling and try again.`
            : data.cod === 401
            ? "Invalid API key. Add your OpenWeatherMap API key in the source code."
            : `API Error ${data.cod}: ${data.message}`;
          setError({ title: data.cod === 401 ? "🔑 API Key Required" : "🔍 City Not Found", message: msg });
          setStatus("error");
          return;
        }
      }
      setWeather(data);
      setStatus("success");
      addRecent(city.trim());
    } catch {
      setError({ title: "🌐 Network Error", message: "Unable to connect. Check your internet connection and try again." });
      setStatus("error");
    }
  }, []);

  const handleSearch = () => fetchWeather(query, unit);
  const handleQuick  = (city) => { setQuery(city); fetchWeather(city, unit); };
  const handleRetry  = () => lastCity ? fetchWeather(lastCity, unit) : setStatus("idle");
  const handleUnit   = (u) => { setUnit(u); if (lastCity) fetchWeather(lastCity, u); };

  const styles = {
    page: {
      minHeight: "100vh", background: "#07090f", color: "#e2e8f0",
      fontFamily: "'DM Mono', monospace",
      display: "flex", flexDirection: "column", alignItems: "center",
      padding: "2rem 1rem 4rem", position: "relative",
    },
    wrap: { width: "100%", maxWidth: 900, position: "relative", zIndex: 1 },
  };

  return (
    <div style={styles.page}>
      {/* BG */}
      <div style={{
        position: "fixed", inset: 0, pointerEvents: "none", zIndex: 0,
        background: "radial-gradient(ellipse 60% 40% at 20% 20%,rgba(96,165,250,0.05) 0%,transparent 60%),radial-gradient(ellipse 50% 50% at 80% 80%,rgba(34,211,238,0.04) 0%,transparent 60%)",
      }} />
      <div style={{
        position: "fixed", inset: 0, pointerEvents: "none", zIndex: 0,
        backgroundImage: "linear-gradient(rgba(96,165,250,0.025) 1px,transparent 1px),linear-gradient(90deg,rgba(96,165,250,0.025) 1px,transparent 1px)",
        backgroundSize: "48px 48px",
      }} />

      {/* KEYFRAMES */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@300;400;500&family=Cabinet+Grotesk:wght@400;500;700;800&display=swap');
        @keyframes riseUp  { from{opacity:0;transform:translateY(16px)} to{opacity:1;transform:translateY(0)} }
        @keyframes spin    { to{transform:rotate(360deg)} }
        @keyframes float   { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-8px)} }
        @keyframes blink   { 0%,100%{opacity:1} 50%{opacity:0.3} }
        @keyframes fadeIn  { from{opacity:0} to{opacity:1} }
      `}</style>

      {/* HEADER */}
      <div style={{ ...styles.wrap, display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "2rem", animation: "riseUp 0.6s ease both" }}>
        <div>
          <div style={{ fontSize: "0.58rem", letterSpacing: "0.18em", textTransform: "uppercase", color: "#60a5fa", display: "flex", alignItems: "center", gap: "0.4rem", marginBottom: "0.3rem" }}>
            <div style={{ width: 5, height: 5, borderRadius: "50%", background: "#60a5fa", animation: "blink 2s infinite" }} />
            Assignment 8 · 07/03/2026
          </div>
          <div style={{ fontFamily: "'Cabinet Grotesk', sans-serif", fontSize: "1.7rem", fontWeight: 800, lineHeight: 1 }}>
            Weather <span style={{ color: "#60a5fa" }}>Dashboard</span>
          </div>
          <div style={{ fontSize: "0.62rem", color: "#4b5568", marginTop: "0.3rem" }}>Mohammad Salman Allai · fetch() · async/await · API States</div>
        </div>
        <div style={{ background: "#111820", border: "1px solid rgba(255,255,255,0.06)", padding: "0.5rem 0.9rem", borderRadius: "8px", textAlign: "right", fontSize: "0.62rem", color: "#4b5568" }}>
          <div style={{ color: "#94a3b8", fontSize: "0.68rem", marginBottom: "0.15rem", fontWeight: 600 }}>
            {clock.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}
          </div>
          {clock.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
        </div>
      </div>

      {/* SEARCH */}
      <div style={{ ...styles.wrap, marginBottom: "1rem", animation: "riseUp 0.6s 0.1s ease both" }}>
        <div style={{
          display: "flex", gap: "0.75rem", alignItems: "center",
          background: "#111820", border: `1px solid ${inputErr ? "rgba(248,113,113,0.4)" : "rgba(255,255,255,0.06)"}`,
          borderRadius: "12px", padding: "0.6rem 0.75rem",
          transition: "border-color 0.2s, box-shadow 0.2s",
          boxShadow: query ? "0 0 0 3px rgba(96,165,250,0.1)" : "none",
        }}>
          <span style={{ fontSize: "1rem", opacity: 0.5 }}>🔍</span>
          <input
            value={query}
            onChange={e => { setQuery(e.target.value); setInputErr(""); }}
            onKeyDown={e => e.key === "Enter" && handleSearch()}
            placeholder="Search any city — e.g. Srinagar, Mumbai, London..."
            style={{
              flex: 1, background: "none", border: "none", outline: "none",
              color: "#e2e8f0", fontFamily: "'DM Mono', monospace", fontSize: "0.85rem",
            }}
          />
          <button
            onClick={handleSearch}
            disabled={status === "loading"}
            style={{
              padding: "0.55rem 1.4rem", background: "#60a5fa", color: "#07090f",
              border: "none", borderRadius: "8px",
              fontFamily: "'Cabinet Grotesk', sans-serif", fontSize: "0.8rem", fontWeight: 700,
              cursor: status === "loading" ? "not-allowed" : "pointer",
              opacity: status === "loading" ? 0.5 : 1,
              transition: "transform 0.15s, box-shadow 0.15s",
              whiteSpace: "nowrap",
            }}
          >Search</button>
        </div>
        {inputErr && <div style={{ fontSize: "0.63rem", color: "#f87171", marginTop: "0.4rem", paddingLeft: "0.25rem" }}>{inputErr}</div>}

        {/* RECENT */}
        {recent.length > 0 && (
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap", marginTop: "0.75rem" }}>
            <span style={{ fontSize: "0.58rem", letterSpacing: "0.1em", textTransform: "uppercase", color: "#4b5568" }}>Recent:</span>
            {recent.map(c => (
              <button key={c} onClick={() => handleQuick(c)} style={{
                fontSize: "0.65rem", padding: "0.2rem 0.7rem",
                background: "#0d1117", border: "1px solid rgba(255,255,255,0.06)",
                borderRadius: "100px", color: "#94a3b8", cursor: "pointer",
              }}>{c}</button>
            ))}
          </div>
        )}
      </div>

      {/* UNIT TOGGLE */}
      <div style={{ ...styles.wrap, marginBottom: "1.25rem", animation: "riseUp 0.6s 0.2s ease both" }}>
        <div style={{ display: "flex", background: "#0d1117", border: "1px solid rgba(255,255,255,0.06)", borderRadius: "8px", overflow: "hidden", width: "fit-content" }}>
          {["metric", "imperial"].map(u => (
            <button key={u} onClick={() => handleUnit(u)} style={{
              padding: "0.4rem 0.9rem",
              background: unit === u ? "#60a5fa" : "none",
              color: unit === u ? "#07090f" : "#4b5568",
              border: "none", cursor: "pointer",
              fontFamily: "'DM Mono', monospace", fontSize: "0.68rem",
              fontWeight: unit === u ? 700 : 400,
              transition: "all 0.15s",
            }}>{u === "metric" ? "°C" : "°F"}</button>
          ))}
        </div>
      </div>

      {/* STATES */}
      <div style={styles.wrap}>
        {status === "idle"    && <IdleState onQuickSearch={handleQuick} />}
        {status === "loading" && <LoadingState city={lastCity} />}
        {status === "error"   && <ErrorState title={error.title} message={error.message} onRetry={handleRetry} />}
        {status === "success" && weather && <WeatherCard data={weather} unit={unit} />}
      </div>
    </div>
  );
}
