/**
 * Adaptive Practice Queue Algorithm
 * ----------------------------------
 * Decides which topic a student should practice next.
 * Core data structure: a priority queue (implemented as a min-heap
 * over "priority score" — lower score first, or you can flip the
 * comparator to whichever convention you prefer to report on).
 *
 * How priority is calculated (tune these weights for your benchmark):
 *   priority = (1 - accuracy) * W_ACCURACY + daysSinceLastPracticed * W_RECENCY
 *
 * A topic that is both weak (low accuracy) AND stale (not practiced
 * recently) gets the highest priority.
 */

const W_ACCURACY = 70; // weight given to how wrong the student has been
const W_RECENCY = 5;   // weight given to how long it's been since practice

/**
 * A minimal binary max-heap (we want the HIGHEST priority out first).
 * Kept dependency-free so you can explain/demo it without external libs.
 */
class MaxHeap {
  constructor() {
    this.items = []; // each item: { topic, priority }
  }

  size() {
    return this.items.length;
  }

  push(item) {
    this.items.push(item);
    this._bubbleUp(this.items.length - 1);
  }

  pop() {
    if (this.items.length === 0) return null;
    const top = this.items[0];
    const last = this.items.pop();
    if (this.items.length > 0) {
      this.items[0] = last;
      this._bubbleDown(0);
    }
    return top;
  }

  _bubbleUp(i) {
    while (i > 0) {
      const parent = Math.floor((i - 1) / 2);
      if (this.items[parent].priority >= this.items[i].priority) break;
      [this.items[parent], this.items[i]] = [this.items[i], this.items[parent]];
      i = parent;
    }
  }

  _bubbleDown(i) {
    const n = this.items.length;
    while (true) {
      let largest = i;
      const left = 2 * i + 1;
      const right = 2 * i + 2;
      if (left < n && this.items[left].priority > this.items[largest].priority) largest = left;
      if (right < n && this.items[right].priority > this.items[largest].priority) largest = right;
      if (largest === i) break;
      [this.items[i], this.items[largest]] = [this.items[largest], this.items[i]];
      i = largest;
    }
  }
}

/**
 * Compute a priority score for one topic based on the student's
 * history with it.
 * @param {Object} topicStats - { topic, correct, attempted, lastPracticedAt }
 */
function computePriority(topicStats) {
  const { correct = 0, attempted = 0, lastPracticedAt = null } = topicStats;

  // Never attempted -> treat as maximally weak (accuracy 0) so new
  // topics get surfaced early instead of being ignored forever.
  const accuracy = attempted === 0 ? 0 : correct / attempted;

  const daysSince = lastPracticedAt
    ? (Date.now() - new Date(lastPracticedAt).getTime()) / (1000 * 60 * 60 * 24)
    : 999; // never practiced -> very stale

  const weaknessScore = (1 - accuracy) * W_ACCURACY;
  const recencyScore = Math.min(daysSince, 30) * W_RECENCY; // cap so it doesn't dominate forever

  return weaknessScore + recencyScore;
}

/**
 * Build the full priority queue for a student across all their tracked
 * topics, then return the top topic to practice next.
 *
 * @param {Array} topicStatsList - one entry per topic for this student
 * @returns {Object} { topic, priority } of the topic to practice next
 */
function getNextTopic(topicStatsList) {
  const heap = new MaxHeap();
  for (const stats of topicStatsList) {
    heap.push({ topic: stats.topic, priority: computePriority(stats) });
  }
  return heap.pop(); // highest priority = weakest / most overdue topic
}

/**
 * Update a topic's stats after a student attempts a question.
 * Call this, save the result back to the DB, then recompute the queue
 * next time a question is requested.
 */
function updateTopicStats(topicStats, wasCorrect) {
  return {
    ...topicStats,
    attempted: (topicStats.attempted || 0) + 1,
    correct: (topicStats.correct || 0) + (wasCorrect ? 1 : 0),
    lastPracticedAt: new Date(),
  };
}


/**
 * Break a topic's priority into its two parts, so the UI can show
 * WHY a topic is ranked where it is (weak? stale? both?).
 */
function explainPriority(topicStats) {
  const { topic, correct = 0, attempted = 0, lastPracticedAt = null } = topicStats;
  const accuracy = attempted === 0 ? 0 : correct / attempted;
  const daysSince = lastPracticedAt
    ? (Date.now() - new Date(lastPracticedAt).getTime()) / (1000 * 60 * 60 * 24)
    : null;
  const weakness = (1 - accuracy) * W_ACCURACY;
  const staleness = Math.min(daysSince === null ? 999 : daysSince, 30) * W_RECENCY;
  return {
    topic,
    attempted,
    correct,
    accuracy,
    daysSince, // null = never practiced
    weakness: Math.round(weakness * 10) / 10,
    staleness: Math.round(staleness * 10) / 10,
    priority: Math.round((weakness + staleness) * 10) / 10,
  };
}

/**
 * Build the whole queue for a student.
 * Returns:
 *   heapArray - the heap exactly as stored in memory (index 0 = root),
 *               which the UI draws as a binary tree
 *   ranking   - topics in the order they would be popped (rank 1 = next up)
 */
function buildQueue(topicStatsList) {
  const heap = new MaxHeap();
  for (const stats of topicStatsList) {
    heap.push(explainPriority(stats));
  }
  const heapArray = heap.items.map((item) => ({ ...item }));
  const ranking = [];
  while (heap.size() > 0) ranking.push({ ...heap.pop(), rank: ranking.length + 1 });
  return { heapArray, ranking };
}

module.exports = { MaxHeap, computePriority, getNextTopic, updateTopicStats, explainPriority, buildQueue };
