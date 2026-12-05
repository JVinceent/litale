// Blossom Field scenery: everything BlossomScenery draws, as plain data.
//
// A deterministic port of the prototype's generator (seed 20261205). The random calls
// happen in exactly the prototype's order (flowers, petals, stars, fireflies), so the
// hillside looks the same as the approved prototype on every visit. Computed once;
// BlossomScenery only maps it to JSX.

export const RIDGE = 'M-40 210 C300 246 550 365 820 456 S1220 578 1480 650';
export const GROUND = `${RIDGE} V940 H-40 Z`;

function generate() {
  let seed = 20261205;
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const range = (a, b) => a + (b - a) * random();

  // Big blooms on the left, smaller ones further away to the right.
  const flowers = [];
  for (let i = 0; i < 70; i++) {
    let x;
    let y;
    let r;
    if (i < 36) {
      x = range(8, 470);
      y = range(670, 900);
      r = range(14, 24);
    } else if (i < 51) {
      x = range(440, 980);
      y = range(790, 910);
      r = range(8, 15);
    } else {
      x = range(970, 1430);
      y = range(720, 900);
      r = range(5, 10);
    }
    flowers.push({ x, y, r, type: i % 3 ? 'bloomA' : 'bloomB', color: i % 4, angle: range(-28, 28), delay: range(-8, 0) });
  }
  flowers.sort((a, b) => a.y - b.y);

  const petals = Array.from({ length: 20 }, (_, i) => ({
    x: range(15, 1080),
    y: range(45, 500),
    s: range(0.45, 1.05),
    t: range(10, 16),
    d: range(-16, 0),
    color: i % 3,
  }));

  const stars = Array.from({ length: 94 }, () => ({
    x: range(590, 1420),
    y: range(15, 450),
    r: range(0.8, 2),
    o: range(0.25, 0.65),
    t: range(4, 7),
    d: range(-7, 0),
  }));

  const flies = Array.from({ length: 22 }, () => ({
    x: range(30, 1400),
    y: range(735, 875),
    t: range(4, 7),
    d: range(-7, 0),
  }));

  return { flowers, petals, stars, flies };
}

export const BLOSSOM = generate();
