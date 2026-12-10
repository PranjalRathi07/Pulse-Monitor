import { useState } from "react";
import { formatDateTime } from "../lib/format";

export default function ResponseTimeChart({ checks = [] }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const ordered = [...checks]
    .reverse()
    .filter((c) => typeof c.response_time_ms === "number");

  if (ordered.length < 2) {
    return (
      <div className="flex h-44 items-center justify-center rounded-xl border border-dashed border-slate-800 bg-slate-950/50 text-sm text-slate-500">
        Waiting for at least 2 checks to render the latency chart.
      </div>
    );
  }

  const width = 680;
  const height = 180;
  const padX = 16;
  const padY = 18;

  const values = ordered.map((c) => c.response_time_ms);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const avgVal = Math.round(values.reduce((a, b) => a + b, 0) / values.length);
  const range = Math.max(1, maxVal - minVal);

  const points = ordered.map((check, index) => {
    const x =
      padX + (index / (ordered.length - 1)) * (width - padX * 2);
    const y =
      height -
      padY -
      ((check.response_time_ms - minVal) / range) * (height - padY * 2);
    return { x, y, check };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");

  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${height - padY} L ${points[0].x.toFixed(1)} ${height - padY} Z`;

  const activePoint = hoveredIdx != null ? points[hoveredIdx] : null;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <div className="flex items-center gap-4">
          <span>
            Min: <strong className="text-slate-200">{minVal}ms</strong>
          </span>
          <span>
            Avg: <strong className="text-emerald-300">{avgVal}ms</strong>
          </span>
          <span>
            Max: <strong className="text-slate-200">{maxVal}ms</strong>
          </span>
        </div>
        {activePoint && (
          <span className="text-slate-300">
            {activePoint.check.response_time_ms}ms •{" "}
            {formatDateTime(activePoint.check.checked_at)}
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-48 w-full overflow-visible rounded-xl border border-slate-800/80 bg-slate-950/70"
        onMouseLeave={() => setHoveredIdx(null)}
      >
        <defs>
          <linearGradient id="pulseLatencyArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgb(16, 185, 129)" stopOpacity="0.32" />
            <stop offset="100%" stopColor="rgb(16, 185, 129)" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        <path d={areaPath} fill="url(#pulseLatencyArea)" />
        <path
          d={linePath}
          fill="none"
          stroke="rgb(52, 211, 153)"
          strokeWidth="2.2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {points.map((point, idx) => (
          <g key={point.check.id}>
            <circle
              cx={point.x}
              cy={point.y}
              r={hoveredIdx === idx ? 5 : 2.5}
              className={
                point.check.is_up ? "fill-emerald-400" : "fill-rose-500"
              }
            />
            <circle
              cx={point.x}
              cy={point.y}
              r={10}
              fill="transparent"
              onMouseEnter={() => setHoveredIdx(idx)}
            />
          </g>
        ))}
      </svg>
    </div>
  );
}
