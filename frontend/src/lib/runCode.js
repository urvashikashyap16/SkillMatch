// Runs the student's JavaScript against test cases inside a Web Worker.
// The worker has no access to the page, and is stopped if it runs too long
// (for example an infinite loop), so a bad solution can't freeze the app.

const WORKER_SOURCE = `
self.onmessage = (e) => {
  const { code, fnName, tests } = e.data;
  const logs = [];
  console.log = (...a) => logs.push(a.map((x) => { try { return typeof x === "string" ? x : JSON.stringify(x); } catch { return String(x); } }).join(" "));
  let fn;
  try {
    fn = new Function(code + "\\n;return typeof " + fnName + " === 'function' ? " + fnName + " : undefined;")();
  } catch (err) {
    self.postMessage({ fatal: "Your code has an error: " + err.message });
    return;
  }
  if (!fn) {
    self.postMessage({ fatal: "Couldn't find a function called " + fnName + ". Keep the function name from the starting code." });
    return;
  }
  const show = (v) => (v === undefined ? "undefined" : JSON.stringify(v));
  const results = tests.map((t) => {
    try {
      const got = fn(...JSON.parse(JSON.stringify(t.args)));
      return { pass: show(got) === show(t.expected), got: show(got) };
    } catch (err) {
      return { pass: false, got: "Error: " + err.message };
    }
  });
  self.postMessage({ results, logs: logs.slice(0, 20) });
};
`;

export function runTests(code, fnName, tests, timeoutMs = 2500) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(new Blob([WORKER_SOURCE], { type: "text/javascript" }));
    const worker = new Worker(url);
    const done = (value) => {
      clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve(value);
    };
    const timer = setTimeout(
      () => done({ fatal: "Your code ran for more than 2.5 seconds and was stopped. Check for an infinite loop." }),
      timeoutMs
    );
    worker.onmessage = (e) => done(e.data);
    worker.onerror = (e) => done({ fatal: "Your code has an error: " + e.message });
    worker.postMessage({ code, fnName, tests });
  });
}
