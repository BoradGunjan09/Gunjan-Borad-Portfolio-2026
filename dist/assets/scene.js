import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, TorusKnotGeometry, LineSegments,
  LineBasicMaterial, WireframeGeometry, IcosahedronGeometry, BufferGeometry,
  Float32BufferAttribute, PointsMaterial, Points, MathUtils,
} from './vendor-three.js';

function createScene(host, hero, usePointer) {
  let renderer;
  try {
    renderer = new WebGLRenderer({ alpha: true, antialias: usePointer && hero, powerPreference: 'low-power' });
  } catch {
    return () => {};
  }

  const scene = new Scene();
  const camera = new PerspectiveCamera(35, 1, .1, 40);
  camera.position.set(0, 0, 7.3);
  renderer.setPixelRatio(Math.min(devicePixelRatio, usePointer ? 1.5 : 1));
  renderer.setClearColor(0, 0);
  host.append(renderer.domElement);

  const artwork = new Group();
  scene.add(artwork);
  const source = hero ? new TorusKnotGeometry(1, .31, usePointer ? 146 : 82, usePointer ? 23 : 13, 2, 3) : new IcosahedronGeometry(1.38, 2);
  const wire = new WireframeGeometry(source);
  source.dispose();
  const material = new LineBasicMaterial({ color: hero ? 0xc5ff41 : 0x956bfb, transparent: true, opacity: hero ? .44 : .37 });
  const object = new LineSegments(wire, material);
  artwork.add(object);
  if (hero) object.visible = false;

  const particles = new BufferGeometry();
  const positions = [];
  const count = usePointer ? 110 : 45;
  for (let index = 0; index < count; index++) {
    const angle = index * 2.39996;
    const radius = 1.65 + (Math.sin(index * 9.93) + 1) * .64;
    positions.push(Math.cos(angle) * radius, Math.sin(angle) * radius, Math.sin(index * 6.44) * .85);
  }
  particles.setAttribute('position', new Float32BufferAttribute(positions, 3));
  const pointMaterial = new PointsMaterial({ color: hero ? 0xdcff83 : 0xb399ff, size: hero ? .024 : .036, transparent: true, opacity: .55, depthWrite: false });
  artwork.add(new Points(particles, pointMaterial));

  const controls = new AbortController();
  const options = { passive: true, signal: controls.signal };
  const target = { x: 0, y: 0 };
  const area = hero ? document.querySelector('.hero-inner') : document.querySelector('.contact');
  const stage = hero ? host.parentElement : null;
  if (usePointer) {
    area.addEventListener('pointermove', (event) => {
      const box = area.getBoundingClientRect();
      target.x = MathUtils.clamp((event.clientX - box.left) / box.width - .5, -.5, .5);
      target.y = MathUtils.clamp((event.clientY - box.top) / box.height - .5, -.5, .5);
      stage?.style.setProperty('--hero-x', target.x * 24 + 'px');
      stage?.style.setProperty('--hero-y', target.y * 22 + 'px');
    }, options);
    area.addEventListener('pointerleave', () => {
      target.x = 0;
      target.y = 0;
      stage?.style.removeProperty('--hero-x');
      stage?.style.removeProperty('--hero-y');
    }, options);
  }

  const mode = hero ? document.querySelector('.visual-toggle') : null;
  function updateMode(active) {
    if (!mode) return;
    object.visible = active;
    mode.setAttribute('aria-pressed', String(active));
    mode.querySelector('small').textContent = active ? 'Return to artwork' : 'Switch to live 3D';
    stage.classList.toggle('is-live', active);
  }
  if (mode) {
    mode.hidden = false;
    mode.addEventListener('click', () => updateMode(!object.visible), options);
  }

  let frame = 0;
  let previous = null;
  let elapsed = 0;
  let onscreen = false;
  function render(time) {
    frame = 0;
    const delta = previous === null ? 0 : Math.min(.05, (time - previous) / 1000);
    previous = time;
    elapsed += delta;
    artwork.rotation.y = MathUtils.lerp(artwork.rotation.y, target.x * .65 + elapsed * .2, .06);
    artwork.rotation.x = MathUtils.lerp(artwork.rotation.x, target.y * .7 + Math.sin(elapsed * .65) * .13, .06);
    camera.position.x = MathUtils.lerp(camera.position.x, target.x * .26, .04);
    camera.position.y = MathUtils.lerp(camera.position.y, -target.y * .24, .04);
    camera.lookAt(0, 0, 0);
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
  document.addEventListener('visibilitychange', syncPlayback, options);

  return () => {
    updateMode(false);
    if (mode) mode.hidden = true;
    controls.abort();
    size.disconnect();
    visibility.disconnect();
    cancelAnimationFrame(frame);
    stage?.style.removeProperty('--hero-x');
    stage?.style.removeProperty('--hero-y');
    wire.dispose();
    material.dispose();
    particles.dispose();
    pointMaterial.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  };
}

export function mount(usePointer) {
  const cleanHero = createScene(document.querySelector('.hero-canvas'), true, usePointer);
  const contact = document.querySelector('.contact-canvas');
  let cleanContact = () => {};
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    cleanContact = createScene(contact, false, usePointer);
  }, { rootMargin: '140px' });
  observer.observe(contact);
  return () => {
    observer.disconnect();
    cleanHero();
    cleanContact();
  };
}
