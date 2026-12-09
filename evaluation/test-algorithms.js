/** Checks for both algorithms.  Run:  node test-algorithms.js   (no database needed) */
const assert = require("assert");
const { MaxHeap, computePriority, updateTopicStats, buildQueue } = require("./algorithms/practiceQueue");
const { runMatching, runFirstComeFirstServed, evaluateMatching, computeFitScore } = require("./algorithms/matching");

let passed = 0;
function check(name, fn) { fn(); passed++; console.log("ok  " + name); }
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const DAY = 86400000;

// ---- Practice queue ------------------------------------------------------
check("heap pops 500 random lists in non-increasing priority order", () => {
  const r = rng(1);
  for (let t = 0; t < 500; t++) {
    const h = new MaxHeap(); const n = 1 + Math.floor(r() * 40);
    for (let i = 0; i < n; i++) h.push({ topic: "t" + i, priority: r() * 100 });
    let prev = Infinity, count = 0;
    while (h.size() > 0) { const x = h.pop(); assert(x.priority <= prev); prev = x.priority; count++; }
    assert.strictEqual(count, n);
  }
});
check("heap array keeps the parent >= children rule after every push", () => {
  const r = rng(2); const h = new MaxHeap();
  for (let i = 0; i < 300; i++) {
    h.push({ topic: "t" + i, priority: r() * 100 });
    h.items.forEach((x, k) => { if (k > 0) assert(h.items[Math.floor((k - 1) / 2)].priority >= x.priority); });
  }
});
check("priority formula: never practiced = 70 + 150 = 220", () => assert.strictEqual(computePriority({ topic: "x" }), 220));
check("priority formula: 0% accuracy practiced just now = 70", () => assert(Math.abs(computePriority({ correct: 0, attempted: 4, lastPracticedAt: new Date() }) - 70) < 0.01));
check("priority formula: 100% accuracy practiced just now = 0", () => assert(Math.abs(computePriority({ correct: 4, attempted: 4, lastPracticedAt: new Date() })) < 0.01));
check("priority formula: 50% accuracy, 10 days ago = 85", () => assert(Math.abs(computePriority({ correct: 2, attempted: 4, lastPracticedAt: new Date(Date.now() - 10 * DAY) }) - 85) < 0.05));
check("staleness is capped at 30 days (150 points)", () => assert(Math.abs(computePriority({ correct: 1, attempted: 1, lastPracticedAt: new Date(Date.now() - 90 * DAY) }) - 150) < 0.05));
check("buildQueue: ranks run 1..n, priorities never go up, heap root = rank 1", () => {
  const list = ["A", "B", "C", "D", "E"].map((t, i) => ({ topic: t, correct: i, attempted: 5, lastPracticedAt: new Date(Date.now() - i * 3 * DAY) }));
  const q = buildQueue(list);
  assert.strictEqual(q.ranking.length, 5);
  q.ranking.forEach((x, i) => { assert.strictEqual(x.rank, i + 1); if (i) assert(q.ranking[i - 1].priority >= x.priority); });
  assert.strictEqual(q.heapArray[0].topic, q.ranking[0].topic);
});
check("a wrong answer raises a topic's weakness score, a right answer lowers it", () => {
  const base = { topic: "T", correct: 2, attempted: 4, lastPracticedAt: new Date() };
  const wrong = updateTopicStats(base, false), right = updateTopicStats(base, true);
  assert.strictEqual(wrong.attempted, 5); assert.strictEqual(wrong.correct, 2); assert.strictEqual(right.correct, 3);
  assert(computePriority(wrong) > computePriority(base)); assert(computePriority(right) < computePriority(base));
});

// ---- Matching ------------------------------------------------------------
check("hand-made case: two booths, each gets the students who fit it best", () => {
  const booths = [{ id: "A", capacity: 1, ranking: ["s1", "s2"] }, { id: "B", capacity: 1, ranking: ["s2", "s1"] }];
  const students = [{ id: "s1", preferences: ["B", "A"] }, { id: "s2", preferences: ["B", "A"] }];
  const r = runMatching(students, booths);
  assert.deepStrictEqual(r.matches, { A: ["s1"], B: ["s2"] });
});
check("300 random instances: stable (0 blocking pairs), seats respected, nobody seated twice", () => {
  const r = rng(3);
  for (let t = 0; t < 300; t++) {
    const nS = 5 + Math.floor(r() * 60), nB = 2 + Math.floor(r() * 8);
    const booths = [...Array(nB)].map((_, b) => ({ id: "b" + b, capacity: 1 + Math.floor(r() * 6) }));
    const ids = [...Array(nS)].map((_, i) => "s" + i);
    const shuffle = (a) => a.map((x) => [x, r()]).sort((p, q) => p[1] - q[1]).map((p) => p[0]);
    booths.forEach((b) => { b.ranking = shuffle(ids); });
    const students = ids.map((id) => ({ id, preferences: shuffle(booths.map((b) => b.id)) }));
    const res = runMatching(students, booths);
    const seated = Object.values(res.matches).flat();
    assert.strictEqual(new Set(seated).size, seated.length);
    booths.forEach((b) => assert(res.matches[b.id].length <= b.capacity));
    const seats = booths.reduce((s, b) => s + b.capacity, 0);
    assert.strictEqual(seated.length, Math.min(nS, seats));
    assert.strictEqual(evaluateMatching(res, students, booths, () => 0).blockingPairs, 0);
  }
});
check("first-come-first-served also respects seats and seats nobody twice", () => {
  const r = rng(4);
  for (let t = 0; t < 100; t++) {
    const booths = [...Array(4)].map((_, b) => ({ id: "b" + b, capacity: 3, ranking: [] }));
    const students = [...Array(20)].map((_, i) => ({ id: "s" + i, preferences: booths.map((b) => b.id).sort(() => r() - 0.5) }));
    const res = runFirstComeFirstServed(students, booths);
    const seated = Object.values(res.matches).flat();
    assert.strictEqual(new Set(seated).size, seated.length);
    booths.forEach((b) => assert(res.matches[b.id].length <= 3));
    assert.strictEqual(seated.length, 12);
  }
});
check("fit score = mean of the student's accuracy on the booth's required skills", () => {
  assert(Math.abs(computeFitScore({ A: 0.8, B: 0.4 }, ["A", "B"]) - 0.6) < 1e-9);
});
check("trace records every proposal and ends with no free student", () => {
  const booths = [{ id: "A", capacity: 1, ranking: ["s2", "s1", "s3"] }];
  const students = ["s1", "s2", "s3"].map((id) => ({ id, preferences: ["A"] }));
  const res = runMatching(students, booths);
  assert.strictEqual(res.trace.filter((x) => x.type === "propose").length >= 3, true);
  assert.deepStrictEqual(res.matches.A, ["s2"]);
  assert.deepStrictEqual(res.unmatched.sort(), ["s1", "s3"]);
});

console.log("\n" + passed + " checks passed");
