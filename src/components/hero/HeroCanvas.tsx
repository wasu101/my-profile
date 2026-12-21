'use client';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { getTheme, subscribeTheme } from '@/lib/theme';

/*
 * Page-wide backdrop (fixed behind every section's content), in the site's neo-brutal theme.
 * Scrolling moves the shapes from one formation to the next, one per section, so the sections read as
 * one continuous scene:
 *   hero → scattered in the empty gaps   about → columns down both edges   skills → orbiting ring
 *   universe → pulled into the 3D stage  projects → conveyor along top and bottom   contact → gathered round the edges
 * Layers:
 * - a field of ink dots rolling like waves (all motion in the vertex shader, so the CPU does nothing per dot)
 * - chunky yellow / pink / cream shapes with thick black outlines, floating at the edges
 * - the scene leans towards the mouse, shapes spin when pointed at, the pointer ripples the dots
 */

const INK = 0x0a0a0a;
const ZERO = new THREE.Vector2();
// shape colours per site theme (same slots, so a theme switch only recolours)
const PALETTES = {
  brutal: [0xffd60a, 0xe84a6b, 0xf4efe3, 0xffd60a, 0xe84a6b, 0xffffff],
  swiss: [0xe3301b, 0x111111, 0xffffff, 0xe3301b, 0xffffff, 0x111111],
} as const;
const THEME_INK = { brutal: INK, swiss: 0x111111 } as const;
// outline thickness: chunky for brutal, a hairline for swiss
const OUTLINE_SCALE = { brutal: 1.12, swiss: 1.045 } as const;

const DOT_VERT = /* glsl */ `
  uniform float uTime;
  uniform vec2 uMouse;      // pointer on the field plane (world x, z)
  uniform float uRipple;    // 0..1, fades out when the pointer leaves
  uniform float uPixelRatio;
  varying float vFade;
  void main() {
    vec3 p = position;
    float wave = sin(p.x * 0.18 + uTime * 0.9) * 0.9
               + cos(p.z * 0.22 + uTime * 0.7) * 0.7
               + sin((p.x + p.z) * 0.08 + uTime * 0.5) * 1.2;
    float d = distance(p.xz, uMouse);
    wave += sin(d * 0.9 - uTime * 4.0) * exp(-d * 0.16) * 1.6 * uRipple;
    p.y += wave;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = (2.2 + wave * 0.25) * uPixelRatio * (38.0 / -mv.z);
    // fade into the distance and towards the sides
    vFade = smoothstep(95.0, 30.0, -mv.z) * smoothstep(60.0, 30.0, abs(p.x));
  }
`;

const DOT_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vFade;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    if (dot(c, c) > 0.25) discard;
    gl_FragColor = vec4(uColor, 0.55 * vFade * uOpacity);
  }
`;

type Shape = {
  group: THREE.Group;
  anchor: THREE.Vector2; // position as a fraction of the visible area (-1..1)
  depth: number;
  size: number;
  spin: THREE.Vector3;
  phase: number;
  boost: number; // extra spin after being pointed at
  hover: number;
};

export default function HeroCanvas({ reducedMotion, onReady }: { reducedMotion: boolean; onReady?: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const readyRef = useRef(onReady);
  readyRef.current = onReady;

  useEffect(() => {
    const container = ref.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch {
      return; // the CSS shapes stay as the backdrop
    }
    const small = window.innerWidth < 768;
    let pixelRatio = Math.min(window.devicePixelRatio || 1, small ? 1.25 : 1.5);
    renderer.setPixelRatio(pixelRatio);
    renderer.setClearColor(0x000000, 0);
    const canvas = renderer.domElement;
    canvas.style.cssText = 'display:block;width:100%;height:100%;opacity:0;transition:opacity .9s ease-out';
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
    const camBase = new THREE.Vector3(0, 9, 34);
    camera.position.copy(camBase);
    const lookAt = new THREE.Vector3(0, 2, 0);

    scene.add(new THREE.AmbientLight(0xffffff, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 2.4);
    sun.position.set(-12, 20, 18);
    scene.add(sun);

    /* ---- dot field ---- */
    const COLS = small ? 70 : 110;
    const ROWS = small ? 45 : 60;
    const GAP = 1.15;
    const dotPos = new Float32Array(COLS * ROWS * 3);
    for (let r = 0, i = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++, i += 3) {
        dotPos[i] = (c - COLS / 2) * GAP;
        dotPos[i + 1] = -7;
        dotPos[i + 2] = (r - ROWS + 8) * GAP;
      }
    }
    const dotGeo = new THREE.BufferGeometry();
    dotGeo.setAttribute('position', new THREE.BufferAttribute(dotPos, 3));
    const dotMat = new THREE.ShaderMaterial({
      vertexShader: DOT_VERT,
      fragmentShader: DOT_FRAG,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uMouse: { value: new THREE.Vector2(999, 999) },
        uRipple: { value: 0 },
        uPixelRatio: { value: pixelRatio },
        uColor: { value: new THREE.Color(INK) },
        uOpacity: { value: 1 },
      },
    });
    const dots = new THREE.Points(dotGeo, dotMat);
    dots.frustumCulled = false;
    scene.add(dots);

    /* ---- outlined shapes ---- */
    const gradient = new THREE.DataTexture(new Uint8Array([90, 180, 255]), 3, 1, THREE.RedFormat);
    gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
    gradient.needsUpdate = true;
    const outlineMat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
    const geos = [
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.IcosahedronGeometry(0.62, 0),
      new THREE.TorusGeometry(0.5, 0.2, 10, 28),
      new THREE.ConeGeometry(0.6, 1.1, 4),
      new THREE.SphereGeometry(0.6, 20, 14),
      new THREE.OctahedronGeometry(0.66, 0),
      new THREE.CylinderGeometry(0.45, 0.45, 1, 24),
    ];
    const mats = PALETTES.brutal.map((color) => new THREE.MeshToonMaterial({ color, gradientMap: gradient }));

    // edges of the hero, clear of the headline (left) and the photo (right)
    const anchors: [number, number, number, number][] = small
      ? [
          [-0.85, 0.75, 0, 2.2],
          [0.85, 0.55, -6, 2.6],
          [-0.8, -0.7, -4, 2.4],
          [0.82, -0.8, 0, 2],
          [0.1, 0.92, -14, 2.6],
        ]
      : [
          // the empty gaps: between headline and photo, above the prompt, under the stats
          [0.2, 0.55, -8, 2.4],
          [0.26, -0.08, -16, 2.2],
          [-0.55, 0.88, -14, 2],
          [-0.72, -0.92, -2, 2.1],
          [0.58, -0.9, -4, 2],
          [0.98, 0.2, -2, 2.1],
        ];
    const shapes: Shape[] = anchors.map(([x, y, depth, size], i) => {
      const geo = geos[i % geos.length];
      const body = new THREE.Mesh(geo, mats[i % mats.length]);
      const outline = new THREE.Mesh(geo, outlineMat);
      outline.scale.setScalar(1.12); // inverted hull = thick black border like .brut-border
      const group = new THREE.Group();
      group.add(outline, body);
      group.scale.setScalar(reducedMotion ? size : 0.001);
      group.rotation.set(i * 0.7, i * 1.3, i * 0.4);
      scene.add(group);
      return {
        group,
        anchor: new THREE.Vector2(x, y),
        depth,
        size,
        spin: new THREE.Vector3(0.15 + (i % 3) * 0.08, 0.25 + (i % 4) * 0.06, 0.05 * (i % 2)),
        phase: i * 1.37,
        boost: 0,
        hover: 0,
      };
    });
    const bodies = shapes.map((s) => s.group.children[1]);
    const outlines = shapes.map((s) => s.group.children[0]);

    /* ---- theme: recolour in place when the site theme changes ---- */
    const applyTheme = () => {
      const theme = getTheme();
      PALETTES[theme].forEach((c, i) => mats[i].color.setHex(c));
      outlineMat.color.setHex(THEME_INK[theme]);
      (dotMat.uniforms.uColor.value as THREE.Color).setHex(THEME_INK[theme]);
      outlines.forEach((o) => o.scale.setScalar(OUTLINE_SCALE[theme]));
    };
    applyTheme();
    const unsubscribeTheme = subscribeTheme(() => {
      applyTheme();
      if (reducedMotion && compiled) renderer.render(scene, camera); // the still frame
    });

    /* ---- sizing: shapes are placed by screen fraction so they stay at the edges ---- */
    const halfSize = new THREE.Vector2();
    const place = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    /** screen-fraction spot → world position */
    const toWorld = (spot: { x: number; y: number; depth: number }, out: THREE.Vector3) => {
      const half = visibleHalf(spot.depth);
      return out.set(spot.x * half.x * 0.92, lookAt.y + spot.y * half.y * 0.82, spot.depth);
    };
    const visibleHalf = (depth: number) => {
      const dist = camBase.z - depth;
      const hh = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * dist;
      return halfSize.set(hh * camera.aspect, hh);
    };
    const ro = new ResizeObserver(place);
    ro.observe(container);
    place();

    /* ---- input (the canvas sits behind the content, so listen on the window) ---- */
    const mouse = new THREE.Vector2();
    const mouseSmooth = new THREE.Vector2();
    let pointerIn = false;
    let pointerDirty = false;
    const ndc = new THREE.Vector2();
    const onMove = (e: PointerEvent) => {
      const r = container.getBoundingClientRect();
      if (e.clientY < r.top || e.clientY > r.bottom) {
        pointerIn = false;
        return;
      }
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      mouse.copy(ndc);
      pointerIn = true;
      pointerDirty = true;
    };
    const onLeave = () => (pointerIn = false);
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);

    const raycaster = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 7);
    const hitPoint = new THREE.Vector3();
    let hovered = -1;

    /* ---- formations: one per section, blended by scroll position ---- */
    type Spot = { x: number; y: number; depth: number; scale: number };
    const n = shapes.length;
    const formations: ((i: number, t: number) => Spot)[] = [
      // hero: the empty gaps
      (i) => ({ x: shapes[i].anchor.x, y: shapes[i].anchor.y, depth: shapes[i].depth, scale: 1 }),
      // about: two columns down the edges
      (i) => ({ x: i % 2 ? 0.93 : -0.93, y: 0.62 - Math.floor(i / 2) * (1.24 / Math.max(Math.ceil(n / 2) - 1, 1)), depth: -4 - (i % 3) * 3, scale: 0.85 }),
      // skills: an orbiting ring
      (i, t) => {
        const a = (i / n) * Math.PI * 2 + t * 0.18;
        return { x: Math.cos(a) * 0.86, y: Math.sin(a) * 0.78, depth: -10 + Math.sin(a) * 6, scale: 0.8 };
      },
      // universe: sucked into the stage
      (i, t) => {
        const a = (i / n) * Math.PI * 2 + t * 0.6;
        return { x: Math.cos(a) * 0.12, y: -0.05 + Math.sin(a) * 0.1, depth: -46, scale: 0.35 };
      },
      // projects: a conveyor running along the top and bottom edges
      (i, t) => {
        const top = i % 2 === 0;
        const lane = (Math.floor(i / 2) / Math.ceil(n / 2) + t * 0.025 * (top ? 1 : -1)) % 1;
        return { x: ((lane + 1) % 1) * 2.3 - 1.15, y: top ? 0.86 : -0.86, depth: -6, scale: 0.7 };
      },
      // contact: gathered round the edges, bobbing
      (i, t) => {
        const a = (i / n) * Math.PI * 2 + 0.4;
        return { x: Math.sign(Math.cos(a)) * (0.8 + 0.12 * Math.abs(Math.sin(a))), y: Math.sin(a) * 0.7 + Math.sin(t * 1.2 + i) * 0.04, depth: -3, scale: 0.95 };
      },
    ];
    // dot field strength per section (it belongs to the hero, and comes back faintly for contact)
    const dotLevels = [1, 0.35, 0.15, 0, 0, 0.45];
    const SECTION_IDS = [null, 'about', 'skills', 'universe', 'projects', 'contact'];
    let keyY: number[] = SECTION_IDS.map((_, k) => k * window.innerHeight);
    const measureSections = () => {
      const vh = window.innerHeight;
      keyY = SECTION_IDS.map((id, k) => {
        if (!id) return 0;
        const el = document.getElementById(id);
        // the formation is complete when the section's top is a quarter of the way up the screen
        return el ? el.getBoundingClientRect().top + window.scrollY - vh * 0.25 : keyY[k];
      });
      for (let k = 1; k < keyY.length; k++) keyY[k] = Math.max(keyY[k], keyY[k - 1] + 1);
    };
    measureSections();
    const sectionRo = new ResizeObserver(measureSections);
    sectionRo.observe(document.body);
    let scrollSmooth = window.scrollY;
    const smooth = (x: number) => x * x * (3 - 2 * x);
    const a = { x: 0, y: 0, depth: 0, scale: 0 } as Spot;
    const posA = new THREE.Vector3();
    const posB = new THREE.Vector3();

    /* ---- loop ---- */
    const clock = new THREE.Clock();
    let elapsed = 0;
    let shown = false;
    let frames = 0;
    let fpsTime = 0;
    let slowFor = 0;
    const tmp = new THREE.Vector3();

    const tick = () => {
      const dt = Math.min(clock.getDelta(), 0.05);
      elapsed += dt;
      const t = reducedMotion ? 0 : elapsed;
      dotMat.uniforms.uTime.value = t;

      // pointer: which shape, and where it touches the dot field
      if (pointerDirty) {
        pointerDirty = false;
        raycaster.setFromCamera(ndc, camera);
        const hit = raycaster.intersectObjects(bodies, false)[0];
        hovered = hit ? bodies.indexOf(hit.object) : -1;
        if (hovered >= 0) shapes[hovered].boost = Math.min(shapes[hovered].boost + 6, 9);
        if (raycaster.ray.intersectPlane(plane, hitPoint)) dotMat.uniforms.uMouse.value.set(hitPoint.x, hitPoint.z);
      }
      const ripple = dotMat.uniforms.uRipple;
      ripple.value += ((pointerIn && !reducedMotion ? 1 : 0) - ripple.value) * Math.min(dt * 3, 1);

      // camera leans towards the pointer
      mouseSmooth.lerp(pointerIn ? mouse : ZERO, Math.min(dt * 2.5, 1));
      camera.position.set(camBase.x + mouseSmooth.x * 3, camBase.y + mouseSmooth.y * 1.6, camBase.z);
      camera.lookAt(lookAt);

      // where are we on the page: section k, and how far into the move to section k + 1
      scrollSmooth += (window.scrollY - scrollSmooth) * Math.min(dt * 7, 1);
      let k = 0;
      while (k < keyY.length - 2 && scrollSmooth >= keyY[k + 1]) k++;
      const seg = THREE.MathUtils.clamp((scrollSmooth - keyY[k]) / (keyY[k + 1] - keyY[k]), 0, 1);
      // hold each formation, move during the last 55% of the way to the next section
      const blend = reducedMotion ? 0 : smooth(THREE.MathUtils.clamp((seg - 0.45) / 0.55, 0, 1));
      const kk = reducedMotion ? 0 : k;
      dotMat.uniforms.uOpacity.value = THREE.MathUtils.lerp(dotLevels[kk], dotLevels[kk + 1], blend);
      // the dots sink away as they fade
      dots.position.y = -(1 - dotMat.uniforms.uOpacity.value) * 6;

      // tall phone screens: smaller shapes so they stay decoration, not clutter
      const sizeK = THREE.MathUtils.clamp(camera.aspect * 1.1, 0.42, 1);
      shapes.forEach((s, i) => {
        // pop in one after another
        const pop = reducedMotion ? 1 : THREE.MathUtils.clamp((elapsed - 0.15 - i * 0.09) / 0.7, 0, 1);
        const back = 1 + 2.4 * Math.pow(pop - 1, 3) + 1.4 * Math.pow(pop - 1, 2); // easeOutBack
        s.hover += ((i === hovered ? 1 : 0) - s.hover) * Math.min(dt * 8, 1);
        // each shape sets off a little after the one before, so they stream rather than jump together
        const b = THREE.MathUtils.clamp((blend - (i / n) * 0.25) / 0.75, 0, 1);
        Object.assign(a, formations[kk](i, t));
        const from = toWorld(a, posA);
        const scaleA = a.scale;
        Object.assign(a, formations[Math.min(kk + 1, formations.length - 1)](i, t));
        const to = toWorld(a, posB);
        // arc through the scene instead of a straight line
        tmp.lerpVectors(from, to, smooth(b));
        tmp.z += Math.sin(b * Math.PI) * 8;
        tmp.x += Math.sin(t * 0.4 + s.phase) * 0.8;
        tmp.y += Math.sin(t * 0.9 + s.phase) * 0.7;
        s.group.position.copy(tmp);
        const formScale = THREE.MathUtils.lerp(scaleA, a.scale, smooth(b));
        s.group.scale.setScalar(Math.max(s.size * sizeK * formScale * back * (1 + s.hover * 0.18), 0.001));
        if (b > 0 && b < 1) s.boost = Math.max(s.boost, 2.5); // spin while travelling

        s.boost = Math.max(s.boost - dt * 6, 0);
        const sp = reducedMotion ? 0 : 1 + s.boost;
        s.group.rotation.x += s.spin.x * dt * sp;
        s.group.rotation.y += s.spin.y * dt * sp;
        s.group.rotation.z += s.spin.z * dt * sp;
      });

      renderer.render(scene, camera);
      if (!shown) {
        shown = true;
        canvas.style.opacity = '1';
        readyRef.current?.();
      }

      // drop resolution on a struggling device
      frames++;
      fpsTime += dt;
      if (fpsTime >= 1) {
        slowFor = frames / fpsTime < 40 ? slowFor + 1 : 0;
        if (slowFor >= 2 && pixelRatio > 1) {
          pixelRatio = 1;
          renderer.setPixelRatio(1);
          dotMat.uniforms.uPixelRatio.value = 1;
          place();
        }
        frames = 0;
        fpsTime = 0;
      }
    };

    // run only while the hero is on screen and the tab is visible; one still frame for reduced motion
    let inView = true;
    let compiled = false;
    const setRunning = () => {
      const run = compiled && inView && document.visibilityState === 'visible';
      if (run) clock.getDelta();
      renderer.setAnimationLoop(run ? tick : null);
    };
    const io = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      setRunning();
    });
    io.observe(container);
    document.addEventListener('visibilitychange', setRunning);

    let cancelled = false;
    renderer
      .compileAsync(scene, camera)
      .catch(() => {})
      .then(() => {
        if (cancelled) return;
        compiled = true;
        setRunning();
      });

    return () => {
      unsubscribeTheme();
      cancelled = true;
      renderer.setAnimationLoop(null);
      io.disconnect();
      ro.disconnect();
      sectionRo.disconnect();
      document.removeEventListener('visibilitychange', setRunning);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      [outlineMat, dotMat].forEach((m) => m.dispose());
      dotGeo.dispose();
      gradient.dispose();
      renderer.dispose();
      canvas.remove();
    };
  }, [reducedMotion]);

  return <div ref={ref} aria-hidden className="absolute inset-0 pointer-events-none" />;
}
