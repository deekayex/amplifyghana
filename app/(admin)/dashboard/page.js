"use client";
import { useEffect, useState } from "react";
import { auth } from "@/firebase/firebase";
import TrendChart from "@/components/charts/TrendChart";
import RankedBars from "@/components/charts/RankedBars";
import "../../skeletons.css";
import "./analytics.css";

const RANGES = [
  { key: "daily", label: "Today" },
  { key: "weekly", label: "Weekly" },
  { key: "monthly", label: "Monthly" },
  { key: "yearly", label: "Yearly" },
  { key: "alltime", label: "All-time" },
];

const FUNCTION_URL =
  "https://us-central1-amplify-ghana.cloudfunctions.net/getAnalytics";

export default function AnalyticsPage() {
  const [range, setRange] = useState("alltime");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const user = auth.currentUser;
        if (!user) throw new Error("Not signed in.");
        const token = await user.getIdToken();
        const response = await fetch(`${FUNCTION_URL}?range=${range}`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        if (!response.ok) {
          const body = await response.json().catch(() => ({}));
          throw new Error(body.error || `Request failed (${response.status})`);
        }
        const json = await response.json();
        if (!cancelled) setData(json);
      } catch (err) {
        console.error("Error loading analytics:", err);
        if (!cancelled) setError(err.message || "Failed to load analytics.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [range]);

  return (
    <div className="analytics-page">
      <div className="analytics-range-tabs">
        {RANGES.map((r) => (
          <button
            key={r.key}
            type="button"
            className={`analytics-range-tab ${range === r.key ? "active" : ""}`}
            onClick={() => setRange(r.key)}
          >
            {r.label}
          </button>
        ))}
      </div>

      {loading && !data && (
        <div className="analytics-grid">
          <div className="analytics-card skeleton" style={{ height: 100 }} />
          <div className="analytics-card skeleton" style={{ height: 100 }} />
          <div
            className="analytics-card skeleton skeleton-card"
            style={{ gridColumn: "span 2" }}
          />
        </div>
      )}

      {error && <p className="analytics-error">{error}</p>}

      {data && (
        // Refetching on a range switch keeps the previous render (dimmed),
        // rather than flashing a skeleton and losing the reader's place.
        <div className={`analytics-grid ${loading ? "is-refetching" : ""}`}>
          <div className="analytics-card analytics-stat">
            <span className="analytics-stat-value">
              {data.totalVisits.toLocaleString()}
            </span>
            <span className="analytics-stat-label">Visits</span>
          </div>
          <div className="analytics-card analytics-stat">
            <span className="analytics-stat-value">
              {data.totalPageViews.toLocaleString()}
            </span>
            <span className="analytics-stat-label">Page views</span>
          </div>

          <div className="analytics-card analytics-chart-card">
            <h3>Traffic over time</h3>
            <TrendChart data={data.timeSeries} />
          </div>

          <div className="analytics-card analytics-list-card">
            <h3>Traffic sources</h3>
            <RankedBars
              data={data.trafficSources}
              nameKey="channel"
              valueKey="visits"
              definitionKey="definition"
            />
          </div>

          {data.socialPlatforms?.length > 0 && (
            <div className="analytics-card analytics-list-card">
              <h3>Social platforms</h3>
              <RankedBars data={data.socialPlatforms} nameKey="platform" valueKey="visits" />
            </div>
          )}

          <div className="analytics-card analytics-list-card">
            <h3>Visits by country</h3>
            {data.byCountry.length === 0 ? (
              <p className="analytics-empty">No data for this period.</p>
            ) : (
              <ul className="analytics-list">
                {data.byCountry.map((row) => (
                  <li key={row.country}>
                    <span>{row.country}</span>
                    <span>{row.visits.toLocaleString()}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="analytics-card analytics-list-card">
            <h3>Most visited pages</h3>
            {data.byPage.length === 0 ? (
              <p className="analytics-empty">No data for this period.</p>
            ) : (
              <ul className="analytics-list">
                {data.byPage.map((row) => (
                  <li key={row.path}>
                    <span className="analytics-list-path">{row.path}</span>
                    <span>{row.views.toLocaleString()}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
