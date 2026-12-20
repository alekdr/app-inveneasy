// From Uiverse.io by Lissy2019 - https://uiverse.io/Lissy2019/fat-wasp-24
// MIT License, Copyright (c) SelfMadeSystem - https://uiverse.io/SelfMadeSystem/pretty-treefrog-77, Lissy2019

import { useId } from 'react'

type GrowthLoaderProps = React.ComponentProps<'div'>

/**
 * Loader de la pantalla de inicio. Adaptado del loader original (que dibujaba
 * las letras E-V-O) para escribir "CRECE" con las mismas animaciones de trazo.
 */
export function GrowthLoader({ className, ...props }: GrowthLoaderProps) {
  const uid = useId().replace(/:/g, '')
  const gradMain = `ie-growth-b-${uid}`
  const gradSpin = `ie-growth-c-${uid}`
  const gradAlt = `ie-growth-d-${uid}`
  const svgBase = 'ie-growth-inline-block'

  return (
    <>
      <style>{`
        .inveneasy-growth-loader {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.05em;
          margin: 0.25em 0;
          font-size: 1em;
        }

        .ie-growth-inline-block {
          display: inline-block;
          width: 2.15em;
          height: 2.15em;
          overflow: visible;
        }

        .ie-growth-dash {
          animation: ie-growth-dashArray 2s ease-in-out infinite, ie-growth-dashOffset 2s linear infinite;
        }

        .ie-growth-spin {
          animation: ie-growth-spinDashArray 2s ease-in-out infinite, ie-growth-spin 8s ease-in-out infinite,
            ie-growth-dashOffset 2s linear infinite;
          transform-origin: center;
        }

        @keyframes ie-growth-dashArray {
          0% {
            stroke-dasharray: 0 1 359 0;
          }
          50% {
            stroke-dasharray: 0 359 1 0;
          }
          100% {
            stroke-dasharray: 359 1 0 0;
          }
        }

        @keyframes ie-growth-spinDashArray {
          0% {
            stroke-dasharray: 270 90;
          }
          50% {
            stroke-dasharray: 0 360;
          }
          100% {
            stroke-dasharray: 250 90;
          }
        }

        @keyframes ie-growth-dashOffset {
          0% {
            stroke-dashoffset: 385;
          }
          100% {
            stroke-dashoffset: 5;
          }
        }

        @keyframes ie-growth-spin {
          0% {
            rotate: 0deg;
          }
          12.5%,
          25% {
            rotate: 270deg;
          }
          37.5%,
          50% {
            rotate: 540deg;
          }
          62.5%,
          75% {
            rotate: 810deg;
          }
          87.5%,
          100% {
            rotate: 1080deg;
          }
        }
      `}</style>

      <div
        className={['inveneasy-growth-loader', className].filter(Boolean).join(' ')}
        {...props}
      >
        <svg height="0" width="0" viewBox="0 0 100 100" aria-hidden="true" style={{ position: 'absolute' }}>
          <defs>
            <linearGradient gradientUnits="userSpaceOnUse" y2="2" x2="0" y1="62" x1="0" id={gradMain}>
              <stop stopColor="#0369a1" />
              <stop stopColor="#67e8f9" offset="1.5" />
            </linearGradient>
            <linearGradient gradientUnits="userSpaceOnUse" y2="0" x2="0" y1="64" x1="0" id={gradSpin}>
              <stop stopColor="#0369a1" />
              <stop stopColor="#22d3ee" offset="1" />
              <animateTransform
                repeatCount="indefinite"
                keySplines=".42,0,.58,1;.42,0,.58,1;.42,0,.58,1;.42,0,.58,1;.42,0,.58,1;.42,0,.58,1;.42,0,.58,1;.42,0,.58,1"
                keyTimes="0; 0.125; 0.25; 0.375; 0.5; 0.625; 0.75; 0.875; 1"
                dur="8s"
                values="0 32 32;-270 32 32;-270 32 32;-540 32 32;-540 32 32;-810 32 32;-810 32 32;-1080 32 32;-1080 32 32"
                type="rotate"
                attributeName="gradientTransform"
              />
            </linearGradient>
            <linearGradient gradientUnits="userSpaceOnUse" y2="2" x2="0" y1="62" x1="0" id={gradAlt}>
              <stop stopColor="#38bdf8" />
              <stop stopColor="#075985" offset="1.5" />
            </linearGradient>
          </defs>
        </svg>

        {/* C */}
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 100 100" className={svgBase}>
          <path
            strokeLinejoin="round"
            strokeLinecap="round"
            strokeWidth="11"
            stroke={`url(#${gradSpin})`}
            d="M 78,26 A 36,36 0 1 0 78,74"
            className="ie-growth-spin"
            pathLength="360"
          />
        </svg>

        {/* R */}
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 100 100" className={svgBase}>
          <path
            strokeLinejoin="round"
            strokeLinecap="round"
            strokeWidth="10"
            stroke={`url(#${gradMain})`}
            d="M 24,88 L 24,14 L 52,14 A 22,22 0 0 1 52,58 L 24,58 M 55,58 L 78,88"
            className="ie-growth-dash"
            pathLength="360"
          />
        </svg>

        {/* E */}
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 100 100" className={svgBase}>
          <path
            strokeLinejoin="round"
            strokeLinecap="round"
            strokeWidth="10"
            stroke={`url(#${gradAlt})`}
            d="M 78,14 L 24,14 L 24,86 L 78,86 M 24,50 L 66,50"
            className="ie-growth-dash"
            pathLength="360"
          />
        </svg>

        {/* C */}
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 100 100" className={svgBase}>
          <path
            strokeLinejoin="round"
            strokeLinecap="round"
            strokeWidth="11"
            stroke={`url(#${gradMain})`}
            d="M 78,26 A 36,36 0 1 0 78,74"
            className="ie-growth-dash"
            pathLength="360"
          />
        </svg>

        {/* E */}
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 100 100" className={svgBase}>
          <path
            strokeLinejoin="round"
            strokeLinecap="round"
            strokeWidth="10"
            stroke={`url(#${gradAlt})`}
            d="M 78,14 L 24,14 L 24,86 L 78,86 M 24,50 L 66,50"
            className="ie-growth-dash"
            pathLength="360"
          />
        </svg>
      </div>
    </>
  )
}
