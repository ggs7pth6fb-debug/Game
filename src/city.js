import * as THREE from 'three';

const BLOCK = 68;
const BLOCK_COUNT = 11;
const box = new THREE.BoxGeometry();
const canopy = new THREE.IcosahedronGeometry(1, 1);
const tank = new THREE.CylinderGeometry(0.92, 1, 1, 10);
const top = new THREE.ConeGeometry(1.12, 1, 10);
const matte = new THREE.MeshLambertMaterial({ color: 0xffffff });
const palette = ['#9c5846', '#cab18e', '#865c58', '#8c9ea2', '#716b70', '#b6845d'];
const matrix = new THREE.Matrix4();
const color = new THREE.Color();

function random(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function facade(tint, index) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const rng = random(index + 81);
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, 256, 512);
  for (let y = 2; y < 512; y += 6) {
    ctx.fillStyle = 'rgba(42,31,29,.19)';
    ctx.fillRect(0, y, 256, 1);
    for (let x = y % 12; x < 256; x += 14) {
      ctx.fillStyle = `rgba(255,232,195,${rng() * 0.16})`;
      ctx.fillRect(x, y + 1, 13, 5);
    }
  }
  for (let floor = 0; floor < 10; floor++) {
    const y = 20 + floor * 48;
    ctx.fillStyle = '#e3c9a17c';
    ctx.fillRect(0, y + 36, 256, 3);
    for (let bay = 0; bay < 6; bay++) {
      const x = 11 + bay * 40;
      ctx.fillStyle = '#e6cbab';
      ctx.fillRect(x, y, 26, 32);
      ctx.fillStyle = rng() < 0.19 ? '#d4ad76' : '#334956';
      ctx.fillRect(x + 3, y + 3, 20, 25);
      ctx.fillStyle = '#c4e7ec45';
      ctx.fillRect(x + 3, y + 3, 20, 10);
      ctx.fillStyle = '#2a333d80';
      ctx.fillRect(x + 12, y + 2, 2, 27);
    }
  }
  ctx.fillStyle = '#eee0bf';
  ctx.fillRect(0, 0, 256, 7);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const wall = new THREE.MeshLambertMaterial({ map: texture });
  const roof = new THREE.MeshLambertMaterial({ color: index % 2 ? 0x55585b : 0x6e625d });
  return [wall, wall, roof, roof, wall, wall];
}

function height(index, side) {
  const rng = random(Math.imul(index, 1531) + side * 19609 + 890023);
  return 43 + Math.floor(rng() * 19);
}

export function makeCity(scene) {
  const walls = palette.map(facade);
  const types = [[box, matte, 112], [canopy, matte, 16], [tank, matte, 4], [top, matte, 4],
    ...walls.map(material => [box, material, 12])];
  const chunks = Array.from({ length: BLOCK_COUNT }, () => {
    const group = new THREE.Group();
    const meshes = types.map(([geometry, material, capacity]) => {
      const mesh = new THREE.InstancedMesh(geometry, material, capacity);
      mesh.count = 0;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      group.add(mesh);
      return mesh;
    });
    scene.add(group);
    return { group, meshes, index: null };
  });

  function populate(chunk, index) {
    chunk.index = index;
    const rng = random(Math.imul(index, 10973) + 51247);
    chunk.meshes.forEach(mesh => { mesh.count = 0; });
    function add(type, x, y, z, w, h, d, tint) {
      const mesh = chunk.meshes[type];
      matrix.makeScale(w, h, d).setPosition(x, y, z);
      mesh.setMatrixAt(mesh.count, matrix);
      if (tint !== undefined) mesh.setColorAt(mesh.count, color.set(tint));
      mesh.count++;
    }

    add(0, 0, -0.25, 0, 220, 0.5, BLOCK, 0x46505a);
    for (const side of [-1, 1]) {
      const h = height(index, side);
      add(0, side * 14.9, 0.08, 0, 6.2, .18, 56, 0xc2ada0);
      add(0, side * 12, 0.18, 0, 0.25, 0.23, 56, 0xe0ccae);
      const style = Math.floor(rng() * walls.length);
      add(4 + style, side * 29, h / 2, 0, 22, h, 48);
      add(0, side * 29, h - .4, 0, 22.7, 1.1, 48.7, 0xb9a594);
      add(0, side * 31, h + 1.2, -6, 8, 2.4, 9, 0x707477);
      add(0, side * 25, h + 0.4, 12, 3.5, .8, 5, 0x8b8f8c);
      if ((index + side) % 3 !== 0) {
        const x = side * 32;
        for (const dx of [-1.12, 1.12]) {
          for (const dz of [-1.12, 1.12]) add(0, x + dx, h + 1.1, 12 + dz, .22, 2.2, .22, 0x54443a);
        }
        add(2, x, h + 3.4, 12, 1.8, 2.8, 1.8, 0x956f53);
        add(3, x, h + 5.1, 12, 1.8, .7, 1.8, 0x57433c);
      }
      for (let row = 0; row < 3; row++) {
        const farHeight = 34 + rng() * 65;
        const x = side * (54 + row * 22);
        add(4 + ((style + row + 2) % walls.length), x, farHeight / 2, (rng() - .5) * 19, 17, farHeight, 28 + rng() * 9);
        add(0, x, farHeight, 0, 10, 2.8, 9, 0x737278);
      }
      for (const z of [-22, 1, 22]) {
        add(0, side * 13.7, 1.25, z, .31, 2.5, .31, 0x6a4b34);
        add(1, side * 13.7, 3.4, z, 2.05, 2, 1.7, rng() < .5 ? 0x81854b : 0xa99b49);
        add(0, side * 12.8, 2.5, z + 4, .12, 5, .12, 0x48515a);
        add(0, side * 12.3, 5, z + 4, 1.1, .16, .4, 0x9d9c92);
      }
      const z = (rng() - .5) * 42;
      add(0, side * 7.9, .52, z, 1.95, .78, 4.5, rng() < .55 ? 0xe7a43c : 0xd2d7dc);
      add(0, side * 7.9, 1.03, z + .23, 1.62, .52, 2.48, 0x314656);
      for (const dz of [-1.4, 1.4]) add(0, side * 7.9, .28, z + dz, 2, .55, .56, 0x252b30);
    }
    for (let i = 0; i < 8; i++) {
      add(0, 0, .012, -28 + i * 8, .2, .024, 3.2, 0xd9a94e);
      add(0, -10.5 + i * 3, .014, 29, 1.5, .026, 2.8, 0xe8decb);
    }
    for (const mesh of chunk.meshes) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }

  return {
    update(distance, origin) {
      const current = Math.floor((distance + BLOCK / 2) / BLOCK);
      for (let index = current - 2; index < current - 2 + BLOCK_COUNT; index++) {
        const chunk = chunks[((index % BLOCK_COUNT) + BLOCK_COUNT) % BLOCK_COUNT];
        if (chunk.index !== index) populate(chunk, index);
        chunk.group.position.z = origin - index * BLOCK;
      }
    },
  };
}

export function findAnchor(distance, altitude, speed, side) {
  const lead = THREE.MathUtils.clamp(speed * 1.22 + 12, 46, 65);
  const target = distance + lead;
  const index = Math.round(target / BLOCK);
  const depth = index * BLOCK + THREE.MathUtils.clamp(target - index * BLOCK, -23, 23);
  const h = height(index, side);
  return { x: side * 18, y: Math.min(h - 1, Math.max(h - 10, altitude + 8)), depth };
}
