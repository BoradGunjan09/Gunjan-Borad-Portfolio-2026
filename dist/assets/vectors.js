import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, BufferGeometry, Float32BufferAttribute,
  MathUtils, Mesh, ShaderMaterial, Vector3, AdditiveBlending, DoubleSide,
} from './vendor-three.js';
import { gsap, ScrollTrigger } from './vendor-motion.js';

gsap.registerPlugin(ScrollTrigger);

/* ---------- Iridescent glass material ---------- */

const vertexShader = `
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;

const fragmentShader = `
  uniform vec3 uTint;
  uniform float uHue;
  uniform float uRainbow;
  uniform float uOpacity;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vec3 n = normalize(vNormal);
    if (!gl_FrontFacing) n = -n;
    vec3 v = normalize(vView);
    float f = 1.0 - abs(dot(n, v));
    float fres = pow(f, 1.7);
    vec3 rainbow = 0.5 + 0.5 * cos(6.2832 * (f * 1.35 + uHue + n.y * 0.22 + vec3(0.0, 0.33, 0.67)));
    float edge = smoothstep(0.5, 0.97, f);
    vec3 light = normalize(vec3(-0.45, 0.8, 0.55));
    float spec = pow(max(dot(reflect(-v, n), light), 0.0), 26.0);
    float sheen = pow(max(n.y * 0.5 + 0.5, 0.0), 3.0);
    vec3 color = uTint * (0.05 + fres * 0.85 + sheen * 0.14)
      + rainbow * edge * uRainbow
      + vec3(spec * 0.85);
    gl_FragColor = vec4(color * uOpacity, 1.0);
  }
`;

function glassMaterial(tint, rainbow, opacity) {
  return new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uTint: { value: new Vector3(...tint) },
      uHue: { value: 0 },
      uRainbow: { value: rainbow },
      uOpacity: { value: opacity },
    },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
  });
}

/* ---------- Tube sweep along a point path (parallel transport frames) ---------- */

function sweep(points, radial, radiusAt, flatAt = () => 1, twistAt = () => 0) {
  const count = points.length;
  const tangents = points.map((_, index) => new Vector3()
    .subVectors(points[Math.min(index + 1, count - 1)], points[Math.max(index - 1, 0)]).normalize());
  const normal = Math.abs(tangents[0].z) > .9 ? new Vector3(0, 1, 0) : new Vector3(0, 0, 1);
  const binormal = new Vector3();
  const positions = [];
  const normals = [];
  const indices = [];
  const scratch = new Vector3();

  for (let i = 0; i < count; i++) {
    const tangent = tangents[i];
    normal.sub(scratch.copy(tangent).multiplyScalar(tangent.dot(normal))).normalize();
    binormal.crossVectors(tangent, normal);
    const t = i / (count - 1);
    const radius = radiusAt(t);
    const flat = flatAt(t);
    const twist = twistAt(t);
    const point = points[i];
    for (let j = 0; j <= radial; j++) {
      const angle = j / radial * Math.PI * 2 + twist;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      positions.push(
        point.x + (normal.x * cos + binormal.x * sin * flat) * radius,
        point.y + (normal.y * cos + binormal.y * sin * flat) * radius,
        point.z + (normal.z * cos + binormal.z * sin * flat) * radius,
      );
      scratch.set(0, 0, 0).addScaledVector(normal, cos * flat).addScaledVector(binormal, sin).normalize();
      normals.push(scratch.x, scratch.y, scratch.z);
    }
  }
  for (let i = 0; i < count - 1; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j;
      const b = a + radial + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  return geometry;
}

const taper = (t, edge) => Math.sqrt(Math.min(1, t / edge, (1 - t) / edge));

/* ---------- Shapes ---------- */

function buildSpiral(detail) {
  const steps = detail ? 620 : 300;
  const turns = 5.2;
  const points = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = t * turns * Math.PI * 2;
    const radius = MathUtils.lerp(1.3, .38, Math.pow(t, 1.15));
    points.push(new Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, MathUtils.lerp(-1.9, 1.9, t)));
  }
  const geometry = sweep(points, detail ? 22 : 12, (t) => .1 * taper(t, .02));
  const material = glassMaterial([.92, .95, 1], .75, 1);
  const group = new Group();
  group.add(new Mesh(geometry, material));
  group.scale.setScalar(1.22);
  return {
    group,
    materials: [material],
    geometries: [geometry],
    update(progress, time) {
      group.rotation.set(
        .35 + Math.sin(time * .4) * .06 + progress * .5,
        -1.05 + progress * 1.1,
        time * .25 + progress * Math.PI * 1.6,
      );
      group.position.y = (.5 - progress) * .9;
      material.uniforms.uHue.value = progress * .6 + time * .04;
    },
  };
}

function bezier(a, b, c, d, t) {
  const u = 1 - t;
  return new Vector3()
    .addScaledVector(a, u * u * u).addScaledVector(b, 3 * u * u * t)
    .addScaledVector(c, 3 * u * t * t).addScaledVector(d, t * t * t);
}

function buildRibbons(detail) {
  const steps = detail ? 160 : 80;
  const p0 = new Vector3(0, 1.05, 0);
  const p1 = new Vector3(.15, -.15, .7);
  const p2 = new Vector3(-1.1, -1.05, .15);
  const p3 = new Vector3(.75, -1.25, -.35);
  const points = [];
  for (let i = 0; i <= steps; i++) points.push(bezier(p0, p1, p2, p3, i / steps));
  const geometry = sweep(
    points,
    detail ? 40 : 20,
    (t) => MathUtils.lerp(.68, .035, Math.pow(MathUtils.smootherstep(t, 0, 1), .75)),
    (t) => MathUtils.lerp(.95, .22, t),
    (t) => t * Math.PI * .9,
  );
  const tints = [[.55, .9, .22], [.62, .95, .26], [.72, 1, .3]];
  const materials = tints.map((tint, index) => glassMaterial(tint, .45, index === 2 ? 1 : .8));
  const meshes = materials.map((material) => new Mesh(geometry, material));
  const group = new Group();
  group.add(...meshes);
  return {
    group,
    materials,
    geometries: [geometry],
    update(progress, time) {
      const spread = .2 + progress * .32;
      meshes.forEach((mesh, index) => {
        const offset = index - 1;
        mesh.position.set(offset * spread * 1.35, offset * .04 + Math.sin(time * .9 + index) * .04, -offset * spread * .9);
        mesh.rotation.set(0, offset * (.08 + progress * .12), offset * -.05);
      });
      group.rotation.set(
        -.22 + Math.sin(time * .5) * .05,
        -.55 + progress * 1.25,
        .18 - progress * .2,
      );
      group.position.y = (.5 - progress) * .6;
      materials.forEach((material, index) => { material.uniforms.uHue.value = .25 + progress * .5 + index * .08; });
    },
  };
}

/* ---------- Scroll-driven WebGL host ---------- */

function createGlass(host, build, detail) {
  let renderer;
  try {
    renderer = new WebGLRenderer({ alpha: true, antialias: detail, powerPreference: 'low-power' });
  } catch {
    return () => {};
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, detail ? 1.75 : 1.25));
  renderer.setClearColor(0, 0);
  host.append(renderer.domElement);

  const scene = new Scene();
  const camera = new PerspectiveCamera(35, 1, .1, 40);
  camera.position.set(0, 0, 8);
  const shape = build(detail);
  scene.add(shape.group);

  const section = host.closest('section') || host;
  let frame = 0;
  let onscreen = false;
  let previous = null;
  let elapsed = 0;
  let progress = null;

  function readProgress() {
    const box = section.getBoundingClientRect();
    return MathUtils.clamp((innerHeight - box.top) / (innerHeight + box.height), 0, 1);
  }
  function render(time) {
    frame = 0;
    const delta = previous === null ? 0 : Math.min(.05, (time - previous) / 1000);
    previous = time;
    elapsed += delta;
    const target = readProgress();
    progress = progress === null ? target : MathUtils.lerp(progress, target, .085);
    shape.update(progress, elapsed);
    renderer.render(scene, camera);
    frame = requestAnimationFrame(render);
  }
  function syncPlayback() {
    if (onscreen && !document.hidden) {
      if (!frame) frame = requestAnimationFrame(render);
    } else {
      cancelAnimationFrame(frame);
      frame = 0;
      previous = null;
    }
  }
  const size = new ResizeObserver(() => {
    const { width, height } = host.getBoundingClientRect();
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  });
  const visibility = new IntersectionObserver(([entry]) => {
    onscreen = entry.isIntersecting;
    syncPlayback();
  });
  size.observe(host);
  visibility.observe(host);
  document.addEventListener('visibilitychange', syncPlayback);

  return () => {
    size.disconnect();
    visibility.disconnect();
    document.removeEventListener('visibilitychange', syncPlayback);
    cancelAnimationFrame(frame);
    shape.geometries.forEach((geometry) => geometry.dispose());
    shape.materials.forEach((material) => material.dispose());
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  };
}

function lazyGlass(host, build, detail) {
  let clean = () => {};
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    clean = createGlass(host, build, detail);
  }, { rootMargin: '220px' });
  observer.observe(host);
  return () => {
    observer.disconnect();
    clean();
  };
}

/* ---------- Low-poly line network (SVG) ---------- */

const SVG = 'http://www.w3.org/2000/svg';

function random(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function buildNetwork(seed, focusX, { width = 1400, height = 640, cols = 13, rows = 6, keep = .9 } = {}) {
  const rand = random(seed);
  const cellX = width / cols;
  const cellY = height / rows;
  const grid = [];
  for (let y = 0; y <= rows; y++) {
    grid.push([]);
    for (let x = 0; x <= cols; x++) {
      const edgeX = x === 0 || x === cols;
      const edgeY = y === 0 || y === rows;
      grid[y].push([
        x * cellX + (edgeX ? 0 : (rand() - .5) * cellX * .85),
        y * cellY + (edgeY ? 0 : (rand() - .5) * cellY * .85),
      ]);
    }
  }
  const edges = new Map();
  const add = (a, b) => {
    const key = a < b ? a + '|' + b : b + '|' + a;
    edges.set(key, [a, b]);
  };
  const id = (x, y) => y * (cols + 1) + x;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      add(id(x, y), id(x + 1, y));
      add(id(x, y), id(x, y + 1));
      if (rand() > .5) add(id(x, y), id(x + 1, y + 1));
      else add(id(x + 1, y), id(x, y + 1));
    }
  }
  const flat = grid.flat();
  const focus = [focusX * width, 0];
  const lines = [];
  for (const [a, b] of edges.values()) {
    const [x1, y1] = flat[a];
    const [x2, y2] = flat[b];
    if (y1 === 0 && y2 === 0) continue;
    const distance = Math.hypot((x1 + x2) / 2 - focus[0], ((y1 + y2) / 2 - focus[1]) * 1.6) / width;
    if (rand() < distance * keep - .1) continue;
    lines.push({ x1, y1, x2, y2, distance });
  }
  lines.sort((a, b) => a.distance - b.distance);

  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('preserveAspectRatio', 'xMidYMin slice');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const elements = lines.map((line) => {
    const element = document.createElementNS(SVG, 'line');
    for (const key of ['x1', 'y1', 'x2', 'y2']) element.setAttribute(key, line[key].toFixed(1));
    element.setAttribute('pathLength', '1');
    if (rand() < .045) element.classList.add('is-accent');
    svg.append(element);
    return element;
  });
  return { svg, elements };
}

function mountNetworks() {
  const created = [];
  const targets = [
    { section: document.querySelector('.experience'), seed: 31, focus: .12 },
  ];
  for (const { section, seed, focus } of targets) {
    if (!section) continue;
    const host = document.createElement('div');
    host.className = 'poly-net';
    host.style.setProperty('--net-x', focus * 100 + '%');
    const { svg, elements } = buildNetwork(seed, focus);
    host.append(svg);
    section.prepend(host);
    created.push(host);

    gsap.fromTo(elements, { strokeDashoffset: 1 }, {
      strokeDashoffset: 0,
      ease: 'none',
      stagger: { amount: .8 },
      scrollTrigger: { trigger: section, start: 'top 88%', end: 'top 12%', scrub: .7 },
    });
    gsap.fromTo(svg, { yPercent: -6 }, {
      yPercent: 10,
      ease: 'none',
      scrollTrigger: { trigger: section, start: 'top bottom', end: 'bottom top', scrub: true },
    });
  }
  return created;
}

function mountCardNetworks() {
  const created = [];
  document.querySelectorAll('.project').forEach((card, index) => {
    const contentRight = index % 2 === 0;
    const focus = contentRight ? .96 : .04;
    const host = document.createElement('div');
    host.className = 'card-net ' + (contentRight ? 'is-right' : 'is-left');
    host.setAttribute('aria-hidden', 'true');
    host.style.setProperty('--net-x', focus * 100 + '%');
    const { svg, elements } = buildNetwork(101 + index * 17, focus, { width: 560, height: 250, cols: 11, rows: 5, keep: 1.1 });
    host.append(svg);
    card.prepend(host);
    created.push(host);

    gsap.fromTo(elements, { strokeDashoffset: 1 }, {
      strokeDashoffset: 0,
      duration: .9,
      ease: 'power2.out',
      stagger: { amount: 1.1 },
      scrollTrigger: { trigger: card, start: 'top 82%', once: true },
    });
    gsap.fromTo(svg, { yPercent: -5, xPercent: contentRight ? 2 : -2 }, {
      yPercent: 6,
      xPercent: 0,
      ease: 'none',
      scrollTrigger: { trigger: card, start: 'top bottom', end: 'bottom top', scrub: 1.4 },
    });

    const parts = card.querySelectorAll('.project-body > *');
    gsap.from(parts, {
      y: 26,
      opacity: 0,
      filter: 'blur(6px)',
      duration: .9,
      stagger: .08,
      ease: 'power3.out',
      clearProps: 'transform,opacity,filter',
      scrollTrigger: { trigger: card, start: 'top 78%', once: true },
    });
  });
  return created;
}

function mountCardStack() {
  const cards = [...document.querySelectorAll('.project')];
  cards.forEach((card, index) => card.style.setProperty('--i', index));
  const media = gsap.matchMedia();
  media.add('(min-width: 761px) and (min-height: 640px)', () => {
    cards.slice(0, -1).forEach((card, index) => {
      const next = cards[index + 1];
      const depth = cards.length - 1 - index;
      gsap.fromTo(card, { '--stack-scale': 1, '--stack-bright': 1 }, {
        '--stack-scale': 1 - Math.min(depth, 3) * .03,
        '--stack-bright': .55,
        ease: 'none',
        scrollTrigger: { trigger: next, start: 'top bottom', end: () => 'top ' + (108 + (index + 1) * 16) + 'px', scrub: .6, invalidateOnRefresh: true },
      });
    });
  });
  return () => {
    media.revert();
    cards.forEach((card) => ['--i', '--stack-scale', '--stack-bright'].forEach((name) => card.style.removeProperty(name)));
  };
}

/* ---------- Mount ---------- */

function addHost(parent, className) {
  if (!parent) return null;
  const host = document.createElement('div');
  host.className = 'glass-host ' + className;
  host.setAttribute('aria-hidden', 'true');
  parent.append(host);
  return host;
}


function mountFooterBanner(usePointer) {
  const banner = document.querySelector('.footer-banner');
  if (!banner) return () => {};
  const media = banner.querySelector('.footer-banner-media');
  const img = media.querySelector('img');
  const tween = gsap.timeline({
    scrollTrigger: { trigger: banner, start: 'top bottom', end: 'bottom bottom', scrub: 0.8 },
  })
    .fromTo(media, { clipPath: 'inset(0% 6% 0% 6% round 32px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none' }, 0)
    .fromTo(img, { scale: 1.1, opacity: 0.35 }, { scale: 1.02, opacity: 1, ease: 'none' }, 0);
  let onMove = null;
  if (usePointer) {
    const toX = gsap.quickTo(img, 'x', { duration: 0.9, ease: 'power3.out' });
    onMove = (event) => {
      const box = banner.getBoundingClientRect();
      toX(((event.clientX - box.left) / box.width - 0.5) * -14);
      
    };
    banner.addEventListener('pointermove', onMove, { passive: true });
    banner.addEventListener('pointerleave', () => toX(0));
  }
  return () => {
    tween.scrollTrigger?.kill();
    tween.kill();
    if (onMove) banner.removeEventListener('pointermove', onMove);
    gsap.set([media, img], { clearProps: 'all' });
  };
}

export function mount(usePointer) {
  const hosts = [];
  const cleanups = [];
  const context = gsap.context(() => {
    hosts.push(...mountNetworks(), ...mountCardNetworks());
  });

  cleanups.push(mountCardStack());
  cleanups.push(mountFooterBanner(usePointer));
  const spiralHost = addHost(document.querySelector('.profile-frame'), 'glass-spiral');
  const ribbonHost = addHost(document.querySelector('.skills'), 'glass-ribbon');
  if (spiralHost) {
    hosts.push(spiralHost);
    cleanups.push(lazyGlass(spiralHost, buildSpiral, usePointer));
  }
  if (ribbonHost) {
    hosts.push(ribbonHost);
    cleanups.push(lazyGlass(ribbonHost, buildRibbons, usePointer));
  }
  ScrollTrigger.refresh();

  return () => {
    cleanups.forEach((clean) => clean());
    context.revert();
    hosts.forEach((host) => host.remove());
  };
}
