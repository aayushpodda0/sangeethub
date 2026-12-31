// Media time advances only while audio renders. Discard discontinuities on seeks.
export function listeningClock() {
  let anchor: number | null = null;
  let seconds = 0;
  function sample(time: number) {
    if (anchor !== null) {
      seconds += Math.max(0, time - anchor);
      anchor = time;
    }
    return Math.round(seconds * 1000);
  }
  return {
    start(time: number) {
      anchor = time;
    },
    sample,
    stop(time: number) {
      const elapsed = sample(time);
      anchor = null;
      return elapsed;
    },
    seeking() {
      anchor = null;
    },
  };
}
