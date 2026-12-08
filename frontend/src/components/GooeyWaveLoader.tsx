// From Uiverse.io by SelfMadeSystem - https://uiverse.io/SelfMadeSystem/giant-bobcat-72
// MIT License, Copyright (c) SelfMadeSystem (SelfMadeSystem)

import { useId } from 'react'

type GooeyWaveLoaderProps = React.ComponentProps<'div'>

export function GooeyWaveLoader({ className, ...props }: GooeyWaveLoaderProps) {
  const filterId = useId().replace(/:/g, '')

  return (
    <>
      <svg
        aria-hidden="true"
        style={{ position: 'absolute', width: 0, height: 0 }}
      >
        <filter id={filterId}>
          <feGaussianBlur in="SourceGraphic" stdDeviation="12" />
          <feColorMatrix
            values="0 0 0 0 1
                    0 0 0 0 1
                    0 0 0 0 1
                    0 0 0 48 -7"
          />
        </filter>
      </svg>

      <style>{`
        .inveneasy-gooey-wave-loader {
          width: 12em;
          height: 3em;
          position: relative;
          overflow: hidden;
          border-bottom: 6px solid #ffffff;
          filter: url(#${filterId});
        }

        .inveneasy-gooey-wave-loader::before {
          content: '';
          width: 22em;
          height: 18em;
          background: #ffffff;
          position: absolute;
          border-radius: 50%;
          left: -2em;
          bottom: -18em;
          animation: inveneasy-gooey-wee1 2s linear infinite;
        }

        .inveneasy-gooey-wave-loader::after {
          content: '';
          width: 16em;
          height: 12em;
          background: #ffffff;
          position: absolute;
          border-radius: 50%;
          left: -4em;
          bottom: -12em;
          animation: inveneasy-gooey-wee2 2s linear infinite 0.75s;
        }

        @keyframes inveneasy-gooey-wee1 {
          0% {
            transform: translateX(-10em) rotate(0deg);
          }

          100% {
            transform: translateX(7em) rotate(180deg);
          }
        }

        @keyframes inveneasy-gooey-wee2 {
          0% {
            transform: translateX(-8em) rotate(0deg);
          }

          100% {
            transform: translateX(8em) rotate(180deg);
          }
        }
      `}</style>

      <div
        className={['inveneasy-gooey-wave-loader', className].filter(Boolean).join(' ')}
        {...props}
      />
    </>
  )
}
