"use client";
import { useState } from "react";
import "./charts.css";

export default function RankedBars({ data, nameKey, valueKey, emptyLabel, definitionKey }) {
  const [hoverKey, setHoverKey] = useState(null);

  if (data.length === 0) {
    return <p className="chart-empty">{emptyLabel || "No data for this period."}</p>;
  }

  const max = Math.max(...data.map((d) => d[valueKey]));
  const total = data.reduce((sum, d) => sum + d[valueKey], 0);

  return (
    <ul className="ranked-bars">
      {data.map((row) => {
        const name = row[nameKey];
        const value = row[valueKey];
        const definition = definitionKey ? row[definitionKey] : null;
        const pct = max > 0 ? (value / max) * 100 : 0;
        const share = total > 0 ? Math.round((value / total) * 100) : 0;
        return (
          <li
            key={name}
            className="ranked-bar-row"
            onPointerEnter={() => setHoverKey(name)}
            onPointerLeave={() => setHoverKey(null)}
            onFocus={() => setHoverKey(name)}
            onBlur={() => setHoverKey(null)}
            tabIndex={0}
          >
            <span className="ranked-bar-name">{name}</span>
            <span className="ranked-bar-track">
              <span className="ranked-bar-fill" style={{ width: `${pct}%` }} />
            </span>
            <span className="ranked-bar-value">{value.toLocaleString()}</span>
            {hoverKey === name && (
              <div className="chart-tooltip ranked-bar-tooltip">
                <div className="chart-tooltip-label">{name}</div>
                <div className="chart-tooltip-row">
                  <span className="chart-tooltip-value">{value.toLocaleString()}</span>
                  <span className="chart-tooltip-name">({share}% of total)</span>
                </div>
                {definition && (
                  <div className="chart-tooltip-definition">{definition}</div>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
