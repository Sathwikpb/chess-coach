/* storage.js: progress kept in the browser, plus spaced-repetition scheduling. */
const Store = (() => {
  const KEY = 'chess-coach-v1';
  const GAPS = [0, 1, 3, 7, 16, 35]; // days until the next review, by box
  const blank = () => ({
    games: [], mistakes: [], tags: {}, openings: {}, puzzles: {}, drills: {}, endgames: {},
    settings: {}, visual: {}, readGuide: false, tab: '',
    shorthand: false, // also show "Nc6" next to the words
    course: {}, // lessons done and where the learner is
  });

  let data;
  try {
    data = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || '{}'));
  } catch (error) {
    data = blank();
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch (error) { /* storage blocked: progress lasts for this visit only */ }
  }

  /** Whole days since 1970 in local time. */
  function today() {
    const now = new Date();
    return Math.floor((now.getTime() - now.getTimezoneOffset() * 60000) / 86400000);
  }

  /** A clean answer moves the item up a box; a miss sends it back to the start. */
  function review(record, clean) {
    record.box = clean ? Math.min(GAPS.length - 1, (record.box || 0) + 1) : 0;
    record.due = today() + GAPS[record.box];
    record.runs = (record.runs || 0) + 1;
    return record;
  }

  const isDue = (record) => !!record && record.due <= today();

  /** Remember the highest score for a drill; true if it is a new best. */
  function best(drill, score) {
    if (score <= (data.drills[drill] || 0)) return false;
    data.drills[drill] = score;
    save();
    return true;
  }

  return {
    get data() { return data; },
    save, today, review, isDue, best,
    reset() { data = blank(); save(); },
  };
})();
