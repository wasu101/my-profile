'use client';
import { useEffect, useRef, type RefObject } from 'react';
import * as THREE from 'three';
import { getTheme, subscribeTheme, type SiteTheme } from '@/lib/theme';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export interface GalaxyNode {
  id: string;
  label: string;
  kind: 'project' | 'tech';
  /** projects: 1, techs: number of projects using it */
  weight: number;
}

export interface GalaxyLink {
  source: number;
  target: number;
}

interface Props {
  nodes: GalaxyNode[];
  links: GalaxyLink[];
  selected: number | null;
  reducedMotion: boolean;
  onHover: (index: number | null) => void;
  onSelect: (index: number | null) => void;
  onError: () => void;
  /** boot progress, 0..1, with the step being worked on */
  onProgress?: (progress: number, step: BootStep) => void;
  /** first frame is on screen */
  onReady?: () => void;
  fpsRef: RefObject<HTMLSpanElement | null>;
}

// Site theme only. Brutal: yellow projects, pink highlights, cream tech. Swiss: red projects and
// highlights, paper-white tech. The Colors are shared by reference, so recolouring them in place
// recolours the scene (dim/link are cream at lower brightness).
const THEME_COLORS: Record<SiteTheme, { yellow: string; pink: string; cream: string }> = {
  brutal: { yellow: '#FFD60A', pink: '#E84A6B', cream: '#F4EFE3' },
  swiss: { yellow: '#F03E24', pink: '#F03E24', cream: '#F3F3EF' },
};
const COLORS = {
  yellow: new THREE.Color(),
  pink: new THREE.Color(),
  cream: new THREE.Color(),
  dim: new THREE.Color(),
  link: new THREE.Color(),
};
function syncThemeColors(theme: SiteTheme) {
  const c = THEME_COLORS[theme];
  COLORS.yellow.set(c.yellow);
  COLORS.pink.set(c.pink);
  COLORS.cream.set(c.cream);
  COLORS.dim.copy(COLORS.cream).multiplyScalar(0.16);
  COLORS.link.copy(COLORS.cream).multiplyScalar(0.42);
}
syncThemeColors('brutal');

const RADIUS = 24;
const CAMERA_DISTANCE = 66;
const FOCUS_DISTANCE = 42;

/* ---------- layout: small 3D force simulation, run once ---------- */
function computeLayout(nodes: GalaxyNode[], links: GalaxyLink[]): THREE.Vector3[] {
  const n = nodes.length;
  // deterministic start on a Fibonacci sphere, projects on the inside
  const pos = nodes.map((node, i) => {
    const y = 1 - (i / Math.max(n - 1, 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const th = i * 2.399963;
    return new THREE.Vector3(Math.cos(th) * r, y, Math.sin(th) * r).multiplyScalar(node.kind === 'project' ? 12 : 22);
  });
  const vel = pos.map(() => new THREE.Vector3());
  const d = new THREE.Vector3();
  const ITER = 320;

  for (let it = 0; it < ITER; it++) {
    const alpha = 1 - it / ITER;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        d.subVectors(pos[i], pos[j]);
        const dist2 = Math.max(d.lengthSq(), 0.25);
        d.multiplyScalar(420 / (dist2 * Math.sqrt(dist2)));
        vel[i].add(d);
        vel[j].sub(d);
      }
    }
    for (const { source, target } of links) {
      d.subVectors(pos[target], pos[source]);
      const dist = Math.max(d.length(), 0.01);
      // a tech used by one project only hugs that project
      const rest = nodes[target].weight <= 1 ? 7 : 15;
      d.multiplyScalar(((dist - rest) * 0.04) / dist);
      vel[source].add(d);
      vel[target].sub(d);
    }
    for (let i = 0; i < n; i++) {
      vel[i].addScaledVector(pos[i], -0.012);
      vel[i].multiplyScalar(0.55);
      pos[i].addScaledVector(vel[i], alpha);
    }
  }

  // centre, then fit so most nodes fill RADIUS; pull far outliers back in
  const centre = pos.reduce((acc, p) => acc.add(p), new THREE.Vector3()).divideScalar(Math.max(n, 1));
  pos.forEach((p) => p.sub(centre));
  const radii = pos.map((p) => p.length()).sort((a, b) => a - b);
  const typical = Math.max(radii[Math.floor((radii.length - 1) * 0.8)] ?? 1, 1);
  pos.forEach((p) => {
    p.multiplyScalar(RADIUS / typical);
    const r = p.length();
    if (r > RADIUS * 1.15) p.setLength(RADIUS * 1.15 + Math.log1p(r - RADIUS * 1.15) * 2);
  });
  return pos;
}

/* ---------- helpers ---------- */
const easeOutBack = (x: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
const easeOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);
const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1);

function makeLabel(text: string, kind: GalaxyNode['kind'], font: string, theme: SiteTheme) {
  const palette = THEME_COLORS[theme];
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const fontSize = 40;
  const fontSpec = `700 ${fontSize}px ${font}`;
  ctx.font = fontSpec;
  const padX = 18;
  const w = Math.ceil(ctx.measureText(text).width) + padX * 2;
  const h = fontSize + 26;
  // offset block shadow is a brutal thing; swiss labels sit flat
  const shadow = kind === 'project' && theme === 'brutal' ? 7 : 0;
  canvas.width = w + shadow;
  canvas.height = h + shadow;

  ctx.font = fontSpec;
  if (shadow) {
    ctx.fillStyle = palette.pink;
    ctx.fillRect(shadow, shadow, w, h);
  }
  ctx.fillStyle = kind === 'project' ? palette.yellow : palette.cream;
  ctx.fillRect(0, 0, w, h);
  ctx.lineWidth = theme === 'brutal' ? 4 : 2;
  ctx.strokeStyle = '#0A0A0A';
  ctx.strokeRect(theme === 'brutal' ? 2 : 1, theme === 'brutal' ? 2 : 1, w - (theme === 'brutal' ? 4 : 2), h - (theme === 'brutal' ? 4 : 2));
  ctx.fillStyle = kind === 'project' && theme === 'swiss' ? '#FFFFFF' : '#0A0A0A';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, padX, h / 2 + 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  return { texture, aspect: canvas.width / canvas.height };
}

function makeDotTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.85)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/* ---------- component ---------- */

export type BootStep = 'engine' | 'layout' | 'scene' | 'labels' | 'shaders' | 'ready';

/** Let the browser paint and handle scrolling before the next chunk of setup work */
const breathe = () =>
  new Promise<void>((resolve) => {
    if ('requestIdleCallback' in window) requestIdleCallback(() => resolve(), { timeout: 120 });
    else requestAnimationFrame(() => setTimeout(resolve, 0));
  });
export default function GalaxyCanvas({
  nodes,
  links,
  selected,
  reducedMotion,
  onHover,
  onSelect,
  onError,
  onProgress,
  onReady,
  fpsRef,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const selectedRef = useRef<number | null>(selected);
  const callbacks = useRef({ onHover, onSelect, onError, onProgress, onReady });
  callbacks.current = { onHover, onSelect, onError, onProgress, onReady };

  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || nodes.length === 0) return;

    let disposed = false;
    let cleanup = () => {};

    (async () => {
      // labels are drawn with the site's mono font
      const font = getComputedStyle(document.body).getPropertyValue('--font-jetbrains').trim() || 'monospace';
      let theme = getTheme();
      syncThemeColors(theme);
      await document.fonts?.ready;
      const progress = (p: number, step: BootStep) => callbacks.current.onProgress?.(p, step);
      progress(0.1, 'engine');
      await breathe();
      if (disposed) return;

      let renderer: THREE.WebGLRenderer;
      try {
        // same GPU as the hero backdrop: asking for 'high-performance' made Macs switch GPUs (~0.8 s freeze)
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
      } catch {
        callbacks.current.onError();
        return;
      }
      // GPU reset / driver crash: hand over to the 2D view instead of a frozen canvas
      renderer.domElement.addEventListener('webglcontextlost', () => callbacks.current.onError(), { once: true });

      const isSmall = window.innerWidth < 768;
      let pixelRatio = Math.min(window.devicePixelRatio || 1, isSmall ? 1.5 : 2);
      renderer.setPixelRatio(pixelRatio);
      renderer.setClearColor(0x000000, 0);
      renderer.domElement.style.display = 'block';
      // vertical swipes keep scrolling the page on touch screens
      renderer.domElement.style.touchAction = 'pan-y';
      // hidden until the first frame is ready, then faded in
      renderer.domElement.style.opacity = '0';
      renderer.domElement.style.transition = 'opacity 600ms ease-out';
      container.appendChild(renderer.domElement);
      // stop here if the section unmounts while booting
      const abandoned = () => {
        if (!disposed) return false;
        renderer.dispose();
        renderer.forceContextLoss();
        renderer.domElement.remove();
        return true;
      };

      const scene = new THREE.Scene();
      scene.fog = new THREE.Fog(0x0a0a0a, 70, 170);
      const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400);
      camera.position.set(0, 10, reducedMotion ? CAMERA_DISTANCE : 150);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.enablePan = false;
      controls.enableZoom = false;
      controls.rotateSpeed = 0.6;
      controls.autoRotate = !reducedMotion;
      controls.autoRotateSpeed = 0.7;
      renderer.domElement.style.touchAction = 'pan-y';

      // auto-rotate pauses while dragging (resumes after 3.5 s idle), hovering or focusing a node
      let autoRotateWanted = !reducedMotion;
      let idleTimer: ReturnType<typeof setTimeout> | undefined;
      const onControlStart = () => {
        autoRotateWanted = false;
        clearTimeout(idleTimer);
      };
      const onControlEnd = () => {
        clearTimeout(idleTimer);
        if (!reducedMotion) idleTimer = setTimeout(() => (autoRotateWanted = true), 3500);
      };
      controls.addEventListener('start', onControlStart);
      controls.addEventListener('end', onControlEnd);

      scene.add(new THREE.AmbientLight(0xffffff, 1.1));
      const key = new THREE.DirectionalLight(0xffffff, 2.2);
      key.position.set(30, 40, 50);
      scene.add(key);
      const rim = new THREE.DirectionalLight(0xffffff, 0.7);
      rim.position.set(-40, -20, -30);
      scene.add(rim);

      progress(0.25, 'layout');
      await breathe();
      if (abandoned()) return;

      /* ---- data ---- */
      const targets = computeLayout(nodes, links);
      const N = nodes.length;
      const current = targets.map(() => new THREE.Vector3());
      const projectIdx: number[] = [];
      const techIdx: number[] = [];
      nodes.forEach((node, i) => (node.kind === 'project' ? projectIdx : techIdx).push(i));
      const slotOf = new Int32Array(N); // index inside its instanced mesh
      projectIdx.forEach((nodeI, slot) => (slotOf[nodeI] = slot));
      techIdx.forEach((nodeI, slot) => (slotOf[nodeI] = slot));

      const baseSize = nodes.map((node) => (node.kind === 'project' ? 2.4 : Math.min(0.75 + node.weight * 0.3, 2.6)));
      const baseColor = nodes.map((node) => (node.kind === 'project' ? COLORS.yellow : COLORS.cream));
      const focus = new Float32Array(N).fill(1); // 1 = normal, 0 = dimmed
      const grow = new Float32Array(N).fill(1); // hover scale
      const phase = nodes.map((_, i) => i * 1.7);
      const spin = nodes.map((_, i) => 0.2 + ((i * 37) % 10) / 20);

      const neighbours: Set<number>[] = nodes.map(() => new Set<number>());
      links.forEach(({ source, target }) => {
        neighbours[source].add(target);
        neighbours[target].add(source);
      });

      progress(0.4, 'scene');
      await breathe();
      if (abandoned()) return;

      /* ---- meshes (instanced: one draw call per kind) ---- */
      const boxGeo = new THREE.BoxGeometry(1, 1, 1);
      const icoGeo = new THREE.IcosahedronGeometry(0.62, 1);
      const projectMat = new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.1 });
      const techMat = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.05, flatShading: true });
      const cageMat = new THREE.MeshBasicMaterial({ color: COLORS.yellow, wireframe: true, transparent: true, opacity: 0.35 });

      const projectMesh = new THREE.InstancedMesh(boxGeo, projectMat, Math.max(projectIdx.length, 1));
      const cageMesh = new THREE.InstancedMesh(boxGeo, cageMat, Math.max(projectIdx.length, 1));
      const techMesh = new THREE.InstancedMesh(icoGeo, techMat, Math.max(techIdx.length, 1));
      projectMesh.count = cageMesh.count = projectIdx.length;
      techMesh.count = techIdx.length;
      for (const mesh of [projectMesh, cageMesh, techMesh]) {
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.frustumCulled = false;
        scene.add(mesh);
      }
      const tmpColor = new THREE.Color();
      projectIdx.forEach((i, slot) => projectMesh.setColorAt(slot, baseColor[i]));
      techIdx.forEach((i, slot) => techMesh.setColorAt(slot, baseColor[i]));

      /* ---- links: one LineSegments ---- */
      const L = links.length;
      const linkPos = new Float32Array(L * 6);
      const linkCol = new Float32Array(L * 6);
      const linkGeo = new THREE.BufferGeometry();
      linkGeo.setAttribute('position', new THREE.BufferAttribute(linkPos, 3).setUsage(THREE.DynamicDrawUsage));
      linkGeo.setAttribute('color', new THREE.BufferAttribute(linkCol, 3).setUsage(THREE.DynamicDrawUsage));
      const linkMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.75 });
      const linkLines = new THREE.LineSegments(linkGeo, linkMat);
      linkLines.frustumCulled = false;
      scene.add(linkLines);

      /* ---- pulses travelling along links ---- */
      const dot = makeDotTexture();
      const PULSES_PER_LINK = 2;
      const P = L * PULSES_PER_LINK;
      const pulsePos = new Float32Array(P * 3);
      const pulseCol = new Float32Array(P * 3);
      const pulseOffset = Float32Array.from({ length: P }, (_, i) => ((i * 0.618) % 1));
      const pulseSpeed = Float32Array.from({ length: P }, (_, i) => 0.18 + ((i * 13) % 7) * 0.03);
      const pulseGeo = new THREE.BufferGeometry();
      pulseGeo.setAttribute('position', new THREE.BufferAttribute(pulsePos, 3).setUsage(THREE.DynamicDrawUsage));
      pulseGeo.setAttribute('color', new THREE.BufferAttribute(pulseCol, 3).setUsage(THREE.DynamicDrawUsage));
      const pulseMat = new THREE.PointsMaterial({
        size: 1.1,
        map: dot,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const pulses = new THREE.Points(pulseGeo, pulseMat);
      pulses.frustumCulled = false;
      pulses.visible = !reducedMotion;
      scene.add(pulses);

      /* ---- star dust ---- */
      const STARS = isSmall ? 600 : 1400;
      const starPos = new Float32Array(STARS * 3);
      for (let i = 0; i < STARS; i++) {
        // deterministic pseudo-random shell
        const u = ((i * 0.754877) % 1) * 2 - 1;
        const th = (i * 2.399963) % (Math.PI * 2);
        const r = 70 + ((i * 0.5698) % 1) * 90;
        const s = Math.sqrt(1 - u * u);
        starPos.set([Math.cos(th) * s * r, u * r, Math.sin(th) * s * r], i * 3);
      }
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
      const starMat = new THREE.PointsMaterial({
        size: 0.9,
        map: dot,
        color: 0xf4efe3,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        fog: false,
      });
      const stars = new THREE.Points(starGeo, starMat);
      scene.add(stars);

      progress(0.55, 'labels');
      await breathe();
      if (abandoned()) return;

      /* ---- labels (sprites drawn once into canvas textures) ---- */
      const labels: { sprite: THREE.Sprite; material: THREE.SpriteMaterial; texture: THREE.CanvasTexture }[] = [];
      // a few per pause: drawing + uploading every label at once was one long freeze
      for (let i = 0; i < nodes.length; i++) {
        if (i > 0 && i % 6 === 0) {
          progress(0.55 + (i / nodes.length) * 0.25, 'labels');
          await breathe();
          if (abandoned()) return;
        }
        const node = nodes[i];
        const { texture, aspect } = makeLabel(node.label, node.kind, font, theme);
        renderer.initTexture(texture);
        const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
        const sprite = new THREE.Sprite(material);
        const h = node.kind === 'project' ? 1.55 : 1.25;
        sprite.scale.set(h * aspect, h, 1);
        sprite.renderOrder = 2;
        scene.add(sprite);
        labels.push({ sprite, material, texture });
      }

      /* ---- theme switch: recolour the shared Colors, redraw the labels ---- */
      const unsubscribeTheme = subscribeTheme(() => {
        const next = getTheme();
        if (next === theme) return;
        theme = next;
        syncThemeColors(theme);
        cageMat.color.copy(COLORS.yellow);
        labels.forEach((label, i) => {
          const node = nodes[i];
          const { texture, aspect } = makeLabel(node.label, node.kind, font, theme);
          label.texture.dispose();
          label.texture = texture;
          label.material.map = texture;
          label.material.needsUpdate = true;
          const h = node.kind === 'project' ? 1.55 : 1.25;
          label.sprite.scale.set(h * aspect, h, 1);
        });
      });

      /* ---- interaction ---- */
      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      let pointerInside = false;
      let pointerDirty = false;
      let hovered: number | null = null;
      let downAt: { x: number; y: number } | null = null;

      const updatePointer = (e: PointerEvent) => {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
        pointerInside = true;
        pointerDirty = true;
      };
      const onPointerMove = (e: PointerEvent) => updatePointer(e);
      const onPointerLeave = () => {
        pointerInside = false;
        pointerDirty = true;
      };
      const onPointerDown = (e: PointerEvent) => {
        downAt = { x: e.clientX, y: e.clientY };
        updatePointer(e);
      };
      const onPointerUp = (e: PointerEvent) => {
        if (!downAt) return;
        const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y);
        downAt = null;
        if (moved > 6) return; // that was a drag
        updatePointer(e);
        const hit = pick();
        callbacks.current.onSelect(hit === selectedRef.current ? null : hit);
      };
      renderer.domElement.addEventListener('pointermove', onPointerMove);
      renderer.domElement.addEventListener('pointerleave', onPointerLeave);
      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointerup', onPointerUp);

      const pick = (): number | null => {
        if (!pointerInside) return null;
        raycaster.setFromCamera(pointer, camera);
        // instances move every frame; three.js caches the bounds from the first check
        projectMesh.computeBoundingSphere();
        techMesh.computeBoundingSphere();
        const hits = raycaster.intersectObjects([projectMesh, techMesh], false);
        const h = hits[0];
        if (!h || h.instanceId == null) return null;
        return h.object === projectMesh ? projectIdx[h.instanceId] : techIdx[h.instanceId];
      };

      /* ---- sizing ---- */
      const resize = () => {
        const w = container.clientWidth;
        const h = container.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        renderer.domElement.style.width = '100%';
        renderer.domElement.style.height = '100%';
        camera.aspect = w / h;
        // keep the whole graph in view on narrow screens
        camera.fov = w < 640 ? 62 : 50;
        camera.updateProjectionMatrix();
      };
      const ro = new ResizeObserver(resize);
      ro.observe(container);
      resize();

      // wide stages get a wider (flattened) universe so the sides are not empty
      const stretch = Math.min(Math.max((container.clientWidth / Math.max(container.clientHeight, 1)) * 0.72, 1), 1.75);
      targets.forEach((p) => {
        p.x *= stretch;
        p.z *= stretch;
      });

      /* ---- loop (runs only while visible) ---- */
      const clock = new THREE.Clock();
      const matrix = new THREE.Matrix4();
      const quat = new THREE.Quaternion();
      const euler = new THREE.Euler();
      const scaleV = new THREE.Vector3();
      const desiredTarget = new THREE.Vector3();
      const offset = new THREE.Vector3();
      let elapsed = 0;
      let introStart = -1;
      let frames = 0;
      let fpsTime = 0;
      let slowFor = 0;

      let shown = false;
      const tick = () => {
        const dt = Math.min(clock.getDelta(), 0.05);
        elapsed += dt;
        if (introStart < 0) introStart = elapsed;
        const intro = reducedMotion ? 10 : elapsed - introStart;
        const t = reducedMotion ? 0 : elapsed;

        // hover picking at most once per frame
        if (pointerDirty) {
          pointerDirty = false;
          const hit = pick();
          if (hit !== hovered) {
            hovered = hit;
            renderer.domElement.style.cursor = hit == null ? 'grab' : 'pointer';
            callbacks.current.onHover(hit);
          }
        }

        const active = selectedRef.current ?? hovered;
        controls.autoRotate = autoRotateWanted && active == null;
        const activeSet = active == null ? null : neighbours[active];

        // nodes
        for (let i = 0; i < N; i++) {
          const delay = i * 0.035;
          const p = clamp01((intro - delay) / 1.3);
          const e = p >= 1 ? 1 : easeOutBack(p);
          current[i].copy(targets[i]).multiplyScalar(e);
          current[i].y += Math.sin(t * 0.9 + phase[i]) * 0.45;

          const inFocus = activeSet == null || i === active || activeSet.has(i);
          focus[i] += ((inFocus ? 1 : 0.12) - focus[i]) * Math.min(dt * 8, 1);
          grow[i] += ((i === active ? 1.45 : 1) - grow[i]) * Math.min(dt * 10, 1);

          const s = baseSize[i] * grow[i] * Math.max(e, 0.001);
          euler.set(t * spin[i] * 0.6, t * spin[i], 0);
          quat.setFromEuler(euler);
          scaleV.setScalar(s);
          matrix.compose(current[i], quat, scaleV);

          tmpColor.copy(COLORS.dim).lerp(baseColor[i], focus[i]);
          if (i === active) tmpColor.copy(COLORS.pink);

          const slot = slotOf[i];
          if (nodes[i].kind === 'project') {
            projectMesh.setMatrixAt(slot, matrix);
            projectMesh.setColorAt(slot, tmpColor);
            euler.set(-t * spin[i] * 0.4, -t * spin[i] * 0.7, t * 0.2);
            quat.setFromEuler(euler);
            scaleV.setScalar(s * 1.55);
            matrix.compose(current[i], quat, scaleV);
            cageMesh.setMatrixAt(slot, matrix);
          } else {
            techMesh.setMatrixAt(slot, matrix);
            techMesh.setColorAt(slot, tmpColor);
          }

          const label = labels[i];
          label.sprite.position.set(current[i].x, current[i].y + s * 0.85 + 1.1, current[i].z);
          label.material.opacity = Math.min(e, 1) * (0.1 + 0.9 * focus[i]);
        }
        projectMesh.instanceMatrix.needsUpdate = true;
        cageMesh.instanceMatrix.needsUpdate = true;
        techMesh.instanceMatrix.needsUpdate = true;
        if (projectMesh.instanceColor) projectMesh.instanceColor.needsUpdate = true;
        if (techMesh.instanceColor) techMesh.instanceColor.needsUpdate = true;
        cageMat.opacity = 0.3 + Math.sin(t * 2) * 0.1;

        // links + pulses
        for (let l = 0; l < L; l++) {
          const { source, target } = links[l];
          const a = current[source];
          const b = current[target];
          linkPos.set([a.x, a.y, a.z, b.x, b.y, b.z], l * 6);
          const hot = active != null && (source === active || target === active);
          const strength = Math.min(focus[source], focus[target]);
          tmpColor.copy(hot ? COLORS.pink : COLORS.link).multiplyScalar(hot ? 1 : 0.25 + 0.75 * strength);
          linkCol.set([tmpColor.r, tmpColor.g, tmpColor.b, tmpColor.r, tmpColor.g, tmpColor.b], l * 6);

          for (let k = 0; k < PULSES_PER_LINK; k++) {
            const pi = l * PULSES_PER_LINK + k;
            const u = (t * pulseSpeed[pi] * (hot ? 2.4 : 1) + pulseOffset[pi]) % 1;
            pulsePos[pi * 3] = a.x + (b.x - a.x) * u;
            pulsePos[pi * 3 + 1] = a.y + (b.y - a.y) * u;
            pulsePos[pi * 3 + 2] = a.z + (b.z - a.z) * u;
            const c = hot ? COLORS.pink : COLORS.yellow;
            const glow = (hot ? 1 : 0.7 * strength) * Math.sin(u * Math.PI);
            pulseCol[pi * 3] = c.r * glow;
            pulseCol[pi * 3 + 1] = c.g * glow;
            pulseCol[pi * 3 + 2] = c.b * glow;
          }
        }
        linkGeo.attributes.position.needsUpdate = true;
        linkGeo.attributes.color.needsUpdate = true;
        pulseGeo.attributes.position.needsUpdate = true;
        pulseGeo.attributes.color.needsUpdate = true;
        linkMat.opacity = Math.min(clamp01((intro - 0.5) / 1) * 0.75, 0.75);

        stars.rotation.y = t * 0.012;
        stars.rotation.x = t * 0.004;

        // camera: fly in, then ease towards the selected node
        const sel = selectedRef.current;
        if (sel != null) desiredTarget.copy(current[sel]);
        else desiredTarget.set(0, 0, 0);
        controls.target.lerp(desiredTarget, Math.min(dt * 3, 1));
        const flyIn = easeOutCubic(clamp01(intro / 2.2));
        const wantDist = sel != null ? FOCUS_DISTANCE : 150 + (CAMERA_DISTANCE - 150) * flyIn;
        offset.subVectors(camera.position, controls.target);
        const dist = offset.length();
        offset.setLength(dist + (wantDist - dist) * Math.min(dt * (sel != null ? 3 : 6), 1));
        camera.position.copy(controls.target).add(offset);
        controls.update(dt);

        renderer.render(scene, camera);
        if (!shown) {
          shown = true;
          renderer.domElement.style.opacity = '1';
          callbacks.current.onReady?.();
        }

        // fps meter + automatic quality drop if the device struggles
        frames++;
        fpsTime += dt;
        if (fpsTime >= 0.5) {
          const fps = Math.round(frames / fpsTime);
          if (fpsRef.current) fpsRef.current.textContent = String(fps);
          slowFor = fps < 42 ? slowFor + fpsTime : 0;
          if (slowFor > 1.5 && pixelRatio > 1) {
            pixelRatio = 1;
            renderer.setPixelRatio(1);
            resize();
            slowFor = 0;
          }
          frames = 0;
          fpsTime = 0;
        }
      };

      /* ---- shaders: compile in the background where the GPU driver allows it ---- */
      progress(0.85, 'shaders');
      await breathe();
      if (abandoned()) return;
      try {
        await renderer.compileAsync(scene, camera);
      } catch {
        // older drivers: they compile on the first frame instead
      }
      if (abandoned()) return;

      // The GPU builds each material's pipeline on its first draw (~170 ms all at once on an Intel Mac).
      // Draw them one at a time, a frame apart, so no single frame stalls.
      resize();
      const drawables = scene.children.filter(
        (o) => (o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints || (o as THREE.Line).isLine || (o as THREE.Sprite).isSprite,
      );
      const wasVisible = drawables.map((o) => o.visible);
      const warmed = new Set<string>();
      for (const obj of drawables) {
        const key = (obj as THREE.Sprite).isSprite ? 'sprite' : obj.uuid;
        if (warmed.has(key)) continue;
        warmed.add(key);
        drawables.forEach((o) => (o.visible = o === obj));
        renderer.render(scene, camera);
        await breathe();
        if (abandoned()) return;
      }
      drawables.forEach((o, i) => (o.visible = wasVisible[i]));
      progress(1, 'ready');

      let inView = false;
      const setRunning = () => {
        const run = inView && document.visibilityState === 'visible';
        if (run) clock.getDelta(); // skip the paused time
        renderer.setAnimationLoop(run ? tick : null);
      };
      const io = new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting;
        setRunning();
      });
      io.observe(container);
      document.addEventListener('visibilitychange', setRunning);
      renderer.domElement.style.cursor = 'grab';

      cleanup = () => {
        renderer.setAnimationLoop(null);
        io.disconnect();
        ro.disconnect();
        document.removeEventListener('visibilitychange', setRunning);
        clearTimeout(idleTimer);
        controls.removeEventListener('start', onControlStart);
        controls.removeEventListener('end', onControlEnd);
        controls.dispose();
        renderer.domElement.removeEventListener('pointermove', onPointerMove);
        renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        labels.forEach(({ material, texture }) => {
          material.dispose();
          texture.dispose();
        });
        [boxGeo, icoGeo, linkGeo, pulseGeo, starGeo].forEach((g) => g.dispose());
        [projectMat, techMat, cageMat, linkMat, pulseMat, starMat].forEach((m) => m.dispose());
        dot.dispose();
        unsubscribeTheme();
        projectMesh.dispose();
        cageMesh.dispose();
        techMesh.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    })();

    return () => {
      disposed = true;
      cleanup();
    };
  }, [nodes, links, reducedMotion, fpsRef]);

  return <div ref={containerRef} className="absolute inset-0" />;
}
