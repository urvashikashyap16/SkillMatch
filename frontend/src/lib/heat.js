// Priority -> colour. Low priority = green (you're fine), high = red-orange (needs you).
export function heat(priority) {
  const t = Math.max(0, Math.min(1, priority / 110));
  const hue = 150 - 140 * t;
  return `hsl(${hue.toFixed(0)} 72% 62%)`;
}

// Fit % -> colour for the same reason
export function fitColor(pct) {
  if (pct >= 65) return "var(--moss)";
  if (pct >= 40) return "#C98A00";
  return "var(--flame)";
}
