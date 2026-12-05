import { BUSHES, DAY_COLORS, GROUND, HILLS, NIGHT_COLORS, SCENERY } from './sceneryData';

/**
 * "The Wishing Garden": full-viewport storybook scenery behind every screen.
 * A sunny flower meadow by day, a starlit garden with fireflies and meteors by night.
 *
 * Both scenes stay mounted; the night scene fades over the day one (700ms) when
 * `theme` changes, and the hidden scene's animations are paused. `motionMode`
 * picks how lively it is: 'magic' (butterflies, extra petals, swaying trees) or
 * 'calm' (fewer, slower accents, still trees). Purely decorative, never clickable.
 * Sits at z-0 above the body's background; App puts the UI in a z-10 layer above it.
 * Styles and keyframes: src/index.css, "Ambient scenery". Layout data: ./sceneryData.js.
 *
 * Props
 *  - theme: 'light' | 'dark' (the same state the TopNav Moon/Sun button toggles)
 *  - motionMode: 'magic' | 'calm'
 */

// Shared shapes are referenced by <use>; prefixed so they can't clash with other ids on the page.
const ref = (id) => `#scenery-${id}`;
const at = (x, y, s = 1) => `translate(${x} ${y}) scale(${s})`;

function Defs() {
  return (
    <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}>
      <defs>
        <linearGradient id="scenery-daySky" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#DCEFF7" />
          <stop offset=".55" stopColor="#EAF6EE" />
          <stop offset="1" stopColor="#FFFDF8" />
        </linearGradient>
        <linearGradient id="scenery-nightSky" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#101A26" />
          <stop offset=".48" stopColor="#192B35" />
          <stop offset="1" stopColor="#263E34" />
        </linearGradient>
        <radialGradient id="scenery-goldGlow">
          <stop stopColor="#FCE89B" stopOpacity=".65" />
          <stop offset=".35" stopColor="#FCE89B" stopOpacity=".2" />
          <stop offset="1" stopColor="#FCE89B" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="scenery-tail" gradientUnits="userSpaceOnUse" x1="-130" y1="-73" x2="0" y2="0">
          <stop stopColor="#FCE89B" stopOpacity="0" />
          <stop offset=".6" stopColor="#FCE89B" stopOpacity=".35" />
          <stop offset="1" stopColor="#FFFDF8" stopOpacity=".9" />
        </linearGradient>
        <g id="scenery-cloud">
          <path d="M18 61C0 61-4 38 17 30C14 11 39 2 54 16C65-4 94 0 104 20C124 13 142 29 140 44C157 52 147 65 128 65Z" fill="#FFFDF8" />
        </g>
        <g id="scenery-trunk">
          <path d="M-15 0Q-7-100-12-180L12-180Q4-80 20 0Z" fill="currentColor" />
          <path d="M-2-85Q-45-122-57-151M7-110Q48-137 57-169" stroke="currentColor" strokeWidth="13" strokeLinecap="round" fill="none" />
        </g>
        <g id="scenery-canopy">
          <path
            d="M-90-140C-125-165-104-211-70-209C-75-249-22-263 0-237C27-271 76-247 81-213C119-213 139-169 106-145C119-102 72-81 41-102C13-75-25-84-42-106C-78-82-117-110-90-140Z"
            fill="currentColor"
          />
        </g>
        <g id="scenery-blossom">
          <path d="M0 0Q-5 26 0 58" fill="none" stroke="var(--stem,#649968)" strokeWidth="3" strokeLinecap="round" />
          <path d="M-1 39Q-24 17-26 28Q-23 46 0 48ZM0 28Q19 11 23 22Q20 39 0 39Z" fill="var(--leaf,#7DC77B)" />
          <g fill="currentColor">
            <ellipse cy="-12" rx="9" ry="13" />
            <ellipse cy="-12" rx="9" ry="13" transform="rotate(72)" />
            <ellipse cy="-12" rx="9" ry="13" transform="rotate(144)" />
            <ellipse cy="-12" rx="9" ry="13" transform="rotate(216)" />
            <ellipse cy="-12" rx="9" ry="13" transform="rotate(288)" />
          </g>
          <circle r="7" fill="var(--center,#E2C86B)" />
        </g>
        <g id="scenery-tulip">
          <path d="M0 1Q2 28 0 61" fill="none" stroke="var(--stem,#649968)" strokeWidth="3" strokeLinecap="round" />
          <path d="M0 44Q-26 11-27 22Q-29 47 0 51ZM0 33Q22 12 23 23Q20 47 0 45Z" fill="var(--leaf,#7DC77B)" />
          <path d="M-17-24Q-10-22-7-14Q0-31 7-14Q13-23 18-24Q24 5 0 10Q-24 5-17-24Z" fill="currentColor" />
          <path d="M-10-13Q-9-4-4 0" fill="none" stroke="#fff" strokeWidth="3" opacity=".45" strokeLinecap="round" />
        </g>
        <g id="scenery-tiny">
          <path d="M0 0Q2 14 0 27" fill="none" stroke="var(--stem,#649968)" strokeWidth="2" />
          <path d="M0 17Q-13 8-14 14Q-10 23 0 22" fill="var(--leaf,#7DC77B)" />
          <g fill="currentColor">
            <circle cy="-5" r="5" />
            <circle cx="5" r="5" />
            <circle cy="5" r="5" />
            <circle cx="-5" r="5" />
          </g>
          <circle r="3.5" fill="#FCE89B" />
        </g>
        <g id="scenery-grass">
          <path d="M0 38Q-20 20-15 3Q-1 15 4 33Q0 6 10-10Q18 13 10 34Q29 9 38 15Q26 36 13 40Z" fill="currentColor" />
        </g>
        <g id="scenery-foliage">
          <path d="M0 0Q-47-31-38-83Q1-62 0 0" fill="var(--a,#57965D)" />
          <path d="M0 0Q-8-77 27-108Q46-54 0 0" fill="var(--b,#7DC77B)" />
          <path d="M0 0Q37-58 72-48Q51-10 0 0" fill="var(--c,#427D4A)" />
        </g>
        <g id="scenery-leaf">
          <path d="M0 0C8-9 18-9 24 0C20 11 10 14 0 0Z" fill="currentColor" />
          <path d="M2 1Q12 5 22 1" fill="none" stroke="#FFFDF8" strokeOpacity=".35" strokeWidth="1.2" />
        </g>
        <path id="scenery-petal" d="M0 0Q8-13 19-3Q13 11 0 0Z" fill="currentColor" />
        <path id="scenery-sparkle" d="M0-12Q2-2 12 0Q2 2 0 12Q-2 2-12 0Q-2-2 0-12Z" fill="currentColor" />
        <g id="scenery-light">
          <circle r="22" fill="url(#scenery-goldGlow)" />
          <circle r="2.7" fill="#FCE89B" />
        </g>
        <g id="scenery-meteor">
          <path d="M-130-73L0 0" stroke="url(#scenery-tail)" strokeWidth="4.2" fill="none" strokeLinecap="round" />
          <path d="M-48-27L0 0" fill="none" stroke="#FFFDF8" strokeWidth="1.7" strokeLinecap="round" opacity=".56" />
          <circle r="14" fill="url(#scenery-goldGlow)" />
          <circle r="3.1" fill="#FCE89B" />
          <circle r="1.2" fill="#FFFDF8" />
        </g>
        <g id="scenery-butterflyWings">
          <path d="M0 0C-8-23-29-20-24-5Q-20 7-6 5C-19 17-6 24 0 9ZM0 0C8-23 29-20 24-5Q20 7 6 5C19 17 6 24 0 9Z" fill="currentColor" />
          <circle cx="-14" cy="-5" r="3" fill="#FFFDF8" opacity=".6" />
          <circle cx="14" cy="-5" r="3" fill="#FFFDF8" opacity=".6" />
        </g>
      </defs>
    </svg>
  );
}

const TREES = [
  [38, 620, 1.65],
  [1400, 600, 1.5],
  [190, 650, 0.85],
  [1275, 630, 0.95],
];
const FOLIAGE = [
  [40, 915, 1.7],
  [190, 940, 1.12],
  [1400, 925, -1.8],
  [1240, 936, -1.1],
];
const NIGHT_SPARKLES = [
  [180, 115],
  [325, 55],
  [92, 305],
  [550, 80],
  [820, 135],
  [1030, 55],
  [1300, 225],
  [1375, 70],
];
// [x, y, scale, delay, calm delay]
const METEORS = [
  [160, 85, 1.18, 0, 0],
  [520, 70, 1.12, -10, -40],
  [1010, 35, 1.18, -5, -20],
];
const CLOUDS = [
  [120, 115, 1.6, 45],
  [940, 195, 1.25, 58],
  [590, 65, 0.72, 66],
];
const BUTTERFLIES = [
  [100, 610, 0.7],
  [245, 690, 0.6],
  [1130, 650, 0.7],
  [1260, 570, 0.55],
];

function Flower({ f, night }) {
  const lift = (f.type === 'tiny' ? 27 : 58) * f.s;
  return (
    <g transform={at(f.x, f.y - lift, f.s)}>
      <g
        className="animated sway"
        color={(night ? NIGHT_COLORS : DAY_COLORS)[f.c]}
        style={{
          '--dur': `${f.dur}s`,
          '--delay': `${f.delay}s`,
          '--stem': night ? '#51765A' : '#649968',
          '--leaf': night ? '#46694F' : '#7DC77B',
          '--center': night ? '#AFA16B' : '#E2C86B',
        }}
      >
        <use href={ref(f.type)} />
      </g>
    </g>
  );
}

function Scene({ night }) {
  const { garden, dots, grasses } = SCENERY;
  const { drift, float } = night ? SCENERY.night : SCENERY.day;
  const palette = night ? NIGHT_COLORS : DAY_COLORS;
  const hillColors = night ? ['#233C3F', '#28473E', '#29493B', '#203D30'] : ['#B7D8D6', '#C8E6C5', '#9ED49B', '#B7DEAC'];

  return (
    <svg viewBox="0 0 1440 900" preserveAspectRatio="none">
      <rect width="1440" height="900" fill={`url(${ref(night ? 'nightSky' : 'daySky')})`} />

      {night ? (
        <>
          {/* moon, stars, sparkles, meteors */}
          <ellipse cx="1145" cy="155" rx="175" ry="175" fill={`url(${ref('goldGlow')})`} opacity=".25" />
          <g transform={at(1145, 155)}>
            <path d="M23-54A58 58 0 1 0 55 24A48 48 0 0 1 23-54Z" fill="#FCE89B" opacity=".78" />
          </g>
          {SCENERY.night.stars.map((star, i) => (
            <circle
              key={`star-${i}`}
              cx={star.x}
              cy={star.y}
              r={star.r}
              fill={star.fill}
              opacity={star.opacity}
              {...(star.twinkle && {
                className: 'animated twinkle',
                style: { '--dur': `${star.twinkle.dur}s`, '--delay': `${star.twinkle.delay}s` },
              })}
            />
          ))}
          {NIGHT_SPARKLES.map(([x, y], i) => (
            <g key={`sparkle-${i}`} transform={at(x, y, 0.48)}>
              <g className="animated twinkle" color="#FCE89B" style={{ '--delay': `${-i}s` }}>
                <use href={ref('sparkle')} />
              </g>
            </g>
          ))}
          {METEORS.map(([x, y, s, delay, calmDelay], i) => (
            <g key={`meteor-${i}`} transform={at(x, y, s)}>
              <g className="meteor" style={{ '--delay': `${delay}s`, '--calm-delay': `${calmDelay}s` }}>
                <use href={ref('meteor')} />
              </g>
            </g>
          ))}
        </>
      ) : (
        <>
          {/* sun, light rays, clouds */}
          <ellipse cx="1160" cy="100" rx="350" ry="300" fill={`url(${ref('goldGlow')})`} opacity=".35" />
          <circle cx="1190" cy="115" r="49" fill="#FCE89B" opacity=".75" />
          <g className="animated ray">
            <path d="M1090 0H1160L650 900H430Z M1210 0H1250L1090 900H925Z" fill="#FFFDF8" />
          </g>
          {CLOUDS.map(([x, y, s, dur], i) => (
            <g key={`cloud-${i}`} transform={at(x, y, s)}>
              <g className="animated cloud" opacity={i === 2 ? 0.5 : 0.82} style={{ '--dur': `${dur}s`, '--delay': `${-i * 12}s` }}>
                <use href={ref('cloud')} />
              </g>
            </g>
          ))}
        </>
      )}

      {HILLS.map((d, i) => (
        <path key={`hill-${i}`} d={d} fill={hillColors[i]} />
      ))}

      {TREES.map(([x, y, s], i) => (
        <g key={`tree-${i}`} transform={at(x, y, s)}>
          <use href={ref('trunk')} color={night ? '#26382D' : '#9C9877'} />
          <g
            className="animated canopy"
            color={night ? (i < 2 ? '#131E18' : '#20382B') : i < 2 ? '#80B685' : '#9AC6A0'}
            style={{ '--delay': `${-i * 2}s` }}
          >
            <use href={ref('canopy')} />
          </g>
        </g>
      ))}

      {BUSHES.map((d, i) => (
        <g key={`bush-${i}`} className="animated bush" style={{ '--delay': `${-i * 4}s` }}>
          <path d={d} fill={night ? '#192F26' : '#6DA974'} />
        </g>
      ))}

      {/* Night thins the meadow: half the dots, fewer back flowers, front flowers only at the edges. */}
      {dots
        .filter((_, i) => !night || i % 2 === 0)
        .map((dot, i) => (
          <ellipse
            key={`dot-${i}`}
            cx={dot.x}
            cy={dot.y}
            rx={dot.r}
            ry={dot.r * 0.57}
            fill={palette[dot.c]}
            opacity={night ? 0.45 : 0.65}
          />
        ))}

      {garden
        .filter((f) => !f.front)
        .filter((_, i) => !night || i % 9 < 4)
        .map((f, i) => (
          <Flower key={`back-${i}`} f={f} night={night} />
        ))}

      <path d={GROUND} fill={night ? '#1A3024' : '#87C584'} />

      {FOLIAGE.map(([x, y, s], i) => (
        <g key={`foliage-${i}`} transform={`translate(${x} ${y}) scale(${s} ${Math.abs(s)})`}>
          <g
            className="animated bush"
            style={{
              '--delay': `${-i * 1.5}s`,
              ...(night && { '--a': '#172C23', '--b': '#355841', '--c': '#12271E' }),
            }}
          >
            <use href={ref('foliage')} />
          </g>
        </g>
      ))}

      {garden
        .filter((f) => f.front)
        .filter((f) => !night || f.x < 190 || f.x > 1250)
        .map((f, i) => (
          <Flower key={`front-${i}`} f={f} night={night} />
        ))}

      {grasses.map((g, i) => (
        <g key={`grass-${i}`} transform={at(g.x, g.y, g.s)}>
          <g className="animated sway" color={night ? '#355841' : '#57965D'} style={{ '--delay': `${g.delay}s` }}>
            <use href={ref('grass')} />
          </g>
        </g>
      ))}

      {/* Moving accents stay at the edges and above the reading zone. */}
      {drift.map((d, i) => (
        <g key={`drift-${i}`} transform={at(d.x, d.y, d.s)}>
          <g
            className={`animated drift${d.extra ? ' extra' : ''}`}
            color={d.color}
            style={{ '--dur': `${d.dur}s`, '--delay': `${d.delay}s`, '--alpha': night ? 0.52 : 0.78 }}
          >
            <g className="animated spin">
              <use href={ref(d.shape)} />
            </g>
          </g>
        </g>
      ))}

      {/* Pollen and fireflies: a small static glow instead of flashing. */}
      {float.map((f, i) => (
        <g key={`float-${i}`} transform={at(f.x, f.y, f.s)}>
          <g className={`animated float${f.extra ? ' extra' : ''}`} style={{ '--dur': `${f.dur}s`, '--delay': `${f.delay}s` }}>
            <use href={ref('light')} />
            {f.sparkle && <use href={ref('sparkle')} color="#FCE89B" transform="scale(.45)" opacity=".65" />}
          </g>
        </g>
      ))}

      {!night &&
        BUTTERFLIES.map(([x, y, s], i) => (
          <g key={`butterfly-${i}`} transform={at(x, y, s)}>
            <g
              className={`animated flutter${i >= 2 ? ' extra' : ''}`}
              color={DAY_COLORS[i]}
              style={{ '--dur': `${11 + i}s`, '--delay': `${-i * 3}s` }}
            >
              <g className="animated wing">
                <use href={ref('butterflyWings')} />
              </g>
              <path
                d="M0-7V12M0-7Q-4-15-8-15M0-7Q4-15 8-15"
                fill="none"
                stroke="#526D59"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </g>
          </g>
        ))}
    </svg>
  );
}

export default function AmbientScenery({ theme = 'light', motionMode = 'magic' }) {
  return (
    <div
      aria-hidden="true"
      data-theme={theme === 'dark' ? 'night' : 'day'}
      data-motion={motionMode === 'calm' ? 'calm' : 'magic'}
      className="ambient-scenery pointer-events-none fixed inset-0 z-0 select-none overflow-hidden"
    >
      <Defs />
      <div className="scene day-scene">
        <Scene night={false} />
      </div>
      <div className="scene night-scene">
        <Scene night />
      </div>
    </div>
  );
}
