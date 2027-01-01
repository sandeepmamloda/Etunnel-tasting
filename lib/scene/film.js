import { ease } from './path'

// The film of the construction, in seconds. tools/building/film.py plays the same one in Blender.

const clamp = (x) => Math.min(1, Math.max(0, x))
const between = (t, a, b) => clamp((t - a) / (b - a))
const smooth = (x) => x * x * (3 - 2 * x)

export const REVEALED = 8.5 // the building is finished
export const COME = [9, 13.4] // after a short hold the camera goes to the entrance and in
export const LONG = COME[1]
/** What has to be there before the film goes on past this second */
export const GATES = { rooms: 1.25, stone: 4.5, green: 5.9, goods: 5.9, ready: 8.95 }
export const STAGES = [[0, 'Structure'], [2.05, 'Roof, walls and glass'], [4.55, 'Materials'], [5.7, 'Interior and products'], [6.4, 'Landscape'], [7.05, 'Lights'], [8.6, 'Welcome']]

/** What the building looks like at a moment of the film */
export function moment(t) {
  return {
    time: t,
    empty: 1 - smooth(between(t, 0.3, 1.7)),
    finish: between(t, 4.55, 6.7),
    built: smooth(between(t, 2.2, 4.3)),
    grown: smooth(between(t, 5.9, 6.5)),
    dusk: smooth(between(t, 6.3, 8.3)),
    warm: smooth(between(t, 7, 8.4)),
    cool: smooth(between(t, 7.5, 8.5)),
    door: 0.93 * ease(t, COME[0] + 1.5, COME[0] + 2.9),
  }
}
/** The finished building, for everything after the film */
export const FINISHED = { ...moment(99), door: 0 }
