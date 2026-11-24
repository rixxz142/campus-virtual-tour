import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { loadGuide, addGuideLights } from '../../three/guideModel.js';

// Portrait of the guide in the side panel. Used on photo points and when the
// walking guide inside the panorama is switched off.
export default function VirtualGuide({ greetKey, talking }) {
  const hostRef = useRef(null);
  const api = useRef({});

  useEffect(() => {
    const host = hostRef.current;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 50);
    camera.position.set(0, 1.25, 5.4);
    camera.lookAt(0, 1.02, 0);
    addGuideLights(scene);

    const clock = new THREE.Clock();
    let guide = null;
    let raf = 0;
    let visible = true;
    let disposed = false;

    loadGuide().then((g) => {
      if (disposed) return;
      guide = g;
      scene.add(g.model);
      g.play('Wave', { once: true, fade: 0.1 });
      api.current = g;
    });

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = host;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    resize();
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(host);

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const dt = clock.getDelta();
      if (!visible) return;
      if (guide) {
        guide.mixer.update(reduce ? 0 : dt);
        guide.wings.flap(reduce ? 0 : dt, 0);
        if (!reduce) guide.model.position.y = 0.05 + Math.sin(clock.elapsedTime * 2.1) * 0.04;
      }
      renderer.render(scene, camera);
    };
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  useEffect(() => {
    if (greetKey) api.current.play?.('Wave', { once: true });
  }, [greetKey]);

  useEffect(() => {
    api.current.talk?.(talking);
  }, [talking]);

  return <div ref={hostRef} className="guide-stage" aria-hidden="true" />;
}
