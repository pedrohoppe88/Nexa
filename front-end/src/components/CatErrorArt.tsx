type Props = {
  code?: number | string
  className?: string
}

// Stylized "blue cat with yellow cable" illustration in the brand palette.
// Renders an optional huge faded status code behind the cat.
export default function CatErrorArt({ code, className = '' }: Props) {
  const codeStr = code != null ? String(code) : ''

  return (
    <div className={`relative mx-auto w-full max-w-xl ${className}`}>
      {/* Giant faded number behind the cat */}
      {codeStr && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex select-none items-center justify-center"
        >
          <span
            className="font-extrabold tracking-tight text-agro-100/80"
            style={{
              fontSize: 'clamp(180px, 36vw, 360px)',
              lineHeight: 1,
              letterSpacing: '-0.04em',
            }}
          >
            {codeStr}
          </span>
        </div>
      )}

      {/* Cat illustration */}
      <svg
        viewBox="0 0 400 400"
        role="img"
        aria-label="Ilustração de um gato verde mordendo um cabo"
        className="relative mx-auto w-full max-w-md drop-shadow-[0_18px_30px_rgba(37,131,50,0.18)]"
      >
        <defs>
          <linearGradient id="catBody" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#5cbb64" />
            <stop offset="60%" stopColor="#36a142" />
            <stop offset="100%" stopColor="#1c5326" />
          </linearGradient>
          <linearGradient id="catBelly" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#bde7bf" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#36a142" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Tail (behind body) */}
        <path
          d="M 282 300
             Q 348 308 352 262
             Q 352 232 318 232
             Q 296 232 302 268"
          fill="url(#catBody)"
        />

        {/* Body */}
        <path
          d="M 140 305
             Q 124 218 200 198
             Q 276 218 262 305
             Q 262 338 234 342
             Q 200 348 166 342
             Q 140 338 140 305 Z"
          fill="url(#catBody)"
        />

        {/* Belly highlight */}
        <ellipse cx="200" cy="290" rx="46" ry="56" fill="url(#catBelly)" opacity="0.55" />

        {/* Head */}
        <ellipse cx="200" cy="172" rx="72" ry="62" fill="url(#catBody)" />

        {/* Ears */}
        <path d="M 145 138 L 124 78 L 178 118 Z" fill="url(#catBody)" />
        <path d="M 255 138 L 276 78 L 222 118 Z" fill="url(#catBody)" />
        {/* Inner ears */}
        <path d="M 152 134 L 142 96 L 172 120 Z" fill="#1c5326" opacity="0.7" />
        <path d="M 248 134 L 258 96 L 228 120 Z" fill="#1c5326" opacity="0.7" />

        {/* Eyes (yellow almond) */}
        <ellipse cx="174" cy="166" rx="9" ry="13" fill="#facc15" />
        <ellipse cx="226" cy="166" rx="9" ry="13" fill="#facc15" />
        {/* Pupils */}
        <ellipse cx="174" cy="168" rx="3" ry="7" fill="#0f1f12" />
        <ellipse cx="226" cy="168" rx="3" ry="7" fill="#0f1f12" />
        {/* Eye shine */}
        <circle cx="171" cy="161" r="1.8" fill="#fff8d6" />
        <circle cx="223" cy="161" r="1.8" fill="#fff8d6" />

        {/* Whiskers */}
        <g stroke="#bde7bf" strokeWidth="1.6" strokeLinecap="round" opacity="0.95">
          <line x1="158" y1="184" x2="120" y2="178" />
          <line x1="158" y1="190" x2="116" y2="195" />
          <line x1="158" y1="196" x2="122" y2="208" />
          <line x1="242" y1="184" x2="280" y2="178" />
          <line x1="242" y1="190" x2="284" y2="195" />
          <line x1="242" y1="196" x2="278" y2="208" />
        </g>

        {/* Nose */}
        <path d="M 195 188 L 205 188 L 200 195 Z" fill="#0f1f12" />

        {/* Mouth (tiny cat smile) */}
        <path
          d="M 188 200 Q 200 209 212 200"
          stroke="#0f1f12"
          strokeWidth="1.6"
          fill="none"
          strokeLinecap="round"
        />

        {/* Front paws */}
        <ellipse cx="174" cy="342" rx="20" ry="14" fill="url(#catBody)" />
        <ellipse cx="226" cy="342" rx="20" ry="14" fill="url(#catBody)" />
        {/* Toe lines */}
        <g stroke="#1c5326" strokeWidth="1.2" strokeLinecap="round" opacity="0.55">
          <line x1="168" y1="346" x2="168" y2="354" />
          <line x1="174" y1="348" x2="174" y2="356" />
          <line x1="180" y1="346" x2="180" y2="354" />
          <line x1="220" y1="346" x2="220" y2="354" />
          <line x1="226" y1="348" x2="226" y2="356" />
          <line x1="232" y1="346" x2="232" y2="354" />
        </g>

        {/* Ground shadow */}
        <ellipse cx="200" cy="362" rx="120" ry="6" fill="#1c5326" opacity="0.08" />
      </svg>
    </div>
  )
}
