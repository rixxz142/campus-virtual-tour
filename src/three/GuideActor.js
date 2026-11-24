import * as THREE from 'three';
import { loadGuide } from './guideModel.js';

// The fairy guide flying inside the panorama. She hovers a little to the right of
// what the visitor is looking at, follows when the view turns, flies over to point
// at things she explains, and leaves a short trail of sparkles when she moves.
//
// Positions use the same u (0..1 around the room) as hotspots. The panorama sphere
// sits far away, so she is always drawn in front of the video.

const TAU = Math.PI * 2;
const wrap = (x) => x - Math.round(x); // shortest signed difference for u values
const SCALE = 0.22; // the 1.7-unit model becomes a fairy under 40 cm tall
const HEIGHT = 1.75 * SCALE;
const DIST = 1.9; // metres from the visitor
const HOVER_Y = -0.3; // her feet, relative to the camera; her head sits near eye level
const SPARKS = 70;

function softDot(inner, outer) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, inner);
  grd.addColorStop(1, outer);
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function sparkTrail() {
  const pos = new Float32Array(SPARKS * 3);
  const col = new Float32Array(SPARKS * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({
    size: 0.045,
    map: softDot('rgba(255,255,255,1)', 'rgba(255,255,255,0)'),
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  points.frustumCulled = false;
  points.renderOrder = 3;
  const life = new Float32Array(SPARKS); // seconds left, 0 = free
  const vel = new Float32Array(SPARKS * 3);
  return { points, pos, col, life, vel, next: 0, carry: 0 };
}

export class GuideActor {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.visible = false;
    this.group.rotation.order = 'YXZ';
    scene.add(this.group);

    // warm glow behind her, so she reads against busy video
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: softDot('rgba(255,226,170,0.55)', 'rgba(255,226,170,0)'),
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    this.glow.scale.setScalar(0.7);
    this.glow.position.y = 1.2 * SCALE;
    this.group.add(this.glow);

    this.sparks = sparkTrail();
    scene.add(this.sparks.points);

    this.u = 0.5;
    this.y = HOVER_Y;
    this.side = 0.08; // how far right of the view centre she hovers
    this.drift = 0; // small idle drift so she never hangs frozen
    this.nextDrift = 3;
    this.effort = 0; // 0 hovering .. 1 flying fast
    this.yaw = 0;
    this.time = 0;
    this.point = null; // { u, y, until } while she shows something
    this.talking = false;
    this.enabled = true;
    this.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.head = new THREE.Vector3();

    this.ready = loadGuide().then((g) => {
      this.g = g;
      g.model.scale.setScalar(SCALE);
      this.group.add(g.model);
      this.group.visible = this.enabled;
    });
  }

  setEnabled(on) {
    this.enabled = on;
    if (this.g) this.group.visible = on;
    this.sparks.points.visible = on;
  }

  // New location: she swoops in from the upper right and waves once she is there.
  arrive(viewU, narrow) {
    this.side = narrow ? 0.03 : 0.08;
    this.u = viewU + this.side + 0.22;
    this.y = HOVER_Y + 0.7;
    this.drift = 0;
    this.point = null;
    this.greetPending = true;
  }

  // Fly next to a spot in the room (u, v as hotspots) and stay there for a while.
  pointAt(u, v, seconds = 8) {
    const th = Math.min(0.9, Math.max(0.1, v)) * Math.PI;
    const y = (DIST * Math.cos(th)) / Math.sin(th) - HEIGHT * 0.55;
    this.point = { u: u - 0.035, y: Math.min(0.5, Math.max(-1.1, y)), until: this.time + seconds };
    this.greetPending = true; // raise the arm when she gets there
  }

  release() {
    this.point = null;
  }

  setTalking(on) {
    this.talking = on;
    this.g?.talk(on);
  }

  // Where her head is, in world space, for the speech bubble.
  headPosition() {
    return this.head.copy(this.group.position).setY(this.group.position.y + HEIGHT + 0.04);
  }

  // Where her feet are (bottom of the dress), so the bubble can keep clear of her whole body.
  feetPosition(out) {
    return out.copy(this.group.position);
  }

  hitTest(raycaster) {
    if (!this.g || !this.enabled) return false;
    return raycaster.intersectObject(this.g.model, true).length > 0
      || raycaster.ray.distanceToPoint(this.group.position.clone().setY(this.group.position.y + HEIGHT * 0.6)) < 0.22;
  }

  update(dt, viewU) {
    if (!this.g || !this.enabled) return;
    const { mixer, wings } = this.g;
    dt = Math.min(dt, 0.1);
    this.time += dt;
    const still = this.reduceMotion;

    if (this.point && this.time > this.point.until) this.point = null;

    this.nextDrift -= dt;
    if (this.nextDrift <= 0) {
      this.drift = (Math.random() - 0.5) * 0.035;
      this.nextDrift = 4 + Math.random() * 4;
    }

    // where she wants to be
    const side = this.talking ? this.side * 0.75 : this.side;
    const tu = this.point ? this.point.u : viewU + side + this.drift;
    const ty = this.point ? this.point.y : HOVER_Y + (this.talking ? 0.05 : 0);

    // ease towards it: quick when far, gentle when close
    const du = wrap(tu - this.u);
    const dy = ty - this.y;
    const k = still ? 1 : Math.min(1, dt * 2.4);
    const stepU = du * k;
    const stepY = dy * k;
    this.u = (((this.u + stepU) % 1) + 1) % 1;
    this.y += stepY;
    const speed = Math.hypot(stepU * TAU * DIST, stepY) / Math.max(dt, 1e-3);
    this.effort += (Math.min(1, speed / 1.6) - this.effort) * Math.min(1, dt * 5);

    const bob = still ? 0 : Math.sin(this.time * 2.1) * 0.05 * (1 - this.effort * 0.6);
    const phi = this.u * TAU;
    this.group.position.set(Math.cos(phi) * DIST, this.y + bob, Math.sin(phi) * DIST);

    // face the visitor, turning into the flight direction and banking while she flies
    const p = this.group.position;
    const facing = Math.atan2(-p.x, -p.z);
    const dir = Math.sign(du) || 1;
    const want = facing + dir * this.effort * 1.05;
    let dyaw = want - this.yaw;
    dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
    this.yaw += dyaw * Math.min(1, dt * 6);
    this.group.rotation.set(this.effort * 0.28, this.yaw, -dir * this.effort * 0.22);

    if (this.greetPending && this.effort < 0.15 && Math.abs(du) < 0.01 && Math.abs(dyaw) < 0.3) {
      this.greetPending = false;
      this.g.play('Wave', { once: true });
    }

    mixer.update(still ? 0 : dt);
    wings.flap(still ? 0 : dt, this.effort);
    this.glow.material.opacity = 0.75 + 0.25 * Math.sin(this.time * 3);
    this.updateSparks(dt, still);
  }

  updateSparks(dt, still) {
    const s = this.sparks;
    const p = this.group.position;
    if (!still) {
      s.carry += dt * (5 + 45 * this.effort);
      while (s.carry >= 1) {
        s.carry -= 1;
        const i = s.next;
        s.next = (s.next + 1) % SPARKS;
        s.life[i] = 0.8 + Math.random() * 0.8;
        s.pos[i * 3] = p.x + (Math.random() - 0.5) * 0.18;
        s.pos[i * 3 + 1] = p.y + HEIGHT * (0.45 + Math.random() * 0.35);
        s.pos[i * 3 + 2] = p.z + (Math.random() - 0.5) * 0.18;
        s.vel[i * 3] = (Math.random() - 0.5) * 0.12;
        s.vel[i * 3 + 1] = -0.12 - Math.random() * 0.18;
        s.vel[i * 3 + 2] = (Math.random() - 0.5) * 0.12;
      }
    }
    for (let i = 0; i < SPARKS; i++) {
      if (s.life[i] > 0) {
        s.life[i] = Math.max(0, s.life[i] - dt);
        s.pos[i * 3] += s.vel[i * 3] * dt;
        s.pos[i * 3 + 1] += s.vel[i * 3 + 1] * dt;
        s.pos[i * 3 + 2] += s.vel[i * 3 + 2] * dt;
      }
      const a = Math.min(1, s.life[i] * 1.4);
      const tw = 0.6 + 0.4 * Math.sin(this.time * 20 + i); // twinkle
      s.col[i * 3] = a * tw;
      s.col[i * 3 + 1] = a * tw * 0.88;
      s.col[i * 3 + 2] = a * tw * 0.62;
    }
    s.points.geometry.attributes.position.needsUpdate = true;
    s.points.geometry.attributes.color.needsUpdate = true;
  }
}
