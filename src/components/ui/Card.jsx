/** White surface with a soft border and a slightly heavier bottom edge, so it feels grounded like a toy block. */
export default function Card({ as: Tag = 'section', className = '', children, ...rest }) {
  return (
    <Tag
      className={`rounded-3xl border border-b-4 border-litale-card-line bg-litale-card p-6 sm:p-8 ${className}`}
      {...rest}
    >
      {children}
    </Tag>
  );
}
