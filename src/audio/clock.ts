/** Calls `tick` at exact intervals without the drift of setInterval. Returns a stop function. */
export function startClock(ms: number, tick: () => void): () => void {
  let next = performance.now()
  let timer = 0
  const run = () => {
    tick()
    next += ms
    timer = window.setTimeout(run, Math.max(0, next - performance.now()))
  }
  timer = window.setTimeout(run, 0)
  return () => window.clearTimeout(timer)
}
