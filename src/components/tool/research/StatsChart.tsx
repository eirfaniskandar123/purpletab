"use client";

import { useEffect, useRef, useState } from "react";
import { histogram, type Summary } from "@/lib/research/stats";

const INK = "var(--foreground)";
const MUTED = "var(--muted-foreground)";
const LINE = "var(--border)";
const HOT = "var(--cta)";

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(600);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** Five tick labels along the bottom. */
function Axis({ min, max, x, y, fmt }: { min: number; max: number; x: (v: number) => number; y: number; fmt: (v: number) => string }) {
  const ticks = [0, 1, 2, 3, 4].map((i) => min + ((max - min) * i) / 4);
  return (
    <g fontSize="12" fill={MUTED}>
      {ticks.map((v, i) => (
        <text key={i} x={x(v)} y={y} textAnchor={i === 0 ? "start" : i === 4 ? "end" : "middle"}>
          {fmt(v)}
        </text>
      ))}
    </g>
  );
}

export function Histogram({ s, fmt }: { s: Summary; fmt: (v: number) => string }) {
  const [ref, W] = useWidth();
  const H = 220;
  const pad = 16;
  const bins = histogram(s.sorted);
  const span = s.max - s.min || 1;
  const x = (v: number) => pad + ((v - s.min) / span) * (W - 2 * pad);
  const top = 40;
  const bot = H - 26;
  const most = Math.max(...bins.map((b) => b.count));
  const odd = (b: { from: number; to: number }) => s.outliers.some((v) => v >= b.from && v <= b.to);
  return (
    <div ref={ref} className="w-full">
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Histogram of ${s.n} numbers from ${fmt(s.min)} to ${fmt(s.max)}`} className="block">
        <line x1={pad} x2={W - pad} y1={bot} y2={bot} stroke={LINE} />
        {bins.map((b, i) => {
          const x0 = bins.length === 1 ? pad : x(b.from) + 1;
          const x1 = bins.length === 1 ? W - pad : x(b.to) - 1;
          const y = bot - (b.count / most) * (bot - top);
          return (
            b.count > 0 && (
              <g key={i}>
                <rect x={x0} y={y} width={Math.max(1, x1 - x0)} height={bot - y} rx={3} fill={odd(b) ? HOT : INK} opacity={odd(b) ? 1 : 0.85}>
                  <title>{`${b.count} from ${fmt(b.from)} to ${fmt(b.to)}`}</title>
                </rect>
                <text x={(x0 + x1) / 2} y={y - 5} fontSize="11.5" fill={MUTED} textAnchor="middle">
                  {b.count}
                </text>
              </g>
            )
          );
        })}
        <line x1={x(s.mean)} x2={x(s.mean)} y1={8} y2={bot} stroke={INK} strokeDasharray="4 4" />
        <text x={x(s.mean) + (x(s.mean) > W - 80 ? -5 : 5)} y={16} fontSize="12" fill={INK} textAnchor={x(s.mean) > W - 80 ? "end" : "start"}>
          average
        </text>
        <Axis min={s.min} max={s.max} x={x} y={H - 6} fmt={fmt} />
      </svg>
    </div>
  );
}

/** One box plot per set, on the same scale. */
export function BoxPlots({ sets, fmt }: { sets: { name: string; s: Summary }[]; fmt: (v: number) => string }) {
  const [ref, W] = useWidth();
  const row = 78;
  const H = sets.length * row + 52;
  const pad = 16;
  const min = Math.min(...sets.map((x) => x.s.min));
  const max = Math.max(...sets.map((x) => x.s.max));
  const span = max - min || 1;
  const x = (v: number) => pad + ((v - min) / span) * (W - 2 * pad);
  return (
    <div ref={ref} className="w-full">
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={sets.map(({ name, s }) => `${name}: middle ${fmt(s.median)}, middle half ${fmt(s.q1)} to ${fmt(s.q3)}`).join(". ")} className="block">
        {sets.map(({ name, s }, i) => {
          const y = 34 + i * row + 18;
          const lo = Math.min(...s.sorted.filter((v) => v >= s.fences[0]));
          const hi = Math.max(...s.sorted.filter((v) => v <= s.fences[1]));
          const bh = 34;
          return (
            <g key={name}>
              <text x={pad} y={y - bh / 2 - 8} fontSize="12.5" fontWeight="600" fill={INK}>
                {name}
              </text>
              <line x1={x(lo)} x2={x(s.q1)} y1={y} y2={y} stroke={INK} />
              <line x1={x(s.q3)} x2={x(hi)} y1={y} y2={y} stroke={INK} />
              <line x1={x(lo)} x2={x(lo)} y1={y - 10} y2={y + 10} stroke={INK} />
              <line x1={x(hi)} x2={x(hi)} y1={y - 10} y2={y + 10} stroke={INK} />
              <rect x={x(s.q1)} y={y - bh / 2} width={Math.max(2, x(s.q3) - x(s.q1))} height={bh} rx={6} fill={INK} fillOpacity={0.12} stroke={INK} />
              <line x1={x(s.median)} x2={x(s.median)} y1={y - bh / 2} y2={y + bh / 2} stroke={INK} strokeWidth={2.5} />
              {s.outliers.map((v, j) => (
                <circle key={j} cx={x(v)} cy={y} r={5} fill={HOT}>
                  <title>{fmt(v)}</title>
                </circle>
              ))}
            </g>
          );
        })}
        <Axis min={min} max={max} x={x} y={H - 6} fmt={fmt} />
      </svg>
    </div>
  );
}
