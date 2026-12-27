import {Works} from '../daylight/Works'
import {clerestory,foliage,sheetRoof} from './finishes'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {Bake,atlas,floorBake} from '../daylight/Bake'
import {Parts} from '../daylight/Parts'
import { district } from './district.ts'
// Original procedural campus. One component per module; positions come from layout.ts.
import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import {
  AdditiveBlending, PointsMaterial, PlaneGeometry, Float32BufferAttribute, BoxGeometry, BufferGeometry, CylinderGeometry, DoubleSide, ExtrudeGeometry,
  InstancedMesh, LatheGeometry, MeshBasicMaterial, MeshStandardMaterial, Object3D, Shape, Sprite, SpriteMaterial,
  CanvasTexture, SRGBColorSpace, Color, Vector2, type DirectionalLight, type FogExp2, type Group, type HemisphereLight, type Material, type PointLight,
} from 'three'
import { chimneys, coolingTowers, DOOR, HSM, pipeRuns, RAIL_Z, roads, tanks, warehouses, type Block } from './layout.ts'
import { asphalt, corrugated, puff, random } from './textures.ts'
import { ramp, type Shot } from './timeline.ts'

type V3 = [number, number, number]

/** A box whose texture repeats every `tile` units, so sheeting keeps one scale on any size. */
function tiledBox(w: number, h: number, d: number, tile = 4) {
  const geometry = new BoxGeometry(w, h, d)
  const uv = geometry.attributes.uv
  const faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]
  faces.forEach(([u, v], face) => {
    for (let i = face * 4; i < face * 4 + 4; i++) uv.setXY(i, (uv.getX(i) * u) / tile, (uv.getY(i) * v) / tile)
  })
  return geometry
}

function useMaterials() {
  const materials = useMemo(() => {
    // Transparent from the start, so dissolving later needs no shader rebuild.
    const std = (p: ConstructorParameters<typeof MeshStandardMaterial>[0]) => new MeshStandardMaterial({ transparent: true, ...p })
    const glass = clerestory(), zinc=sheetRoof(), sheet = atlas('cladding'), plate = atlas('plate')
    const roof = std({ map: zinc, bumpMap: zinc, bumpScale: .056, color: '#d7dbde', roughness: .67, metalness: .23, side: DoubleSide })
    roof.name='sheeted-roof'
    return {
      markings: std({ color: "#c2bba2", roughness: .85 }),
      wall: std({ map: sheet, bumpMap: sheet, bumpScale: .022, roughness: .55, metalness: .32 }),
      wallWarm: std({ map: plate, roughness: .7, metalness: .35 }),
      roof,
      glass: std({ map: glass, color: '#99b1c1', emissiveMap: glass, emissive: '#fff5dd', emissiveIntensity: .32, roughness: .3 }),
      ground: floorBake(std({ map: atlas('floor'), color: '#aba89e', roughness: .58, metalness: .2 }), true),
      road: floorBake(std({ map: asphalt(), roughness: .9 }), true),
      shell: std({ map: corrugated('#9b948c', 9), roughness: 0.85, side: DoubleSide }),
      steel: std({ color: '#a8aeb8', roughness: 0.35, metalness: 0.85 }),
      dark: std({ map: plate, color: '#b3bac4', roughness: .49, metalness: 0.6 }),
      rust: std({ map: plate, color: '#ee865a', roughness: .65, metalness: 0.4 }),
      red: std({ color: '#a0362c', roughness: 0.6 }),
      pale: std({ color: '#cfc8bc', roughness: 0.7 }),
      lamp: new MeshBasicMaterial({ color: '#dcd4b9', toneMapped: false, transparent: true }),
      beacon: new MeshBasicMaterial({ color: '#ff4b3a', toneMapped: false, transparent: true }),
      cyan: new MeshBasicMaterial({ color: '#47d7ff', toneMapped: false, fog: false, transparent: true }),
      guide: new MeshBasicMaterial({ color: '#47d7ff', toneMapped: false, fog: false, transparent: true }),
    }
  }, [])
  useEffect(
    () => () =>
      Object.values(materials).forEach((m) => {
        ;(m as MeshStandardMaterial).map?.dispose()
        m.dispose()
      }),
    [materials],
  )
  return materials
}
type Materials = ReturnType<typeof useMaterials>

const unit = new BoxGeometry(1, 1, 1)
const round = new CylinderGeometry(1, 1, 1, 24)

function Box({ p, s, m, r, cast = true }: { p: V3; s: V3; m: Material; r?: V3; cast?: boolean }) {
  return <mesh geometry={unit} material={m} position={p} scale={s} rotation={r} castShadow={cast} receiveShadow />
}

function Instances({ items, geometry = unit, material, cast = false }: {
  items: { p: V3; s: V3; r?: V3 }[]
  geometry?: BufferGeometry
  material: Material
  cast?: boolean
}) {
  const ref = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    const dummy = new Object3D()
    items.forEach(({ p, s, r = [0, 0, 0] }, i) => {
      dummy.position.set(...p)
      dummy.scale.set(...s)
      dummy.rotation.set(...r)
      dummy.updateMatrix()
      ref.current!.setMatrixAt(i, dummy.matrix)
      if (material.name === 'sheeted-roof') {
        // Group skylight monitors with their building. Keep the zinc on
        // newer bays, oxidised blue-grey on the older rolling sheds.
        const wear = Math.sin(p[0]*.83 + p[2]*.36)
        const tint = wear > .54 ? '#b9c4c9' : wear < -.56 ? '#88949e' : wear > 0 ? '#edeae4' : '#c2b8ae'
        ref.current!.setColorAt(i,new Color(tint))
      }
      if (geometry.name==='windbreak') {
        const shade = .55 + .44 * Math.sin(i * 37.7) ** 2
        ref.current!.setColorAt(i,new Color(shade * (i%3 ? .39 : .63),shade*.58,shade*.50))
      }
    })
    ref.current!.instanceMatrix.needsUpdate = true
    ref.current!.computeBoundingSphere()
  }, [items])
  return <instancedMesh ref={ref} args={[geometry, material, items.length]} castShadow={cast} receiveShadow />
}

/** The way into the mill: a steel-framed opening with the glow of the hot line behind it. */
function Doorway() {
  const glow = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 128
    c.height = 128
    const g = c.getContext('2d')!
    g.fillStyle = '#0a0f16'
    g.fillRect(0, 0, 128, 128)
    const light = g.createRadialGradient(64, 108, 4, 64, 108, 86)
    light.addColorStop(0, 'rgba(255,146,54,0.95)')
    light.addColorStop(0.35, 'rgba(176,82,28,0.55)')
    light.addColorStop(1, 'rgba(20,28,38,0)')
    g.fillStyle = light
    g.fillRect(0, 0, 128, 128)
    g.fillStyle = 'rgba(160,196,230,0.22)'
    for (let i = 0; i < 5; i++) g.fillRect(12 + i * 24, 14, 12, 26)
    const map = new CanvasTexture(c)
    map.colorSpace = SRGBColorSpace
    return map
  }, [])
  useEffect(() => () => glow.dispose(), [glow])
  const { x, z, width: w, height: h } = DOOR
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, h / 2, 0.02]}>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial map={glow} toneMapped={false} />
      </mesh>
      {[[-w / 2 - 0.25, h / 2, 0.5, h], [w / 2 + 0.25, h / 2, 0.5, h], [0, h + 0.3, w + 1, 0.6]].map(([px, py, sx, sy]) => (
        <mesh key={`${px}${py}`} position={[px, py, 0.15]} castShadow>
          <boxGeometry args={[sx, sy, 0.35]} />
          <meshStandardMaterial color="#b8901f" roughness={0.55} metalness={0.4} />
        </mesh>
      ))}
    </group>
  )
}

/** Gabled roof as one extruded triangle running along x. */
function gable(length: number, width: number, rise: number) {
  const shape = new Shape()
  shape.moveTo(-width / 2, 0)
  shape.lineTo(0, rise)
  shape.lineTo(width / 2, 0)
  shape.closePath()
  const geometry = new ExtrudeGeometry(shape, { depth: length, bevelEnabled: false })
  geometry.rotateY(Math.PI / 2)
  geometry.translate(-length / 2, 0, 0)
  const uv = geometry.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 4, uv.getY(i) / 4)
  return geometry
}

/** The hot strip mill hall: clad walls, stepped bays, sawtooth roof with lit glazing. */
function MillHall({ m, shot }: { m: Materials; shot?: RefObject<Shot> }) {
  const { x, z, w, d, h } = HSM
  const body = useMemo(
    () => ({ long: tiledBox(w, h, 0.4), end: tiledBox(0.4, h, d - 0.8) }),
    [w, h, d],
  )
  const roof = useRef<Group>(null)
  const front = useRef<Group>(null)
  const guides = useRef<Group>(null)
  useFrame(() => {
    const { roof: lift = 0, wall = 0 } = shot?.current ?? {}
    // The roof rises and drifts back; the near walls sink into the ground.
    roof.current!.position.set(0, lift * 22, -lift * lift * 9)
    roof.current!.visible = lift < 0.999
    front.current!.position.y = -wall * (h + 1.2)
    front.current!.visible = wall < 0.999
    guides.current!.visible = lift > 0.001 && lift < 0.999
    guides.current!.children.forEach((line) => {
      line.scale.y = Math.max(0.001, lift * 22)
      line.position.y = h + (lift * 22) / 2
    })
  })
  const bays = 4
  const bayDepth = d / bays
  const roofs = useMemo(() => {
    const slope = new BoxGeometry(w - 1, 0.2, Math.hypot(bayDepth, 2))
    const uv = slope.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (w / 4), uv.getY(i))
    const glazed = new BoxGeometry(w - 2, 1.7, 0.2)
    const panes=glazed.attributes.uv
    for(let i=0;i<panes.count;i++) panes.setX(i,panes.getX(i)*7)
    return { slope, glazed }
  }, [w, bayDepth])
  const ribs = useMemo(
    () => Array.from({ length: 22 }, (_, i) => -w / 2 + 1 + i * ((w - 2) / 21)).flatMap((rx) =>
      [-1, 1].map((side) => ({ p: [x + rx, h / 2, z + side * (d / 2 + 0.12)] as V3, s: [0.32, h, 0.24] as V3 })),
    ),
    [x, z, w, d, h],
  )
  // Open trusses under the roof, seen as it lifts.
  const trusses = useMemo(
    () =>
      Array.from({ length: 11 }, (_, i) => x - w / 2 + 1 + i * ((w - 2) / 10)).flatMap((tx) => [
        { p: [tx, h - 0.1, z] as V3, s: [0.16, 0.16, d - 0.6] as V3 },
        { p: [tx, h - 0.9, z] as V3, s: [0.12, 0.12, d - 1.2] as V3 },
        ...Array.from({ length: 9 }, (_, j) => ({ p: [tx, h - 0.5, z - d / 2 + 1.4 + j * ((d - 2.8) / 8)] as V3, s: [0.09, 1.05, 0.09] as V3, r: [j % 2 ? 0.7 : -0.7, 0, 0] as V3 })),
      ]),
    [x, z, w, d, h],
  )
  const lamps = useMemo(
    () => Array.from({ length: 9 }, (_, i) => ({ p: [x - w / 2 + 4 + i * 7, 4.3, z + d / 2 + 0.35] as V3, s: [0.5, 0.25, 0.25] as V3 })),
    [x, z, w, d],
  )
  const openings = useMemo(
    () =>
      Array.from({ length: 20 }, (_, i) => -w / 2 + 2.4 + i * ((w - 4.8) / 19))
        .filter((ox) => [-20, -2, 17].every((door) => Math.abs(ox - door) > 3.4))
        .map((ox) => ({ p: [x + ox, 2.3, z + d / 2 + 0.05] as V3, s: [1.9, 3.2, 0.12] as V3 })),
    [x, z, w, d],
  )
  const vents = useMemo(
    () => Array.from({ length: 12 }, (_, i) => ({ p: [x - 24 + (i % 6) * 9.6, h + 2.3, z + (i < 6 ? -2.75 : 2.75)] as V3, s: [1.3, 0.8, 1.1] as V3 })),
    [x, z, h],
  )
  return (
    <group name={HSM.id}>
      <mesh geometry={body.long} material={m.wall} position={[x, h / 2, z - d / 2 + 0.2]} castShadow receiveShadow />
      <mesh geometry={body.end} material={m.wall} position={[x + w / 2 - 0.2, h / 2, z]} castShadow receiveShadow />
      {/* cyan guides trace where the roof is going */}
      <group ref={guides} visible={false}>
        {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <mesh key={`${sx}${sz}`} geometry={unit} material={m.guide} position={[x + sx * (w / 2), h, z + sz * (d / 2)]} scale={[0.14, 0.001, 0.14]} />))}
      </group>
      <group ref={roof}>
        <Works name="Eaves" shot={shot} />
        <Parts parts="Extract Monitor" shot={shot} />
      {Array.from({ length: bays }, (_, i) => {
        const bz = z - d / 2 + bayDepth * (i + 0.5)
        const tilt = Math.atan2(1.9, bayDepth)
        return (
          <group key={i}>
            <mesh geometry={roofs.slope} material={m.roof} position={[x, h + 1, bz - 0.1]} rotation={[tilt, 0, 0]} castShadow receiveShadow />
            <mesh geometry={roofs.glazed} material={m.glass} position={[x, h + 0.95, bz + bayDepth / 2 - 0.15]} />
            {[-1, 1].map((end) => (
              <Box key={end} p={[x + end * (w / 2 - 0.4), h + 0.9, bz]} s={[0.8, 1.8, bayDepth - 0.2]} m={m.dark} />
            ))}
          </group>
        )
      })}
        <Instances items={vents} material={m.steel} cast />
        <Instances items={trusses} material={m.dark} />
        {[-1, 1].map((side) => (
          <group key={side}>
            <mesh geometry={unit} material={m.guide} position={[x, h + 0.1, z + side * (d / 2)]} scale={[w, 0.16, 0.16]} />
            <mesh geometry={unit} material={m.guide} position={[x + side * (w / 2), h + 0.1, z]} scale={[0.16, 0.16, d]} />
          </group>
        ))}
      </group>
      <Instances items={ribs.filter((r) => r.p[2] < z)} material={m.dark} />
      <mesh geometry={roofs.glazed} material={m.glass} position={[x, 6.6, z - d / 2 - 0.06]} scale={[1, 0.86, 1]} />
      {/* the near side: front wall, west end wall and annex, which retract together */}
      <Doorway />
      <group ref={front}>
        <Works name="Doors" shot={shot} />
        <Parts parts="Portal" shot={shot} />
        <mesh geometry={body.long} material={m.wall} position={[x, h / 2, z + d / 2 - 0.2]} castShadow receiveShadow />
        <mesh geometry={body.end} material={m.wall} position={[x - w / 2 + 0.2, h / 2, z]} castShadow receiveShadow />
        <Instances items={ribs.filter((r) => r.p[2] > z)} material={m.dark} />
        <Instances items={lamps} material={m.lamp} />
        <Instances items={openings} material={m.glass} />
      <mesh geometry={roofs.glazed} material={m.glass} position={[x,9,z+d/2+.08]} scale={[1,1.75,1]} />
      {/* clerestory band and doors on the long walls */}
        <mesh geometry={roofs.glazed} material={m.glass} position={[x, 6.6, z + d / 2 + 0.06]} scale={[1, 0.86, 1]} />
      {[-20, -2, 17].map((dx) => (
        <group key={dx}>
          <Box p={[x + dx, 1.6, z + d / 2 + 0.3]} s={[4.6, 3.2, 0.2]} m={m.dark} />
          <Box p={[x + dx, 3.35, z + d / 2 + 0.6]} s={[5.4, 0.18, 0.9]} m={m.rust} />
        </group>
      ))}
        {/* furnace end annex */}
      <Box p={[x - w / 2 - 3, 3.2, z - 2]} s={[6, 6.4, 13]} m={m.wallWarm} />
      <Box p={[x - w / 2 - 3, 6.55, z - 2]} s={[6.4, 0.3, 13.4]} m={m.roof} />
      </group>
    </group>
  )
}

function Warehouse({ block, m, seed }: { block: Block; m: Materials; seed: number }) {
  const { x, z, w, d, h } = block
  const alongX = w >= d
  const [length, width] = alongX ? [w, d] : [d, w]
  const body = useMemo(() => tiledBox(w, h, d), [w, h, d])
  const roof = useMemo(() => gable(length + 0.6, width + 0.8, width * 0.17), [length, width])
  const next = random(seed)
  const doors = Array.from({ length: 3 }, (_, i) => -length / 2 + (length / 3) * (i + 0.5))
  return (
    <group name={block.id} position={[x, 0, z]}>
      <mesh geometry={body} material={next() > 0.5 ? m.wall : m.wallWarm} position={[0, h / 2, 0]} castShadow receiveShadow />
      <mesh geometry={roof} material={m.roof} position={[0, h, 0]} rotation={[0, alongX ? 0 : Math.PI / 2, 0]} castShadow receiveShadow />
      {doors.map((offset) => (
        <group key={offset} rotation={[0, alongX ? 0 : Math.PI / 2, 0]}>
          <Box p={[offset, 1.3, width / 2 + 0.1]} s={[2.6, 2.6, 0.15]} m={m.dark} />
          <Box p={[offset, 3.1, width / 2 + 0.25]} s={[0.45, 0.22, 0.22]} m={m.lamp} cast={false} />
        </group>
      ))}
      <group rotation={[0, alongX ? 0 : Math.PI / 2, 0]}>
        <Box p={[0, h - 1, width / 2 + 0.06]} s={[length - 3, 0.7, 0.08]} m={m.glass} cast={false} />
      </group>
    </group>
  )
}

function CoolingTower({ x, z, r, h, m }: { x: number; z: number; r: number; h: number; m: Materials }) {
  const shell = useMemo(() => {
    const profile = Array.from({ length: 17 }, (_, i) => {
      const t = i / 16
      // hyperbolic waist at three quarters of the height
      return new Vector2(r * 0.64 * Math.sqrt(1 + ((t - 0.74) / 0.62) ** 2), t * h)
    })
    const geometry = new LatheGeometry(profile, 40)
    const uv = geometry.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 10, uv.getY(i) * 3)
    return geometry
  }, [r, h])
  return (
    <group position={[x, 0, z]}>
      <mesh geometry={shell} material={m.shell} castShadow receiveShadow />
      <mesh geometry={round} material={m.dark} position={[0, 0.5, 0]} scale={[r * 1.12, 1, r * 1.12]} receiveShadow />
      <mesh position={[0, h, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.dark}>
        <torusGeometry args={[r * 0.7, 0.18, 8, 40]} />
      </mesh>
    </group>
  )
}

function Chimney({ x, z, r, h, m }: { x: number; z: number; r: number; h: number; m: Materials }) {
  const shaft = useMemo(() => new CylinderGeometry(r * 0.72, r, h, 20), [r, h])
  return (
    <group position={[x, 0, z]}>
      <mesh geometry={shaft} material={m.pale} position={[0, h / 2, 0]} castShadow receiveShadow />
      {[0.72, 0.86, 0.985].map((t) => (
        <mesh key={t} geometry={round} material={m.red} position={[0, h * t, 0]} scale={[r * (1.04 - 0.29 * t), 1.1, r * (1.04 - 0.29 * t)]} />
      ))}
      {[0.66, 1].map((t) => (
        <group key={t}>
          <mesh geometry={round} material={m.dark} position={[0, h * t, 0]} scale={[r * 1.2 - 0.3 * t, 0.18, r * 1.2 - 0.3 * t]} />
          <Box p={[r * 1.05 - 0.3 * t, h * t + 0.35, 0]} s={[0.35, 0.35, 0.35]} m={m.beacon} cast={false} />
          <Box p={[-(r * 1.05 - 0.3 * t), h * t + 0.35, 0]} s={[0.35, 0.35, 0.35]} m={m.beacon} cast={false} />
        </group>
      ))}
    </group>
  )
}

/** Drifting vapour: a few soft sprites rising from each source. */
function Vapour({ animate, shot }: { animate: boolean; shot?: RefObject<Shot> }) {
  const map = useMemo(() => puff(), [])
  const plumes = useMemo(
    () => [
      ...coolingTowers.map((t) => ({ x: t.x, y: t.h, z: t.z, size: t.r * 1.5, rise: 17, color: '#d9c4c2', opacity: 0.55 })),
      ...chimneys.map((c) => ({ x: c.x, y: c.h, z: c.z, size: c.r * 2.6, rise: 14, color: '#a894a4', opacity: 0.6 })),
    ].flatMap((source) => Array.from({ length: 6 }, (_, i) => ({ ...source, phase: i / 6 }))),
    [],
  )
  const materials = useMemo(
    () => plumes.map((p) => new SpriteMaterial({ map, color: p.color, transparent: true, depthWrite: false, opacity: 0 })),
    [plumes, map],
  )
  useEffect(
    () => () => {
      materials.forEach((material) => material.dispose())
      map.dispose()
    },
    [materials, map],
  )
  const sprites = useRef<(Sprite | null)[]>([])
  const time = useRef(0)
  useFrame((_, delta) => {
    if (animate) time.current += Math.min(delta, 0.05) / 14
    plumes.forEach((p, i) => {
      const sprite = sprites.current[i]
      if (!sprite) return
      const t = (p.phase + time.current) % 1
      sprite.position.set(p.x + t * t * 11, p.y + 1 + t * p.rise, p.z - t * 3)
      sprite.scale.setScalar(p.size * (0.7 + t * 1.9))
      materials[i].opacity = p.opacity * Math.min(1, t * 6) * (1 - t) * (1 - (shot?.current.studio ?? 0))
    })
  })
  return (
    <>
      {plumes.map((_, i) => (
        <sprite key={i} ref={(s) => void (sprites.current[i] = s)} material={materials[i]} />
      ))}
    </>
  )
}

/** Tanks, pipe racks, roads, railway with wagons and yard stock. */
function Yard({ m }: { m: Materials }) {
  const data = useMemo(() => {
    const posts: { p: V3; s: V3 }[] = []
    const pipes: { p: V3; s: V3; r: V3 }[] = []
    for (const run of pipeRuns) {
      const rot: V3 = run.along === 'x' ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0]
      for (const [offset, radius, lift] of [[-0.6, 0.38, 0], [0.45, 0.26, 0], [0, 0.2, 0.7]])
        pipes.push({
          p: run.along === 'x' ? [run.x, run.y + lift, run.z + offset] : [run.x + offset, run.y + lift, run.z],
          s: [radius, run.length, radius],
          r: rot,
        })
      for (let t = -run.length / 2; t <= run.length / 2; t += 5.5)
        for (const side of [-1.1, 1.1])
          posts.push({
            p: run.along === 'x' ? [run.x + t, run.y / 2, run.z + side] : [run.x + side, run.y / 2, run.z + t],
            s: [0.24, run.y, 0.24],
          })
    }
    const sleepers = Array.from({ length: 117 }, (_, i) => -67 + i * 1.2).flatMap((x) => RAIL_Z.map((z) => ({ p: [x, 0.1, z] as V3, s: [0.35, 0.12, 2.1] as V3 })))
    const next = random(21)
    const wagons = Array.from({ length: 9 }, (_, i) => -34 + i * 6.3).map((x) => ({ x, coil: next() > 0.35 }))
    const coils = [
      ...wagons.filter((w) => w.coil).map((w) => ({ p: [w.x, 2.1, RAIL_Z[0]] as V3, s: [1, 2, 1] as V3, r: [Math.PI / 2, 0, 0] as V3 })),
      ...Array.from({ length: 6 }, (_, i) => ({ p: [38 + i * 2.6, 0.9, 15.4] as V3, s: [0.9, 1.8, 0.9] as V3, r: [Math.PI / 2, 0, 0] as V3 })),
    ]
    const lamps = Array.from({ length: 24 }, (_, i) => -66 + i * 5.8).map((x) => ({ p: [x, 3.6, 16.6] as V3, s: [0.45, 0.2, 0.45] as V3 }))
    return { posts, pipes, sleepers, wagons, coils, lamps }
  }, [])
  return (
    <group>
      {roads.map((road, i) => (
        <Road key={i} {...road} m={m} />
      ))}
      {RAIL_Z.flatMap((z) => [-0.6, 0.6].map((o) => <Box key={z + o} p={[3, 0.26, z + o]} s={[141, 0.14, 0.12]} m={m.steel} cast={false} />))}
      <Instances items={data.sleepers} material={m.dark} />
      {data.wagons.map((w) => (
        <group key={w.x} position={[w.x, 0, RAIL_Z[0]]}>
          <Box p={[0, 0.95, 0]} s={[5.6, 0.5, 2]} m={m.rust} />
          <Box p={[-1.9, 0.5, 0]} s={[0.9, 0.5, 1.6]} m={m.dark} />
          <Box p={[1.9, 0.5, 0]} s={[0.9, 0.5, 1.6]} m={m.dark} />
        </group>
      ))}
      <Instances items={data.coils} geometry={round} material={m.steel} cast />
      {tanks.map((t) => (
        <group key={t.x} position={[t.x, 0, t.z]}>
          <mesh geometry={round} material={m.pale} position={[0, t.h / 2, 0]} scale={[t.r, t.h, t.r]} castShadow receiveShadow />
          <mesh geometry={round} material={m.dark} position={[0, t.h + 0.2, 0]} scale={[t.r * 0.9, 0.4, t.r * 0.9]} castShadow />
          <mesh geometry={round} material={m.rust} position={[0, t.h * 0.6, 0]} scale={[t.r * 1.03, 0.25, t.r * 1.03]} />
        </group>
      ))}
      <Instances items={data.posts} material={m.dark} />
      <Instances items={data.pipes} geometry={round} material={m.steel} cast />
      <Instances items={data.lamps.map((l) => ({ p: [l.p[0], 1.8, l.p[2]] as V3, s: [0.12, 3.6, 0.12] as V3 }))} material={m.dark} />
      <Instances items={data.lamps} material={m.lamp} />
    </group>
  )
}

function Road({ x, z, length, width, along, m }: (typeof roads)[number] & { m: Materials }) {
  const geometry = useMemo(() => {
    const g = new BoxGeometry(length, 0.08, width)
    const uv = g.attributes.uv
    for (let i = 8; i < 12; i++) uv.setX(i, uv.getX(i) * (length / 8))
    return g
  }, [length, width])
  return <mesh geometry={geometry} material={m.road} position={[x, along === 'x' ? 0.05 : 0.06, z]} rotation={[0, along === 'x' ? 0 : Math.PI / 2, 0]} receiveShadow />
}

function Plate({ m }: { m: Materials }) {
  const estate = useMemo(district, [])
  const { posts, lamps } = useMemo(() => {
    const spots = [
      ...Array.from({ length: 22 }, (_, i) => [-64 + i * 6.3, 24] as const),
      ...Array.from({ length: 17 }, (_, i) => [-33 + i * 6, -37.5] as const),
      ...Array.from({ length: 10 }, (_, i) => [-39.5, -44 + i * 6.6] as const),
    ]
    const posts = spots.map(([px, pz]) => ({ p: [px, 1.3, pz] as V3, s: [0.14, 2.6, 0.14] as V3 }))
    const lamps = spots.map(([px, pz]) => ({ p: [px, 2.75, pz] as V3, s: [0.27, 0.18, 0.27] as V3 }))
    return { posts, lamps }
  }, [])
  const annexes = useMemo(annexBlocks, [])
  return (
    <group>
      <Instances items={estate.markings} material={m.markings} />
      <Instances items={estate.steel} material={m.dark} cast />
      <Instances items={estate.siding} material={m.wall} cast />
      <Instances items={estate.roofs} material={m.roof} cast />
      <Instances items={estate.rail} material={m.steel} />
      <Instances items={estate.warm} material={m.lamp} />
      <Instances items={estate.oxide} material={m.rust} cast />
      <Instances items={estate.paving} material={m.road} />
      <Instances items={estate.pipes} geometry={round} material={m.steel} />
      <Instances items={estate.drums} geometry={round} material={m.shell} cast />
      <Instances items={posts} material={m.dark} />
      <Instances items={lamps} material={m.lamp} />
      <Instances items={annexes.bodies} material={m.wall} cast />
      <Instances items={annexes.roofs} material={m.dark} cast />
      <Instances items={annexes.windows} material={m.glass} />
    </group>
  )
}

/** Small lit service buildings that fill the open corners of the plate. */
function annexBlocks() {
  // centre x, centre z, width, depth, height
  const plan = [
    [-57, -40, 9, 7, 4], [-45, -42, 8, 6, 3.2], [-59, -28, 7, 9, 3.6], [-45, -28, 6, 6, 5], [-11, -44, 10, 5, 3],
    [28, -44, 9, 5, 3.4], [66, -44, 8, 7, 4.2], [-60, 11, 8, 10, 3.4], [-47, 14, 8, 6, 4.4], [66, 3, 7, 8, 3.8],
    [66, -33, 6, 6, 3], [63, 14, 8, 5, 3],
  ]
  return {
    bodies: plan.map(([x, z, w, d, h]) => ({ p: [x, h / 2, z] as V3, s: [w, h, d] as V3 })),
    roofs: plan.map(([x, z, w, d, h]) => ({ p: [x, h + 0.18, z] as V3, s: [w + 0.5, 0.36, d + 0.5] as V3 })),
    windows: plan.flatMap(([x, z, w, d, h]) => [
      { p: [x, h * 0.55, z + d / 2 + 0.05] as V3, s: [w - 1.4, 0.8, 0.08] as V3 },
      { p: [x - w / 2 - 0.05, h * 0.55, z] as V3, s: [0.08, 0.8, d - 1.4] as V3 },
    ]),
  }
}

/** Cyan line along the mill's own eaves and gable ends: the one selectable building. */
function Outline({ m }: { m: Materials }) {
  const { x, z, w, d, h } = HSM
  const lines = useMemo(() => {
    const bay = d / 4
    const tilt = Math.atan2(1.9, bay)
    const t = 0.075
    const out: { p: V3; s: V3; r?: V3 }[] = []
    for (const end of [-1, 1]) {
      const ex = x + end * (w / 2 + 0.15)
      for (const side of [-1, 1]) out.push({ p: [ex, h / 2, z + side * (d / 2)], s: [t, h, t] })
      // the sawtooth profile of the roof
      for (let i = 0; i < 4; i++) {
        const from = z - d / 2 + bay * i
        out.push({ p: [ex, h + 1.05, from + bay / 2], s: [t, t, Math.hypot(bay, 1.9)], r: [tilt, 0, 0] })
        out.push({ p: [ex, h + 1, from], s: [t, 2, t] })
      }
    }
    out.push({ p: [x, h + 0.1, z + d / 2], s: [w, t, t] }, { p: [x, h + 2, z - d / 2], s: [w, t, t] })
    return out
  }, [x, z, w, d, h])
  return <Instances items={lines} material={m.cyan} />
}

function YardLights({shot}:{shot?:RefObject<Shot>}) {
  const lights=useMemo(()=>{
    const points:number[]=[], pools:{p:V3;s:V3;r:V3}[]=[]
    function add(x:number,y:number,z:number,size:number){
      points.push(x,y,z)
      pools.push({p:[x,.15,z],s:[size,size,1],r:[-Math.PI/2,0,0]})
    }
    for(let i=0;i<22;i++)add(-64+i*6.3,2.75,24,7)
    for(let i=0;i<17;i++)add(-33+i*6,2.75,-37.5,7)
    for(let x=-88;x<=88;x+=8)for(const z of [44,57])add(x,6.3,z,11)
    for(let x=-175;x<=175;x+=6)for(const z of [-46,-76,-106,70])add(x,6.07,z,8)
    for(const x of [-20,-2,17])add(x,3.19,9.02,7)
    for(let x=-66;x<=68;x+=5.8)add(x,3.6,16.6,6)
    for(let x=-26;x<=30;x+=7)add(x,4.3,8.69,8)
    for(let x=-22;x<26;x+=4)add(x,1.5,9.4,6)
    for(const x of [27,33,46,62])add(x,2,-12,10)
    const map=puff()
    const config={map,transparent:true,blending:AdditiveBlending,depthWrite:false,toneMapped:false} as const
    const glow=new PointsMaterial({...config,color:'#ffc77c',fog:false,size:3.6})
    const pool=new MeshBasicMaterial({...config,color:'#ff9039'})
    const dots=new BufferGeometry().setAttribute('position',new Float32BufferAttribute(points,3))
    return {map,glow,pool,dots,pools,plane:new PlaneGeometry()}
  },[])
  useEffect(()=>()=>{lights.map.dispose();lights.pool.dispose();lights.glow.dispose();lights.plane.dispose();lights.dots.dispose()},[lights])
  useFrame(()=>{
    const level=.19*(1-(shot?.current.studio??0))
    lights.pool.opacity=.54*level
    lights.glow.opacity=.95*level
  })
  return <><points geometry={lights.dots} material={lights.glow} renderOrder={3}/><Instances items={lights.pools} geometry={lights.plane} material={lights.pool}/></>
}

function Valley({shot}:{shot?:RefObject<Shot>}) {
  const {hills,trees,land,leaves,crowns}=useMemo(()=>{
    const hills=new PlaneGeometry(1410,1410,195,195).rotateX(-Math.PI/2)
    const pos=hills.attributes.position, colors:number[]=[], next=random(835), color=new Color()
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),z=pos.getZ(i),d=Math.max(Math.abs(x)-273,-z-243,z-94)
      const rise=ramp(0,103,d)*(64+18*Math.sin(x*.043+z*.013)+11*Math.sin(z*.09)+8*Math.cos(x*.16+z*.08)+7*next())
      // Grassy verge between the south pipe bridge and the tree line.
      const bank=ramp(72,80,z)*(1-ramp(62,74,Math.abs(x)))
      pos.setY(i,d<0?-.6+bank*(1.55+.44*Math.sin(x*.29)) :rise+.14)
      color.setHSL(.26+next()*.08,.17+next()*.17,.048+next()*.064)
      colors.push(color.r,color.g,color.b)
    }
    hills.setAttribute('color',new Float32BufferAttribute(colors,3))
    hills.computeVertexNormals()
    const trees:{p:V3;s:V3}[]=[]
    for(const [start,end,z,width] of [[-240,236,97,11],[-90,90,72.5,3.4],[-232,239,-246,12],[-221,218,-112,1.15],[-84,-55,13,1.3],[51,89,13,1.6],[-234,235,92,6],[-235,236,101,9],[-232,231,-239,3],[-208,229,-173,3],[-225,-75,13,2.8],[83,210,13,2.6],[-235,233,67.8,1.6]]){
      for(let x=start;x<end;x+=.87){
        const r=.56+next()*1.43
        trees.push({p:[x,r*.86,z+(next()-.5)*width],s:[r,r*(1.1+next()*.45),r*.94]})
      }
    }
    const land=new MeshStandardMaterial({vertexColors:true,roughness:1,transparent:true})
    const leaves=new MeshStandardMaterial({map:foliage(),side:DoubleSide,alphaTest:.42,roughness:1,transparent:true})
    const cards=[0,Math.PI/2].map(a=>new PlaneGeometry(2.65,2.72).translate(0,.55,0).rotateY(a))
    cards.push(new PlaneGeometry(2.3,2.1).rotateX(-Math.PI/2).translate(0,.84,0))
    const crowns=mergeGeometries(cards)
    crowns.name='windbreak'
    cards.forEach(p=>p.dispose())
    return {hills,trees,land,leaves,crowns}
  },[])
  useFrame(()=>{land.opacity=leaves.opacity=1-ramp(.35,.85,shot?.current.studio??0)})
  useEffect(()=>()=>{hills.dispose();land.dispose();leaves.map?.dispose();leaves.dispose();crowns.dispose()},[land,leaves,hills,crowns])
  return <><mesh geometry={hills} material={land}/><Instances items={trees} geometry={crowns} material={leaves} cast/></>
}

const HAZE = new Color('#adc5d9')
const DUSK = new Color('#121c2c')
/** Haze, light and surroundings: daylight over the campus, dissolving into the line view's studio. */
function Atmosphere({ m, shot }: { m: Materials; shot?: RefObject<Shot> }) {
  const fog = useRef<FogExp2>(null)
  const sky = useRef<HemisphereLight>(null)
  const sun = useRef<DirectionalLight>(null)
  const cool = useRef<DirectionalLight>(null)
  const lamps = useRef<Group>(null)
  const moved = useRef(-1)
  useFrame(({ gl, scene, camera }) => {
    const { studio = 0, roof = 0, wall = 0 } = shot?.current ?? {}
    const high = 1 - (shot?.current.campus ?? 1)
    scene.background = studio === 0 ? HAZE : null
    m.glass.emissiveIntensity = .69 + high * .025
    fog.current!.color.lerpColors(HAZE, DUSK, Math.min(1, studio * 1.8))
    // Portrait frames stand farther back: thin the haze to match, or the site turns black.
    const haze = Math.min(.0037, .365 / Math.max(1, camera.position.length()))
    fog.current!.density = haze + .0764 * studio * studio
    sky.current!.intensity = (1.52 + .08 * high) * (1 - studio)
    sun.current!.intensity = (5.65 + .32 * high) * (1 - studio)
    cool.current!.intensity = .64 * (1 - studio)
    lamps.current!.children.forEach((light) => ((light as PointLight).intensity = (8 + 2 * high) * (1 - wall)))
    const solid = 1 - ramp(0.55, 1, studio)
    for (const material of Object.values(m)) material.opacity = solid
    m.cyan.opacity = .16 * (1 - high) * (1 - Math.max(roof, studio))
    m.guide.opacity = 1 - ramp(0.8, 1, roof)
    scene.environmentIntensity = .88 + .12 * studio
    gl.toneMappingExposure = 1.23 - 0.23 * studio
    // Shadows are cached; redraw them only while something that casts them moves.
    if (moved.current !== roof + wall) {
      moved.current = roof + wall
      gl.shadowMap.needsUpdate = true
    }
  })
  return (
    <>
      <fogExp2 ref={fog} attach="fog" args={['#0b1322', 0.0018]} />
      <hemisphereLight ref={sky} args={['#e1f1ff', '#aca590', 1.9]} />
      <directionalLight
        ref={sun}
        position={[-73, 88, 32]}
        intensity={2.8}
        color="#ffe1b6"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-146}
        shadow-camera-right={146}
        shadow-camera-top={125}
        shadow-camera-bottom={-125}
        shadow-camera-near={20}
        shadow-camera-far={345}
        shadow-bias={-0.0006}
        shadow-normalBias={0.04}
      />
      <directionalLight ref={cool} position={[60, 40, -30]} intensity={1.3} color="#9fcaff" />
      <group ref={lamps}>
        {[-16, 4, 22].map((x) => (
          <pointLight key={x} position={[x, 3, HSM.d / 2 + 3]} color="#ffab55" intensity={45} distance={17} />
        ))}
      </group>
    </>
  )
}

export default function CampusScene({ animate, shot }: { animate: boolean; shot?: RefObject<Shot> }) {
  const m = useMaterials()
  const world = useRef<Group>(null)
  useFrame(() => {
    // Once fully dissolved, stop drawing the campus at all.
    world.current!.visible = (shot?.current.studio ?? 0) < 0.999
  })
  // The paved site itself, with its own texture scale.
  const pad = useMemo(() => {
    const g = new BoxGeometry(1200, 0.04, 1200)
    const uv = g.attributes.uv
    for (let i = 8; i < 12; i++) uv.setXY(i, uv.getX(i) * 84, uv.getY(i) * 84)
    return g
  }, [])
  return (
    <>
      <Atmosphere m={m} shot={shot} />
      <group ref={world}>
        <Bake site>
          <Valley shot={shot} />
          <Plate m={m} />
          <YardLights shot={shot} />
          <mesh geometry={pad} material={m.ground} position={[3, -0.021, -5]} receiveShadow />
          <MillHall m={m} shot={shot} />
          <Parts parts="Receiver Freight StackAccess Viaduct Annex" shot={shot} />
          {warehouses.map((block, i) => (
            <Warehouse key={block.id} block={block} m={m} seed={i + 30} />
          ))}
          {coolingTowers.map((t) => (
            <CoolingTower key={t.id} {...t} m={m} />
          ))}
          {chimneys.map((c) => (
            <Chimney key={c.id} {...c} m={m} />
          ))}
          <Yard m={m} />
          <Outline m={m} />
          <Vapour animate={animate} shot={shot} />
        </Bake>
      </group>
    </>
  )
}
