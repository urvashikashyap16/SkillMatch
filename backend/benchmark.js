/**
 * Standalone benchmark demo — no database needed.
 * Run with: node benchmark.js
 *
 * This is exactly the kind of "prove it works" comparison your
 * synopsis report promises: adaptive queue vs fixed-order queue, and
 * stable matching vs first-come-first-served.
 */

const { getNextTopic, updateTopicStats } = require("./algorithms/practiceQueue");
const { runMatching, computeFitScore } = require("./algorithms/matching");

function line() {
  console.log("-".repeat(60));
}

// ---------------------------------------------------------------
// 1. Practice Queue: adaptive vs fixed-order
// ---------------------------------------------------------------
function benchmarkPracticeQueue() {
  console.log("\n=== BENCHMARK 1: Adaptive Practice Queue vs Fixed Order ===");

  const topics = ["Arrays", "DBMS", "Operating Systems", "Computer Networks"];
  // Simulate a student who is naturally weak in "DBMS" and "Computer Networks"
  const trueWeakness = { Arrays: 0.9, DBMS: 0.3, "Operating Systems": 0.7, "Computer Networks": 0.2 };

  function simulateAttempt(topic) {
    return Math.random() < trueWeakness[topic]; // true = correct
  }

  // --- Fixed order baseline: just cycles through topics in a set list ---
  let fixedStats = topics.map((t) => ({ topic: t, attempted: 0, correct: 0, lastPracticedAt: null }));
  const ROUNDS = 40;
  for (let i = 0; i < ROUNDS; i++) {
    const topic = topics[i % topics.length];
    const stat = fixedStats.find((s) => s.topic === topic);
    const wasCorrect = simulateAttempt(topic);
    Object.assign(stat, updateTopicStats(stat, wasCorrect));
  }

  // --- Adaptive queue: always picks the current highest-priority topic ---
  let adaptiveStats = topics.map((t) => ({ topic: t, attempted: 0, correct: 0, lastPracticedAt: null }));
  for (let i = 0; i < ROUNDS; i++) {
    const next = getNextTopic(adaptiveStats); // priority queue picks weakest topic
    const stat = adaptiveStats.find((s) => s.topic === next.topic);
    const wasCorrect = simulateAttempt(next.topic);
    Object.assign(stat, updateTopicStats(stat, wasCorrect));
  }

  function avgAccuracyOnWeakTopics(stats) {
    const weakTopics = ["DBMS", "Computer Networks"];
    const relevant = stats.filter((s) => weakTopics.includes(s.topic) && s.attempted > 0);
    const total = relevant.reduce((sum, s) => sum + s.correct / s.attempted, 0);
    return relevant.length ? (total / relevant.length) : 0;
  }

  function attemptsOnWeakTopics(stats) {
    return stats.filter((s) => ["DBMS", "Computer Networks"].includes(s.topic))
      .reduce((sum, s) => sum + s.attempted, 0);
  }

  console.log(`Fixed order    -> attempts on weak topics: ${attemptsOnWeakTopics(fixedStats)} / ${ROUNDS}`);
  console.log(`Adaptive queue -> attempts on weak topics: ${attemptsOnWeakTopics(adaptiveStats)} / ${ROUNDS}`);
  console.log("(Adaptive should spend noticeably more attempts on the student's true weak spots.)");
}

// ---------------------------------------------------------------
// 2. Matching: stable matching vs first-come-first-served
// ---------------------------------------------------------------
function benchmarkMatching() {
  console.log("\n=== BENCHMARK 2: Stable Matching vs First-Come-First-Served ===");

  const booths = [
    { id: "boothA", capacity: 2, requiredSkills: ["DBMS"] },
    { id: "boothB", capacity: 2, requiredSkills: ["Operating Systems"] },
  ];

  const students = [
    { id: "s1", skills: { DBMS: 0.9, "Operating Systems": 0.2 } },
    { id: "s2", skills: { DBMS: 0.4, "Operating Systems": 0.9 } },
    { id: "s3", skills: { DBMS: 0.8, "Operating Systems": 0.3 } },
    { id: "s4", skills: { DBMS: 0.2, "Operating Systems": 0.85 } },
  ];

  // --- First-come-first-served baseline: just fills booths in order ---
  let fcfsAssignment = {};
  let idx = 0;
  for (const booth of booths) {
    fcfsAssignment[booth.id] = students.slice(idx, idx + booth.capacity).map((s) => s.id);
    idx += booth.capacity;
  }

  // --- Stable matching: uses real skill fit ---
  const boothsForAlgo = booths.map((b) => ({
    id: b.id,
    capacity: b.capacity,
    ranking: [...students]
      .sort((a, b2) => computeFitScore(b2.skills, b.requiredSkills) - computeFitScore(a.skills, b.requiredSkills))
      .map((s) => s.id),
  }));
  const studentsForAlgo = students.map((s) => ({
    id: s.id,
    preferences: [...booths]
      .sort((a, b2) => computeFitScore(s.skills, b2.requiredSkills) - computeFitScore(s.skills, a.requiredSkills))
      .map((b) => b.id),
  }));
  const { matches } = runMatching(studentsForAlgo, boothsForAlgo);

  function avgFit(assignment) {
    let total = 0, count = 0;
    for (const booth of booths) {
      for (const studentId of assignment[booth.id] || []) {
        const student = students.find((s) => s.id === studentId);
        total += computeFitScore(student.skills, booth.requiredSkills);
        count++;
      }
    }
    return count ? (total / count).toFixed(2) : 0;
  }

  console.log("First-come-first-served assignment:", fcfsAssignment, "-> avg fit score:", avgFit(fcfsAssignment));
  console.log("Stable matching assignment:        ", matches, "-> avg fit score:", avgFit(matches));
  console.log("(Stable matching should give a higher average fit score.)");
}

line();
benchmarkPracticeQueue();
line();
benchmarkMatching();
line();
