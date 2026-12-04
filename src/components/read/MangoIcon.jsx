/** Lucide-style mango glyph (Lucide has no mango), so stickers look consistent. */
export default function MangoIcon({ className = '', strokeWidth = 2, ...rest }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...rest}
    >
      <path d="M8.5 7.5C4.5 9 3 14 5.5 18c2.6 4 9.4 3.6 12.2-.6 2.4-3.6 1.6-8.8-2.4-10.4-2.4-1-4.6-.6-6.8.5Z" />
      <path d="M12 6.5c.2-1.5 1-2.8 2.2-3.5" />
      <path d="M14.2 3c1.8-.6 3.8 0 4.8 1.4-1.8.9-3.6.8-4.8-1.4Z" />
    </svg>
  );
}
