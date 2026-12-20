// A fetch that quietly tries again when the network blinks ("Failed to fetch").
// Only for requests that are safe to repeat (reading, updating, deleting) --
// never for new inserts or sending, which could otherwise happen twice.
const SAFE = new Set(["GET", "HEAD", "PUT", "PATCH", "DELETE"]);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export function makeSteadyFetch(baseFetch, { tries = 3, pause = 700 } = {}) {
  return async function steadyFetch(input, init) {
    const method = String((init && init.method) || (input && input.method) || "GET").toUpperCase();
    const canRepeat = SAFE.has(method);
    let attempt = 0;
    for (;;) {
      try { return await baseFetch(input, init); }
      catch (e) {
        attempt += 1;
        const aborted = !!(init && init.signal && init.signal.aborted);
        if (!canRepeat || aborted || attempt >= tries || !(e instanceof TypeError)) throw e;
        await wait(pause * attempt);
      }
    }
  };
}
