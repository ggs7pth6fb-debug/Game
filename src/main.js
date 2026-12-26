import * as THREE from 'three';
import './style.css';
import { makeAudio } from './audio.js';
import { findAnchor, makeCity } from './city.js';
import { makeFlight, STEP } from './flight.js';
import { makePilot } from './pilot.js';

const el = id => document.getElementById(id);
const game = el('game');
const swing = el('swing');
const start = el('start');
const intro = el('intro');
const knob = el('knob');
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
  renderer.setClearColor(0xc3d6e1);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xc3d6e1, .0066);
  scene.add(new THREE.HemisphereLight(0xe3f2ff, 0x87776d, 2.05));
  const sun = new THREE.DirectionalLight(0xffe4bb, 2.0);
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
        vec3 sky = mix(vec3(0.55, 0.69, 0.76), vec3(0.20, 0.36, 0.56), rise);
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
  const flight = makeFlight(findAnchor, audio.cue);
  const camera = new THREE.PerspectiveCamera(60, 1, .15, 510);
  const cameraTarget = new THREE.Vector3();
  const cameraOffset = new THREE.Vector3();
  const renderPosition = new THREE.Vector3();
  const up = new THREE.Vector3();
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 1, 5),
    new THREE.MeshBasicMaterial({ color: 0xffefc9 }));
  const cableDirection = new THREE.Vector3();
  const worldUp = new THREE.Vector3(0, 1, 0);
  scene.add(cable);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const keys = new Set();
  const gameKeys = new Set(['Space', 'KeyA', 'KeyD', 'KeyW', 'KeyS', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);
  let steerPointer = null;
  let swingPointer = null;
  let touchX = 0;
  let touchY = 0;
  let steerStartX = 0;
  let steerStartY = 0;
  let playing = false;
  let contextLost = false;
  let accumulator = 0;
  let time = 0;
  let last = 0;
  let tension = 0;
  let lean = 0;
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

  function clearInput() {
    steerPointer = swingPointer = null;
    keys.clear();
    touchX = touchY = 0;
    knob.style.transform = '';
    flight.release();
    swing.setAttribute('aria-pressed', 'false');
  }

  function restart() {
    clearInput();
    flight.reset();
    cameraOffset.set(.65, 3.85, 8.7);
    cameraTarget.copy(flight.position).add(new THREE.Vector3(0, -.05, -12));
    camera.fov = 59;
    camera.updateProjectionMatrix();
    accumulator = time = tension = lean = pitch = 0;
    hudTime = .15;
    draw(0, 0);
  }

  function steerMove(event) {
    if (event.pointerId !== steerPointer) return;
    const radius = el('steer').querySelector('.joystick').clientWidth * .39;
    const dx = event.clientX - steerStartX;
    const dy = event.clientY - steerStartY;
    const range = Math.max(radius, Math.hypot(dx, dy));
    touchX = dx / range;
    touchY = -dy / range;
    knob.style.transform = `translate(${touchX * radius}px, ${-touchY * radius}px)`;
  }

  const steerZone = el('steer');
  steerZone.addEventListener('pointerdown', event => {
    if (!playing || steerPointer !== null || event.button !== 0) return;
    event.preventDefault();
    steerPointer = event.pointerId;
    steerStartX = event.clientX;
    steerStartY = event.clientY;
    steerZone.setPointerCapture(event.pointerId);
    audio.unlock();
  });
  steerZone.addEventListener('pointermove', steerMove);

  function beginSwing(event) {
    if (!playing || swingPointer !== null || event.button !== 0) return;
    event.preventDefault();
    swingPointer = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    audio.unlock();
  }
  swing.addEventListener('pointerdown', beginSwing);
  el('right-zone').addEventListener('pointerdown', beginSwing);

  function pointerEnd(event) {
    if (event.pointerId === steerPointer) {
      steerPointer = null;
      touchX = touchY = 0;
      knob.style.transform = '';
    }
    if (event.pointerId === swingPointer) {
      swingPointer = null;
      if (!keys.has('Space') && !keys.has('Enter')) flight.release();
    }
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    game.addEventListener(event, pointerEnd);
  }
  game.addEventListener('contextmenu', event => event.preventDefault());

  window.addEventListener('keydown', event => {
    if (!playing || event.altKey || event.ctrlKey || event.metaKey) return;
    const swingKey = event.target === swing && event.code === 'Enter';
    if (!swingKey && !gameKeys.has(event.code)) return;
    if (event.target instanceof HTMLButtonElement && event.target !== swing) return;
    event.preventDefault();
    keys.add(event.code);
    if (!event.repeat) audio.unlock();
  });
  window.addEventListener('keyup', event => {
    if (!keys.delete(event.code)) return;
    if ((event.code === 'Space' || event.code === 'Enter') && swingPointer === null) flight.release();
  });

  function pauseInput() {
    clearInput();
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
    playing = true;
    swing.focus({ preventScroll: true });
    restart();
  });
  el('reset').addEventListener('click', () => {
    restart();
    if (playing) swing.focus({ preventScroll: true });
  });
  el('sound').addEventListener('click', event => {
    const muted = audio.toggle();
    event.currentTarget.setAttribute('aria-pressed', String(muted));
    event.currentTarget.textContent = muted ? '소리 꺼짐' : '소리 켜짐';
  });

  function draw(dt, blend) {
    renderPosition.lerpVectors(flight.previous, flight.position, blend);
    const depth = flight.origin - renderPosition.z;
    const speed = flight.velocity.length();
    const rush = clamp((speed - 25) / 45, 0, 1);
    const bank = clamp(flight.velocity.x * .016, -.23, .23);
    const descent = clamp(-flight.velocity.y / 45, -.75, .78);
    city.update(depth, flight.origin);
    pilot.group.position.copy(renderPosition);
    lean = damp(lean, bank, 9, dt);
    pitch = damp(pitch, -.22 - descent * .7, 8, dt);
    tension = damp(tension, Number(flight.attached), 15, dt);
    pilot.pose(tension, pitch, lean, Math.sign(flight.localAnchor.x) || 1, time);
    cable.visible = flight.attached;
    if (cable.visible) {
      cableDirection.copy(flight.localAnchor).sub(pilot.hand);
      cable.position.copy(pilot.hand).addScaledVector(cableDirection, .5);
      cable.scale.y = cableDirection.length();
      cable.quaternion.setFromUnitVectors(worldUp, cableDirection.normalize());
    }

    const portrait = camera.aspect < 1;
    const speedOffset = reducedMotion ? 0 : rush;
    cameraOffset.x = damp(cameraOffset.x, .65 - flight.velocity.x * .085, 7, dt);
    cameraOffset.y = damp(cameraOffset.y, 3.7 + descent * 2.0, 7, dt);
    cameraOffset.z = damp(cameraOffset.z, (portrait ? 10.9 : 8.7) + speedOffset * 2.8, 7, dt);
    camera.position.copy(renderPosition).add(cameraOffset);
    camera.position.x = clamp(camera.position.x, -16.7, 16.7);
    camera.position.y = Math.max(2.5, camera.position.y);
    cameraTarget.x = damp(cameraTarget.x, renderPosition.x + flight.velocity.x * .16, 11, dt);
    cameraTarget.y = damp(cameraTarget.y, renderPosition.y - 1.1 - descent * 8.4, 10, dt);
    cameraTarget.z = renderPosition.z - 12 - rush * 3;
    const nextFov = damp(camera.fov, (portrait ? 69 : 58) + speedOffset * 13, 5, dt);
    if (Math.abs(nextFov - camera.fov) > .015) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }
    up.set(reducedMotion ? 0 : -lean * .44, 1, 0);
    camera.up.copy(up.normalize());
    camera.lookAt(cameraTarget);
    sky.position.copy(camera.position);
    renderer.render(scene, camera);

    hudTime += dt;
    if (hudTime >= .1) {
      speedText.value = Math.round(speed * 3.6);
      distanceText.value = Math.max(0, Math.round(depth - 8));
      speedBar.style.transform = `scaleX(${clamp(speed / 77, 0, 1)})`;
      speedEffect.style.opacity = reducedMotion ? 0 : rush;
      audio.speed(playing ? speed : 0);
      hudTime = 0;
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    if (contextLost || document.hidden) return;
    const dt = last ? Math.min((now - last) / 1000, .067) : 0;
    last = now;
    if (playing) {
      const steer = clamp(touchX + Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft')), -1, 1);
      const drive = clamp(touchY + Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown')), -1, 1);
      const held = swingPointer !== null || keys.has('Space') || keys.has('Enter');
      if ((swing.getAttribute('aria-pressed') === 'true') !== held) swing.setAttribute('aria-pressed', String(held));
      accumulator += dt;
      time += dt;
      while (accumulator >= STEP) {
        flight.step(steer, drive, held);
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
    draw(dt, playing ? accumulator / STEP : 1);
  }

  resize();
  restart();
  requestAnimationFrame(frame);
}
