// "The Wishing Garden": everything AmbientScenery draws, as plain data.
//
// A deterministic port of the prototype's generator (seed 2026). The random calls
// happen in exactly the prototype's order: the shared garden, dots and grasses,
// then the day scene, then the night scene. So the garden looks the same as the
// approved prototype, and on every visit. Computed once; AmbientScenery only maps it to JSX.

export const DAY_COLORS = ['#FCE89B', '#FFFDF8', '#F2B3AD', '#D5C9EA', '#E9C4B4', '#B8D9E6'];
export const NIGHT_COLORS = ['#D5C480', '#B9CCBE', '#C1A5A9', '#9FAAC9', '#C4B9D3', '#E4D5A4'];

export const HILLS = [
  'M0 510 C170 390 285 460 420 512 C585 570 733 470 890 456 C1050 420 1220 385 1440 490 V900 H0Z',
  'M0 570 C170 487 295 530 440 589 C660 670 785 561 1000 513 C1190 479 1320 520 1440 550 V900 H0Z',
  'M0 615 C187 576 318 656 480 723 C710 806 880 704 1040 640 C1220 567 1340 590 1440 620 V900 H0Z',
  'M0 728 C180 661 320 747 485 821 C704 893 887 821 1030 764 C1200 696 1340 680 1440 706 V900 H0Z',
];

export const BUSHES = [
  'M-20 730C45 675 104 695 120 738C169 704 218 736 220 782C283 746 326 808 315 852L365 920H-20Z',
  'M1460 705C1378 671 1329 715 1340 756C1277 716 1228 761 1240 810C1189 790 1140 842 1150 920H1460Z',
];

export const GROUND = 'M0 876C190 846 370 887 562 884C820 878 1050 890 1235 863C1340 852 1400 856 1440 865V900H0Z';

// Night fireflies sit low in the meadow, clear of the reading zone.
const FIREFLY_POSITIONS = [
  [55, 700], [120, 755], [185, 810], [250, 860], [110, 848], [300, 780],
  [1140, 760], [1260, 700], [1345, 810], [1220, 850], [1365, 870], [1180, 805],
  [430, 840], [520, 870], [920, 860], [1000, 832], [720, 852], [640, 880],
];

function generate() {
  let seed = 2026;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const range = (a, b) => a + rand() * (b - a);
  const pick = (list) => list[Math.floor(rand() * list.length)];

  // ── shared by both scenes ──
  const garden = [];
  for (let i = 0; i < 78; i++) {
    const front = i >= 54;
    garden.push({
      x: front ? 20 + ((i - 54) * 1400) / 23 + range(-12, 12) : i % 2 ? range(1085, 1415) : range(25, 355),
      y: front ? range(875, 920) : range(755, 895),
      s: range(0.4, 1.05),
      type: pick(['blossom', 'tulip', 'tiny']),
      c: Math.floor(range(0, 6)),
      dur: range(4.2, 5.9),
      delay: range(-6, 0),
      front,
    });
  }
  garden.sort((a, b) => a.y - b.y);

  const dots = Array.from({ length: 44 }, (_, i) => ({
    x: i % 2 ? range(1020, 1410) : range(30, 420),
    y: range(678, 815),
    r: range(2.5, 6),
    c: Math.floor(range(0, 6)),
  }));

  const grasses = Array.from({ length: 22 }, (_, i) => ({
    x: (i * 1440) / 21 + range(-10, 10),
    y: range(861, 895),
    s: range(0.45, 1.2),
    delay: range(-6, 0),
  }));

  // ── per scene: edge accents (drifting leaves/petals, pollen/fireflies) and night stars ──
  const accents = (night) => {
    const drift = [];
    for (let i = 0; i < (night ? 18 : 24); i++) {
      const side = i % 2;
      const x = side ? range(1000, 1170) : range(15, 240);
      const y = i % 3 === 0 ? range(70, 175) : range(440, 670);
      const s = range(0.55, 1);
      const dur = range(10, 18);
      const delay = range(-18, 0);
      const color = pick(night ? ['#46694F', '#88AD90', '#D5C480', '#C1A5A9'] : ['#7DC77B', '#8FD08C', '#FCE89B', '#F2B3AD']);
      drift.push({ x, y, s, dur, delay, color, extra: i >= (night ? 7 : 10), shape: i % 3 === 0 ? 'petal' : 'leaf' });
    }
    // Pollen drifts anywhere at the edges by day; fireflies keep to fixed spots at night.
    const float = [];
    for (let i = 0; i < (night ? FIREFLY_POSITIONS.length : 22); i++) {
      const x = night ? FIREFLY_POSITIONS[i][0] : i % 2 ? range(1120, 1390) : range(45, 300);
      const y = night ? FIREFLY_POSITIONS[i][1] : range(580, 850);
      const s = night ? range(0.72, 1.18) : range(0.4, 0.95);
      const dur = range(5.5, 9);
      const delay = range(-9, 0);
      float.push({ x, y, s, dur, delay, extra: i >= 8, sparkle: night && i % 5 === 0 });
    }
    return { drift, float };
  };

  // Day draws nothing random before its accents.
  const day = accents(false);

  // Night: stars come first (before the hills), skipping the moon's halo.
  const stars = [];
  for (let i = 0; i < 112; i++) {
    const x = range(20, 1420);
    const y = range(20, x > 310 && x < 1130 ? 260 : 430);
    if (Math.hypot(x - 1145, y - 155) < 90) continue;
    const r = range(0.7, 2);
    const fill = pick(['#FFFDF8', '#FCE89B', '#BCD2D9']);
    const opacity = range(0.2, 0.5);
    const twinkle = i % 9 === 0 ? { dur: range(7, 12), delay: range(-10, 0) } : null;
    stars.push({ x, y, r, fill, opacity, twinkle });
  }
  const night = { stars, ...accents(true) };

  return { garden, dots, grasses, day, night };
}

export const SCENERY = generate();
