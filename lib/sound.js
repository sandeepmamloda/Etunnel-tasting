// The sound of the opening: wind over ice, water, now and then a crack or a drop. All of it is made here, there are no sound files.

export function createSound() {
  const ctx = new (window.AudioContext || window.webkitAudioContext)()
  const rate = ctx.sampleRate
  const out = ctx.createGain()
  out.gain.value = 0
  const limit = ctx.createDynamicsCompressor()
  out.connect(limit).connect(ctx.destination)

  // A wide cold space
  const space = ctx.createConvolver()
  const tail = ctx.createBuffer(2, rate * 3.2, rate)
  for (const c of [0, 1]) {
    const d = tail.getChannelData(c)
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3.2
  }
  space.buffer = tail
  const wet = ctx.createGain()
  wet.gain.value = 0.35
  space.connect(wet).connect(out)

  // Brown noise, its end faded into its beginning
  const noise = ctx.createBuffer(2, rate * 9, rate)
  for (const c of [0, 1]) {
    const d = noise.getChannelData(c)
    const more = rate, long = new Float32Array(d.length + more)
    let v = 0
    for (let i = 0; i < long.length; i++) long[i] = (v = (v + 0.03 * (Math.random() * 2 - 1)) / 1.012) * 6
    for (let i = 0; i < d.length; i++) d[i] = i < more ? long[i] * Math.sqrt(i / more) + long[d.length + i] * Math.sqrt(1 - i / more) : long[i]
  }
  const sway = (param, depth, speed) => {
    const o = ctx.createOscillator(), g = ctx.createGain()
    o.frequency.value = speed
    g.gain.value = depth
    o.connect(g).connect(param)
    o.start()
  }
  const bed = (type, frequency, q, gain, speed) => {
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
    src.buffer = noise
    src.loop = true
    src.playbackRate.value = speed
    Object.assign(f, { type })
    f.frequency.value = frequency
    f.Q.value = q
    g.gain.value = gain
    src.connect(f).connect(g).connect(out)
    src.start(0, Math.random() * 8)
    return { f, g }
  }
  const wind = bed('bandpass', 420, 0.9, 0.5, 1)
  sway(wind.f.frequency, 170, 0.071)
  sway(wind.g.gain, 0.2, 0.113)
  const whistle = bed('bandpass', 1150, 7, 0.22, 1.3)
  sway(whistle.f.frequency, 260, 0.053)
  sway(whistle.g.gain, 0.14, 0.087)
  const lap = bed('lowpass', 260, 0.6, 0.45, 0.7)
  sway(lap.g.gain, 0.25, 0.19)

  const ping = (from, to, long, gain, delay = 0) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + delay
    o.frequency.setValueAtTime(from, t)
    o.frequency.exponentialRampToValueAtTime(to, t + long * 0.4)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(gain, t + 0.006)
    g.gain.exponentialRampToValueAtTime(0.0001, t + long)
    o.connect(g)
    g.connect(out)
    g.connect(space)
    o.start(t)
    o.stop(t + long + 0.05)
  }
  const crack = () => {
    for (let i = 0, n = 2 + Math.random() * 4; i < n; i++) {
      const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + i * 0.05 * Math.random() * 3
      src.buffer = noise
      src.playbackRate.value = 4
      f.type = 'bandpass'
      f.frequency.value = 1400 + Math.random() * 2600
      f.Q.value = 3
      g.gain.setValueAtTime(0.9, t)
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.05 + Math.random() * 0.05)
      src.connect(f).connect(g).connect(space)
      src.start(t, Math.random() * 6, 0.12)
    }
  }
  let on = false, near = true, timer
  const live = () => on && near && !document.hidden
  const later = () => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      if (!live()) return
      if (Math.random() < 0.3) crack()
      else ping(700 + Math.random() * 700, 1300 + Math.random() * 900, 0.16, 0.05)
      later()
    }, 1800 + Math.random() * 4200)
  }
  const level = () => {
    const yes = live()
    if (yes) ctx.resume()
    out.gain.cancelScheduledValues(ctx.currentTime)
    out.gain.setTargetAtTime(yes ? 0.55 : 0, ctx.currentTime, yes ? 0.7 : 0.22)
    clearTimeout(timer)
    if (yes) later()
    else timer = setTimeout(() => ctx.suspend(), 1500)
  }
  document.addEventListener('visibilitychange', level)
  return {
    set: (v) => { on = v; level() },
    near: (v) => { if (v !== near) { near = v; level() } },
    /** Wind of the way: 0 to 1 */
    speed: (v) => wind.f.frequency.setTargetAtTime(420 + v * 420, ctx.currentTime, 0.3),
    chime: (i) => { if (live()) [0, 7, 12].forEach((k, n) => ping(660 * 2 ** ((k + [0, 2, 4, 7][i % 4]) / 12), 660 * 2 ** ((k + [0, 2, 4, 7][i % 4]) / 12), 1.5, 0.045, n * 0.09)) },
    end: () => { clearTimeout(timer); document.removeEventListener('visibilitychange', level); ctx.close() },
  }
}
