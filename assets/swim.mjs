import { sprite } from './atlas.mjs'

// The goose faces left in source space. Broken arcs trail the tail as it paddles.
const foam = 'd3fff0'
const glint = '83e3d5'
const trough = '258da3'
for (const moving of [false, true]) {
  const count = moving ? 8 : 4
  for (let phase = 0; phase < count; phase++) {
    sprite((moving ? 'stroke' : 'ripple') + phase, 28, 8, (rect) => {
      const pulse = phase % 4
      rect(7, 3, 14, 1, trough)
      rect(5, 2, 3, 1, glint)
      rect(20, 2, 3, 1, glint)
      rect(7 + pulse, 3, 4, 1, foam)
      rect(16 - pulse, 3, 3, 1, glint)
      rect(9, 4, 10, 1, '309eae')
      rect(6 - pulse, 4, 3, 1, pulse === 3 ? glint : foam)
      rect(19 + pulse, 4, 3, 1, glint)
      rect(12 + pulse, 5, 4, 1, glint)
      if (!moving) return
      rect(5, 1, 2, 1, foam)
      rect(3, 3, 2, 1, foam)
      for (const t of [phase, (phase + 4) % 8]) {
        const color = t < 4 ? foam : glint
        rect(19 + t, 2 - Math.floor(t / 3), 2, 1, color)
        rect(17 + t, 5 + Math.floor(t / 3), 3, 1, color)
      }
      rect(9 + phase, 6, 2, 1, glint)
    })
  }
}
