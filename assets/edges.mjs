import { sprite } from './atlas.mjs'

// Distances from the neighboring material, in source pixels.
// The same end depths join both mirrored halves of an edge.
const edges = {
  bank: ['98cf68', '75aa51', '91633d', 'f3cc80', 'b5edcb', '309daa'],
  drop: ['318bb0', '3386ac', '2f7eac', '2e74a5', '296ca1'],
  quay: ['515268', '383e54', '236f89', '319ba9'],
  footing: ['575a61', '709c51', '89be58'],
  grove: ['214d50', '285957', '326958', '264e4e', '1c4048'],
}
const profile = {
  bank: [0,0,0,1,1,0,0,0],
  drop: [0,0,1,1,0,-1,0,0],
  quay: [0,0,0,0,0,0,0,0],
  footing: [0,0,-1,0,1,0,0,0],
  grove: [0,0,1,2,2,1,0,0],
}

const alternate = {
  bank: [0,0,0,0,-1,-1,-1,0],
  drop: [0,-1,-1,0,0,0,0,0],
  grove: [0,1,1,0,0,0,1,0],
}

for (const [name, colors] of Object.entries(edges)) {
  // Top edge, left edge, both, or just the diagonal neighbor.
  for (const shape of ['top', 'left', 'inside', 'outside']) {
    const straight = shape === 'top' || shape === 'left'
    const options = straight && alternate[name] ? [profile[name], alternate[name]] : [profile[name]]
    sprite(name + shape, options.length * 8, 8, (rect) => {
      options.forEach((depths, index) => {
        paintEdge(name, colors, shape, depths, (x, y, color) => rect(index * 8 + x, y, 1, 1, color))
      })
    })
  }
}

function paintEdge(name, colors, shape, depths, pixel) {
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const top = y - depths[x]
      const left = x - depths[y]
      let distance = Math.min(top, left)
      if (shape === 'top') distance = top
      if (shape === 'left') distance = left
      if (shape === 'outside') distance = Math.floor(Math.hypot(x, y))
      if (shape === 'inside' && Math.abs(x-y) < 2) distance--
      const color = colors[Math.max(0, distance)]
      if (color) pixel(x, y, color)
    }
  }
  if (shape === 'inside' || shape === 'outside') return
  function dot(i, depth, color) {
    const d = depth + depths[i]
    if (shape === 'top') pixel(i, d, color)
    else pixel(d, i, color)
  }
  if (depths === alternate[name]) return
  if (name === 'bank') {
    dot(1, 1, '608f47')
    dot(3, 1, '98cf68')
    dot(6, 4, 'fff3ce')
  }
  if (name === 'drop') {
    dot(3, 1, '50b1c6')
    dot(4, 1, '50b1c6')
    dot(6, 3, '4287b8')
  }
  if (name === 'grove') {
    dot(2, 2, '488054')
    dot(3, 2, '488054')
    dot(5, 3, '326958')
  }
}
