// Procedural relief and mechanisms: YHMX / Field Terminal, MIT (public/licenses/YHMX-MIT.txt).
import * as T from 'three'
import { contourSite } from '../vendor/yhmx/architecture/strata.js'
import { chassis, platforms } from '../vendor/yhmx/architecture/plinth.js'
import { observatory } from '../vendor/yhmx/architecture/station.js'
import { coast } from '../vendor/yhmx/architecture/coast.js'
import { array } from '../vendor/yhmx/architecture/array.js'

export const fields = [
  { name: '雪线观测站', code: 'OBSERVATORY', build: observatory, scale: .398, y: -.54, yaw: -.21 },
  { name: '海岸环线', code: 'COASTLINE', build: coast, scale: .212, y: -.66, yaw: -.08 },
  { name: '赤沙阵列', code: 'ARRAY', build: array, scale: .38, y: -.44, yaw: .34 }
]

export function buildField(parent, index) {
  const { build, scale, y, yaw } = fields[index]
  const { x, z, w, d } = platforms[index]
  const { layers, height } = contourSite(index)
  const parts = build(height, true)
  const top = layers.at(-1)
  top.add(parts.group)
  layers.unshift(chassis(index))
  const mount = new T.Group()
  mount.scale.setScalar(scale)
  mount.position.set(-x * scale, y, -z * scale)
  mount.add(...layers)
  const table = new T.Group()
  table.rotation.y = yaw
  table.add(mount)
  parent.add(table)
  return {
    anchors: [1, 2, 0].map(i => [top, new T.Vector3(...parts.anchors[i])])
      .concat([[layers[0], new T.Vector3(x + w * .27, -2.8, z + d / 2)]]),
    animate(time, spread) {
      // Keep the visible separation constant across the three different model scales.
      layers.forEach((layer, i) => {
        layer.position.set((i - 4) * .12, (i - 2) * .58, (4 - i) * .08).multiplyScalar(spread / scale)
      })
      parts.update(time, 1)
    }
  }
}
