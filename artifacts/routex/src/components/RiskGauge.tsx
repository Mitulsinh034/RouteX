import { motion } from "framer-motion";

export function RiskGauge({ value, label = "Risk" }: { value: number; label?: string }) {
  const pct = Math.max(0, Math.min(1, value));
  const angle = -90 + pct * 180;
  const color = pct < 0.3 ? "#34d399" : pct < 0.6 ? "#fbbf24" : "#f87171";

  return (
    <div className="flex flex-col items-center">
      <div className="relative h-32 w-56">
        <svg viewBox="0 0 200 110" className="h-full w-full">
          <defs>
            <linearGradient id="gauge-grad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#34d399" />
              <stop offset="50%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#f87171" />
            </linearGradient>
          </defs>
          <path
            d="M 20 100 A 80 80 0 0 1 180 100"
            fill="none"
            stroke="url(#gauge-grad)"
            strokeWidth="14"
            strokeLinecap="round"
            opacity="0.25"
          />
          <motion.path
            d="M 20 100 A 80 80 0 0 1 180 100"
            fill="none"
            stroke="url(#gauge-grad)"
            strokeWidth="14"
            strokeLinecap="round"
            strokeDasharray="251"
            initial={{ strokeDashoffset: 251 }}
            animate={{ strokeDashoffset: 251 - 251 * pct }}
            transition={{ duration: 1.2, ease: "easeOut" }}
          />
          <motion.line
            x1="100"
            y1="100"
            x2="100"
            y2="32"
            stroke={color}
            strokeWidth="3"
            strokeLinecap="round"
            initial={{ rotate: -90 }}
            animate={{ rotate: angle }}
            transition={{ duration: 1.2, ease: "easeOut" }}
            style={{ transformOrigin: "100px 100px" }}
          />
          <circle cx="100" cy="100" r="6" fill={color} />
        </svg>
      </div>
      <div className="-mt-2 text-center">
        <p className="text-3xl font-semibold tabular-nums" style={{ color }}>
          {(pct * 100).toFixed(0)}%
        </p>
        <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}
