/** Decorative drawing for the guide banner: a ticked list on a clipboard, with an applicant's photo. */
export function GuideArt({ className }: { className?: string }) {
  const leaf = "M0 0C-26-18-34-52-22-88C6-70 18-32 0 0Z";
  return (
    <svg viewBox="0 0 320 200" className={className} overflow="visible" aria-hidden="true">
      <g className="fill-brand opacity-20">
        <path d={leaf} transform="translate(70 200) rotate(-38)" />
        <path d={leaf} transform="translate(74 200) rotate(-4) scale(1.25)" />
        <path d={leaf} transform="translate(262 200) rotate(30) scale(1.2)" />
        <path d={leaf} transform="translate(284 200) rotate(62)" />
      </g>
      <g transform="rotate(-5 160 110)">
        <rect x="88" y="24" width="138" height="200" rx="12" className="fill-brand" />
        <rect x="98" y="36" width="118" height="190" rx="6" className="fill-card" />
        <path d="M130 18h14a13 13 0 0 1 26 0h14a7 7 0 0 1 7 7v14h-68V25a7 7 0 0 1 7-7Z" className="fill-brand-deep" />
        <circle cx="157" cy="18" r="5" className="fill-card" />
        {[62, 102, 142].map((y) => (
          <g key={y}>
            <rect x="110" y={y} width="22" height="22" rx="5" className="fill-brand-soft stroke-brand" strokeWidth="2" />
            <path d={`m115 ${y + 11} 5 6 10-13`} fill="none" className="stroke-accent" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            <path d={`M144 ${y + 6}h58M144 ${y + 16}h40`} className="stroke-line" strokeWidth="5" strokeLinecap="round" />
          </g>
        ))}
      </g>
      <g transform="rotate(8 248 142)">
        <rect x="212" y="98" width="72" height="84" rx="8" className="fill-card stroke-line" strokeWidth="2" />
        <rect x="221" y="107" width="54" height="54" rx="5" className="fill-brand" />
        <circle cx="248" cy="127" r="10" className="fill-brand-soft" />
        <path d="M230 161c0-12 8-20 18-20s18 8 18 20Z" className="fill-brand-soft" />
        <path d="M228 172h40" className="stroke-line" strokeWidth="5" strokeLinecap="round" />
      </g>
    </svg>
  );
}
