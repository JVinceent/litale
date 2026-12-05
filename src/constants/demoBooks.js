// Built-in demo books on the Family Story Tree, shown to every family after their own books.
// They live in the app itself (pages in public/demo-books), so they still open when the
// backend or the AI models are down. Kids can read, listen and color them; nothing is saved.

const book = (slug, { title, createdAt, cover, scenes }) => ({
  id: `demo-${slug}`,
  isDemo: true,
  title,
  narratorName: 'Litale',
  status: 'illustrated',
  createdAt,
  cover,
  transcript: [],
  illustrations: {},
  scenes: scenes.map(([sceneTitle, text, textTl], i) => ({ id: `${slug}-${i + 1}`, title: sceneTitle, text, textTl })),
  demoPages: Object.fromEntries(scenes.map((_, i) => [`${slug}-${i + 1}`, `/demo-books/${slug}/scene-${i + 1}.png`])),
});

export const DEMO_BOOKS = Object.freeze([
  book('pagong-at-matsing', {
    title: 'Ang Pagong at ang Matsing',
    createdAt: '2026-01-05T00:00:00.000Z',
    cover: { theme: 'sage', sticker: 'pagong' },
    scenes: [
      ['Finding the Banana Tree',
        'Pagong and Matsing found a big banana tree floating in the river.',
        'Nakakita sina Pagong at Matsing ng malaking puno ng saging sa ilog.'],
      ['Splitting the Tree',
        'Matsing took the leafy top, while Pagong planted the roots in the soil.',
        'Kinuha ni Matsing ang dahon, at itinanim ni Pagong ang ugat sa lupa.'],
      ['Growing Tall vs. Wilting',
        'Pagong’s tree grew tall with sweet fruit, while Matsing’s leaves dried up.',
        'Lumaki nang mataas ang puno ni Pagong, at nalanta ang kay Matsing.'],
      ['Sharing Bananas',
        'Patient Pagong enjoyed the sweet yellow bananas under the warm sun.',
        'Masayang kumain ng matamis na saging si Pagong sa ilalim ng araw.'],
    ],
  }),
  book('tortoise-and-hare', {
    title: 'The Tortoise and the Hare',
    createdAt: '2026-01-04T00:00:00.000Z',
    cover: { theme: 'sky', sticker: 'star' },
    scenes: [
      ['Ready at the Starting Line',
        'Fast Hare and slow Tortoise lined up together at the starting line.',
        'Pumwesto sa panimulang guhit ang mabilis na Kuneho at mabagal na Pagong.'],
      ['Zooming vs. Steady Steps',
        'Hare zoomed far ahead, while Tortoise walked one steady step at a time.',
        'Mabilis na tumakbo si Kuneho, habang dahan-dahang naglakad si Pagong.'],
      ['A Nap Under the Tree',
        'Hare took a long nap under a shady tree, and Tortoise walked right past.',
        'Nakatulog si Kuneho sa lilim ng puno, at nilampasan siya ni Pagong.'],
      ['Crossing the Finish Line',
        'Slow and steady Tortoise crossed the finish line first with a big smile.',
        'Unang nakarating sa dulo ang matiyagang si Pagong nang may ngiti.'],
    ],
  }),
  book('alamat-ng-pinya', {
    title: 'Alamat ng Pinya',
    createdAt: '2026-01-03T00:00:00.000Z',
    cover: { theme: 'honey', sticker: 'sun' },
    scenes: [
      ['Aling Rosa Resting',
        'Aling Rosa felt sick in bed and asked little Pinang to cook porridge.',
        'Nagkasakit si Aling Rosa at nagpatulong kay Pinang na magluto ng lugaw.'],
      ['Looking for the Ladle',
        'Pinang did not look closely and cried that she could not find the ladle.',
        'Hindi naghanap nang mabuti si Pinang at sinabing nawawala ang sandok.'],
      ['A Strange New Plant',
        'Later, a strange plant with spiky green leaves grew in their yard.',
        'Kinabukasan, may tumubong kakaibang halaman sa kanilang bakuran.'],
      ['The Fruit with Many Eyes',
        'It grew a sweet yellow fruit with many eyes—the very first pineapple!',
        'Nagbunga ito ng matamis na prutas na maraming mata—ang unang pinya!'],
    ],
  }),
  book('three-little-pigs', {
    title: 'The Three Little Pigs',
    createdAt: '2026-01-02T00:00:00.000Z',
    cover: { theme: 'berry', sticker: 'heart' },
    scenes: [
      ['The House of Straw',
        'The first little pig built a cozy yellow house made of soft straw.',
        'Gumawa ang unang biik ng bahay na yari sa malambot na dayami.'],
      ['The House of Sticks',
        'The second little pig built a cabin out of sturdy wooden sticks.',
        'Gumawa naman ang ikalawang biik ng bahay na yari sa kahoy.'],
      ['The House of Bricks',
        'The third little pig worked hard to build a strong house of red bricks.',
        'Nagsikap ang ikatlong biik na magtayo ng matibay na bahay na bato.'],
      ['Safe Together Inside',
        'All three piglets stayed safe and happy inside the strong brick house.',
        'Ligtas at masayang nagsama ang tatlong biik sa loob ng bahay na bato.'],
    ],
  }),
  book('alamat-ng-bahaghari', {
    title: 'Alamat ng Bahaghari',
    createdAt: '2026-01-01T00:00:00.000Z',
    cover: { theme: 'terracotta', sticker: 'star' },
    scenes: [
      ['Gentle Rain on the Hills',
        'Big soft clouds poured gentle raindrops over the green hills.',
        'Nagbuhos ng banayad na ulan ang malalaking ulap sa luntiang burol.'],
      ['The Sun Peeks Out',
        'Soon, the bright golden sun peeked out from behind the clouds.',
        'Maya-maya, sumilip ang maliwanag na araw sa likod ng mga ulap.'],
      ['Sunbeams Meet the Rain',
        'Warm sunbeams danced right through the sparkling drops of rain.',
        'Sumayaw ang sinag ng araw kasabay ng kumikislap na patak ng ulan.'],
      ['A Bright Rainbow Arch',
        'A colorful rainbow stretched across the sky, bringing joy to everyone.',
        'Isang makulay na bahaghari ang lumitaw sa langit at nagbigay-saya sa lahat.'],
    ],
  }),
]);

const DEMO_IDS = new Set(DEMO_BOOKS.map((b) => b.id));

/** The shelf: the family's own books first (as given), then the demo books, each once. */
export function withDemoBooks(stories = []) {
  return [...stories.filter((s) => !DEMO_IDS.has(s?.id)), ...DEMO_BOOKS];
}
