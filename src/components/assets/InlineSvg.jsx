import { useId } from 'react';

// Root attributes that would pin a size or colour; the caller's className / style decide those.
const DROPPED = new Set(['xmlns', 'xmlns:xlink', 'width', 'height', 'color']);

const toReactName = (name) => (name === 'class' ? 'className' : name.replace(/[-:]([a-z])/g, (_, c) => c.toUpperCase()));

/**
 * Split an exported SVG file (imported with `?raw`) into its root attributes
 * and inner markup, once at module load. Only use this for the project's own
 * asset files: the inner markup is rendered as-is.
 */
export function parseSvg(raw) {
  const match = raw.match(/<svg\b([^>]*)>([\s\S]*)<\/svg>/);
  if (!match) throw new Error('parseSvg: not an <svg> document');
  const attrs = {};
  for (const [, name, value] of match[1].matchAll(/([\w:-]+)="([^"]*)"/g)) {
    if (!DROPPED.has(name)) attrs[toReactName(name)] = value;
  }
  const ids = [...match[2].matchAll(/\bid="([^"]+)"/g)].map(([, id]) => id);
  return { attrs, inner: match[2].trim(), ids };
}

// Two copies of one SVG on a page would share gradient / group ids, so give each copy its own.
function scopeIds(inner, ids, suffix) {
  return ids.reduce(
    (markup, id) =>
      markup
        .replaceAll(`id="${id}"`, `id="${id}-${suffix}"`)
        .replaceAll(`url(#${id})`, `url(#${id}-${suffix})`)
        .replaceAll(`href="#${id}"`, `href="#${id}-${suffix}"`),
    inner,
  );
}

/**
 * Draws a parsed SVG inline, so `currentColor` follows the CSS `color`
 * (e.g. white icons inside green buttons, or a book's own cover colour).
 * Decorative by default; pass `aria-hidden={false}` plus a `role`/`aria-label` to expose it.
 */
export default function InlineSvg({ svg, className = '', ...rest }) {
  const suffix = useId().replace(/[^\w-]/g, '');
  const inner = svg.ids.length ? scopeIds(svg.inner, svg.ids, suffix) : svg.inner;
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      {...svg.attrs}
      {...rest}
      className={className}
      dangerouslySetInnerHTML={{ __html: inner }}
    />
  );
}
