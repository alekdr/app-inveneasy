// From Uiverse.io by SelfMadeSystem - https://uiverse.io/SelfMadeSystem/pretty-treefrog-77
// MIT License, Copyright (c) SelfMadeSystem (SelfMadeSystem)

import { useEffect, useId, useState } from 'react'

type GrowthLoaderProps = React.ComponentProps<'div'>

const WORDS = ['CRECE', 'LOGRA', 'BRILLA']
// Cada palabra se forma, se sostiene y se desarma en 2 s. Al terminar de
// desarmarse, la siguiente empieza a formarse desde cero.
const WORD_DURATION = 2000
const SPIN_LETTERS = new Set(['C', 'O', 'G'])

// Letras en lienzo 64x64 con el mismo grosor 8 y puntas redondeadas del
// loader original de Uiverse (Y-O-U).
const LETTER_PATHS: Record<string, string> = {
  C: 'M 46.1,17.9 A 20,20 0 1 0 46.1,46.1',
  R: 'M 18,56 L 18,8 L 31,8 A 12,12 0 0 1 31,32 L 18,32 M 32,32 L 46,56',
  E: 'M 46,8 L 18,8 L 18,56 L 46,56 M 18,32 L 40,32',
  L: 'M 18,8 L 18,56 L 46,56',
  O: 'M 32,10 A 22,22 0 1 0 32,54 A 22,22 0 1 0 32,10',
  G: 'M 46.1,17.9 A 20,20 0 1 0 46.1,46.1 L 46.1,34 L 35,34',
  B: 'M 18,8 L 18,56 L 33,56 A 12,12 0 0 0 33,32 L 18,32 M 18,8 L 31,8 A 11,11 0 0 1 31,30 L 18,30',
  I: 'M 22,8 L 42,8 M 32,8 L 32,56 M 22,56 L 42,56',
  A: 'M 12,56 L 32,10 L 52,56 M 19,40 L 45,40',
}

/**
 * Loader de la pantalla de inicio (adaptado del loader "You.com" de Uiverse).
 * Un trazo continuo: CRECE se desarma y de ahí sale LOGRA, y luego BRILLA.
 */
export function GrowthLoader({ className, ...props }: GrowthLoaderProps) {
  const uid = useId().replace(/:/g, '')
  const gradMain = `ie-you-b-${uid}`
  const gradSpin = `ie-you-c-${uid}`
  const gradAlt = `ie-you-d-${uid}`
  const [wordIndex, setWordIndex] = useState(0)

  useEffect(() => {
    const timer = window.setInterval(() => {
      setWordIndex((i) => (i + 1) % WORDS.length)
    }, WORD_DURATION)
    return () => window.clearInterval(timer)
  }, [])

  const word = WORDS[wordIndex]
  const firstRound = word.search(/[COG]/)

  return (
    <>
      <style>{`
        .inveneasy-you-loader {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.06em;
          margin: 0.25em 0;
          min-height: 1.5em;
          font-size: 1em;
        }

        .ie-you-inline-block {
          display: inline-block;
          width: 1.28em;
          height: 1.5em;
          overflow: visible;
        }

        .ie-you-absolute {
          position: absolute;
        }

        .ie-you-letter {
          stroke-dasharray: 360;
          stroke-dashoffset: 360;
          animation: ie-you-letter ${WORD_DURATION}ms ease-in-out both;
        }

        .ie-you-spin {
          animation: ie-you-letter ${WORD_DURATION}ms ease-in-out both,
            ie-you-spin 8s ease-in-out infinite;
          transform-origin: center;
        }

        @keyframes ie-you-letter {
          0% {
            stroke-dashoffset: 360;
          }
          18% {
            stroke-dashoffset: 300;
          }
          38% {
            stroke-dashoffset: 0;
          }
          56% {
            stroke-dashoffset: 0;
          }
          86% {
            stroke-dashoffset: -360;
          }
          92%,
          100% {
            stroke-dashoffset: -360;
            opacity: 0;
          }
        }

        @keyframes ie-you-spin {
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
        className={['inveneasy-you-loader', className].filter(Boolean).join(' ')}
        {...props}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          height="0"
          width="0"
          viewBox="0 0 64 64"
          className="ie-you-absolute"
          aria-hidden="true"
        >
          <defs>
            <linearGradient gradientUnits="userSpaceOnUse" y2="2" x2="0" y1="62" x1="0" id={gradMain}>
              <stop stopColor="#973BED" />
              <stop stopColor="#007CFF" offset="1" />
            </linearGradient>
            <linearGradient gradientUnits="userSpaceOnUse" y2="0" x2="0" y1="64" x1="0" id={gradSpin}>
              <stop stopColor="#FFC800" />
              <stop stopColor="#FF00FF" offset="1" />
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
              <stop stopColor="#00E0ED" />
              <stop stopColor="#00DA72" offset="1" />
            </linearGradient>
          </defs>
        </svg>

        {word.split('').map((letter, index) => {
          const isSpin = index === firstRound && SPIN_LETTERS.has(letter)
          const stroke = isSpin
            ? gradSpin
            : index === 0
              ? gradMain
              : index % 2 === 0
                ? gradAlt
                : gradMain
          return (
            <svg
              key={`${wordIndex}-${index}`}
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 64 64"
              className="ie-you-inline-block"
            >
              <path
                strokeLinejoin="round"
                strokeLinecap="round"
                strokeWidth="8"
                stroke={`url(#${stroke})`}
                d={LETTER_PATHS[letter]}
                className={isSpin ? 'ie-you-spin' : 'ie-you-letter'}
                pathLength="360"
              />
            </svg>
          )
        })}
      </div>
    </>
  )
}
