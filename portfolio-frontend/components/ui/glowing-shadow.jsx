'use client'

/**
 * GlowingShadow — Animated red glowing border & ambient shadow wrapper,
 * adapted from the 21st.dev GlowingShadow component to support dynamic
 * container dimensions and both light and dark themes.
 */
export function GlowingShadow({
  children,
  className = '',
  style = {},
  surface = '#111114',
  isLight = false,
  borderRadius = '16px',
  borderWidth = '2px',
}) {
  return (
    <>
      <style jsx>{`
        @property --hue {
          syntax: "<number>";
          inherits: true;
          initial-value: 351;
        }
        @property --rotate {
          syntax: "<number>";
          inherits: true;
          initial-value: 0;
        }
        @property --bg-y {
          syntax: "<number>";
          inherits: true;
          initial-value: 0;
        }
        @property --bg-x {
          syntax: "<number>";
          inherits: true;
          initial-value: 0;
        }
        @property --bg-size {
          syntax: "<number>";
          inherits: true;
          initial-value: 1;
        }
        @property --glow-opacity {
          syntax: "<number>";
          inherits: true;
          initial-value: 0.5;
        }

        .glow-container {
          --card-color: ${surface};
          --card-radius: ${borderRadius};
          --border-width: ${borderWidth};
          --bg-size: 1.35;
          --hue: 351;
          --rotate: 0;
          --animation-speed: 4.5s;
          --interaction-speed: 0.45s;
          --glow-opacity: ${isLight ? 0.28 : 0.48};
          --base-border: ${isLight
            ? 'rgba(204, 0, 30, 0.55)'
            : 'rgba(204, 0, 30, 0.45)'};
          --outer-shadow: ${isLight
            ? '0 16px 40px rgba(204, 0, 30, 0.18), 0 12px 28px rgba(15, 23, 42, 0.14)'
            : '0 20px 50px rgba(204, 0, 30, 0.22), 0 16px 40px rgba(0, 0, 0, 0.65)'};

          position: relative;
          display: flex;
          border-radius: var(--card-radius);
          padding: var(--border-width);
          box-shadow: var(--outer-shadow);
          isolation: isolate;
          transition: width 0.2s ease, height 0.2s ease, box-shadow 0.3s ease;
        }

        /* Animated perimeter red border gradient */
        .glow-container::before {
          content: "";
          position: absolute;
          inset: 0;
          border-radius: var(--card-radius);
          z-index: -1;
          background:
            radial-gradient(
              42% 42% at calc(var(--bg-x) * 1%) calc(var(--bg-y) * 1%),
              hsl(calc(var(--hue) * 1deg) 100% ${isLight ? '52%' : '64%'}) calc(0% * var(--bg-size)),
              hsl(calc(var(--hue) * 1deg) 95% 44%) calc(28% * var(--bg-size)),
              var(--base-border) calc(65% * var(--bg-size)),
              rgba(204, 0, 30, ${isLight ? '0.25' : '0.2'}) 100%
            );
          animation:
            red-hue-pulse var(--animation-speed) ease-in-out infinite alternate,
            rotate-bg var(--animation-speed) linear infinite;
          transition: --bg-size var(--interaction-speed) ease;
        }

        /* Rotating ambient red glow behind the box */
        .glow {
          position: absolute;
          inset: -6px;
          border-radius: calc(var(--card-radius) + 6px);
          z-index: -2;
          pointer-events: none;
          overflow: hidden;
          opacity: var(--glow-opacity);
          transition: opacity var(--interaction-speed) ease;
        }

        .glow::after {
          content: "";
          position: absolute;
          width: 140%;
          height: 140%;
          left: -20%;
          top: -20%;
          background: conic-gradient(
            from calc(var(--rotate) * 1deg),
            transparent 0deg,
            rgba(204, 0, 30, 0.75) 60deg,
            rgba(255, 59, 82, 0.9) 120deg,
            transparent 200deg,
            rgba(204, 0, 30, 0.5) 290deg,
            transparent 360deg
          );
          filter: blur(22px);
          animation: rotate-glow var(--animation-speed) linear infinite;
        }

        .glow-container:hover {
          --glow-opacity: ${isLight ? 0.42 : 0.72};
          box-shadow: ${isLight
            ? '0 18px 46px rgba(204, 0, 30, 0.26), 0 12px 30px rgba(15, 23, 42, 0.16)'
            : '0 22px 58px rgba(204, 0, 30, 0.34), 0 16px 42px rgba(0, 0, 0, 0.72)'};
        }

        .glow-container:hover::before {
          --bg-size: 2.2;
        }

        .glow-content {
          position: relative;
          width: 100%;
          height: 100%;
          background: var(--card-color);
          border-radius: calc(var(--card-radius) - var(--border-width));
          display: flex;
          flex-direction: column;
          overflow: hidden;
        }

        @keyframes rotate-bg {
          0% {
            --bg-x: 0;
            --bg-y: 0;
          }
          25% {
            --bg-x: 100;
            --bg-y: 0;
          }
          50% {
            --bg-x: 100;
            --bg-y: 100;
          }
          75% {
            --bg-x: 0;
            --bg-y: 100;
          }
          100% {
            --bg-x: 0;
            --bg-y: 0;
          }
        }

        @keyframes rotate-glow {
          from {
            --rotate: 0;
          }
          to {
            --rotate: 360;
          }
        }

        @keyframes red-hue-pulse {
          0% {
            --hue: 348;
          }
          100% {
            --hue: 362;
          }
        }
      `}</style>

      <div className={`glow-container ${className}`.trim()} style={style}>
        <span className="glow" aria-hidden="true" />
        <div className="glow-content">{children}</div>
      </div>
    </>
  )
}
