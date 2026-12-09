import { motion } from "framer-motion";
import { heat } from "../lib/heat.js";
import { topicMeta } from "../lib/topics.js";

const R = 25;
const LEVEL_GAP = 78;

function place(i, W) {
  const level = Math.floor(Math.log2(i + 1));
  const slots = 2 ** level;
  const k = i - (2 ** level - 1);
  return { x: ((k + 0.5) / slots) * W, y: 40 + level * LEVEL_GAP };
}

// Draws the heap exactly as it sits in memory: index 0 is the root, the children
// of index i are 2i+1 and 2i+2. Nodes glide to their new seat when the queue changes.
export default function HeapTree({ items, onDark = false, width = 520 }) {
  const W = width;
  const n = items.length;
  if (!n) return null;
  const levels = Math.floor(Math.log2(n)) + 1;
  const H = 40 + (levels - 1) * LEVEL_GAP + 46;
  const line = onDark ? "rgba(255,255,255,.28)" : "var(--line)";
  const label = onDark ? "#fff" : "var(--ink)";
  const spring = { type: "spring", stiffness: 170, damping: 22 };

  return (
    <svg className="heap-tree" viewBox={`0 0 ${W} ${H}`} role="img"
      aria-label={`Priority heap. The next topic is ${items[0].topic}.`}>
      {items.map((it, i) => {
        if (i === 0) return null;
        const a = place(Math.floor((i - 1) / 2), W);
        const b = place(i, W);
        return (
          <motion.line key={`e-${it.topic}`} stroke={line} strokeWidth="2"
            initial={false} animate={{ x1: a.x, y1: a.y, x2: b.x, y2: b.y }} transition={spring} />
        );
      })}
      {items.map((it, i) => {
        const p = place(i, W);
        const { short } = topicMeta(it.topic);
        const root = i === 0;
        return (
          <motion.g key={it.topic} initial={{ x: p.x, y: p.y - 30, opacity: 0 }}
            animate={{ x: p.x, y: p.y, opacity: 1 }} transition={spring}>
            <title>{`${it.topic}: priority ${it.priority}`}</title>
            {root && <circle r={R + 6} fill="none" stroke="var(--sun)" strokeWidth="3" />}
            <circle r={R} fill={heat(it.priority)} stroke={onDark ? "#fff" : "var(--ink)"} strokeWidth="2" />
            <text textAnchor="middle" dy="5" className="heap-abbr">{short}</text>
            <text textAnchor="middle" y={R + 17} className="heap-name" fill={label}>
              {it.priority.toFixed(0)}
            </text>
            <g transform={`translate(${R - 4},${-R + 4})`}>
              <circle r="9" fill={onDark ? "#fff" : "var(--ink)"} />
              <text textAnchor="middle" dy="3.5" className="heap-index"
                fill={onDark ? "var(--ink)" : "#fff"}>{i}</text>
            </g>
          </motion.g>
        );
      })}
    </svg>
  );
}

// The same heap as the flat array it really is in memory.
export function HeapArray({ items, onDark = false }) {
  return (
    <ol className={`heap-array ${onDark ? "on-dark" : ""}`} aria-label="Heap as an array">
      {items.map((it, i) => (
        <li key={it.topic} title={it.topic}>
          <span className="idx">{i}</span>
          <span className="abbr">{topicMeta(it.topic).short}</span>
          <span className="val">{it.priority.toFixed(0)}</span>
        </li>
      ))}
    </ol>
  );
}
