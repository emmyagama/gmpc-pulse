/* Pure SVG charts — no dependencies, print-friendly, server-renderable. */

export function ScoreRing({ score, tint, size = 220 }: { score: number; tint: string; size?: number }) {
  const r = 84;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, score)) / 100;
  const dash = c * pct;
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} role="img" aria-label={`Score ${score} out of 100`}>
      <circle cx="100" cy="100" r={r} fill="none" stroke="rgba(51,27,13,.1)" strokeWidth="14" />
      <circle
        cx="100" cy="100" r={r} fill="none" stroke={tint} strokeWidth="14" strokeLinecap="round"
        strokeDasharray={`${dash} ${c - dash}`} transform="rotate(-90 100 100)"
        style={{ transition: "stroke-dasharray .8s ease" }}
      />
      <text x="100" y="96" textAnchor="middle" fontFamily="Georgia, serif" fontSize="46" fontWeight="700" fill="#331B0D">
        {score}
      </text>
      <text x="100" y="124" textAnchor="middle" fontFamily="system-ui, sans-serif" fontSize="13" fontWeight="600" fill="#8a6a52">
        out of 100
      </text>
    </svg>
  );
}

export function Radar({
  dims, size = 340, label = "Radar chart of dimension scores",
}: {
  dims: { short: string; pct: number | null }[];
  size?: number;
  label?: string;
}) {
  const S = size, cx = S / 2, cy = S / 2, R = S * 0.3, n = dims.length;
  const ang = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const pt = (i: number, v: number): [number, number] => [
    cx + Math.cos(ang(i)) * R * (v / 100),
    cy + Math.sin(ang(i)) * R * (v / 100),
  ];
  const poly = (vals: number[]) =>
    vals.map((v, i) => pt(i, Math.max(v, 3)).map((x) => x.toFixed(1)).join(",")).join(" ");
  const grid = [25, 50, 75, 100];
  return (
    <svg viewBox={`-34 -14 ${S + 68} ${S + 34}`} width="100%" style={{ maxWidth: S, display: "block", margin: "0 auto" }} role="img" aria-label={label}>
      {grid.map((g) => (
        <polygon key={g} points={poly(dims.map(() => g))} fill="none" stroke="rgba(51,27,13,.1)" strokeWidth="1" />
      ))}
      {dims.map((_, i) => {
        const p = pt(i, 100);
        return <line key={i} x1={cx} y1={cy} x2={p[0]} y2={p[1]} stroke="rgba(51,27,13,.1)" />;
      })}
      <polygon
        points={poly(dims.map((d) => d.pct ?? 0))}
        fill="rgba(183,118,27,.22)" stroke="#B7761B" strokeWidth="2.5" strokeLinejoin="round"
      />
      {dims.map((d, i) => {
        const p = pt(i, Math.max(d.pct ?? 0, 3));
        const l = pt(i, 100);
        const dx = l[0] - cx, dy = l[1] - cy, len = Math.hypot(dx, dy) || 1;
        const lx = cx + (dx / len) * (R + 24), ly = cy + (dy / len) * (R + 24);
        return (
          <g key={d.short}>
            <circle cx={p[0]} cy={p[1]} r="4" fill="#331B0D" />
            <text
              x={lx} y={ly} textAnchor="middle" dominantBaseline="middle"
              fontFamily="system-ui, sans-serif" fontSize="12" fontWeight="700" fill="#5b3a22"
            >
              {d.short}
              <tspan x={lx} dy="14" fontSize="11" fill="#8a6a52" fontWeight="600">
                {d.pct ?? "–"}
              </tspan>
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function DimBars({ dims }: { dims: { name: string; pct: number | null; tint?: string }[] }) {
  return (
    <div>
      {dims.map((d) => (
        <div className="dim-row" key={d.name}>
          <div className="dname">{d.name}</div>
          <div className="dim-bar">
            <i style={{ width: `${d.pct ?? 0}%`, background: d.tint || tintFor(d.pct) }} />
          </div>
          <div className="dim-pct">{d.pct ?? "–"}</div>
        </div>
      ))}
    </div>
  );
}

export function tintFor(pct: number | null): string {
  if (pct == null) return "#8a6a52";
  if (pct < 40) return "#9B2C1F";
  if (pct < 60) return "#B7761B";
  if (pct < 80) return "#4F6B3A";
  return "#2F6B4F";
}
