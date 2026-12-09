import { motion } from "framer-motion";
import { heat } from "../lib/heat.js";
import { topicMeta } from "../lib/topics.js";

function daysLabel(d) {
  if (d === null || d === undefined) return "never practiced";
  if (d < 1) return "practiced today";
  const n = Math.floor(d);
  return `${n} day${n === 1 ? "" : "s"} ago`;
}

// Ranked list: rank 1 is the topic the algorithm will serve next.
// Each bar splits the priority into "missed answers" (flame) and "not practiced lately" (sun).
export default function QueueList({ ranking, highlight, onPick, activeTopic }) {
  const max = Math.max(...ranking.map((r) => r.priority), 1);
  return (
    <ol className="queue-list">
      {ranking.map((r) => {
        const Icon = topicMeta(r.topic).icon;
        const pick = onPick ? () => onPick(r.topic) : undefined;
        return (
          <motion.li layout key={r.topic} transition={{ type: "spring", stiffness: 220, damping: 26 }}
            className={`queue-row ${highlight === r.topic ? "is-hot" : ""} ${activeTopic === r.topic ? "is-active" : ""}`}>
            <span className="rank" style={{ background: heat(r.priority) }}>{r.rank}</span>
            <div className="queue-main" onClick={pick} role={pick ? "button" : undefined} tabIndex={pick ? 0 : undefined}
              onKeyDown={pick ? (e) => (e.key === "Enter" ? pick() : null) : undefined}>
              <div className="queue-top">
                <Icon size={15} aria-hidden="true" />
                <strong>{r.topic}</strong>
                <span className="queue-pr">{r.priority.toFixed(0)}</span>
              </div>
              <div className="queue-bar" aria-hidden="true">
                <i className="b-weak" style={{ width: `${(r.weakness / max) * 100}%` }} />
                <i className="b-stale" style={{ width: `${(r.staleness / max) * 100}%` }} />
              </div>
              <div className="queue-meta">
                {r.attempted === 0 ? "not attempted yet" : `${Math.round(r.accuracy * 100)}% right`} · {daysLabel(r.daysSince)}
              </div>
            </div>
          </motion.li>
        );
      })}
    </ol>
  );
}

export function QueueKey() {
  return (
    <p className="queue-key">
      <span><i className="b-weak" /> missed answers</span>
      <span><i className="b-stale" /> not practiced lately</span>
    </p>
  );
}
