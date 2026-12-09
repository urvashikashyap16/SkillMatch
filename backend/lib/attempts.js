// Shared by the Q&A practice and the coding practice, so both feed the same queue.
const Question = require("../models/Question");
const { buildQueue, updateTopicStats } = require("../algorithms/practiceQueue");

// Merge the student's saved stats with every topic that has content,
// so topics they have never touched still show up in the queue.
async function fullStatsFor(user) {
  const Problem = require("../models/Problem");
  const topics = [...new Set([...(await Question.distinct("topic")), ...(await Problem.distinct("topic"))])];
  const byTopic = new Map(user.topicStats.map((t) => [t.topic, t]));
  return topics.map((topic) => {
    const t = byTopic.get(topic);
    return t
      ? { topic, attempted: t.attempted, correct: t.correct, lastPracticedAt: t.lastPracticedAt }
      : { topic, attempted: 0, correct: 0, lastPracticedAt: null };
  });
}

// Save one result and return the queue before and after, so the UI can show the move.
async function recordAttempt(user, topic, wasCorrect) {
  const before = buildQueue(await fullStatsFor(user));

  let stats = user.topicStats.find((t) => t.topic === topic);
  if (!stats) {
    user.topicStats.push({ topic, attempted: 0, correct: 0, lastPracticedAt: null });
    stats = user.topicStats[user.topicStats.length - 1];
  }
  Object.assign(stats, updateTopicStats(stats, !!wasCorrect));
  user.history.push({ topic, correct: !!wasCorrect, at: new Date() });
  if (user.history.length > 300) user.history = user.history.slice(-300);
  await user.save();

  const after = buildQueue(await fullStatsFor(user));
  const rankOf = (q) => q.ranking.find((r) => r.topic === topic)?.rank;
  return { topic, before, after, rankBefore: rankOf(before), rankAfter: rankOf(after) };
}

module.exports = { fullStatsFor, recordAttempt };
