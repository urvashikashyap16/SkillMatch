import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Flame } from "lucide-react";
import api, { errorText } from "../api/axios.js";
import { getUser } from "../auth.js";
import QueueList, { QueueKey } from "../components/QueueList.jsx";
import { topicMeta } from "../lib/topics.js";
import { fitColor } from "../lib/heat.js";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function why(top) {
  if (!top) return "";
  if (top.attempted === 0) return "You haven't tried it yet, so it starts at the top.";
  const pct = Math.round(top.accuracy * 100);
  const when = top.daysSince === null ? "never" : top.daysSince < 1 ? "today" : `${Math.floor(top.daysSince)} days ago`;
  return `You got ${pct}% right, and you last practiced it ${when}.`;
}

function Activity({ days }) {
  const max = Math.max(...days.map((d) => d.attempted), 4);
  return (
    <div className="activity" role="img" aria-label="Questions answered in the last 14 days">
      {days.map((d) => {
        const wrong = d.attempted - d.correct;
        return (
          <div key={d.date} className="act-col" title={`${d.date}: ${d.attempted} answered, ${d.correct} right`}>
            <div className="act-stack" style={{ height: `${(d.attempted / max) * 100}%` }}>
              <i className="act-wrong" style={{ flex: wrong }} />
              <i className="act-right" style={{ flex: d.correct }} />
            </div>
            <span>{new Date(d.date + "T00:00").toLocaleDateString(undefined, { weekday: "narrow" })}</span>
          </div>
        );
      })}
    </div>
  );
}

export default function Home() {
  const user = getUser();
  const [data, setData] = useState(null);
  const [fit, setFit] = useState(null);
  const [mine, setMine] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([api.get("/practice/progress"), api.get("/match/fit"), api.get("/match/mine")])
      .then(([p, f, m]) => {
        setData(p.data);
        setFit(f.data.booths);
        setMine(m.data);
      })
      .catch((e) => setError(errorText(e)));
  }, []);

  if (error) return <p className="note note-error" role="alert">{error}</p>;
  if (!data) return <p className="loading">Loading your queue…</p>;

  const ranking = data.queue.ranking;
  const top = ranking[0];
  const Icon = topicMeta(top.topic).icon;
  const totalAttempts = data.topicStats.reduce((s, t) => s + t.attempted, 0);
  const totalCorrect = data.topicStats.reduce((s, t) => s + t.correct, 0);
  const accuracy = totalAttempts ? Math.round((totalCorrect / totalAttempts) * 100) : 0;
  const bestFit = [...(fit || [])].sort((a, b) => b.fit - a.fit).slice(0, 3);

  return (
    <>
      <h1 className="page-title">{greeting()}, {user?.name?.split(" ")[0]}.</h1>

      <section className="today">
        <div className="next-up">
          <p className="next-label">Next in your queue</p>
          <div className="next-topic">
            <span className="next-ico"><Icon size={30} aria-hidden="true" /></span>
            <h2>{top.topic}</h2>
          </div>
          <p className="next-why">{why(top)}</p>
          <div className="next-cta">
            <Link to="/practice" className="btn btn-primary btn-lg">Practice {top.topic} <ArrowRight size={18} /></Link>
            <Link to="/code" className="btn btn-ghost-light btn-lg">Solve a coding problem</Link>
          </div>

          <dl className="figures">
            <div><dt>Day streak</dt><dd>{data.streak}{data.streak > 0 && <Flame size={18} className="streak-ico" aria-hidden="true" />}</dd></div>
            <div><dt>Answered</dt><dd>{totalAttempts}</dd></div>
            <div><dt>Right overall</dt><dd>{accuracy}%</dd></div>
          </dl>
        </div>

        <div className="panel">
          <div className="panel-head">
            <h2>Your queue</h2>
            <QueueKey />
          </div>
          <QueueList ranking={ranking} activeTopic={top.topic} />
        </div>
      </section>

      <section className="two-col">
        <div className="panel">
          <div className="panel-head"><h2>Last 14 days</h2></div>
          <Activity days={data.days} />
        </div>

        <div className="panel">
          <div className="panel-head"><h2>Job fair</h2><Link to="/fair" className="link">Open <ArrowRight size={14} /></Link></div>
          {mine?.matched ? (
            <div className="seat">
              <p className="seat-co">{mine.booth.recruiterName}</p>
              <p>{mine.booth.role} · seat {mine.seat}</p>
              <p className="seat-time">{mine.slot}</p>
              <p className="muted">You're matched. Arrive five minutes early.</p>
            </div>
          ) : (
            <>
              <p className="muted">
                {mine?.ran ? "The match ran and no seat was free for you this time." : "The match hasn't run yet. This is how well you fit each booth right now."}
              </p>
              <ul className="fit-mini">
                {bestFit.map((b) => (
                  <li key={b.id}>
                    <span>{b.recruiterName}</span>
                    <div className="meter"><i style={{ width: `${b.fit}%`, background: fitColor(b.fit) }} /></div>
                    <b>{b.fit}%</b>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </section>
    </>
  );
}
