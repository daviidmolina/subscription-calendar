/** Encuadernación wire-o: cada anilla son dos hilos que entran por un agujero y abrazan el canto. */
export function Spiral() {
  return (
    <div className="cal-rings" aria-hidden>
      <svg width="0" height="0" className="absolute">
        <defs>
          <linearGradient id="ring-metal" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" className="ring-c" />
            <stop offset="0.16" className="ring-b" />
            <stop offset="0.36" className="ring-a" />
            <stop offset="0.62" className="ring-b" />
            <stop offset="1" className="ring-c" />
          </linearGradient>
        </defs>
      </svg>
      {Array.from({ length: 11 }, (_, i) => (
        <svg key={i} viewBox="0 0 13 32" fill="none">
          {[2.3, 7.9].map((x) => (
            <g key={x} strokeLinecap="round">
              <path d={`M${x} 27.5V8.6C${x} 3.6 ${x + 3} 1.8 ${x + 3.2} 7.2V11`} stroke="url(#ring-metal)" strokeWidth="2.3" />
              <path d={`M${x - 0.45} 25V9.4`} stroke="#fff" strokeOpacity=".5" strokeWidth=".55" />
            </g>
          ))}
        </svg>
      ))}
    </div>
  );
}
