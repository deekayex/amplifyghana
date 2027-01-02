"use client";
import { useMemo, useRef, useState } from "react";
import "./charts.css";

const VIEW_W = 960;
const VIEW_H = 260;
const PAD = { top: 16, right: 16, bottom: 28, left: 44 };
const PLOT_W = VIEW_W - PAD.left - PAD.right;
const PLOT_H = VIEW_H - PAD.top - PAD.bottom;

const SERIES = [
  { key: "visits", label: "Visits", color: "var(--chart-series-1)" },
  { key: "pageViews", label: "Page views", color: "var(--chart-series-2)" },
];

function niceMax(value) {
  if (value <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const residual = value / magnitude;
  const step = residual > 5 ? 10 : residual > 2 ? 5 : residual > 1 ? 2 : 1;
  return step * magnitude;
}

function compactNumber(value) {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return `${Math.round(value)}`;
}

export default function TrendChart({ data }) {
  const [hoverIndex, setHoverIndex] = useState(null);
  const svgRef = useRef(null);

  const { points, yMax, gridLines, xLabels } = useMemo(() => {
    const max = niceMax(
      Math.max(1, ...data.flatMap((d) => [d.visits, d.pageViews]))
    );
    const xStep = data.length > 1 ? PLOT_W / (data.length - 1) : 0;
    const toXY = (value, i) => ({
      x: PAD.left + xStep * i,
      y: PAD.top + PLOT_H - (value / max) * PLOT_H,
    });

    const seriesPoints = SERIES.map((s) => ({
      ...s,
      coords: data.map((d, i) => toXY(d[s.key], i)),
    }));

    const gridCount = 4;
    const lines = Array.from({ length: gridCount + 1 }, (_, i) => {
      const value = (max / gridCount) * i;
      return { value, y: PAD.top + PLOT_H - (value / max) * PLOT_H };
    });

    // Thin out x-axis labels so they never collide - show at most ~8.
    const labelEvery = Math.max(1, Math.ceil(data.length / 8));
    const labels = data
      .map((d, i) => ({ label: d.label, x: PAD.left + xStep * i, i }))
      .filter(({ i }) => i % labelEvery === 0 || i === data.length - 1);

    return { points: seriesPoints, yMax: max, gridLines: lines, xLabels: labels };
  }, [data]);

  const handleMove = (e) => {
    if (!svgRef.current || data.length === 0) return;
    const rect = svgRef.current.getBoundingClientRect();
    const fracX = (e.clientX - rect.left) / rect.width;
    const plotFrac = ((fracX * VIEW_W) - PAD.left) / PLOT_W;
    const index = Math.round(plotFrac * (data.length - 1));
    setHoverIndex(Math.min(data.length - 1, Math.max(0, index)));
  };

  if (data.length === 0) {
    return <p className="chart-empty">No data for this period.</p>;
  }

  const hovered = hoverIndex !== null ? data[hoverIndex] : null;
  const hoverX = hoverIndex !== null ? points[0].coords[hoverIndex].x : null;

  return (
    <div className="trend-chart">
      <div className="chart-legend">
        {SERIES.map((s) => (
          <span key={s.key} className="chart-legend-item">
            <span className="chart-legend-swatch" style={{ background: s.color }} />
            {s.label}
          </span>
        ))}
      </div>
      <div className="trend-chart-svg-wrap">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          className="trend-chart-svg"
          onPointerMove={handleMove}
          onPointerLeave={() => setHoverIndex(null)}
          role="img"
          aria-label="Visits and page views over time"
        >
          {gridLines.map((g) => (
            <g key={g.value}>
              <line
                x1={PAD.left}
                x2={VIEW_W - PAD.right}
                y1={g.y}
                y2={g.y}
                className="chart-gridline"
              />
              <text x={PAD.left - 8} y={g.y + 4} textAnchor="end" className="chart-axis-label">
                {compactNumber(g.value)}
              </text>
            </g>
          ))}

          {xLabels.map(({ label, x, i }) => (
            <text
              key={i}
              x={x}
              y={VIEW_H - 6}
              textAnchor="middle"
              className="chart-axis-label"
            >
              {label}
            </text>
          ))}

          {hoverX !== null && (
            <line
              x1={hoverX}
              x2={hoverX}
              y1={PAD.top}
              y2={PAD.top + PLOT_H}
              className="chart-crosshair"
            />
          )}

          {points.map((s) => (
            <polyline
              key={s.key}
              points={s.coords.map((p) => `${p.x},${p.y}`).join(" ")}
              fill="none"
              stroke={s.color}
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}

          {hoverIndex !== null &&
            points.map((s) => {
              const p = s.coords[hoverIndex];
              return (
                <circle
                  key={s.key}
                  cx={p.x}
                  cy={p.y}
                  r="5"
                  fill={s.color}
                  stroke="var(--surface)"
                  strokeWidth="2"
                />
              );
            })}
        </svg>

        {hovered && hoverX !== null && (
          <div
            className="chart-tooltip"
            style={{ left: `${(hoverX / VIEW_W) * 100}%` }}
          >
            <div className="chart-tooltip-label">{hovered.label}</div>
            {SERIES.map((s) => (
              <div key={s.key} className="chart-tooltip-row">
                <span className="chart-legend-swatch" style={{ background: s.color }} />
                <span className="chart-tooltip-value">
                  {hovered[s.key].toLocaleString()}
                </span>
                <span className="chart-tooltip-name">{s.label}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
