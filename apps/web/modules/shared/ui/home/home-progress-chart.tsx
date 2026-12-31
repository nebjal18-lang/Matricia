"use client";

import { useState, type PointerEvent } from "react";

export type ProgressSeries = { id: "requests" | "offers" | "missions"; label: string; values: readonly number[] };

const WIDTH = 640;
const HEIGHT = 300;
const LEFT = 34;
const RIGHT = 26;
const TOP = 14;
const BOTTOM = 34;

/** Whole-number ticks: the curve counts requests, offers and missions. */
export function progressTicks(max: number): number[] {
  const step = Math.max(1, Math.ceil(max / 3));
  return [0, step, step * 2, step * 3];
}

export function HomeProgressChart({ series, months, tableLabel, monthLabel }: { series: readonly ProgressSeries[]; months: readonly string[]; tableLabel: string; monthLabel: string }) {
  const last = months.length - 1;
  const [active, setActive] = useState<number | null>(null);
  const ticks = progressTicks(Math.max(...series.flatMap((item) => item.values)));
  const top = ticks[ticks.length - 1] ?? 1;
  const x = (index: number) => LEFT + (index * (WIDTH - LEFT - RIGHT)) / Math.max(1, last);
  const y = (value: number) => TOP + (1 - value / top) * (HEIGHT - TOP - BOTTOM);
  const line = (values: readonly number[]) => values.map((value, index) => {
    if (index === 0) return `M${x(0)} ${y(value)}`;
    const middle = (x(index - 1) + x(index)) / 2;
    return `C${middle} ${y(values[index - 1] ?? 0)} ${middle} ${y(value)} ${x(index)} ${y(value)}`;
  }).join("");

  function follow(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const position = ((event.clientX - box.left) / box.width) * WIDTH;
    setActive(Math.min(last, Math.max(0, Math.round(((position - LEFT) / (WIDTH - LEFT - RIGHT)) * last))));
  }

  return (
    <div className="client-ov-chart">
      <div className="client-ov-chart-plot" dir="ltr">
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true" onPointerMove={follow} onPointerLeave={() => setActive(null)}>
          <defs>
            {series.map((item) => (
              <linearGradient key={item.id} id={`progress-${item.id}`} x1="0" y1="0" x2="0" y2="1" data-series={item.id}>
                <stop offset="0" stopColor="currentColor" stopOpacity=".26" />
                <stop offset="1" stopColor="currentColor" stopOpacity="0" />
              </linearGradient>
            ))}
          </defs>
          {ticks.map((tick) => (
            <g key={tick} className="client-ov-chart-axis">
              <line x1={LEFT} x2={WIDTH - RIGHT} y1={y(tick)} y2={y(tick)} />
              <text x={LEFT - 10} y={y(tick) + 4} textAnchor="end">{tick}</text>
            </g>
          ))}
          {months.map((month, index) => <text key={month} className="client-ov-chart-month" data-minor={months.length > 6 && (last - index) % 2 ? "" : undefined} x={x(index)} y={HEIGHT - 8} textAnchor="middle">{month}</text>)}
          {active !== null ? <line className="client-ov-chart-cursor" x1={x(active)} x2={x(active)} y1={TOP} y2={y(0)} /> : null}
          {series.map((item) => (
            <g key={item.id} data-series={item.id}>
              <path d={`${line(item.values)}L${x(last)} ${y(0)}L${x(0)} ${y(0)}Z`} fill={`url(#progress-${item.id})`} />
              <path d={line(item.values)} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
              <circle cx={x(active ?? last)} cy={y(item.values[active ?? last] ?? 0)} r="5.5" fill="currentColor" stroke="#fff" strokeWidth="2.5" />
            </g>
          ))}
        </svg>
        {active !== null ? (
          <div className="client-ov-chart-tip" data-end={active > last / 2 ? "true" : undefined} style={{ left: `${(x(active) / WIDTH) * 100}%` }}>
            <strong dir="auto">{months[active]}</strong>
            {series.map((item) => <span key={item.id} data-series={item.id}>{item.label} : {item.values[active]}</span>)}
          </div>
        ) : null}
      </div>
      <ul className="client-ov-chart-legend">
        {series.map((item) => <li key={item.id} data-series={item.id}>{item.label} <strong>{item.values[last]}</strong></li>)}
      </ul>
      <table className="sr-only">
        <caption>{tableLabel}</caption>
        <thead><tr><th scope="col">{monthLabel}</th>{series.map((item) => <th key={item.id} scope="col">{item.label}</th>)}</tr></thead>
        <tbody>{months.map((month, index) => <tr key={month}><th scope="row">{month}</th>{series.map((item) => <td key={item.id}>{item.values[index]}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}
