// Browser copy of the Adaptive Practice Queue, used only for the live demo on the
// landing page (it works without logging in). The real one is backend/algorithms/practiceQueue.js
// and uses the same weights.
const W_ACCURACY = 70;
const W_RECENCY = 5;

class MaxHeap {
  constructor() {
    this.items = [];
  }
  size() {
    return this.items.length;
  }
  push(item) {
    this.items.push(item);
    let i = this.items.length - 1;
    while (i > 0) {
      const p = Math.floor((i - 1) / 2);
      if (this.items[p].priority >= this.items[i].priority) break;
      [this.items[p], this.items[i]] = [this.items[i], this.items[p]];
      i = p;
    }
  }
  pop() {
    if (!this.items.length) return null;
    const top = this.items[0];
    const last = this.items.pop();
    if (this.items.length) {
      this.items[0] = last;
      let i = 0;
      const n = this.items.length;
      for (;;) {
        let big = i;
        const l = 2 * i + 1;
        const r = 2 * i + 2;
        if (l < n && this.items[l].priority > this.items[big].priority) big = l;
        if (r < n && this.items[r].priority > this.items[big].priority) big = r;
        if (big === i) break;
        [this.items[i], this.items[big]] = [this.items[big], this.items[i]];
        i = big;
      }
    }
    return top;
  }
}

export function explain({ topic, attempted, correct, daysSince }) {
  const accuracy = attempted === 0 ? 0 : correct / attempted;
  const weakness = (1 - accuracy) * W_ACCURACY;
  const staleness = Math.min(daysSince === null ? 999 : daysSince, 30) * W_RECENCY;
  return {
    topic,
    attempted,
    correct,
    accuracy,
    daysSince,
    weakness: Math.round(weakness * 10) / 10,
    staleness: Math.round(staleness * 10) / 10,
    priority: Math.round((weakness + staleness) * 10) / 10,
  };
}

export function buildQueue(list) {
  const heap = new MaxHeap();
  list.forEach((s) => heap.push(explain(s)));
  const heapArray = heap.items.map((x) => ({ ...x }));
  const ranking = [];
  while (heap.size()) ranking.push({ ...heap.pop(), rank: ranking.length + 1 });
  return { heapArray, ranking };
}
