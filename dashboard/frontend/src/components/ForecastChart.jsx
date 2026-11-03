import { useState } from 'react';
import { number } from '../api.js';

export default function ForecastChart({ context, prediction, mode }) {
  const [hover, setHover] = useState(null);
  if (!context) return <div className="empty-chart">관측 데이터를 불러오는 중입니다.</div>;
  const rain = mode === 'rain';
  const w = 720, h = 245, left = 50, right = 28, top = 22, base = h - 38;
  const points = context.past_levels.map(p => ({ x: p.hours, y: p.value }));
  const history = context.history.slice(-25);
  const future = prediction == null ? null : Number(context.row.wl_t) + prediction;
  const values = rain ? history.map(p => p.rain) : points.map(p => p.y).concat(future == null ? [] : [future]);
  let low = rain ? 0 : Math.min(...values), high = Math.max(...values, ...(rain ? [0] : []));
  const padding = Math.max((high - low) * .22, rain ? 1 : .1);
  if (!rain) low -= padding;
  high += padding;
  const x = value => left + (value + 24) / 30 * (w - left - right);
  const y = value => top + (high - value) / (high - low) * (base - top);
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.x)},${y(p.y)}`).join(' ');
  const barWidth = (w - left - right) / Math.max(history.length, 6) * .6;

  const selectionKey = `${context.row.row_id}/${mode}/${prediction}`;
  const timestampAt = hours => {
    const time = new Date(context.row.timestamp.replace(' ', 'T') + 'Z');
    time.setUTCHours(time.getUTCHours() + hours);
    return time.toISOString().slice(0, 16).replace('T', ' ');
  };
  const entries = rain ? history.map((p, i) => ({
    x: left + (i + .5) / history.length * (w - left - right),
    y: y(p.rain), title: p.timestamp, label: '1시간 누적 강수', value: p.rain, unit: 'mm',
  })) : points.map(p => ({
    x: x(p.x), y: y(p.y), title: timestampAt(p.x),
    label: p.x === 0 ? '기준시점 수위' : `${Math.abs(p.x)}시간 전 수위`, value: p.y, unit: 'm',
  })).concat(future == null ? [] : [{
    x: x(3), y: y(future), title: '향후 6시간 구간', label: '예측 최대 수위', value: future, unit: 'm',
  }]);
  const active = hover?.key === selectionKey ? entries[hover.index] : null;
  function inspect(event) {
    const svg = event.currentTarget;
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    const point = svg.createSVGPoint(); point.x = event.clientX; point.y = event.clientY;
    const local = point.matrixTransform(matrix.inverse());
    if (local.x < left || local.x > w - right || local.y < top || local.y > base) { setHover(null); return; }
    const index = entries.reduce((best, entry, i) => Math.abs(entry.x - local.x) < Math.abs(entries[best].x - local.x) ? i : best, 0);
    setHover({ key: selectionKey, index });
  }
  const tooltipX = active ? Math.max(left, Math.min(w - right - 205, active.x - 102)) : 0;
  const tooltipY = active ? (active.y < 98 ? Math.min(base - 64, active.y + 14) : Math.max(top, active.y - 74)) : 0;
  const noRain = rain && history.length > 0 && history.every(p => Number(p.rain) === 0);
  return <div className="chart-canvas">{noRain && <div className="zero-rain" role="status"><span>☂</span><b>이 구간에 기록된 강수가 없습니다.</b><small>선택한 호우의 기준시점까지 제공된 {history.length}개 기록이 모두 0mm입니다.</small></div>}<svg onPointerMove={inspect} onPointerDown={inspect} onPointerLeave={() => setHover(null)} onKeyDown={e => { if (e.key === 'Escape') setHover(null); }} viewBox={`0 0 ${w} ${h}`} role="group" aria-label={rain ? '기준시점까지 관측 강수' : '과거 수위와 향후 6시간 최대 수위 예측'}>
    <defs><linearGradient id="forecast-area" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#5ca697" stopOpacity=".14" /><stop offset="1" stopColor="#5ca697" stopOpacity="0" /></linearGradient></defs>
    {Array.from({ length: 5 }, (_, i) => {
      const value = low + (high - low) * i / 4;
      return <g key={i}><line x1={left} y1={y(value)} x2={w - right} y2={y(value)} stroke="#edf1ef" /><text x={left - 9} y={y(value) + 4} textAnchor="end">{number(value, rain ? 1 : 2)}</text></g>;
    })}
    {rain ? <>
      {history.map((p, i) => <rect key={p.timestamp} x={left + (i + .5) / history.length * (w - left - right) - barWidth / 2} y={y(p.rain)} width={barWidth} height={Math.max(0, base - y(p.rain))} fill="#73aaa3" rx="2"><title>{p.timestamp} · {number(p.rain)} mm</title></rect>)}
      <text x={left} y={h - 12}>{history[0]?.timestamp.slice(5, 16)}</text><text x={w - right} y={h - 12} textAnchor="end">기준시점</text>
    </> : <>
      <rect x={x(0)} y={top} width={x(6) - x(0)} height={base - top} fill="#f1f7f2" />
      <path d={`${line} L${x(0)},${base} L${x(-24)},${base} Z`} fill="url(#forecast-area)" />
      <path d={line} stroke="#1a8180" strokeWidth="2.5" fill="none" />
      {points.map(p => <circle key={p.x} cx={x(p.x)} cy={y(p.y)} r="3.4" fill="white" stroke="#238884" strokeWidth="1.8"><title>{p.x}시간 · {number(p.y)} m</title></circle>)}
      <line x1={x(0)} y1={top} x2={x(0)} y2={base} stroke="#a8bcb4" strokeDasharray="3 4" />
      {future != null && <><line x1={x(0) + 5} y1={y(future)} x2={x(6)} y2={y(future)} stroke="#729f8c" strokeWidth="1.8" strokeDasharray="5 4" /><text x={x(6) - 5} y={Math.max(top + 12, y(future) - 10)} textAnchor="end" className="chart-label">{number(future)} m</text></>}
      {[-24, -12, -6, 0, 6].map(value => <text key={value} x={x(value)} y={h - 12} textAnchor="middle">{value === 0 ? '기준시점' : `${value > 0 ? '+' : ''}${value}h`}</text>)}
    </>}
    {entries.map((entry, index) => <rect key={`hit-${index}`} className="chart-hit" data-chart-index={index} x={Math.max(left, entry.x - 14)} y={top} width={Math.min(28, w - right - Math.max(left, entry.x - 14))} height={base - top} fill="transparent" tabIndex="0" role="button" aria-label={`${entry.title} · ${entry.label} ${number(entry.value)} ${entry.unit}`} onFocus={() => setHover({key: selectionKey, index})} onBlur={() => setHover(null)} />)}
    {active && <g className="chart-hover" pointerEvents="none">
      <line x1={active.x} x2={active.x} y1={top} y2={base} stroke="#7fa59a" strokeDasharray="3 4" />
      <circle cx={active.x} cy={active.y} r="5" fill="#087e82" stroke="white" strokeWidth="2" />
      <g transform={`translate(${tooltipX},${tooltipY})`} role="tooltip">
        <rect width="205" height="62" rx="7" fill="#173e44" />
        <text x="12" y="22" className="tooltip-time">{active.title}</text>
        <text x="12" y="45" className="tooltip-value">{active.label} · {number(active.value)} {active.unit}</text>
      </g>
    </g>}
    <text x={left} y="12">{rain ? 'mm' : 'm'}</text>
  </svg></div>;
}
