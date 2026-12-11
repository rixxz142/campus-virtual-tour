import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import Hotspot from './Hotspot.jsx';
import FairyBubble from '../guide/FairyBubble.jsx';
import { GuideActor } from '../../three/GuideActor.js';
import { addGuideLights } from '../../three/guideModel.js';
import { preferLightVideo, lightVideoSrc } from '../../utils/device.js';

// Equirectangular frame coordinates (u: 0..1 left→right, v: 0..1 top→bottom)
// mapped onto the inside of the sphere. Matches SphereGeometry UVs after scale(-1,1,1).
function dirFromUV(u, v, r = 1, out = new THREE.Vector3()) {
  const phi = u * Math.PI * 2;
  const th = v * Math.PI;
  return out.set(Math.cos(phi) * Math.sin(th) * r, Math.cos(th) * r, Math.sin(phi) * Math.sin(th) * r);
}

const FOV_MIN = 35;
const FOV_REST = 74;
// portrait screens need a taller vertical FOV to show a useful slice of the room
const restFov = (aspect) => (aspect < 1 ? 100 : FOV_REST);
const maxFov = (aspect) => (aspect < 1 ? 115 : 95);
const V_MIN = 0.1;
const V_MAX = 0.9;

const PanoramaViewer = forwardRef(function PanoramaViewer(
  {
    location, pois, playing, onNavigate, onViewChange, onFirstInteraction, insetRight = 0,
    guideOn = true, talking = false, say = null, guideName, onSayClose, onTyping, onFairyTap, onPoiFocus, pointed,
  },
  ref,
) {
  const hostRef = useRef(null);
  const stateRef = useRef(null);
  const hotspotEls = useRef([]);
  const [fading, setFading] = useState(true);
  const [loadingVideo, setLoadingVideo] = useState(false);
  const [openInfo, setOpenInfo] = useState(null);
  const sayRef = useRef(null);
  const leaving = useRef(false);

  // --- Three.js setup (once) ---
  useEffect(() => {
    const host = hostRef.current;
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, coarse ? 1.5 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.prepend(renderer.domElement);
    renderer.domElement.className = 'pano-canvas';

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(FOV_REST, 1, 0.1, 1000);
    const geometry = new THREE.SphereGeometry(500, 96, 64);
    geometry.scale(-1, 1, 1);
    const material = new THREE.MeshBasicMaterial({ color: 0x111111 });
    scene.add(new THREE.Mesh(geometry, material));
    addGuideLights(scene);
    const actor = new GuideActor(scene);
    const clock = new THREE.Clock();

    const s = {
      renderer, scene, camera, material, actor,
      view: { u: 0.5, v: 0.5, fov: FOV_REST },
      target: { u: 0.5, v: 0.5, fov: FOV_REST },
      vel: { u: 0, v: 0 },
      drag: null,
      hotspots: [],
      gyro: null, // { u, v, offset } while the phone's motion sensor steers the view
      raf: 0,
      lastReport: 0,
    };
    stateRef.current = s;

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = host;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // centre the view in the area left free by the side panel
      const inset = insetRef.current;
      if (inset > 0) camera.setViewOffset(w, h, inset / 2, 0, w, h);
      else camera.clearViewOffset();
      camera.updateProjectionMatrix();
    };
    s.resize = resize;
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    resize();

    const look = new THREE.Vector3();
    const tmp = new THREE.Vector3();
    const head = new THREE.Vector3();
    const feet = new THREE.Vector3();
    // ax/ay: where the cloud is anchored; it only moves again once the fairy has drifted
    // clearly away, so her bobbing and small flights do not drag the text around
    const bubble = { x: -1, y: -1, ax: -1, ay: -1, side: 'right' };
    // Comic cloud beside the fairy: it sits to her left or right (never over her body),
    // falls back to above / below her on narrow screens, and a trail of small cloud
    // puffs points from the cloud to her head.
    const placeBubble = (w, h) => {
      const el = sayRef.current;
      if (!el || el.hidden) { bubble.x = -1; return; }
      const bw = el.offsetWidth;
      const bh = el.offsetHeight;
      // phones: the note stays still in the top-left corner under the location bar
      if (w <= 860 || h <= 520) {
        const bar = host.closest('.tour')?.querySelector('.tour-top');
        const y = bar ? bar.getBoundingClientRect().bottom - host.getBoundingClientRect().top + 8 : 72;
        if (bubble.x !== 12 || bubble.y !== y) {
          bubble.x = 12; bubble.y = y; bubble.ax = -1;
          el.style.transform = `translate3d(12px, ${y}px, 0)`;
        }
        el.classList.add('no-tail', 'is-docked');
        return;
      }
      el.classList.remove('is-docked');
      head.copy(actor.headPosition());
      actor.feetPosition(feet);
      const ahead = head.clone().applyMatrix4(camera.matrixWorldInverse).z < 0;
      head.project(camera);
      feet.project(camera);
      // the side panel on wide screens, the control column on phones
      const free = w - (insetRef.current || (w <= 860 ? 68 : 0));
      const top = 84;
      const bottom = h - 96;
      let hx = ((head.x + 1) / 2) * w;
      let hy = ((1 - head.y) / 2) * h;
      let fy = ((1 - feet.y) / 2) * h;
      const visible = ahead && actor.enabled && actor.g;
      if (!visible) { hx = free / 2; hy = h * 0.62; fy = hy; }
      // her wings make her about as wide as she is tall
      const half = visible ? Math.max(28, (fy - hy) * 0.55) : 0;
      const gap = 18;

      const prevSide = bubble.side;
      const fitsRight = hx + half + gap + bw <= free - 12;
      const fitsLeft = hx - half - gap - bw >= 12;
      // keep the current side while it still fits, so the cloud does not flip-flop
      if (bubble.side === 'right' && !fitsRight && fitsLeft) bubble.side = 'left';
      else if (bubble.side === 'left' && !fitsLeft && fitsRight) bubble.side = 'right';
      else if (bubble.side === 'above' || bubble.side === 'below' || (!fitsRight && !fitsLeft)) {
        bubble.side = fitsRight ? 'right' : fitsLeft ? 'left'
          : hy - bh - gap >= top ? 'above' : fy + gap + bh <= bottom ? 'below' : 'above';
      }

      const sideChanged = bubble.side !== prevSide;
      let tx;
      let ty;
      if (bubble.side === 'right' || bubble.side === 'left') {
        tx = bubble.side === 'right' ? hx + half + gap : hx - half - gap - bw;
        ty = hy - bh * 0.55; // her face sits a bit below the middle of the cloud
      } else {
        tx = hx - bw / 2;
        ty = bubble.side === 'above' ? hy - bh - gap - 10 : fy + gap;
      }
      tx = Math.min(free - bw - 12, Math.max(12, tx));
      ty = Math.min(bottom - bh, Math.max(top, ty));
      if (bubble.ax < 0 || Math.hypot(tx - bubble.ax, ty - bubble.ay) > 90 || sideChanged) {
        bubble.ax = tx; bubble.ay = ty;
      }
      if (bubble.x < 0) { bubble.x = bubble.ax; bubble.y = bubble.ay; }
      bubble.x += (bubble.ax - bubble.x) * 0.08;
      bubble.y += (bubble.ay - bubble.y) * 0.08;
      el.style.transform = `translate3d(${bubble.x}px, ${bubble.y}px, 0)`;

      // trail of puffs: from the cloud's nearest edge towards her head
      const ex = Math.min(bubble.x + bw - 26, Math.max(bubble.x + 26, hx));
      const ey = Math.min(bubble.y + bh - 22, Math.max(bubble.y + 22, hy));
      let dx = hx - ex;
      let dy = hy - ey;
      const len = Math.hypot(dx, dy);
      const reach = len - Math.max(22, half * 0.6); // stop before her face
      el.classList.toggle('no-tail', !visible || reach < 26);
      if (len > 0) { dx /= len; dy /= len; }
      el.style.setProperty('--p1x', `${ex - bubble.x + dx * reach * 0.42}px`);
      el.style.setProperty('--p1y', `${ey - bubble.y + dy * reach * 0.42}px`);
      el.style.setProperty('--p2x', `${ex - bubble.x + dx * reach * 0.82}px`);
      el.style.setProperty('--p2y', `${ey - bubble.y + dy * reach * 0.82}px`);
    };
    const tick = (t) => {
      s.raf = requestAnimationFrame(tick);
      const { view, target, vel } = s;

      if (!s.drag) {
        // inertia after a drag, then ease towards target
        if (Math.abs(vel.u) > 1e-5 || Math.abs(vel.v) > 1e-5) {
          target.u += vel.u;
          target.v += vel.v;
          vel.u *= 0.92;
          vel.v *= 0.92;
        }
      }
      if (s.gyro && s.gyro.u !== undefined) {
        target.u = s.gyro.u + s.gyro.offset;
        target.v = s.gyro.v;
        vel.u = vel.v = 0;
      }
      target.v = Math.min(V_MAX, Math.max(V_MIN, target.v));
      target.fov = Math.min(maxFov(camera.aspect), Math.max(FOV_MIN, target.fov));
      let du = target.u - view.u;
      du -= Math.round(du); // shortest way round
      const ease = s.drag ? 1 : s.gyro ? 0.3 : 0.12;
      view.u += du * ease;
      view.v += (target.v - view.v) * ease;
      view.fov += (target.fov - view.fov) * 0.1;
      view.u = ((view.u % 1) + 1) % 1;

      if (Math.abs(camera.fov - view.fov) > 0.01) {
        camera.fov = view.fov;
        camera.updateProjectionMatrix();
      }
      camera.lookAt(dirFromUV(view.u, view.v, 1, look));
      camera.updateMatrixWorld();

      const w = host.clientWidth;
      const h = host.clientHeight;
      s.hotspots.forEach((hs, i) => {
        const el = hotspotEls.current[i];
        if (!el) return;
        dirFromUV(hs.u, hs.v, 10, tmp);
        const inFront = tmp.clone().applyMatrix4(camera.matrixWorldInverse).z < 0;
        tmp.project(camera);
        const visible = inFront && Math.abs(tmp.x) < 1.2 && Math.abs(tmp.y) < 1.2;
        el.style.visibility = visible ? 'visible' : 'hidden';
        if (visible) {
          el.style.transform = `translate3d(${((tmp.x + 1) / 2) * w}px, ${((1 - tmp.y) / 2) * h}px, 0)`;
        }
      });

      actor.update(clock.getDelta(), view.u);
      placeBubble(w, h);
      renderer.render(scene, camera);
      if (onViewChangeRef.current && t - s.lastReport > 60) {
        s.lastReport = t;
        onViewChangeRef.current(view.u, view.fov);
      }
    };
    s.raf = requestAnimationFrame(tick);

    return () => {
      s.gyroOff?.();
      cancelAnimationFrame(s.raf);
      ro.disconnect();
      geometry.dispose();
      material.map?.dispose();
      material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  const insetRef = useRef(insetRight);
  insetRef.current = insetRight;
  useEffect(() => { stateRef.current?.resize?.(); }, [insetRight]);

  const onViewChangeRef = useRef(onViewChange);
  onViewChangeRef.current = onViewChange;
  const firstRef = useRef(onFirstInteraction);
  firstRef.current = onFirstInteraction;
  const tapRef = useRef(onFairyTap);
  tapRef.current = onFairyTap;

  // --- Pointer, wheel and keyboard controls ---
  useEffect(() => {
    const host = hostRef.current;
    const s = stateRef.current;
    const pointers = new Map();
    let pinchStart = null;

    const degPerPx = () => s.view.fov / host.clientHeight;

    const down = (e) => {
      if (e.target.closest('.hotspot, .info-pop, .fairy-say')) return;
      host.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinchStart = { dist: Math.hypot(a.x - b.x, a.y - b.y), fov: s.target.fov };
        s.drag = null;
        return;
      }
      s.drag = { x: e.clientX, y: e.clientY, t: performance.now(), x0: e.clientX, y0: e.clientY };
      s.vel.u = s.vel.v = 0;
      host.classList.add('is-dragging');
      setOpenInfo(null);
      firstRef.current?.();
    };
    const move = (e) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinchStart && pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        s.target.fov = pinchStart.fov * (pinchStart.dist / d);
        return;
      }
      if (!s.drag) return;
      const k = degPerPx();
      const du = (-(e.clientX - s.drag.x) * k) / 360;
      const dv = (-(e.clientY - s.drag.y) * k) / 180;
      if (s.gyro) {
        s.gyro.offset += du; // with the sensor on, dragging turns the room around you
        s.drag.x = e.clientX;
        s.drag.y = e.clientY;
        return;
      }
      s.target.u += du;
      s.target.v += dv;
      s.view.u = s.target.u;
      s.view.v = Math.min(V_MAX, Math.max(V_MIN, s.target.v));
      s.vel.u = du * 0.6;
      s.vel.v = dv * 0.6;
      s.drag.x = e.clientX;
      s.drag.y = e.clientY;
    };
    const raycaster = new THREE.Raycaster();
    const up = (e) => {
      const d = s.drag;
      if (d && pointers.size === 1 && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 6 && performance.now() - d.t < 400) {
        // a tap, not a drag: did it land on the fairy?
        const r = host.getBoundingClientRect();
        const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        raycaster.setFromCamera(ndc, s.camera);
        if (s.actor.hitTest(raycaster)) tapRef.current?.();
      }
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinchStart = null;
      if (pointers.size === 0) {
        s.drag = null;
        host.classList.remove('is-dragging');
      }
    };
    const wheel = (e) => {
      e.preventDefault();
      s.target.fov += e.deltaY * 0.04;
    };
    const key = (e) => {
      const step = 0.025;
      const map = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      if (map[e.key]) {
        e.preventDefault();
        s.target.u += map[e.key][0];
        s.target.v += map[e.key][1];
      } else if (e.key === '+' || e.key === '=') s.target.fov -= 6;
      else if (e.key === '-') s.target.fov += 6;
    };

    host.addEventListener('pointerdown', down);
    host.addEventListener('pointermove', move);
    host.addEventListener('pointerup', up);
    host.addEventListener('pointercancel', up);
    host.addEventListener('wheel', wheel, { passive: false });
    host.addEventListener('keydown', key);
    return () => {
      host.removeEventListener('pointerdown', down);
      host.removeEventListener('pointermove', move);
      host.removeEventListener('pointerup', up);
      host.removeEventListener('pointercancel', up);
      host.removeEventListener('wheel', wheel);
      host.removeEventListener('keydown', key);
    };
  }, []);

  // --- Media loading per location ---
  const videoRef = useRef(null);
  useEffect(() => {
    const s = stateRef.current;
    let cancelled = false;
    let posterTex = null;
    let videoTex = null;
    let video = null;

    s.hotspots = location.hotspots;
    leaving.current = false;
    setOpenInfo(null);
    setFading(true);

    const fadeIn = setTimeout(async () => {
      const loader = new THREE.TextureLoader();
      try {
        posterTex = await loader.loadAsync(location.media.poster || location.media.src);
      } catch {
        posterTex = null;
      }
      if (cancelled) { posterTex?.dispose(); return; }
      if (posterTex) {
        posterTex.colorSpace = THREE.SRGBColorSpace;
        posterTex.generateMipmaps = false;
        posterTex.minFilter = THREE.LinearFilter;
        const old = s.material.map;
        s.material.map = posterTex;
        s.material.color.set(0xffffff);
        s.material.needsUpdate = true;
        if (old && old !== posterTex) old.dispose();
      }
      // arrive: start slightly zoomed in, ease out to rest
      const iv = location.initialView || { u: 0.5, v: 0.5 };
      s.view.u = s.target.u = iv.u;
      s.view.v = s.target.v = iv.v;
      s.vel.u = s.vel.v = 0;
      s.target.fov = restFov(s.camera.aspect);
      s.view.fov = s.target.fov * 0.8;
      s.actor.arrive(iv.u, s.camera.aspect < 1);
      setFading(false);

      if (location.media.type === 'video') {
        video = document.createElement('video');
        video.crossOrigin = 'anonymous';
        if (preferLightVideo) {
          // the light encode may not exist for a newly added point: fall back to the full one
          const v = video;
          v.addEventListener('error', () => {
            if (cancelled || v.src.endsWith(location.media.src)) return;
            v.src = location.media.src;
            if (playingRef.current) v.play().catch(() => setLoadingVideo(false));
          }, { once: true });
          video.src = lightVideoSrc(location.media.src);
        } else {
          video.src = location.media.src;
        }
        video.muted = true;
        video.loop = true;
        video.playsInline = true;
        video.preload = 'auto';
        videoRef.current = video;
        setLoadingVideo(true);
        video.addEventListener('playing', () => {
          if (cancelled || videoTex) return;
          videoTex = new THREE.VideoTexture(video);
          videoTex.colorSpace = THREE.SRGBColorSpace;
          videoTex.generateMipmaps = false;
          videoTex.minFilter = THREE.LinearFilter;
          s.material.map = videoTex;
          s.material.needsUpdate = true;
          posterTex?.dispose();
          posterTex = null;
          setLoadingVideo(false);
        }, { once: true });
        if (playingRef.current) video.play().catch(() => setLoadingVideo(false));
        else setLoadingVideo(false);
      }
    }, 240);

    return () => {
      cancelled = true;
      clearTimeout(fadeIn);
      videoRef.current = null;
      if (video) video.pause();
      // keep the last frame on screen while the veil fades in, then tear down
      const v = video;
      const vt = videoTex;
      const pt = posterTex;
      setTimeout(() => {
        if (v) {
          v.removeAttribute('src');
          v.load();
        }
        [vt, pt].forEach((tex) => {
          if (!tex) return;
          if (s.material.map === tex) {
            s.material.map = null;
            s.material.color.set(0x111111);
            s.material.needsUpdate = true;
          }
          tex.dispose();
        });
      }, 320);
    };
  }, [location]);

  useEffect(() => { stateRef.current?.actor.setEnabled(guideOn); }, [guideOn]);
  useEffect(() => { stateRef.current?.actor.setTalking(talking); }, [talking]);

  const playingRef = useRef(playing);
  playingRef.current = playing;
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (playing) v.play().catch(() => {});
    else v.pause();
  }, [playing]);

  // no decoding (and no battery) spent while the tab is in the background
  useEffect(() => {
    const onVis = () => {
      const v = videoRef.current;
      if (!v) return;
      if (document.hidden) v.pause();
      else if (playingRef.current) v.play().catch(() => {});
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  useImperativeHandle(ref, () => ({
    lookTo(u, v) {
      const s = stateRef.current;
      if (s.gyro?.u !== undefined) { s.gyro.offset = u - s.gyro.u; return; }
      s.vel.u = s.vel.v = 0;
      s.target.u = u;
      s.target.v = v ?? s.target.v;
    },
    // turn to a spot and send the fairy there to point at it
    show(u, v, seconds) {
      this.lookTo(u - 0.03, Math.min(0.62, Math.max(0.4, v)));
      stateRef.current.actor.pointAt(u, v, seconds);
    },
    release() {
      stateRef.current.actor.release();
    },
    recenter() {
      const s = stateRef.current;
      const iv = location.initialView || { u: 0.5, v: 0.5 };
      s.vel.u = s.vel.v = 0;
      if (s.gyro?.u !== undefined) s.gyro.offset = iv.u - s.gyro.u;
      s.target.u = iv.u;
      s.target.v = iv.v;
      s.target.fov = restFov(s.camera.aspect);
    },
    zoom(delta) {
      stateRef.current.target.fov += delta;
    },
    // Steer the view with the phone's motion sensor. Resolves false when there is none.
    async setGyro(on) {
      const s = stateRef.current;
      s.gyroOff?.();
      s.gyroOff = null;
      s.gyro = null;
      if (!on) return true;
      const DOE = window.DeviceOrientationEvent;
      if (!DOE) return false;
      if (typeof DOE.requestPermission === 'function') {
        try { if ((await DOE.requestPermission()) !== 'granted') return false; } catch { return false; }
      }
      const g = { offset: 0 };
      const d = Math.PI / 180;
      const euler = new THREE.Euler();
      const qd = new THREE.Quaternion();
      const q0 = new THREE.Quaternion();
      const q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5)); // look out of the back of the phone
      const zee = new THREE.Vector3(0, 0, 1);
      const fwd = new THREE.Vector3();
      return new Promise((resolve) => {
        let settled = false;
        const onOrient = (e) => {
          if (e.alpha == null || e.beta == null) return;
          const screenAngle = (screen.orientation?.angle ?? window.orientation ?? 0) * d;
          euler.set(e.beta * d, e.alpha * d, -e.gamma * d, 'YXZ');
          qd.setFromEuler(euler).multiply(q1).multiply(q0.setFromAxisAngle(zee, -screenAngle));
          fwd.set(0, 0, -1).applyQuaternion(qd);
          const u = Math.atan2(fwd.z, fwd.x) / (Math.PI * 2);
          const v = Math.acos(Math.min(1, Math.max(-1, fwd.y))) / Math.PI;
          if (g.u === undefined) g.offset = s.target.u - u; // keep what is on screen when it switches on
          g.u = u;
          g.v = v;
          if (!settled) { settled = true; s.gyro = g; resolve(true); }
        };
        window.addEventListener('deviceorientation', onOrient);
        s.gyroOff = () => window.removeEventListener('deviceorientation', onOrient);
        setTimeout(() => {
          if (settled) return;
          s.gyroOff?.();
          s.gyroOff = null;
          resolve(false);
        }, 1500);
      });
    },
  }), [location]);

  const poiById = Object.fromEntries((pois || []).map((p) => [p.id, p]));

  // walk through a marker: turn to it and push in, then hand over to the next point
  const goThrough = (hs) => {
    if (leaving.current) return;
    leaving.current = true;
    const s = stateRef.current;
    s.vel.u = s.vel.v = 0;
    s.target.u = hs.u;
    s.target.v = 0.5;
    s.target.fov = Math.max(FOV_MIN, s.view.fov * 0.55);
    setTimeout(() => onNavigate(hs.target), window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 300);
  };

  const toggleInfo = (i, hs) => {
    // with Bina on, every tap on a marker makes her explain that marker, even when the
    // card currently shows another one (a toggle would close it and leave the old text)
    if (guideOn && onPoiFocus) {
      setOpenInfo(i);
      onPoiFocus(poiById[hs.poi], hs);
      return;
    }
    setOpenInfo(openInfo !== i ? i : null);
  };

  return (
    <div
      ref={hostRef}
      className="pano"
      tabIndex={0}
      role="application"
      aria-label={`Panorama 360° ${location.name}. Seret atau gunakan tombol panah untuk melihat sekeliling.`}
    >
      <div className="hotspot-layer">
        {location.hotspots.map((hs, i) => (
          <Hotspot
            key={`${location.id}-${i}`}
            ref={(el) => (hotspotEls.current[i] = el)}
            hotspot={hs}
            poi={hs.poi ? poiById[hs.poi] : null}
            open={openInfo === i}
            popup={!guideOn}
            pointed={pointed === i}
            onToggle={() => toggleInfo(i, hs)}
            onNavigate={() => goThrough(hs)}
          />
        ))}
      </div>
      {guideOn && (
        <FairyBubble ref={sayRef} say={say} name={guideName} onClose={onSayClose} onTyping={onTyping} />
      )}
      <div className={`pano-veil${fading ? ' is-on' : ''}`} aria-hidden="true" />
      {loadingVideo && !fading && <div className="pano-loading" role="status">Memuat video 360°</div>}
    </div>
  );
});

export default PanoramaViewer;
