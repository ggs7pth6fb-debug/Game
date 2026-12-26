import { makeFlow } from './flow.js';
import { controls } from './controls.js';
import * as THREE from 'three';
import './style.css';
import { makeAudio } from './audio.js';
import { makeCity } from './city.js';
import { aim, trace, makeFlight, STEP } from './flight.js';
import { makePilot } from './pilot.js';

const el = id => document.getElementById(id);
const game = el('game');
const swing = el('swing');
const start = el('start');
const intro = el('intro');
const distanceText = el('distance');
const speedText = el('speed');
const speedBar = el('speed-bar');
const speedEffect = el('speed-effect');
const { clamp, damp } = THREE.MathUtils;
let renderer;

try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
} catch {
  el('error').hidden = false;
  intro.hidden = true;
}

if (renderer) run(renderer);

function run(renderer) {
  game.prepend(renderer.domElement);
  renderer.domElement.setAttribute('aria-hidden', 'true');
  renderer.setClearColor(0xe9c9bf);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xe9c9bf, .0066);
  scene.add(new THREE.HemisphereLight(0xbac8f0, 0x745b69, 1.5));
  const sun = new THREE.DirectionalLight(0xffc28b, 2.8);
  sun.position.set(-55, 110, -40);
  scene.add(sun);

  const sky = new THREE.Mesh(new THREE.SphereGeometry(395, 18, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 direction;
      void main() {
        vec3 ray = normalize(direction);
        float rise = smoothstep(-0.05, 0.72, ray.y);
        vec3 sky = mix(vec3(0.88, 0.65, 0.53), vec3(0.20, 0.36, 0.56), rise);
        vec2 p = ray.xz / max(0.18, ray.y + 0.24);
        float cloud = sin(p.x * 5.4 + p.y * 2.6) + sin(p.y * 10.1 - p.x * 8.2) * 0.37;
        cloud += sin(p.x * 18.1 + p.y * 19.7) * 0.15;
        sky = mix(sky, vec3(0.86, 0.89, 0.88), smoothstep(0.35, 1.10, cloud) * rise * 0.6);
        gl_FragColor = vec4(sky, 1.0);
        #include <colorspace_fragment>
      }
    `,
  }));
  sky.renderOrder = -1;
  scene.add(sky);

  const city = makeCity(scene);
  const pilot = makePilot(scene);
  const audio = makeAudio();
  const flight = makeFlight(city.buildings, audio.cue);
  const camera = new THREE.PerspectiveCamera(60, 1, .15, 510);
  const renderPosition = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const offset = new THREE.Vector3();
  const reticle = el('aim');
  let target = null;
  const flow = makeFlow(flight, city.buildings, audio.cue);
  const input = controls(game, flight, audio, () => target, flow, STEP);
  let yaw = 0;
  let elevation = 0;
  let boom = 6;
  let followHeight = 0;
  let chaseBlend = 0;
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 1, 5),
    new THREE.MeshBasicMaterial({ color: 0xffefc9 }));
  const cableDirection = new THREE.Vector3();
  const worldUp = new THREE.Vector3(0, 1, 0);
  scene.add(cable);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let contextLost = false;
  let accumulator = 0;
  let time = 0;
  let last = 0;
  let tension = 0;
  let pitch = 0;
  let hudTime = 0;
  let frameMean = 1 / 60;
  let qualityTime = 0;
  let scale = 1;

  function resize() {
    const width = game.clientWidth;
    const height = game.clientHeight;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.55, Math.sqrt(1700000 / (width * height))) * scale);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);

  function restart() {
    input.clear();
    yaw = input.yaw = input.assisted ? 0 : -.49;
    elevation = input.pitch = input.assisted ? -.12 : .42;
    boom = 6;
    followHeight = chaseBlend = 0;
    flight.reset();
    accumulator = time = tension = pitch = 0;
    hudTime = .15;
    draw(0, 0);
  }

  function pauseInput() {
    input.clear();
    last = accumulator = 0;
    audio.speed(0);
  }
  window.addEventListener('blur', pauseInput);
  document.addEventListener('visibilitychange', pauseInput);
  renderer.domElement.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    contextLost = true;
    pauseInput();
    el('error').textContent = '3D 연결을 복구하는 중입니다. 화면이 돌아오지 않으면 새로고침해 주세요.';
    el('error').hidden = false;
  });
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    el('error').hidden = true;
  });

  start.addEventListener('click', () => {
    audio.unlock();
    intro.hidden = true;
    input.active = true;
    swing.focus({ preventScroll: true });
    restart();
  });
  el('reset').addEventListener('click', () => {
    restart();
    if (input.active) swing.focus({ preventScroll: true });
  });
  el('sound').addEventListener('click', event => {
    const muted = audio.toggle();
    event.currentTarget.setAttribute('aria-pressed', String(muted));
    event.currentTarget.textContent = muted ? '소리 꺼짐' : '소리 켜짐';
  });

  function draw(dt, blend) {
    renderPosition.lerpVectors(flight.previous, flight.position, blend);
    const depth = -renderPosition.z;
    const speed = flight.velocity.length();
    const rush = clamp((speed - 25) / 45, 0, 1);
    city.update(depth);
    pilot.group.position.copy(renderPosition);
    const anchor = flow.anchor || flight.anchor;
    const moving = input.assisted && !flight.grounded;
    chaseBlend = damp(chaseBlend, Number(moving), 5, dt);
    yaw = damp(yaw, input.yaw, 23, dt);
    const climb = moving ? clamp(flight.velocity.y / 35, -1, 1) : 0;
    elevation = damp(elevation, input.pitch + climb * .14, 15, dt);
    followHeight = damp(followHeight, moving ? -climb * 2 : 0, 6, dt);
    tension = damp(tension, Number(!!anchor), 15, dt);
    pitch = damp(pitch, flight.grounded ? 0 : clamp(flight.velocity.y / 55, -.8, .5), 8, dt);
    pilot.pose(tension, pitch, yaw, input.assisted ? flow.hand : 1, time, flight.grounded ? speed : 0, moving && !anchor, climb);
    cable.visible = !!anchor;
    if (cable.visible) {
      cableDirection.copy(anchor).sub(pilot.hand);
      cable.position.copy(pilot.hand).addScaledVector(cableDirection, .5);
      cable.scale.y = cableDirection.length();
      cable.quaternion.setFromUnitVectors(worldUp, cableDirection.normalize());
    }

    const portrait = camera.aspect < 1;
    const speedOffset = reducedMotion ? 0 : rush;
    camera.rotation.set(elevation, yaw, 0, 'YXZ');
    camera.getWorldDirection(direction);

    const back = 6 + speedOffset * 2 + chaseBlend * 3;
    offset.set(.65 * (1 - chaseBlend), 1.35 + followHeight, back).applyQuaternion(camera.quaternion);
    const desired = offset.length();
    offset.normalize();
    let clearance = trace(city.buildings, renderPosition, offset, desired, .25);
    if (offset.y < 0) clearance = Math.min(clearance, (renderPosition.y - .28) / -offset.y);
    boom = Math.min(clearance, damp(boom, clearance, 7, dt));
    camera.position.copy(renderPosition).addScaledVector(offset, boom);
    pilot.group.visible = boom > 1.2;
    reticle.hidden = input.assisted;
    target = input.assisted ? null : aim(city.buildings, camera.position, direction, renderPosition);
    reticle.classList.toggle('valid', !!target);
    const nextFov = damp(camera.fov, (portrait ? 69 : 58) + speedOffset * 13, 5, dt);
    if (Math.abs(nextFov - camera.fov) > .015) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }
    sky.position.copy(camera.position);
    renderer.render(scene, camera);

    hudTime += dt;
    if (hudTime >= .1) {
      speedText.value = Math.round(speed * 3.6);
      distanceText.value = Math.round(Math.hypot(renderPosition.x, depth - 8));
      speedBar.style.transform = `scaleX(${clamp(speed / 77, 0, 1)})`;
      speedEffect.style.opacity = reducedMotion ? 0 : rush;
      audio.speed(input.active ? speed : 0);
      hudTime = 0;
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    if (contextLost || document.hidden) return;
    const dt = last ? Math.min((now - last) / 1000, .067) : 0;
    last = now;
    if (input.active) {
      accumulator += dt;
      time += dt;
      while (accumulator >= STEP) {
        input.step();
        accumulator -= STEP;
      }
      frameMean = damp(frameMean, dt, 1.5, dt);
      qualityTime += dt;
      if (qualityTime > 3 && frameMean > .023 && scale > .66) {
        scale = Math.max(.65, scale - .12);
        resize();
        qualityTime = 0;
      }
    }
    draw(dt, input.active ? accumulator / STEP : 1);
  }

  resize();
  restart();
  requestAnimationFrame(frame);
}
