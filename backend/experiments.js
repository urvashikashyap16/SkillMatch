/**
 * SkillMatch Phase-I evaluation.  Run:  node experiments.js
 * Uses the SAME algorithm files as the prototype (algorithms/practiceQueue.js, algorithms/matching.js).
 * Students are SIMULATED (no real users yet), so results show how the algorithms behave
 * under stated assumptions; they are not claims about real students.
 * A seeded random generator makes every run give identical numbers.
 */
const { getNextTopic, updateTopicStats } = require("./algorithms/practiceQueue");
const { runMatching, runFirstComeFirstServed, evaluateMatching, computeFitScore } = require("./algorithms/matching");

function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const sd = (a) => { const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))); };
const f2 = (x) => (Math.round(x * 100) / 100).toFixed(2);

// ---------------------------------------------------------------- Experiment 1: practice queue
// A simulated student has a hidden skill (chance of answering correctly) for each of 7 topics.
// Every practice attempt raises that topic's skill a little (diminishing returns) and skill fades slowly each day.
// Three ways of choosing the next topic are compared for the same students and the same random answers:
//   fixed    - topics in a fixed rotation
//   random   - a random topic each time
//   adaptive - the prototype's own getNextTopic() (max-heap, priority = (1-accuracy)*70 + min(days,30)*5)
const TOPICS = ["Data Structures", "DBMS", "Operating Systems", "Computer Networks", "OOP", "Algorithms", "Web Development"];
const PER_DAY = 3, GAIN = 0.08, DECAY_PER_DAY = 0.004, TARGET = 0.7;

function startingSkills(r, scenario) {
  if (scenario === "mixed") return TOPICS.map(() => 0.15 + 0.7 * r());   // every topic anywhere from weak to strong
  const weak = [...TOPICS.keys()].sort(() => r() - 0.5).slice(0, 2);       // "gaps": 2 clear weak topics, 5 already strong
  return TOPICS.map((_, i) => (weak.includes(i) ? 0.15 + 0.2 * r() : 0.75 + 0.2 * r()));
}

function runStudent(strategy, seed, days, scenario) {
  const r = rng(seed);
  const skill = startingSkills(r, scenario);
  const start = skill.slice();
  const rr = rng(seed + 7919); // separate stream for answers / random choice
  const stats = TOPICS.map((t) => ({ topic: t, attempted: 0, correct: 0, lastPracticedAt: null }));
  let clock = 0; const DAY = 86400000;
  const realNow = Date.now; Date.now = () => clock; // the algorithm reads Date.now(); give it a simulated clock
  const attemptsOn = TOPICS.map(() => 0);
  try {
    for (let d = 0; d < days; d++) {
      clock = d * DAY;
      for (let q = 0; q < PER_DAY; q++) {
        let i;
        if (strategy === "fixed") i = (d * PER_DAY + q) % TOPICS.length;
        else if (strategy === "random") i = Math.floor(rr() * TOPICS.length);
        else i = TOPICS.indexOf(getNextTopic(stats).topic);
        const correct = rr() < skill[i];
        attemptsOn[i]++;
        const u = updateTopicStats(stats[i], correct);
        u.lastPracticedAt = new Date(clock);
        stats[i] = u;
        skill[i] = Math.min(0.98, skill[i] + GAIN * (1 - skill[i]));
      }
      for (let k = 0; k < skill.length; k++) skill[k] = Math.max(start[k] * 0.6, skill[k] - DECAY_PER_DAY);
    }
  } finally { Date.now = realNow; }
  const weak2 = start.map((s, i) => [s, i]).sort((a, b) => a[0] - b[0]).slice(0, 2).map((x) => x[1]);
  return {
    weak2: mean(weak2.map((i) => skill[i])),                       // final skill on the 2 topics the student started weakest in
    avg: mean(skill),                                              // final average skill over all 7 topics
    above: skill.filter((s) => s >= TARGET).length,                // topics at or above 70%
    weakShare: weak2.reduce((s, i) => s + attemptsOn[i], 0) / (days * PER_DAY) * 100, // % of attempts spent on those 2 topics
  };
}

function experiment1(N = 1000) {
  const out = [];
  for (const scenario of ["gaps", "mixed"]) {
    for (const days of [20, 40]) {
      const res = {};
      for (const strat of ["fixed", "random", "adaptive"]) {
        const rows = []; for (let s = 1; s <= N; s++) rows.push(runStudent(strat, s, days, scenario));
        res[strat] = { rows,
          weak2: mean(rows.map((x) => x.weak2)), avg: mean(rows.map((x) => x.avg)),
          above: mean(rows.map((x) => x.above)), weakShare: mean(rows.map((x) => x.weakShare)) };
      }
      // paired difference (adaptive - fixed) on the same students, with a 95% confidence interval
      const ci = (key) => { const d = res.adaptive.rows.map((x, i) => x[key] - res.fixed.rows[i][key]); const m = mean(d); const se = sd(d) / Math.sqrt(d.length); return [m, m - 1.96 * se, m + 1.96 * se]; };
      const diff = { weak2: ci("weak2"), avg: ci("avg"), above: ci("above") };
      for (const k of Object.keys(res)) delete res[k].rows;
      out.push({ scenario, days, res, diff });
    }
  }
  return out;
}

// ---------------------------------------------------------------- Experiment 2: matching
function makeInstance(seed, nStudents, nBooths, seatsPerBooth, noise) {
  const r = rng(seed);
  const students = [], skills = new Map();
  for (let i = 0; i < nStudents; i++) {
    const sk = {}; for (const t of TOPICS) sk[t] = Math.min(1, Math.max(0, 0.15 + 0.7 * r()));
    skills.set("s" + i, sk);
  }
  const booths = [];
  for (let b = 0; b < nBooths; b++) {
    const req = []; while (req.length < 2) { const t = TOPICS[Math.floor(r() * TOPICS.length)]; if (!req.includes(t)) req.push(t); }
    booths.push({ id: "b" + b, capacity: seatsPerBooth, required: req, appeal: r() }); // appeal = how popular the company is
  }
  const fit = (sid, bid) => computeFitScore(skills.get(sid), booths.find((x) => x.id === bid).required);
  // students rank booths by "interest" = company appeal + their fit + noise  (students want popular booths and ones they suit)
  const studentList = [];
  for (let i = 0; i < nStudents; i++) {
    const sid = "s" + i;
    const prefs = booths.map((b) => ({ id: b.id, v: 0.6 * b.appeal + 0.4 * fit(sid, b.id) + noise * (r() - 0.5) })).sort((a, b) => b.v - a.v).map((x) => x.id);
    studentList.push({ id: sid, preferences: prefs });
  }
  // arrival order for first-come-first-served = random
  const arrival = studentList.map((s) => ({ s, k: r() })).sort((a, b) => a.k - b.k).map((x) => x.s);
  const boothList = booths.map((b) => ({
    id: b.id, capacity: b.capacity,
    ranking: studentList.map((s) => s.id).sort((a, c) => fit(c, b.id) - fit(a, b.id)),
  }));
  return { studentList, arrival, boothList, fit };
}

function experiment2(label, nStudents, nBooths, seats, noise, trials = 500) {
  const agg = { stable: [], fcfs: [] };
  for (let t = 1; t <= trials; t++) {
    const { studentList, arrival, boothList, fit } = makeInstance(t * 31, nStudents, nBooths, seats, noise);
    const sm = runMatching(studentList.map((s) => ({ ...s })), boothList);
    const fc = runFirstComeFirstServed(arrival, boothList);
    const rank = (res) => { const pos = []; for (const [bid, list] of Object.entries(res.matches)) for (const sid of list) pos.push(studentList.find((x) => x.id === sid).preferences.indexOf(bid) + 1); return mean(pos); };
    const e1 = evaluateMatching(sm, studentList, boothList, fit); e1.avgRank = rank(sm);
    const e2 = evaluateMatching(fc, studentList, boothList, fit); e2.avgRank = rank(fc);
    agg.stable.push(e1); agg.fcfs.push(e2);
  }
  const pick = (k, key) => mean(agg[k].map((x) => x[key]));
  return { label, nStudents, nBooths, seats, noise,
    stable: { avgRank: pick("stable", "avgRank"), matched: pick("stable", "matched"), avgFit: pick("stable", "avgFit"), top: pick("stable", "topChoicePct"), blocking: pick("stable", "blockingPairs"), maxBlocking: Math.max(...agg.stable.map((x) => x.blockingPairs)) },
    fcfs: { avgRank: pick("fcfs", "avgRank"), matched: pick("fcfs", "matched"), avgFit: pick("fcfs", "avgFit"), top: pick("fcfs", "topChoicePct"), blocking: pick("fcfs", "blockingPairs"), maxBlocking: Math.max(...agg.fcfs.map((x) => x.blockingPairs)) },
  };
}

function timing() {
  const rows = [];
  for (const n of [100, 500, 1000, 2000]) {
    const { studentList, boothList } = makeInstance(5, n, 20, Math.ceil(n / 20), 0.3);
    const t0 = process.hrtime.bigint();
    runMatching(studentList.map((s) => ({ ...s })), boothList);
    rows.push([n, Number(process.hrtime.bigint() - t0) / 1e6]);
  }
  return rows;
}

function heapTiming() {
  const { MaxHeap } = require("./algorithms/practiceQueue");
  const rows = [];
  for (const n of [1000, 10000, 100000]) {
    const t0 = process.hrtime.bigint();
    const h = new MaxHeap();
    for (let i = 0; i < n; i++) h.push({ topic: "t" + i, priority: Math.random() * 100 });
    while (h.size() > 0) h.pop();
    rows.push([n, Number(process.hrtime.bigint() - t0) / 1e6]);
  }
  return rows;
}

const result = {
  exp1: experiment1(1000),
  exp2: [
    experiment2("A: 40 students, 8 booths x 4 seats (32 seats)", 40, 8, 4, 0.3),
    experiment2("B: 60 students, 6 booths x 10 seats (60 seats)", 60, 6, 10, 0.3),
    experiment2("C: 120 students, 10 booths x 8 seats (80 seats)", 120, 10, 8, 0.3),
    experiment2("D: as A, students follow popularity only (noise 1.5)", 40, 8, 4, 1.5),
  ],
  matchTiming: timing(),
  heapTiming: heapTiming(),
  params: { topics: TOPICS.length, PER_DAY, GAIN, DECAY_PER_DAY, TARGET, students: 1000, matchTrials: 500 },
};
if (require.main === module) {
  console.log(JSON.stringify(result, null, 2));
  require("fs").writeFileSync(__dirname + "/experiment-results.json", JSON.stringify(result, null, 2));
}
module.exports = result;
