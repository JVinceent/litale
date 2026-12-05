import { BLOSSOM, GROUND, RIDGE } from './blossomData';

/**
 * Blossom Field: a pink blossom hillside with a flower meadow by day, a violet
 * moonlit hillside with fireflies and meteors by night. Both scenes stay mounted;
 * AmbientScenery crossfades them and pauses the hidden one. Ids are prefixed
 * `blossom-` so they never clash with another scenery.
 * Styles and keyframes: src/index.css, "Ambient scenery" (.scenery-blossom).
 * Layout data: ./blossomData.js.
 */

const ref = (id) => `#blossom-${id}`;

function Defs() {
  return (
    <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute', overflow: 'hidden' }}>
      <defs>
        <linearGradient id="blossom-skyDay" x2=".35" y2="1">
          <stop stopColor="#FAD7E3" />
          <stop offset=".55" stopColor="#FCE8EE" />
          <stop offset="1" stopColor="#FFF8E7" />
        </linearGradient>
        <linearGradient id="blossom-skyNight" x2="0" y2="1">
          <stop stopColor="#121728" />
          <stop offset=".55" stopColor="#1E2138" />
          <stop offset="1" stopColor="#2B2742" />
        </linearGradient>
        <radialGradient id="blossom-sunHaze">
          <stop stopColor="#FFF9E2" stopOpacity=".95" />
          <stop offset=".45" stopColor="#FFF9E2" stopOpacity=".7" />
          <stop offset="1" stopColor="#FCE89B" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="blossom-goldGlow">
          <stop stopColor="#FCE89B" stopOpacity=".65" />
          <stop offset="1" stopColor="#FCE89B" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="blossom-grassDay" x2=".8" y2="1">
          <stop stopColor="#A7C58A" />
          <stop offset=".65" stopColor="#8DB46E" />
          <stop offset="1" stopColor="#769F58" />
        </linearGradient>
        <linearGradient id="blossom-grassNight" x2=".8" y2="1">
          <stop stopColor="#334742" />
          <stop offset="1" stopColor="#192826" />
        </linearGradient>
        <linearGradient id="blossom-trail" gradientUnits="userSpaceOnUse" x1="-112" y1="-52" x2="0" y2="0">
          <stop stopColor="#FCE89B" stopOpacity="0" />
          <stop offset="1" stopColor="#FFF5D5" stopOpacity=".9" />
        </linearGradient>
        <g id="blossom-cloudShape">
          <path d="M0 45C-14 20 14 3 39 14C48-13 88-16 106 7C130-6 161 10 161 30C187 40 175 58 148 59H24Q4 59 0 45Z" fill="currentColor" />
        </g>
        <g id="blossom-crown">
          <path
            d="M-122 15C-161-15-149-65-111-79C-118-123-61-149-24-125C8-165 76-149 90-113C140-118 165-79 147-45C179-11 145 40 101 37C71 65 22 58-1 38C-44 66-103 54-122 15Z"
            fill="currentColor"
          />
        </g>
        <g id="blossom-trunk">
          <path d="M-25 0Q-14-105-20-205Q-25-270-12-350L13-350Q6-244 20-185Q20-77 33 0Z" fill="var(--bark)" />
          <path d="M0-168Q-38-215-74-245M8-220Q41-270 65-301" fill="none" stroke="var(--bark)" strokeWidth="17" strokeLinecap="round" />
          <path
            d="M-10-20Q-4-120-11-208Q-15-264-5-320"
            fill="none"
            stroke="var(--barkLight)"
            strokeWidth="7"
            strokeLinecap="round"
            opacity=".65"
          />
        </g>
        <g id="blossom-pine">
          <path
            d="M0-150Q18-111 40-89Q44-83 31-84L22-85Q45-52 62-34Q68-27 54-29L39-31Q61 0 82 23Q86 30 73 32Q0 44-73 32Q-86 30-82 23Q-61 0-39-31L-54-29Q-68-27-62-34Q-45-52-22-85L-31-84Q-44-83-40-89Q-18-111 0-150Z"
            fill="currentColor"
          />
          <path d="M-5 28H5V58H-5Z" fill="currentColor" />
        </g>
        <symbol id="blossom-bloomA" viewBox="-26 -26 52 52" overflow="visible">
          <g fill="currentColor">
            <path id="blossom-petalA" d="M0 3C-10-2-16-15-9-20Q-3-25 0-20Q4-25 10-20C17-13 9-2 0 3Z" />
            <use href={ref('petalA')} transform="rotate(72)" />
            <use href={ref('petalA')} transform="rotate(144)" />
            <use href={ref('petalA')} transform="rotate(216)" />
            <use href={ref('petalA')} transform="rotate(288)" />
          </g>
          <circle r="4.6" fill="var(--flowerCenter,#DF7B60)" />
          <circle cx="-1" cy="-1" r="1.4" fill="#FCE89B" />
        </symbol>
        <symbol id="blossom-bloomB" viewBox="-26 -26 52 52" overflow="visible">
          <g fill="currentColor">
            <ellipse id="blossom-petalB" cy="-12" rx="9" ry="12" />
            <use href={ref('petalB')} transform="rotate(72)" />
            <use href={ref('petalB')} transform="rotate(144)" />
            <use href={ref('petalB')} transform="rotate(216)" />
            <use href={ref('petalB')} transform="rotate(288)" />
          </g>
          <circle r="5" fill="var(--flowerCenter,#DF7B60)" />
        </symbol>
        <g id="blossom-loosePetal">
          <path d="M0 0C-8-6-10-16-3-17Q0-17 2-13Q8-18 11-10Q12-3 0 0Z" fill="currentColor" />
        </g>
        <g id="blossom-meteorShape">
          <path d="M-112-52L0 0" stroke={`url(${ref('trail')})`} strokeWidth="3.8" strokeLinecap="round" />
          <circle r="12" fill={`url(${ref('goldGlow')})`} />
          <circle r="2.8" fill="#FFF5D5" />
        </g>
        <g id="blossom-flyShape">
          <circle r="15" fill={`url(${ref('goldGlow')})`} />
          <circle r="2.2" fill="#FCE89B" />
        </g>
      </defs>
    </svg>
  );
}

// [x, y, delay, calm delay]
const METEORS = [
  [680, 65, 0, 0],
  [960, 105, -12, -30],
  [1120, 315, -6, -15],
];
// [x, y, scale]
const CLOUDS = [
  [720, 90, 1.4],
  [1120, 315, 1.1],
  [440, 32, 0.75],
];
// [x, y, scale]
const TREES = [
  [110, 270, 1.13],
  [250, 310, 1.18],
  [402, 355, 1.02],
  [520, 405, 0.83],
];
const PINES = Array.from({ length: 13 }, (_, i) => {
  const x = 870 + i * 49;
  return { x, y: 560 + (x - 870) * 0.17, s: 0.46 + (i % 4) * 0.11 };
});

function Scene({ night }) {
  const { flowers, petals, stars, flies } = BLOSSOM;
  const crowns = night ? ['#444456', '#66536B', '#806079'] : ['#7FA36A', '#9AB97E', '#F7C6D4', '#FADCE4'];
  const bloomColors = night ? ['#9F8DB5', '#C78FA6', '#E5B3C4', '#B49AB9'] : ['#FFF5F8', '#FAD2E0', '#F2B3AD', '#E68FA3'];
  const petalColors = night ? ['#9F8DB5', '#C78FA6', '#E5B3C4'] : ['#F7C6D4', '#E68FA3', '#FADCE4'];
  const stem = night ? '#3C5249' : '#6E975C';

  return (
    <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
      <rect width="1440" height="900" fill={`url(${ref(night ? 'skyNight' : 'skyDay')})`} />

      {night ? (
        <>
          {/* moon, stars, meteors */}
          <ellipse cx="1200" cy="220" rx="155" ry="150" fill={`url(${ref('goldGlow')})`} opacity=".22" />
          <path d="M1200 176 A49 49 0 1 0 1235 256 A42 42 0 0 1 1200 176Z" fill="#FCE89B" opacity=".86" />
          {stars.map((v, i) =>
            Math.hypot(v.x - 1200, v.y - 220) < 65 ? null : (
              <circle
                key={`star-${i}`}
                cx={v.x}
                cy={v.y}
                r={v.r}
                fill={i % 3 ? '#FFF5F8' : '#FCE89B'}
                opacity={v.o}
                className={i % 4 === 0 ? 'animated twinkle' : undefined}
                style={{ '--t': `${v.t}s`, '--d': `${v.d}s` }}
              />
            ),
          )}
          {METEORS.map(([x, y, d, c], i) => (
            <g key={`meteor-${i}`} transform={`translate(${x} ${y}) scale(1.1)`}>
              <g className="animated meteor" style={{ '--d': `${d}s`, '--c': `${c}s` }}>
                <use href={ref('meteorShape')} />
              </g>
            </g>
          ))}
        </>
      ) : (
        <>
          {/* sun haze and drifting clouds */}
          <ellipse cx="1310" cy="435" rx="340" ry="320" fill={`url(${ref('sunHaze')})`} />
          <circle cx="1320" cy="430" r="53" fill="#FFF9E2" opacity=".8" />
          {CLOUDS.map(([x, y, s], i) => (
            <g key={`cloud-${i}`} transform={`translate(${x} ${y}) scale(${s})`} color="#FFF5F8" opacity=".42">
              <g className="animated cloud" style={{ animationDelay: `${-i * 20}s` }}>
                <use href={ref('cloudShape')} />
              </g>
            </g>
          ))}
        </>
      )}

      {/* far hills and a row of distant pines */}
      <path d="M0 415C290 345 550 447 800 510S1200 480 1440 460V900H0Z" fill={night ? '#343A4C' : '#D6D8B6'} opacity=".55" />
      <g opacity={night ? 0.65 : 0.75}>
        {PINES.map((p, i) => (
          <use
            key={`pine-${i}`}
            href={ref('pine')}
            transform={`translate(${p.x} ${p.y}) scale(${p.s})`}
            color={night ? ['#34423F', '#3B4946'][i % 2] : ['#B5C49E', '#9EB68E'][i % 2]}
          />
        ))}
      </g>

      {/* blossom trees along the ridge */}
      <g style={{ '--bark': night ? '#2B1E28' : '#8B3E3B', '--barkLight': night ? '#49313D' : '#A6524E' }}>
        {TREES.map(([x, y, s], i) => (
          <g key={`tree-${i}`} transform={`translate(${x} ${y}) scale(${s})`}>
            <use href={ref('trunk')} />
            <g transform="translate(0 -300)">
              <g className="animated canopy" style={{ '--t': `${7 + i}s`, '--d': `${-i * 2}s` }}>
                <use href={ref('crown')} color={crowns[i % crowns.length]} />
                <use href={ref('crown')} transform="translate(-65 -38) scale(.68)" color={crowns[(i + 1) % crowns.length]} />
                <use href={ref('crown')} transform="translate(55 -35) scale(.72)" color={crowns[(i + 2) % crowns.length]} />
              </g>
            </g>
          </g>
        ))}
      </g>

      {/* the hillside, its petal-pink path, and the meadow in front */}
      <path d={GROUND} fill={`url(${ref(night ? 'grassNight' : 'grassDay')})`} />
      <path d={`${RIDGE} C1220 623 1040 568 820 500 S300 289 -40 250Z`} fill={night ? '#4A3548' : '#D9828B'} />
      <path
        d="M-40 250 C300 289 550 409 820 500 S1220 623 1480 690"
        fill="none"
        stroke={night ? '#594255' : '#C9737E'}
        strokeWidth="8"
        opacity=".55"
      />
      <path d="M-40 520 C340 460 540 690 880 710 S1200 735 1480 805 V940H-40Z" fill={night ? '#253A34' : '#94B779'} opacity=".48" />
      <path d="M-40 780 C260 702 410 850 780 885 S1240 810 1480 850 V940H-40Z" fill={night ? '#192826' : '#769F58'} opacity=".6" />

      <g style={{ '--flowerCenter': night ? '#986879' : '#DF7B60' }}>
        {flowers.map((f, i) => (
          <g key={`flower-${i}`} transform={`translate(${f.x} ${f.y}) rotate(${f.angle})`} color={bloomColors[f.color]}>
            <path
              d={`M0 0Q-5 ${f.r * 0.8} -3 ${f.r * 1.6}M-3 ${f.r * 1.2}Q-19 ${f.r * 0.5} -13 ${f.r * 1.25}Q-8 ${f.r * 1.5} -3 ${f.r * 1.2}`}
              fill={stem}
              stroke={stem}
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <g className={i % 3 === 0 ? 'animated flower' : undefined} style={{ '--d': `${f.delay}s` }}>
              <use href={ref(f.type)} x={-f.r} y={-f.r} width={f.r * 2} height={f.r * 2} />
            </g>
          </g>
        ))}
      </g>

      {/* drifting petals (fewer at night) */}
      {petals.slice(0, night ? 14 : 20).map((v, i) => (
        <g key={`petal-${i}`} transform={`translate(${v.x} ${v.y}) scale(${v.s})`} color={petalColors[v.color]}>
          <g className={`animated petal${i > 3 ? ' extra' : ''}`} style={{ '--t': `${v.t}s`, '--d': `${v.d}s` }}>
            <use href={ref('loosePetal')} />
          </g>
        </g>
      ))}

      {night &&
        flies.map((v, i) => (
          <g key={`fly-${i}`} transform={`translate(${v.x} ${v.y})`}>
            <g className={`animated fly${i > 6 ? ' extra' : ''}`} style={{ '--t': `${v.t}s`, '--d': `${v.d}s` }}>
              <use href={ref('flyShape')} />
            </g>
          </g>
        ))}
    </svg>
  );
}

export default function BlossomScenery() {
  return (
    <>
      <Defs />
      <div className="scene day-scene">
        <Scene night={false} />
      </div>
      <div className="scene night-scene">
        <Scene night />
      </div>
    </>
  );
}
