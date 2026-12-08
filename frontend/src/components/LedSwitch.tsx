// From Uiverse.io by chase2k25 - https://uiverse.io/chase2k25/fluffy-dog-18
// MIT License, Copyright (c) chase2k25 (chandu.exe)

import { useId } from 'react'

interface LedSwitchProps {
  checked: boolean
  onChange?: (checked: boolean) => void
  scale?: number
  ariaLabel?: string
}

export function LedSwitch({
  checked,
  onChange,
  scale = 0.42,
  ariaLabel,
}: LedSwitchProps) {
  const id = useId()
  const width = Math.round(150 * scale)
  const height = Math.round(60 * scale)

  return (
    <>
      <style>{`
        .inveneasy-led-switch-container {
          position: relative;
          width: 150px;
          height: 60px;
          background: #d6d6d6;
          border-radius: 50px;
          box-shadow:
            inset -8px -8px 16px #ffffff,
            inset 8px 8px 16px #b0b0b0;
        }

        .inveneasy-led-toggle-checkbox {
          display: none;
        }

        .inveneasy-led-switch {
          position: absolute;
          top: 50%;
          left: 0;
          width: 100%;
          height: 100%;
          transform: translateY(-50%);
          border-radius: 50px;
          overflow: hidden;
          cursor: pointer;
        }

        .inveneasy-led-toggle {
          position: absolute;
          width: 80px;
          height: 50px;
          background: linear-gradient(145deg, #d9d9d9, #bfbfbf);
          border-radius: 50px;
          top: 5px;
          left: 5px;
          box-shadow:
            -4px -4px 8px #ffffff,
            4px 4px 8px #b0b0b0;
          transition: all 0.3s ease-in-out;
          display: flex;
          align-items: center;
          justify-content: flex-start;
          padding-left: 10px;
        }

        .inveneasy-led-dot {
          width: 10px;
          height: 10px;
          background: grey;
          border-radius: 50%;
          box-shadow: 0 0 10px 2px rgba(0, 0, 0, 0.2);
          transition: all 0.3s ease-in-out;
        }

        .inveneasy-led-toggle-checkbox:checked + .inveneasy-led-switch .inveneasy-led-toggle {
          left: 65px;
          background: linear-gradient(145deg, #cfcfcf, #a9a9a9);
          box-shadow:
            -4px -4px 8px #ffffff,
            4px 4px 8px #8a8a8a;
        }

        .inveneasy-led-toggle-checkbox:checked + .inveneasy-led-switch .inveneasy-led-dot {
          background: yellow;
          box-shadow: 0 0 15px 4px yellow;
        }

        .inveneasy-led-switch:hover .inveneasy-led-toggle {
          box-shadow:
            -4px -4px 12px #ffffff,
            4px 4px 12px #9b9b9b;
        }
      `}</style>

      <div
        className="relative inline-block shrink-0"
        style={{ width: `${width}px`, height: `${height}px` }}
      >
        <div
          className="inveneasy-led-switch-container"
          style={{
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
          }}
        >
          <input
            className="inveneasy-led-toggle-checkbox"
            id={id}
            type="checkbox"
            checked={checked}
            aria-label={ariaLabel}
            onChange={(e) => onChange?.(e.target.checked)}
          />
          <label className="inveneasy-led-switch" htmlFor={id}>
            <div className="inveneasy-led-toggle">
              <div className="inveneasy-led-dot" />
            </div>
          </label>
        </div>
      </div>
    </>
  )
}
