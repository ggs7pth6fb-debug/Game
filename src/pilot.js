import * as THREE from 'three';

export function makePilot(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const cloth = new THREE.MeshStandardMaterial({ color: 0x123844, roughness: .75 });
  const plate = new THREE.MeshStandardMaterial({ color: 0xf1e0ba, roughness: .45 });
  const trim = new THREE.MeshStandardMaterial({ color: 0xe8773c, roughness: .52 });
  const visor = new THREE.MeshStandardMaterial({ color: 0x83d7e9, emissive: 0x214956, roughness: .32 });
  const sphere = new THREE.SphereGeometry(1, 12, 8);
  const tube = new THREE.CylinderGeometry(1, 1, 1, 8);

  function body(material, x, y, z, sx, sy, sz) {
    const mesh = new THREE.Mesh(sphere, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    group.add(mesh);
    return mesh;
  }

  body(cloth, 0, .21, 0, .33, .47, .21);
  body(plate, 0, .38, .09, .275, .32, .18);
  const pack = body(trim, 0, .38, .235, .16, .26, .07);
  pack.rotation.z = -.13;
  body(cloth, 0, -.18, 0, .26, .18, .17);
  body(plate, 0, .84, -.015, .21, .23, .2);
  body(visor, 0, .847, -.159, .173, .089, .082);

  const limbs = Array.from({ length: 8 }, (_, index) => {
    const mesh = new THREE.Mesh(tube, index % 4 < 2 ? cloth : trim);
    group.add(mesh);
    return mesh;
  });
  const from = new THREE.Vector3();
  const joint = new THREE.Vector3();
  const end = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const hand = new THREE.Vector3();

  function segment(mesh, a, b, radius) {
    direction.copy(b).sub(a);
    mesh.position.copy(a).addScaledVector(direction, .5);
    mesh.scale.set(radius, direction.length(), radius);
    mesh.quaternion.setFromUnitVectors(up, direction.normalize());
  }

  return {
    group,
    hand,
    pose(tension, pitch, yaw, ropeSide, time, speed, flying, climb) {
      const tuck = flying ? Math.max(0, climb) : 0;
      group.rotation.set(pitch - (flying ? .75 : 0), yaw, .18 * tuck, 'YXZ');
      for (const [index, sign] of [-1, 1].entries()) {
        const stride = sign * Math.sin(time * (speed > 4 ? 14 : 9)) * Math.min(speed / 10, 1);
        const reach = sign === ropeSide ? tension : .24 * tension;
        const offset = index * 4;
        const drift = Math.sin(time * 7 + index * 1.6) * .08;
        from.set(sign * .25, .47, .015);
        joint.set(sign * (.52 - .19 * reach), .29 + .48 * reach, -.08);
        end.set(sign * (.72 - .32 * reach), .45 + .61 * reach + drift, -.22 + .32 * reach);
        if (speed) {
          joint.set(sign * .35, .18, .16 * stride);
          end.set(sign * .34, -.1, .42 * stride);
        }
        if (flying) {
          joint.set(sign * .54, .48, .08);
          end.set(sign * .84, .57 - tuck * .36, .17);
        }
        segment(limbs[offset], from, joint, .09);
        segment(limbs[offset + 2], joint, end, .076);
        if (sign === ropeSide) hand.copy(end).applyEuler(group.rotation).add(group.position);

        from.set(sign * .14, -.21, 0);
        joint.set(sign * .22, -.58 + .11 * tension + drift, -.12 - .21 * index);
        end.set(sign * .28, -.98 + .22 * tension + drift, .03 + .37 * tension - .14 * index);
        if (speed) {
          joint.set(sign * .18, -.58, -.26 * stride);
          end.set(sign * .19, -.98 + Math.abs(stride) * .18, -.48 * stride);
        }
        if (flying) {
          joint.y += .32 * tuck;
          joint.z -= .3 * tuck;
          end.y += .5 * tuck;
          end.z += .17;
        }
        segment(limbs[offset + 1], from, joint, .117);
        segment(limbs[offset + 3], joint, end, .083);
      }
    },
  };
}
