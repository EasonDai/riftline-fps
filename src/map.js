// World units are metres. Boxes use the centre of the footprint and the bottom elevation.
export const solids = []
function add(kind, x, z, w, h, d, tint, y = 0) {
  solids.push({kind, x, z, w, h, d, tint, y,
    x0: x-w/2, x1: x+w/2, z0: z-d/2, z1: z+d/2, top: y+h})
}

export const zones = [[0,0], [-14,-12], [14,13], [16, -15], [-15, 15]]
export const spawns = [
  [[-19,25], [-10,27], [1,26], [10,26], [19,24], [-20,13], [20,10]],
  [[18,-25], [8,-27], [-1,-26], [-12,-26], [-20,-24], [20,-11], [-20,-13]]
]
export const supplies = [[-20, 1], [20, -2], [-5, 18], [5, -18]]
export const colors = {red:0xc45329, blue:0x326377, olive:0x727357, sand:0xb69464}

for (const side of [-1,1]) {
  add('wall', 0, 31*side, 50, 6.5, 2)
  add('wall', 25*side, 0, 2, 5.6, 60)
  add('plant', -20*side, 20*side, 8, 8, 5)
  add('plant', 20*side, 18*side, 8, 6.6, 6)
  add('plant', -8*side, 9*side, 9, 5.4, 7)
  add('tower', 10*side, 4*side, 7, 12, 7)
  add('container', 9*side, 21*side, 8, 2.65, 3, side>0 ? colors.blue : colors.red)
  add('container', -7*side, 22*side, 7, 2.65, 3, side>0 ? colors.red : colors.blue)
  add('container', 17*side, 5*side, 3, 2.65, 7, colors.olive)
  add('container', -18*side, 8*side, 3, 2.65, 6, colors.blue)
  add('barrier', 5*side, 14.5*side, 5, 1.12, .85)
  add('barrier', -14.4*side, 1.5*side, 4, 1.12, .85)
  add('crate', -12.6*side, 18*side, 2.1, 2, 2)
  add('crate', 12*side, 9*side, 2, 1.95, 2)
  add('crate', 10*side, 9*side, 1.9, .94, 1.95)
  add('crate', -4.6*side, 4.5*side, 2, 1.95, 2)
  add('crate', 20*side, 8*side, 1.9, 1, 2)
  add('crate', 13*side, 21*side, 1.8, 1, 1.8)
  add('barrier', 2.35*side, 1.65*side, .85, 1.12, 4.2)
  add('barrier', -2*side, 23.7*side, .85, 1.12, 3)
}
export function blocked(x,z,r=.37,feet=0) {
  return solids.some(b => b.top>feet+.015 && x>b.x0-r && x<b.x1+r && z>b.z0-r && z<b.z1+r)
}
