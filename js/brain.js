/* brain.js: runs the coach in a Web Worker so the board stays responsive.
 * The worker is assembled from the functions' own source text, because browsers
 * refuse to load worker files from a double-clicked (file://) page.
 */
const Brain = (() => {
  let worker = null;
  let broken = false;
  let local = null;
  let nextId = 1;
  const pending = new Map(); // id -> job, until it is answered
  const queue = []; // jobs the worker has not been given yet
  let busy = false;

  /** One job at a time. Lessons' "what can they play?" waits for everything else, newest first. */
  function feed() {
    if (busy || !worker || !queue.length) return;
    let at = queue.findIndex((job) => job.type !== 'replies');
    if (at < 0) at = queue.length - 1;
    const { id, type, payload } = queue.splice(at, 1)[0];
    busy = true;
    worker.postMessage({ id, type, payload });
  }

  function runHere(type, payload) {
    if (!local) {
      const engine = createChessEngine();
      local = createChessCoach(engine, createOpeningBook(engine));
    }
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        try { resolve(local[type](payload)); } catch (error) { reject(error); }
      }, 30);
    });
  }

  function start() {
    const source = [createChessEngine, createOpeningBook, createChessCoach].map(String).join('\n') + `
      const engine = createChessEngine();
      const coach = createChessCoach(engine, createOpeningBook(engine));
      self.onmessage = (event) => {
        const { id, type, payload } = event.data;
        try { self.postMessage({ id, result: coach[type](payload) }); }
        catch (error) { self.postMessage({ id, error: String((error && error.message) || error) }); }
      };`;
    worker = new Worker(URL.createObjectURL(new Blob([source], { type: 'text/javascript' })));
    worker.onmessage = (event) => {
      const { id, result, error } = event.data;
      const job = pending.get(id);
      if (!job) return;
      pending.delete(id);
      busy = false;
      feed();
      if (error) job.reject(new Error(error));
      else job.resolve(result);
    };
    worker.onerror = (event) => {
      console.error('Coach worker failed, continuing on the page itself', event.message);
      broken = true;
      worker.terminate();
      worker = null;
      for (const job of pending.values()) runHere(job.type, job.payload).then(job.resolve, job.reject);
      pending.clear();
      queue.length = 0;
    };
  }

  function call(type, payload) {
    if (!worker && !broken) {
      try { start(); } catch (error) { console.error(error); broken = true; worker = null; }
    }
    if (!worker) return runHere(type, payload);
    return new Promise((resolve, reject) => {
      const job = { id: nextId++, resolve, reject, type, payload };
      pending.set(job.id, job);
      queue.push(job);
      feed();
    });
  }

  /** The player is back at a job still waiting its turn: let it be the next of its kind. */
  function hurry(type, payload) {
    const wanted = JSON.stringify(payload);
    const at = queue.findIndex((job) => job.type === type && JSON.stringify(job.payload) === wanted);
    if (at >= 0) queue.push(queue.splice(at, 1)[0]);
  }

  return { call, hurry, usingWorker: () => !!worker && !broken };
})();
