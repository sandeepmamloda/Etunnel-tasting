// The sound of the opening: a wind over snow that comes and goes with the wind in the picture. All of it is made here, there are no sound files.

const LOUD = 0.3

export function createSound() {
  const ctx = new (window.AudioContext || window.webkitAudioContext)()
  const rate = ctx.sampleRate
  const out = ctx.createGain()
  out.gain.value = 0
  const soft = ctx.createBiquadFilter() // nothing sharp
  Object.assign(soft, { type: 'lowpass' })
  soft.frequency.value = 5200
  out.connect(soft).connect(ctx.destination)

  // A wide valley
  const space = ctx.createConvolver()
  const tail = ctx.createBuffer(2, rate * 4, rate)
  for (const c of [0, 1]) {
    const d = tail.getChannelData(c)
    let v = 0
    for (let i = 0; i < d.length; i++) d[i] = (v += (Math.random() * 2 - 1 - v) * 0.35) * (1 - i / d.length) ** 3.5
  }
  space.buffer = tail
  const wet = ctx.createGain()
  wet.gain.value = 0.5
  space.connect(wet).connect(out)

  // Pink noise, its end faded into its beginning
  const noise = ctx.createBuffer(2, rate * 13, rate)
  for (const c of [0, 1]) {
    const d = noise.getChannelData(c)
    const over = rate * 2, long = new Float32Array(d.length + over)
    let a = 0, b = 0, e = 0
    for (let i = 0; i < long.length; i++) {
      const w = Math.random() * 2 - 1
      a = 0.99765 * a + w * 0.099046
      b = 0.963 * b + w * 0.2965164
      e = 0.57 * e + w * 1.0526913
      long[i] = (a + b + e + w * 0.1848) * 0.16
    }
    for (let i = 0; i < d.length; i++) d[i] = i < over ? long[i] * Math.sin((i / over) * Math.PI / 2) + long[d.length + i] * Math.cos((i / over) * Math.PI / 2) : long[i]
  }
  const layer = (type, frequency, q, pan, far = 0) => {
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner()
    src.buffer = noise
    src.loop = true
    src.playbackRate.value = 0.86 + Math.random() * 0.28
    f.type = type
    f.frequency.value = frequency
    f.Q.value = q
    g.gain.value = 0
    p.pan.value = pan
    src.connect(f).connect(g).connect(p).connect(out)
    if (far) p.connect(space)
    src.start(0, Math.random() * 12)
    return { f: f.frequency, g: g.gain, p: p.pan }
  }
  const deep = layer('lowpass', 170, 0.5, 0)
  const left = layer('bandpass', 380, 0.55, -0.6)
  const right = layer('bandpass', 460, 0.55, 0.6)
  const howl = [layer('bandpass', 430, 11, -0.35, 1), layer('bandpass', 610, 13, 0.4, 1)] // round the edges of the ice
  const snow = layer('highpass', 2600, 0.4, 0.2) // grains over the ground

  const tone = (frequency, gain, delay) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + delay
    o.frequency.value = frequency
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(gain, t + 0.03)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2)
    o.connect(g).connect(space)
    o.start(t)
    o.stop(t + 2.3)
  }
  let on = false, near = true, timer, last = 0, slow = 0.5
  const live = () => on && near && !document.hidden
  const level = () => {
    const yes = live()
    if (yes) ctx.resume()
    out.gain.cancelScheduledValues(ctx.currentTime)
    out.gain.setTargetAtTime(yes ? LOUD : 0, ctx.currentTime, yes ? 1.2 : 0.3)
    clearTimeout(timer)
    if (!yes) timer = setTimeout(() => ctx.suspend(), 2000)
  }
  document.addEventListener('visibilitychange', level)
  return {
    set: (v) => { on = v; level() },
    near: (v) => { if (v !== near) { near = v; level() } },
    /** The strength of the wind in the picture, 0 to 1 */
    wind: (v) => {
      const t = ctx.currentTime
      if (!live() || t - last < 0.1) return
      last = t
      slow += (v - slow) * 0.08
      const to = (p, x, s = 0.35) => p.setTargetAtTime(x, t, s)
      to(deep.g, 0.5 + 0.35 * slow)
      to(left.g, 0.12 + 0.75 * v * v)
      to(right.g, 0.12 + 0.75 * slow * v)
      to(left.f, 300 + 330 * v)
      to(right.f, 350 + 380 * slow)
      to(left.p, -0.75 + 0.5 * slow, 1)
      to(howl[0].g, 0.9 * Math.max(0, v - 0.35) ** 1.5)
      to(howl[1].g, 0.7 * Math.max(0, slow - 0.45) ** 1.5)
      to(howl[0].f, 340 + 260 * v, 0.6)
      to(howl[1].f, 480 + 300 * slow, 0.9)
      to(snow.g, 0.012 + 0.075 * v * v)
    },
    /** A quiet glassy tone for product number i */
    chime: (i) => { if (live()) [0, 7].forEach((k, n) => tone(523.25 * 2 ** ((k + [0, 2, 4, 7][i % 4]) / 12), 0.05, n * 0.14)) },
    end: () => { clearTimeout(timer); document.removeEventListener('visibilitychange', level); ctx.close() },
  }
}
