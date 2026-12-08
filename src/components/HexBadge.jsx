export default function HexBadge({ children, color = '#D4A843' }) {
  return (
    <span
      className="hex-clip-sm inline-flex items-center px-3 py-1 text-[11px] font-semibold tracking-[0.12em] uppercase"
      style={{
        color,
        background: `${color}18`,
        border: `1px solid ${color}44`,
      }}
    >
      {children}
    </span>
  )
}
