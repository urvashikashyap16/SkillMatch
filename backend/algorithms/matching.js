/**
 * Booth & Slot Matching Algorithm
 * --------------------------------
 * Assigns students to recruiter booths fairly, using the idea behind the
 * Gale-Shapley stable matching algorithm (the method used to redesign the
 * real US National Resident Matching Program).
 *
 * Core data structures:
 *   - Queue of unmatched students (array used as a FIFO queue)
 *   - Preference lists (arrays) for students and booths
 *   - Hash maps for O(1) lookups: booth capacity, current matches,
 *     and "which choice is this student on"
 *
 * Input shape:
 *   students = [{ id, preferences: [boothId, ...] }, ...]
 *   booths   = [{ id, capacity, ranking: [studentId, ...] }, ...]
 *              ranking = the booth's own preference order over students
 *              (built from skill-fit score, best first)
 *
 * Output:
 *   {
 *     matches:   { boothId: [studentId, ...] },
 *     unmatched: [studentId, ...],
 *     trace:     [ { type, student, booth, ... } ]   // every step, for the visualiser
 *   }
 */

function runMatching(students, booths) {
  const boothById = new Map(booths.map((b) => [b.id, { ...b, current: [] }]));
  const nextChoice = new Map(students.map((s) => [s.id, 0]));
  const studentById = new Map(students.map((s) => [s.id, s]));

  // boothRank.get(boothId).get(studentId) -> position in that booth's list
  const boothRank = new Map();
  for (const booth of booths) {
    const rankMap = new Map();
    booth.ranking.forEach((studentId, idx) => rankMap.set(studentId, idx));
    boothRank.set(booth.id, rankMap);
  }

  const trace = [];
  let free = students.map((s) => s.id); // queue of students who still need a booth

  while (free.length > 0) {
    const studentId = free.shift();
    const student = studentById.get(studentId);
    const idx = nextChoice.get(studentId);

    if (idx >= student.preferences.length) {
      trace.push({ type: "exhausted", student: studentId });
      continue; // ran out of booths to try
    }

    const boothId = student.preferences[idx];
    nextChoice.set(studentId, idx + 1);
    const booth = boothById.get(boothId);
    if (!booth) {
      free.push(studentId);
      continue;
    }

    trace.push({ type: "propose", student: studentId, booth: boothId, choice: idx + 1 });

    const rank = boothRank.get(boothId).has(studentId)
      ? boothRank.get(boothId).get(studentId)
      : Infinity;

    if (booth.current.length < booth.capacity) {
      booth.current.push({ studentId, rank });
      trace.push({ type: "hold", student: studentId, booth: boothId });
    } else {
      booth.current.sort((a, b) => a.rank - b.rank);
      const worst = booth.current[booth.current.length - 1];
      if (rank < worst.rank) {
        booth.current.pop();
        booth.current.push({ studentId, rank });
        free.push(worst.studentId);
        trace.push({ type: "bump", student: studentId, booth: boothId, bumped: worst.studentId });
      } else {
        free.push(studentId);
        trace.push({ type: "reject", student: studentId, booth: boothId });
      }
    }
  }

  const matches = {};
  for (const [boothId, booth] of boothById.entries()) {
    matches[boothId] = booth.current.sort((a, b) => a.rank - b.rank).map((m) => m.studentId);
  }
  const matched = new Set(Object.values(matches).flat());
  const unmatched = students.map((s) => s.id).filter((id) => !matched.has(id));

  return { matches, unmatched, trace };
}

/**
 * Baseline for comparison: plain first-come-first-served.
 * Students are handled in sign-up order; each takes the first booth on
 * their list that still has a free seat. Booths never get a say.
 */
function runFirstComeFirstServed(students, booths) {
  const seats = new Map(booths.map((b) => [b.id, { capacity: b.capacity, current: [] }]));
  const unmatched = [];
  for (const s of students) {
    const target = s.preferences.find((id) => seats.has(id) && seats.get(id).current.length < seats.get(id).capacity);
    if (target) seats.get(target).current.push(s.id);
    else unmatched.push(s.id);
  }
  const matches = {};
  for (const [id, v] of seats.entries()) matches[id] = v.current;
  return { matches, unmatched };
}

/**
 * Score a result so two methods can be compared fairly.
 *  avgFit        - average fit score of everyone who got a seat (0-1)
 *  topChoicePct  - % of matched students who got their #1 booth
 *  blockingPairs - number of (student, booth) pairs that would both prefer
 *                  each other over what they got. 0 means the match is STABLE.
 */
function evaluateMatching(result, students, booths, fitFn) {
  const studentById = new Map(students.map((s) => [s.id, s]));
  const boothById = new Map(booths.map((b) => [b.id, b]));
  const assigned = new Map();
  for (const [boothId, list] of Object.entries(result.matches)) {
    for (const sid of list) assigned.set(sid, boothId);
  }

  let fitSum = 0;
  let top = 0;
  for (const [sid, bid] of assigned.entries()) {
    fitSum += fitFn(sid, bid);
    if (studentById.get(sid).preferences[0] === bid) top += 1;
  }
  const matchedCount = assigned.size || 1;

  // Count blocking pairs
  let blocking = 0;
  for (const s of students) {
    const currentBooth = assigned.get(s.id);
    const currentPos = currentBooth ? s.preferences.indexOf(currentBooth) : Infinity;
    for (let i = 0; i < s.preferences.length; i++) {
      if (i >= currentPos) break; // only booths the student likes more than the current one
      const b = boothById.get(s.preferences[i]);
      if (!b) continue;
      const seatedIds = result.matches[b.id] || [];
      const rankOf = (sid) => {
        const r = b.ranking.indexOf(sid);
        return r === -1 ? Infinity : r;
      };
      const wantsHim =
        seatedIds.length < b.capacity ||
        seatedIds.some((other) => rankOf(s.id) < rankOf(other));
      if (wantsHim) blocking += 1;
    }
  }

  return {
    matched: assigned.size,
    unmatched: students.length - assigned.size,
    avgFit: Math.round((fitSum / matchedCount) * 1000) / 1000,
    topChoicePct: Math.round((top / matchedCount) * 100),
    blockingPairs: blocking,
  };
}

/**
 * Fit score: how well a student's skills cover what a booth asks for.
 * studentSkills = { topic: accuracy (0-1) }, boothRequiredSkills = [topic, ...]
 * Returns 0-1, higher = better fit.
 */
function computeFitScore(studentSkills, boothRequiredSkills) {
  if (!boothRequiredSkills || boothRequiredSkills.length === 0) return 0;
  const total = boothRequiredSkills.reduce((sum, topic) => sum + (studentSkills[topic] || 0), 0);
  return total / boothRequiredSkills.length;
}

module.exports = { runMatching, runFirstComeFirstServed, evaluateMatching, computeFitScore };
