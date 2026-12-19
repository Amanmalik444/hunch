const fan = [
  { x: -46, y: 6, rotate: -16, delay: "0s" },
  { x: 0, y: -4, rotate: 0, delay: "-1.1s" },
  { x: 46, y: 6, rotate: 16, delay: "-2.2s" },
] as const;

function CardBack() {
  return (
    <svg viewBox="0 0 64 84" className="h-[70px] w-[54px] drop-shadow-lg" aria-hidden="true">
      <rect x="1" y="1" width="62" height="82" rx="8" fill="var(--color-ivory)" />
      <rect
        x="6"
        y="6"
        width="52"
        height="72"
        rx="4"
        fill="var(--color-ink)"
        stroke="var(--color-wool-gold)"
      />
      <path
        d="M32 23 47 42 32 61 17 42Z"
        fill="none"
        stroke="var(--color-wool-gold)"
        strokeWidth="2"
      />
      <path d="M32 33 39 42 32 51 25 42Z" fill="var(--color-wool-gold)" />
    </svg>
  );
}

/** Felt table with a fanned hand of cards; the seat (avatar) renders on top. */
export function SeatArt() {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      <svg viewBox="0 0 320 120" className="absolute inset-x-0 bottom-0 h-[72px] w-full">
        <ellipse
          cx="160"
          cy="62"
          rx="150"
          ry="50"
          fill="var(--color-ok)"
          fillOpacity="0.14"
          stroke="var(--color-wool-gold)"
          strokeOpacity="0.5"
          strokeWidth="2"
        />
        <ellipse
          cx="160"
          cy="62"
          rx="132"
          ry="38"
          fill="none"
          stroke="var(--color-wool-gold)"
          strokeOpacity="0.25"
          strokeDasharray="4 6"
        />
      </svg>
      {fan.map((card) => (
        <div
          key={card.rotate}
          className="absolute top-1 left-1/2"
          style={{
            transform: `translateX(calc(-50% + ${card.x}px)) translateY(${card.y}px) rotate(${card.rotate}deg)`,
          }}
        >
          <div
            className="motion-safe:animate-[card-bob_3.2s_ease-in-out_infinite_alternate]"
            style={{ animationDelay: card.delay }}
          >
            <CardBack />
          </div>
        </div>
      ))}
    </div>
  );
}
