import * as THREE from 'three'

// All dimensions are in the same floor coordinates in both renderers.
const W = 30,
  D = 21,
  pitchLimit = 1.31
const rooms = [
  [-11.25, -7.62, 7.5, 5.76, '#88bcff'],
  [-3.75, -7.62, 7.5, 5.76, '#f394db'],
  [3.75, -7.62, 7.5, 5.76, '#ffac8a'],
  [11.25, -7.62, 7.5, 5.76, '#5bcfda'],
  [-10, 0, 10, 6.25, '#77aaff'],
  [10, 0, 10, 6.25, '#be98ff'],
  [-10, 7.62, 10, 5.76, '#d3db86'],
  [10, 7.62, 10, 5.76, '#87c3ee'],
  [0, 0, 8, 6.25, '#ffb253'],
]
const allocation = [4, 1, 5, 2, 6, 3, 7, 0]
const white = '#eceef1',
  ink = '#243046',
  wood = '#ae7553',
  rail = '#a3b7ca',
  steel = '#4a5c78'
const cap = (n, a, b) => Math.max(a, Math.min(b, n))
function floorMap() {
  const c = document.createElement('canvas'),
    unit = 56
  c.width = W * unit
  c.height = D * unit
  const g = c.getContext('2d')
  g.scale(unit, unit)
  g.translate(W / 2, D / 2)
  function fill(x, z, w, d, col) {
    g.fillStyle = col
    g.fillRect(x - w / 2, z - d / 2, w, d)
  }
  function aura(x, z, size, color) {
    const gradient = g.createRadialGradient(x, z, 0, x, z, size)
    gradient.addColorStop(0, color)
    gradient.addColorStop(1, color.slice(0, 7) + '00')
    fill(x, z, size * 2, size * 2, gradient)
  }
  fill(0, 0, W, D, '#716960')
  for (let i = 0; i < 60; i++) fill(i * 0.5 - 15, 0, 0.015, D, '#534e49')
  for (const z of [-3.91, 3.91]) {
    fill(0, z, 30, 0.04, '#efbc7a')
    for (const x of [-12, -7, 0, 7, 12]) fill(x, z, 0.16, 0.16, '#fff4c7')
  }
  for (const x of [-4.5, 4.5]) fill(x, 0, 0.06, 8, '#d6b887')
  for (const [x, z, w, d, tint] of [...rooms, [0, 7.62, 10, 5.76, '#83a4ac']]) {
    const major = x === 0 && z === 0
    fill(x, z, w - 0.06, d - 0.06, major ? '#513934' : '#4e6276')
    fill(x, z, w - 0.23, d - 0.23, major ? '#725041' : '#8795a6')
    g.save()
    g.beginPath()
    g.rect(x - w / 2 + 0.1, z - d / 2 + 0.1, w - 0.2, d - 0.2)
    g.clip()
    for (let b = -d / 2 + 0.13; b < d / 2; b += 0.4) fill(x, z + b, w, 0.017, '#18263d26')
    for (const s of [-1, 1]) {
      fill(x + s * (w / 2 - 0.19), z, 0.14, d, '#2023364f')
      fill(x, z + s * (d / 2 - 0.2), w, 0.16, '#131d3044')
    }
    aura(x, z - 0.25, w * 0.7, tint + 'ff')
    aura(x + 0.22, z + 0.75, w * 0.39, major ? '#ffb15ebb' : '#fff9e9c9')
    fill(x, z, w - 1.8, d - 1.45, major ? '#5824238a' : tint + '31')
    g.strokeStyle = major ? '#ffda87' : '#ffffff99'
    g.lineWidth = 0.035
    g.strokeRect(x - w / 2 + 0.88, z - d / 2 + 0.7, w - 1.76, d - 1.4)
    if (z !== 7.62 || x !== 0) {
      aura(x, z, 1.75, '#22233899')
      for (const s of [-1, 1]) aura(x + s * (w / 2 - 1.16), z, 1.1, '#1e29386f')
    }
    g.restore()
  }
  return c
}

function architecture() {
  const parts = []
  const box = (x, y, z, w, h, d, color, kind = 'solid') => parts.push({ x, y, z, w, h, d, color, kind })
  function plant(x, z, size = 0.85) {
    box(x, 0.27, z, 0.49, 0.54, 0.49, '#e6d9ca', 'round')
    box(x, 0.54, z, 0.45, 0.05, 0.45, '#574337', 'round')
    for (let n = 0; n < 5; n++)
      box(
        x + Math.cos(n * 2.5) * 0.17,
        0.78 + n * 0.08,
        z + Math.sin(n * 2.5) * 0.17,
        0.34,
        (0.57 + n * 0.05) * size,
        0.36,
        ['#418c70', '#2f7059', '#7ab665'][n % 3],
        'ball',
      )
  }
  function chair(x, z, tint = steel) {
    box(x, 0.18, z, 0.41, 0.2, 0.41, ink, 'round')
    box(x, 0.43, z, 0.69, 0.18, 0.66, ink)
    box(x, 0.72, z - 0.3, 0.7, 0.7, 0.13, tint)
  }
  function desk(x, z, tint, hero = false) {
    const w = hero ? 3.35 : 2.04
    chair(x, z - 0.84)
    for (const side of [-1, 1])
      box(x + side * (w / 2 - 0.16), 0.39, z, 0.16, 0.78, 0.94, hero ? wood : steel)
    box(x, 0.85, z, w, 0.14, 1.1, hero ? wood : white)
    box(x + 0.39, 1.09, z + 0.27, 0.1, 0.35, 0.11, ink)
    box(x + 0.39, 1.43, z + 0.29, 0.97, 0.62, 0.1, ink)
    box(x + 0.39, 1.44, z + 0.35, 0.82, 0.44, 0.035, '#273d57')
    box(x + 0.39, 1.46, z + 0.37, 0.14, 0.13, 0.028, tint, 'light')
    box(x - 0.12, 0.947, z - 0.23, 0.66, 0.055, 0.26, '#5b657c')
    box(x - 0.76, 1.03, z + 0.24, 0.15, 0.21, 0.15, tint, 'round')
  }
  function shelf(x, z, tint) {
    box(x, 0.78, z, 1.9, 1.56, 0.4, ink)
    for (let h = 0; h < 2; h++) {
      box(x, 0.19 + h * 0.62, z + 0.2, 1.82, 0.1, 0.28, wood)
      for (let i = 0; i < 6; i++) {
        const height = 0.34 + 0.06 * ((h + i) % 4)
        box(
          x - 0.75 + 0.22 * i,
          0.245 + h * 0.62 + height / 2,
          z + 0.23,
          0.16,
          height,
          0.23,
          [white, rail, tint, wood, steel][(i + h) % 5],
        )
      }
    }
  }
  function couch(x, z, sign) {
    box(x, 0.34, z, 1, 0.55, 2.9, '#264357')
    box(x + sign * 0.41, 0.72, z, 0.22, 0.67, 2.96, '#376d7f')
    for (const s of [-1, 0, 1]) box(x - sign * 0.05, 0.63, z + s * 0.91, 0.78, 0.17, 0.86, '#54849a')
  }
  // Floating architectural slab, edge lights, exterior glazed walls.
  box(0, -0.33, 0, W + 0.38, 0.6, D + 0.38, '#23374c')
  box(0, -0.51, 0, W + 0.47, 0.065, D + 0.47, '#63caee', 'light')
  box(0, -0.71, 0, W - 0.18, 0.3, D - 0.18, '#14273c')
  for (const s of [-1, 1]) {
    box(15 * s, 0.66, 0, 0.17, 1.32, D, rail)
    box(15 * s, 1.34, 0, 0.21, 0.09, D, white)
    box(8.2 * s, 0.26, 10.5, 13.55, 0.52, 0.16, rail)
    box(8.2 * s, 0.56, 10.5, 13.55, 0.085, 0.23, white)
    for (let j = 0; j < 10; j++) box(15 * s, 0.93, -9.4 + j * 2.1, 0.19, 0.65, 1.84, '#8dcde5', 'light')
    for (const z of [-3.91, 3.91]) box(s * 14.8, 0.37, z, 0.27, 0.74, 1.55, '#8ef5ff', 'light')
  }
  function opening(x, z, w, tint) {
    for (const s of [-1, 1]) {
      const length = (w - 1.5) / 2,
        center = x + s * (0.75 + length / 2)
      box(center, 0.25, z, length, 0.5, 0.13, rail)
      box(center, 0.54, z, length, 0.09, 0.17, white)
      box(x + s * 0.79, 0.4, z, 0.1, 0.8, 0.17, tint, 'light')
    }
  }
  for (let index = 0; index < rooms.length; index++) {
    const [x, z, w, d, tint] = rooms[index],
      hero = index === 8,
      back = z - d / 2
    box(x, 0.96, back, w, 1.93, 0.18, hero ? '#493631' : '#52657c')
    box(x, 1.98, back, w, 0.16, 0.24, hero ? wood : white)
    for (const s of [-1, 1]) {
      box(x + (s * w) / 2, 0.67, z, 0.13, 1.34, d, hero ? wood : rail)
      box(x + (s * w) / 2, 1.38, z, 0.16, 0.11, d, white)
    }
    opening(x, z + d / 2, w, tint)
    if (hero) {
      box(x, 1.18, back + 0.13, 5.2, 1.45, 0.12, '#142636')
      // The monitor's emblem is static, its activity indicators live on the avatars.
      for (let j = 0; j < 3; j++)
        box(0, 1.52 - j * 0.28, back + 0.205, 2.1 - j * 0.62, 0.145, 0.06, '#ffe5a4', 'light')
      for (const s of [-1, 1]) {
        couch(s * 3.1, 0.1, s)
        plant(s * 3.37, 2.52)
        box(s * 1.18, 0.64, 1.62, 0.74, 0.13, 0.72, wood)
        box(s * 1.18, 0.34, 1.62, 0.18, 0.64, 0.18, ink)
      }
    } else {
      for (let j = -1; j < 2; j++) {
        const offset = (j * (w - 0.7)) / 3
        box(x + offset, 1.14, back + 0.12, (w - 0.7) / 3 - 0.12, 1.1, 0.1, '#152c47')
        box(x + offset, 1.16, back + 0.18, (w - 0.7) / 3 - 0.24, 0.92, 0.035, tint, 'light')
        box(x + offset, 1.45, back + 0.21, (w - 0.7) / 3 - 0.24, 0.06, 0.025, '#deffff', 'light')
      }
      shelf(x - w / 2 + 1.16, back + 0.33, tint)
      plant(x + w / 2 - 0.58, back + 0.55)
      plant(x - w / 2 + 0.59, z + d / 2 - 0.55, 0.6)
      for (const side of [-1, 1]) {
        const tx = x + side * (w > 8 ? 3.18 : 2.7)
        desk(tx, z + 0.92, tint)
        if (w > 8) desk(tx, z - 1.26, tint)
      }
      box(x - w / 2 + 0.82, 0.59, z + d / 2, 1.12, 0.07, 0.15, tint, 'light')
    }
    desk(x, z, tint, hero)
  }
  // Central entrance, reception counter and a small round discussion table.
  opening(0, 4.74, 10, '#ffe5a4')
  opening(0, 10.5, 10, '#75d3ff')
  for (const s of [-1, 1]) plant(s * 4.39, 9.92)
  box(2.79, 0.56, 7.54, 2.8, 1.12, 0.88, steel)
  box(2.79, 1.17, 7.54, 3, 0.13, 1.1, white)
  box(2.79, 0.75, 8, 2.59, 0.11, 0.05, '#9ce5ff', 'light')
  box(3, 1.45, 7.62, 0.76, 0.47, 0.12, ink)
  plant(4.31, 5.48)
  box(-2.39, 0.43, 7.5, 1.28, 0.86, 1.28, wood, 'round')
  box(-2.39, 0.89, 7.5, 2.37, 0.13, 2.37, white, 'round')
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3
    chair(-2.39 + Math.cos(a) * 1.51, 7.5 + Math.sin(a) * 1.51, '#49699a')
  }
  return parts
}

// Only a delegate that actually enters running state after mount crosses
// the doorway. Restored sessions and completed delegates stay seated.
function occupants(data, page, seconds, arrivals = new Map()) {
  const children = data.agents.slice(page * 8, page * 8 + 8)
  const cast = children.map((step, i) => ({ step, room: allocation[i] }))
  if (data.prompt || data.active) cast.push({ step: data.prompt, room: 8 })
  return cast.map(({ step, room }) => {
    const main = room === 8,
      [x, z] = rooms[room]
    const status = main ? data.status : step.status
    const awake = status === 'running' && data.online
    const accent = main ? '#ffca7a' : step.color || rooms[room][4]
    const phase = room * 1.61 + seconds * 6.3
    const elapsed = seconds - (arrivals.get(step?.id) ?? -Infinity)
    const walking = awake && !main && elapsed < 1.36
    const actor = {
      main,
      x,
      z: z - 0.91,
      room,
      step,
      status,
      accent,
      phase,
      dy: awake ? Math.sin(phase) * 0.04 : 0.038 * Math.sin(phase * 0.39),
      glance: awake ? 0 : 0.13 * Math.sin(phase * 0.23 + room),
      blink: Math.pow(Math.max(0, Math.cos(phase * 0.31 + room)), 48),
      awake,
      walking,
    }
    if (walking) {
      const t = cap(elapsed / 1.36, 0, 1)
      const aisle = (room % 2 ? 1 : -1) * 1.36
      actor.x += aisle * Math.min(1, t / 0.28, (1 - t) / 0.26)
      actor.z += 3.51 * (1 - cap(t / 0.76, 0, 1))
      actor.phase = elapsed * 18
      actor.dy = 0.08 * Math.abs(Math.sin(actor.phase)) + 0.1
    }
    return actor
  })
}

function robots(cast) {
  const parts = []
  for (const a of cast) {
    const { dy, phase, accent, awake } = a
    const add = (x, y, z, w, h, d, color, kind = 'solid') =>
      parts.push({ x: x + a.x, y, z: z + a.z, w, h, d, color, kind })
    const walking = a.walking
    add(0, 1 + dy, 0, 0.71, 0.74, 0.53, accent, 'ball')
    add(a.glance * 0.52, 1.69 + dy, 0, 1.04, 0.94, 0.9, white, 'ball')
    add(a.glance, 1.78 + dy, 0.235, 0.89, 0.68, 0.59, '#152540', 'ball')
    add(0, 1.68 + dy, 0, 1.11, 0.26, 0.24, steel)
    add(a.glance * 0.52, 2.22 + dy, 0, 0.066, 0.28, 0.066, steel)
    const glow = awake ? 0.22 + 0.048 * Math.sin(phase) : 0.155
    add(a.glance * 0.52, 2.39 + dy, 0, glow, glow, glow, awake ? '#adffff' : accent, 'lightball')
    const led = awake ? '#bdfaff' : a.status === 'error' ? '#ff6768' : '#42556b'
    add(
      rooms[a.room][0] - a.x + 0.39,
      1.29,
      rooms[a.room][1] - a.z + 0.405,
      awake ? 0.7 + 0.16 * Math.cos(phase) : 0.37,
      0.05,
      0.035,
      led,
      'light',
    )
    for (const s of [-1, 1]) {
      add(
        0.185 * s + a.glance,
        1.91 + dy,
        0.5,
        0.09,
        0.19 - 0.16 * a.blink,
        0.075,
        awake ? '#afffff' : accent,
        'lightball',
      )
      add(0.53 * s, 1.68 + dy, 0, 0.17, 0.36, 0.35, accent, 'ball')
      const swing = s * Math.sin(phase)
      add(
        0.18 * s,
        walking ? 0.48 : 0.58,
        walking ? 0.15 * swing : 0.09,
        0.24,
        walking ? 0.68 : 0.36,
        0.23,
        steel,
        'ball',
      )
      add(
        0.18 * s,
        walking ? 0.15 + Math.max(0, s * Math.cos(phase)) * 0.18 : 0.39,
        walking ? 0.26 * swing : 0.25,
        0.32,
        0.25,
        0.44,
        ink,
        'ball',
      )
      add(
        0.39 * s,
        walking ? 0.95 + dy : 1.11 + dy,
        walking ? -0.12 * swing : 0.25,
        0.22,
        walking ? 0.52 : 0.22,
        walking ? 0.22 : 0.52,
        white,
        'ball',
      )
      add(
        0.35 * s,
        walking ? 0.79 + dy : 1.08 + (awake ? s * Math.sin(phase * 2.3) * 0.11 : 0),
        walking ? -0.24 * swing : 0.54,
        0.21,
        0.2,
        0.19,
        ink,
        'ball',
      )
    }
  }
  return parts
}
function threeRenderer(canvas, context, map, parts) {
  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  renderer.setClearColor(0x000000, 0)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  const scene = new THREE.Scene()
  const fill = new THREE.HemisphereLight(0xe4f2ff, 0xc9bcdb, 2.28)
  const sun = new THREE.DirectionalLight(0xffedcf, 2.24)
  sun.position.set(-8, 19, 8)
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 18, bottom: -18, near: 0.5, far: 55 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(1536, 1536)
  sun.shadow.bias = -0.00028
  sun.shadow.normalBias = 0.023
  sun.castShadow = true
  scene.add(sun, fill)
  const texture = new THREE.CanvasTexture(map)
  texture.colorSpace = THREE.SRGBColorSpace
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(W, D),
    new THREE.MeshLambertMaterial({ map: texture }),
  )
  plane.rotation.x = -Math.PI / 2
  plane.receiveShadow = true
  scene.add(plane)
  const meshBox = new THREE.BoxGeometry(),
    sphere = new THREE.SphereGeometry(0.5, 14, 10),
    column = new THREE.CylinderGeometry(0.5, 0.5, 1, 12)
  const lights = new THREE.MeshBasicMaterial(),
    matte = new THREE.MeshLambertMaterial()
  const model = new THREE.Matrix4(),
    paint = new THREE.Color()
  function batches(items, dynamic = false) {
    const groups = new Map()
    for (const p of items) {
      if (!groups.has(p.kind)) groups.set(p.kind, [])
      groups.get(p.kind).push(p)
    }
    const sets = []
    for (const [kind, list] of groups) {
      const material = kind.startsWith('light') ? lights : matte
      const shape = kind.endsWith('ball') ? sphere : kind === 'round' ? column : meshBox
      const mesh = new THREE.InstancedMesh(shape, material, list.length)
      mesh.castShadow = mesh.receiveShadow = material === matte
      scene.add(mesh)
      sets.push({ mesh, kind })
      if (!dynamic) update(mesh, list)
      else {
        mesh.frustumCulled = false
        mesh.count = 0
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      }
    }
    return sets
  }
  function update(mesh, list) {
    mesh.count = list.length
    list.forEach((p, i) => {
      mesh.setMatrixAt(i, model.makeScale(p.w, p.h, p.d).setPosition(p.x, p.y, p.z))
      mesh.setColorAt(i, paint.set(p.color))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }
  const fixed = batches(parts)
  // Allocate the largest possible roster once; per frame only actor transforms change.
  const live = batches(
    robots(rooms.map(([x, z], room) => ({ x, z, room, phase: 0, dy: 0, accent: white }))),
    true,
  )
  return {
    size(w, h, dpr) {
      renderer.setPixelRatio(dpr)
      renderer.setSize(w, h, false)
    },
    draw(camera, mobile) {
      for (const { mesh, kind } of live)
        update(
          mesh,
          mobile.filter((p) => kind === p.kind),
        )
      renderer.render(scene, camera)
    },
    dispose() {
      for (const { mesh } of [...fixed, ...live]) mesh.dispose()
      for (const res of [plane.geometry, plane.material, texture, meshBox, sphere, column, lights, matte])
        res.dispose()
      renderer.dispose()
    },
  }
}

// Orthographic Canvas path for browsers where WebGL2 is not available.
// It projects the same desks, room dividers and live roster, with simpler shading.
function flatRenderer(canvas, map, parts) {
  let w, h
  const ctx = canvas.getContext('2d')
  const point = new THREE.Vector3()
  const palette = new Map()
  function project(x, y, z, camera) {
    point.set(x, y, z).project(camera)
    return [((point.x + 1) * w) / 2, ((1 - point.y) * h) / 2, point.z]
  }
  function polygon(corners, color) {
    ctx.beginPath()
    for (const [x, y] of corners) ctx.lineTo(x, y)
    ctx.fillStyle = color
    ctx.fill()
  }
  function surface(camera) {
    const a = project(-W / 2, 0, -D / 2, camera),
      b = project(W / 2, 0, -D / 2, camera),
      c = project(-W / 2, 0, D / 2, camera)
    ctx.save()
    ctx.transform(
      (b[0] - a[0]) / map.width,
      (b[1] - a[1]) / map.width,
      (c[0] - a[0]) / map.height,
      (c[1] - a[1]) / map.height,
      a[0],
      a[1],
    )
    ctx.drawImage(map, 0, 0)
    ctx.restore()
  }
  function paint(p, camera) {
    const { x, y, z, color } = p
    if (!palette.has(color))
      palette.set(
        color,
        [0.53, 0.76].map((scale) => '#' + new THREE.Color(color).multiplyScalar(scale).getHexString()),
      )
    const [dark, light] = palette.get(color)
    if (p.kind.endsWith('ball')) {
      const [u, v] = project(x, y, z, camera)
      const scale = w / (camera.right - camera.left)
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.ellipse(u, v, p.w * scale * 0.5, Math.max(p.h * 0.5, p.d * 0.4) * scale, 0, 0, Math.PI * 2)
      ctx.fill()
      return
    }
    const corners = [
      [1, 1],
      [-1, 1],
      [-1, -1],
      [1, -1],
    ]
    const top = corners.map(([a, b]) => project(x + (a * p.w) / 2, y + p.h / 2, z + (b * p.d) / 2, camera))
    const base = corners.map(([a, b]) => project(x + (a * p.w) / 2, y - p.h / 2, z + (b * p.d) / 2, camera))
    for (const i of [camera.position.z > z ? 0 : 2, camera.position.x > x ? 3 : 1]) {
      const j = (i + 1) % 4
      polygon([top[i], base[i], base[j], top[j]], p.kind === 'light' ? color : i % 2 ? dark : light)
    }
    polygon(top, color)
  }
  return {
    size(width, height, dpr) {
      w = width
      h = height
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    },
    draw(camera, mobile) {
      ctx.clearRect(0, 0, w, h)
      parts.slice(0, 3).forEach((p) => paint(p, camera))
      surface(camera)
      const scene = parts.slice(3).concat(mobile)
      for (const p of scene) p.depth = project(p.x, p.y, p.z, camera)[2]
      scene.sort((a, b) => b.depth - a.depth)
      for (const p of scene) paint(p, camera)
    },
    dispose() {
      palette.clear()
    },
  }
}

export function createOffice(host, inspect) {
  const root = document.createElement('div')
  root.style.cssText =
    'position:absolute;inset:0;overflow:hidden;isolation:isolate;background:radial-gradient(ellipse at 50% 47%,#142b45,#060d19 76%);font:12px/1.45 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;color:#d7eafa;user-select:none'
  root.innerHTML = `
  <style>
    .hq-grid{position:absolute;inset:0;background-image:radial-gradient(#6397bf48 .7px,transparent 1px);background-size:20px 20px;pointer-events:none}
    .hq-building{position:absolute;inset:0;width:100%;height:100%;display:block;cursor:grab;touch-action:none;filter:drop-shadow(0 12px 13px #0007)}
    .hq-building:active{cursor:grabbing}
    .hq-strip,.hq-pages,.hq-tools,.hq-top{display:flex;align-items:center;gap:5px}
    .hq-top,.hq-strip{position:absolute;left:15px;right:15px;justify-content:space-between;pointer-events:none}
    .hq-top{top:12px;color:#a7bcd0;font-size:11px}
    .hq-top b{font:600 11px var(--mono,monospace);color:#ffc77a;letter-spacing:2px}
    .hq-strip{bottom:12px;color:#8fa9bf;font-size:11px}
    .hq-pages,.hq-tools{background:#091625da;border:1px solid #355067;border-radius:8px;padding:3px;pointer-events:auto}
    .hq-pages button,.hq-tools button{padding:3px 8px;color:#d1e6f9;border-radius:5px;min-height:25px;font-size:12px;background:none}
    .hq-tools button:hover,.hq-pages button:hover{background:#253c57}
    .hq-actor{position:absolute;transform:translate(-50%,-100%);gap:4px;padding:4px 7px;border-radius:5px;background:#030b16ed;border:1px solid color-mix(in srgb,var(--tint) 50%,transparent);box-shadow:0 2px 7px #02091644;color:#f6fbff;font-size:11px;line-height:14px;transition:opacity .2s}
    .hq-actor:after{content:"";position:absolute;top:100%;width:1px;height:9px;background:var(--tint);left:50%}
    .hq-actor b{font:600 10px var(--mono,monospace);color:var(--tint)}
    .hq-actor span{max-width:5.6em;overflow:hidden;text-overflow:ellipsis}
    .hq-actor i{height:6px;width:6px;background:var(--dot);box-shadow:0 0 6px var(--dot);border-radius:50%}
    .hq-actor:hover,.hq-actor[aria-pressed=true]{background:#102335;box-shadow:0 0 10px var(--tint);z-index:4}
    .hq-narrow .hq-actor span,.hq-narrow .hq-hint{display:none}
  </style>
  <div class="hq-grid"></div>
  <canvas class="hq-building" aria-label="三维办公区，按住拖动旋转"></canvas>
  <div class="hq-labels"></div>
  <div class="hq-top"><b>AGENT HQ</b><span></span></div>
  <div class="hq-strip">
    <div class="hq-pages"><button aria-label="上一层">‹</button><span></span><button aria-label="下一层">›</button></div>
    <span class="hq-hint">拖动旋转 · 点选角色查看任务</span>
    <div class="hq-tools"><button aria-label="缩小办公室">−</button><button>复位</button><button aria-label="放大办公室">＋</button></div>
  </div>`
  host.append(root)
  const canvas = root.querySelector('canvas'),
    labels = root.querySelector('.hq-labels')
  const map = floorMap(),
    parts = architecture()
  const webgl = canvas.getContext('webgl2', { alpha: true, antialias: true })
  const renderer = webgl ? threeRenderer(canvas, webgl, map, parts) : flatRenderer(canvas, map, parts)
  const camera = new THREE.OrthographicCamera(-17, 17, 12, -12, 0.1, 125)
  const point = new THREE.Vector3()
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let width,
    height,
    frame = 0,
    seconds = 0,
    last = 0,
    zoom = 1,
    yaw = -0.029,
    pitch = 0.78,
    drag,
    page = 0,
    data,
    destroyed = false
  const tags = new Map(),
    arrivals = new Map()
  const [prev, next, minus, reset, plus] = root.querySelectorAll('.hq-strip button')
  const statusText = {
    done: '已完成',
    running: '执行中',
    queued: '排队',
    error: '异常',
    record: '已记录',
    unknown: '未确认',
    waiting: '待确认',
    idle: '空闲',
  }
  function refresh() {
    if (!frame && !destroyed) frame = requestAnimationFrame(render)
  }
  function render(now) {
    frame = 0
    if (!data || destroyed || document.hidden) return
    const w = root.clientWidth,
      h = root.clientHeight
    if (!w || !h) return
    if (!drag && now - last < 32 && data.online && !data.paused && !reduced.matches) {
      refresh()
      return
    }
    if (width !== w || height !== h) {
      width = w
      height = h
      renderer.size(w, h, Math.min(2, window.devicePixelRatio || 1))
    }
    const sway = 0.044 * Math.sin(seconds * 0.46)
    const look = yaw + sway
    const widthAtAngle = Math.abs(Math.cos(look)) * W + Math.abs(Math.sin(look)) * D
    const depthAtAngle = Math.abs(Math.sin(look)) * W + Math.abs(Math.cos(look)) * D
    const heightAtAngle = depthAtAngle * Math.sin(pitch) + 3.7 * Math.cos(pitch)
    const scale =
      zoom * Math.min(Math.max(w - 30, 1) / (widthAtAngle + 1), Math.max(h - 52, 1) / (heightAtAngle + 1))
    camera.left = -w / (2 * scale)
    camera.right = -camera.left
    camera.top = h / (2 * scale)
    camera.bottom = -camera.top
    camera.position.set(
      Math.sin(look) * 48 * Math.cos(pitch),
      1 + 48 * Math.sin(pitch),
      Math.cos(look) * 48 * Math.cos(pitch),
    )
    camera.lookAt(0, 1, 0)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    const live =
      !data.paused && data.online && !reduced.matches && (data.replay || Date.now() - data.beat < 5500)
    if (live) seconds += Math.min(0.1, (now - last) / 1000)
    last = now
    const cast = occupants(data, page, seconds, arrivals)
    renderer.draw(camera, robots(cast))
    root.classList.toggle('hq-narrow', width < 560 || scale < 13.8 || Math.abs(Math.cos(yaw)) < 0.49)
    const visible = new Set()
    for (const agent of cast) {
      if (!agent.step) continue
      const { step, main, room, accent, status } = agent
      visible.add(room)
      let tag = tags.get(room)
      if (!tag) {
        tag = document.createElement('button')
        tag.className = 'hq-actor'
        tag.innerHTML = '<i></i><b></b><span></span>'
        tags.set(room, tag)
        labels.append(tag)
      }
      point.set(agent.x, 2.5, agent.z).project(camera)
      tag.style.left = ((point.x + 1) * w) / 2 + 'px'
      tag.style.top = ((1 - point.y) * h) / 2 - 6 + 'px'
      if (tag.ref !== step || tag.state !== status || tag.masked !== data.masked) {
        tag.ref = step
        tag.state = status
        tag.masked = data.masked
        const key = main ? 'HERMES' : 'A' + String(page * 8 + allocation.indexOf(room) + 1).padStart(2, '0')
        const title = main ? '主控' : data.masked ? '子任务' : step.short || step.label || '子任务'
        tag.querySelector('b').textContent = key
        tag.querySelector('span').textContent = title
        tag.style.setProperty('--tint', accent)
        tag.style.setProperty(
          '--dot',
          { running: '#6de7ff', error: '#ff677c', queued: '#ffc677', done: '#66ecad' }[status] || '#8ca1ba',
        )
        tag.title = key + ' · ' + title + ' · ' + (statusText[status] || status)
        tag.setAttribute('aria-label', tag.title)
        tag.onclick = () => inspect(step.index)
      }
      tag.setAttribute('aria-pressed', String(step.index === data.selected))
    }
    for (const [room, tag] of tags)
      if (!visible.has(room)) {
        tag.remove()
        tags.delete(room)
      }
    if (live) refresh()
  }
  function update(nextData) {
    if (data?.session !== nextData.session) {
      page = 0
      arrivals.clear()
    } else if (data && nextData.online && !nextData.paused && !reduced.matches) {
      for (const step of nextData.agents) {
        if (step.status !== 'running') arrivals.delete(step.id)
        else if (!data.agents.some((p) => p.id === step.id && p.status === 'running'))
          arrivals.set(step.id, seconds)
      }
    }
    data = nextData
    const pages = Math.max(1, Math.ceil(data.agents.length / 8))
    page = Math.min(page, pages - 1)
    prev.disabled = page === 0
    next.disabled = page >= pages - 1
    root.querySelector('.hq-pages span').textContent = page + 1 + 'F / ' + pages + 'F'
    root.querySelector('.hq-top span').textContent = [
      webgl ? '3D 办公区' : '平面投影',
      data.replay ? '执行实录' : data.online ? '已连接' : '已断开',
      data.agents.filter((a) => a.status === 'running').length +
        ' / ' +
        data.agents.length +
        ' 子任务执行中',
    ].join('  ·  ')
    refresh()
  }
  prev.onclick = () => {
    page--
    update(data)
  }
  next.onclick = () => {
    page++
    update(data)
  }
  minus.onclick = () => {
    zoom = Math.max(0.6, zoom / 1.16)
    refresh()
  }
  plus.onclick = () => {
    zoom = Math.min(1.85, zoom * 1.16)
    refresh()
  }
  reset.onclick = () => {
    zoom = 1
    yaw = -0.029
    pitch = 0.78
    refresh()
  }
  canvas.onpointerdown = (e) => {
    if (e.button !== 0) return
    drag = { x: e.clientX, y: e.clientY, yaw, pitch }
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove = (e) => {
    if (!drag) return
    yaw = drag.yaw - (e.clientX - drag.x) * 0.008
    pitch = cap(drag.pitch + (e.clientY - drag.y) * 0.006, 0.51, pitchLimit)
    refresh()
  }
  canvas.onlostpointercapture = canvas.onpointercancel = () => {
    drag = null
  }
  const observer = new ResizeObserver(refresh)
  observer.observe(root)
  document.addEventListener('visibilitychange', refresh)
  return {
    update,
    destroy() {
      destroyed = true
      cancelAnimationFrame(frame)
      observer.disconnect()
      document.removeEventListener('visibilitychange', refresh)
      renderer.dispose()
      tags.clear()
      root.remove()
    },
  }
}
