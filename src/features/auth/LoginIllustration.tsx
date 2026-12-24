import { motion } from 'motion/react';

export function LoginIllustration() {
  return (
    <div className="relative mx-auto flex h-72 w-full max-w-[340px] items-center justify-center select-none" aria-hidden="true">
      {/* Ambient radial glow behind illustration */}
      <div
        className="pointer-events-none absolute inset-4 rounded-full opacity-45 blur-3xl"
        style={{
          background: 'radial-gradient(circle, rgba(124, 58, 237, 0.55), rgba(59, 130, 246, 0.15) 60%, transparent 75%)'
        }}
      />

      <svg
        viewBox="0 0 360 300"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative z-10 h-full w-full drop-shadow-[0_18px_36px_rgba(15,12,56,0.55)]"
      >
        <defs>
          <linearGradient id="orbitGrad" x1="40" y1="210" x2="320" y2="110" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#60a5fa" stopOpacity="0.95" />
            <stop offset="50%" stopColor="#a78bfa" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#c084fc" stopOpacity="0.95" />
          </linearGradient>
          <linearGradient id="cardGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="100%" stopColor="#dbeafe" />
          </linearGradient>
          <linearGradient id="cardEdge" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#818cf8" />
            <stop offset="100%" stopColor="#6366f1" />
          </linearGradient>
          <linearGradient id="bookCover" x1="60" y1="230" x2="300" y2="275" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#4338ca" />
            <stop offset="50%" stopColor="#6366f1" />
            <stop offset="100%" stopColor="#7c3aed" />
          </linearGradient>
          <linearGradient id="pageLeft" x1="78" y1="205" x2="180" y2="255" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="100%" stopColor="#dbeafe" />
          </linearGradient>
          <linearGradient id="pageRight" x1="180" y1="205" x2="282" y2="255" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#eef2ff" />
            <stop offset="100%" stopColor="#c7d2fe" />
          </linearGradient>
        </defs>

        {/* Sparkling stars */}
        <motion.g
          animate={{ opacity: [0.45, 1, 0.45], scale: [0.92, 1.08, 0.92] }}
          transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
        >
          <path d="M58 76L61 84L69 87L61 90L58 98L55 90L47 87L55 84L58 76Z" fill="#c4b5fd" />
          <path d="M294 64L296 70L302 72L296 74L294 80L292 74L286 72L292 70L294 64Z" fill="#93c5fd" />
          <circle cx="88" cy="148" r="2.8" fill="#a5b4fc" />
          <circle cx="308" cy="176" r="2.5" fill="#c4b5fd" />
          <circle cx="195" cy="40" r="2.2" fill="#93c5fd" />
        </motion.g>

        {/* Glowing orbital ring */}
        <ellipse
          cx="182"
          cy="178"
          rx="124"
          ry="44"
          transform="rotate(-18 182 178)"
          stroke="url(#orbitGrad)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        {/* Open Book Base */}
        <g transform="translate(0, 8)">
          {/* Shadow */}
          <ellipse cx="180" cy="264" rx="112" ry="16" fill="#090726" fillOpacity="0.55" />
          {/* Hard cover */}
          <path
            d="M64 234C96 218 148 222 180 244C212 222 264 218 296 234L286 254C254 240 210 244 180 264C150 244 106 240 74 254L64 234Z"
            fill="url(#bookCover)"
          />
          {/* Left page */}
          <path
            d="M78 225C108 205 148 209 180 236V255C150 235 110 231 82 246L78 225Z"
            fill="url(#pageLeft)"
          />
          {/* Right page */}
          <path
            d="M282 225C252 205 212 209 180 236V255C210 235 250 231 278 246L282 225Z"
            fill="url(#pageRight)"
          />
          {/* Subtle page lines */}
          <path d="M100 223C124 215 148 218 168 232" stroke="#93c5fd" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
          <path d="M96 232C120 225 144 227 166 240" stroke="#93c5fd" strokeWidth="2" strokeLinecap="round" opacity="0.45" />
          <path d="M260 223C236 215 212 218 192 232" stroke="#818cf8" strokeWidth="2" strokeLinecap="round" opacity="0.55" />
          <path d="M264 232C240 225 216 227 194 240" stroke="#818cf8" strokeWidth="2" strokeLinecap="round" opacity="0.4" />
        </g>

        {/* Floating "Aa" Flashcard */}
        <motion.g
          animate={{ y: [-5, 5, -5] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
        >
          <g transform="translate(106, 58) rotate(-10)">
            <rect x="5" y="6" width="88" height="106" rx="18" fill="url(#cardEdge)" opacity="0.7" />
            <rect x="0" y="0" width="88" height="106" rx="18" fill="url(#cardGrad)" />
            <text
              x="44"
              y="58"
              textAnchor="middle"
              fill="#3730a3"
              fontSize="36"
              fontWeight="800"
              fontFamily="Be Vietnam Pro, sans-serif"
            >
              Aa
            </text>
            <rect x="20" y="74" width="48" height="6" rx="3" fill="#818cf8" opacity="0.75" />
            <rect x="28" y="86" width="32" height="5" rx="2.5" fill="#a5b4fc" opacity="0.7" />
          </g>
        </motion.g>

        {/* Floating UK Flag Badge */}
        <motion.g
          animate={{ y: [4, -6, 4] }}
          transition={{ duration: 3.8, repeat: Infinity, ease: 'easeInOut' }}
        >
          <g transform="translate(226, 70) rotate(9)">
            <rect x="0" y="0" width="60" height="44" rx="11" fill="#1e3a8a" stroke="#93c5fd" strokeOpacity="0.45" strokeWidth="1.5" />
            <clipPath id="ukClip">
              <rect x="4" y="4" width="52" height="36" rx="7" />
            </clipPath>
            <g clipPath="url(#ukClip)">
              <rect x="4" y="4" width="52" height="36" fill="#1d4ed8" />
              <path d="M4 4L56 40M56 4L4 40" stroke="#ffffff" strokeWidth="6" />
              <path d="M4 4L56 40M56 4L4 40" stroke="#ef4444" strokeWidth="2.5" />
              <path d="M30 4V40M4 22H56" stroke="#ffffff" strokeWidth="9" />
              <path d="M30 4V40M4 22H56" stroke="#ef4444" strokeWidth="5" />
            </g>
          </g>
        </motion.g>

        {/* Floating Checklist Quiz Card */}
        <motion.g
          animate={{ y: [-4, 6, -4] }}
          transition={{ duration: 4.1, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
        >
          <g transform="translate(194, 134) rotate(7)">
            <rect x="4" y="5" width="84" height="78" rx="15" fill="#4f46e5" opacity="0.5" />
            <rect x="0" y="0" width="84" height="78" rx="15" fill="#ffffff" />
            {/* Row 1 */}
            <circle cx="19" cy="22" r="7" fill="#4f46e5" />
            <path d="M16 22L18.2 24.2L22.5 19.8" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="33" y="19" width="38" height="6" rx="3" fill="#c7d2fe" />
            {/* Row 2 */}
            <circle cx="19" cy="41" r="7" fill="#6366f1" />
            <path d="M16 41L18.2 43.2L22.5 38.8" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="33" y="38" width="30" height="6" rx="3" fill="#c7d2fe" />
            {/* Row 3 */}
            <circle cx="19" cy="60" r="7" fill="#10b981" />
            <path d="M16 60L18.2 62.2L22.5 57.8" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="33" y="57" width="35" height="6" rx="3" fill="#a7f3d0" />
          </g>
        </motion.g>
      </svg>
    </div>
  );
}
