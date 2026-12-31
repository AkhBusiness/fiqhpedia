/**
 * The mark shared with the YouTube channel: an open book under the
 * eight-pointed star. Paths from public/brand/tibyan-mark.svg. On light grounds
 * the pages are green and the star gold; on dark ones the pages turn white and
 * the star light gold, as the brand rules ask. `dark` fixes the dark version for
 * a surface that is dark in both themes, such as the share card.
 */
export function BrandMark({ className, dark = false }: { className?: string; dark?: boolean }) {
  const c = dark
    ? { left: "fill-white", right: "fill-[#d5ebe6]", star: "fill-[#e9c46a]" }
    : {
        left: "fill-[#134e4a] dark:fill-white",
        right: "fill-[#0f766e] dark:fill-[#d5ebe6]",
        star: "fill-[#c8962e] dark:fill-[#e9c46a]",
      }
  return (
    <svg viewBox="6 3 108 104" className={className} aria-hidden="true">
      <path className={c.left} d="M60 50C46 41 28 39 12 43v53c16-4 34-2 48 7z" />
      <path className={c.right} d="M60 50c14-9 32-11 48-7v53c-16-4-34-2-48 7z" />
      <g className={c.star} transform="translate(60 24)">
        <rect x="-12" y="-12" width="24" height="24" rx="2" />
        <rect x="-12" y="-12" width="24" height="24" rx="2" transform="rotate(45)" />
      </g>
    </svg>
  )
}
