/* ============================================================
   FORGE — main.js
   Smooth scroll + scrubbed hero film + WebGL embers + choreography
   ============================================================ */
import * as THREE from 'three';

const ASSETS = {
  hero: 'assets/vid/hero.mp4',   // scroll-scrubbed film
  film: 'assets/vid/film.mp4',   // scale-in loop
  cta:  'assets/vid/cta.mp4',    // final section loop
};

const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const isTouch = window.matchMedia('(pointer: coarse)').matches;

gsap.registerPlugin(ScrollTrigger);

/* ============================================================
   1. LENIS SMOOTH SCROLL
   ============================================================ */
let lenis = null;
if (!prefersReduced) {
  lenis = new Lenis({ duration: 1.15, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}

/* ============================================================
   2. PRELOADER — tied to real hero-film loading
   ============================================================ */
const preloader = document.getElementById('preloader');
const preloaderFill = document.getElementById('preloaderFill');
const preloaderPct = document.getElementById('preloaderPct');

let shownProgress = 0;
let realProgress = 0;
let preloaderDone = false;

function setProgress(p) { realProgress = Math.max(realProgress, Math.min(1, p)); }

// The displayed bar chases the real progress so it always moves.
const preloaderTick = setInterval(() => {
  shownProgress += (realProgress - shownProgress) * 0.12 + 0.002;
  shownProgress = Math.min(shownProgress, realProgress === 1 ? 1 : 0.95);
  const pct = Math.round(shownProgress * 100);
  preloaderFill.style.width = pct + '%';
  preloaderPct.textContent = String(pct).padStart(2, '0');
  if (shownProgress >= 0.999 && !preloaderDone) {
    preloaderDone = true;
    clearInterval(preloaderTick);
    preloader.classList.add('is-done');
    introReveal();
  }
}, 40);

/* ============================================================
   3. HERO FILM — blob-loaded, scrubbed by scroll
   ============================================================ */
const heroVideo = document.getElementById('heroVideo');
let heroDuration = 0;
let heroTargetTime = 0;
let heroCurrentTime = 0;
let heroSeeking = false;

async function loadHeroFilm() {
  try {
    const res = await fetch(ASSETS.hero);
    if (!res.ok) throw new Error('hero film HTTP ' + res.status);
    const reader = res.body.getReader();
    const total = +res.headers.get('Content-Length') || 8_000_000;
    const chunks = [];
    let received = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.length;
      setProgress(0.15 + 0.8 * (received / total));
    }
    const blob = new Blob(chunks, { type: 'video/mp4' });
    heroVideo.src = URL.createObjectURL(blob);
    await new Promise((ok, bad) => {
      heroVideo.addEventListener('loadedmetadata', ok, { once: true });
      heroVideo.addEventListener('error', () => bad(new Error('hero film decode error')), { once: true });
      setTimeout(() => bad(new Error('hero film metadata timeout')), 10000);
      heroVideo.load();
    });
    heroDuration = heroVideo.duration || 0;
    heroVideo.currentTime = 0.001;
    setProgress(1);
  } catch (e) {
    console.warn('Hero film failed to load:', e);
    setProgress(1); // never trap the user in the preloader
  }
}
setProgress(0.1);
loadHeroFilm();

// Coalesced seek loop — never queue a seek while one is in flight.
heroVideo.addEventListener('seeked', () => { heroSeeking = false; });
gsap.ticker.add(() => {
  if (!heroDuration) return;
  heroCurrentTime += (heroTargetTime - heroCurrentTime) * (isTouch ? 0.22 : 0.14);
  if (!heroSeeking && Math.abs(heroVideo.currentTime - heroCurrentTime) > 0.033) {
    heroSeeking = true;
    heroVideo.currentTime = heroCurrentTime;
  }
});

/* ============================================================
   4. THREE.JS — ember particles + wireframe ring
   ============================================================ */
let glTick = () => {};
(function initGL() {
  const canvas = document.getElementById('gl');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    console.warn('WebGL unavailable:', e);
    canvas.style.display = 'none';
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 100);
  camera.position.z = 10;

  // --- ember sprite texture (soft radial dot) ---
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.5)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const sprite = new THREE.CanvasTexture(c);

  // --- particles: rising embers, white + violet ---
  const COUNT = isTouch ? 500 : 1200;
  const positions = new Float32Array(COUNT * 3);
  const speeds = new Float32Array(COUNT);
  const colors = new Float32Array(COUNT * 3);
  const violet = new THREE.Color('#6a6fa8');
  const white = new THREE.Color('#ffffff');
  const dim = new THREE.Color('#555566');
  for (let i = 0; i < COUNT; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 24;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 16;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 8;
    speeds[i] = 0.15 + Math.random() * 0.7;
    const r = Math.random();
    const col = r < 0.12 ? violet : r < 0.5 ? white : dim;
    colors[i * 3] = col.r; colors[i * 3 + 1] = col.g; colors[i * 3 + 2] = col.b;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.09,
    map: sprite,
    vertexColors: true,
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  scene.add(points);

  // --- hairline wireframe ring (the "portal") ---
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(4.6, 0.012, 8, 220),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16 })
  );
  const ring2 = new THREE.Mesh(
    new THREE.TorusGeometry(5.1, 0.006, 8, 220),
    new THREE.MeshBasicMaterial({ color: 0x6a6fa8, transparent: true, opacity: 0.22 })
  );
  const ringGroup = new THREE.Group();
  ringGroup.add(ring, ring2);
  ringGroup.position.z = 1;
  scene.add(ringGroup);

  // --- mouse parallax + scroll velocity ---
  let mx = 0, my = 0, scrollVel = 0, lastScroll = 0;
  addEventListener('pointermove', (e) => {
    mx = (e.clientX / innerWidth - 0.5) * 2;
    my = (e.clientY / innerHeight - 0.5) * 2;
  }, { passive: true });

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  const clock = new THREE.Clock();
  glTick = () => {
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    const sc = lenis ? lenis.scroll : window.scrollY;
    scrollVel += ((sc - lastScroll) - scrollVel) * 0.1;
    lastScroll = sc;
    const boost = 1 + Math.min(Math.abs(scrollVel) * 0.02, 3);

    // rising embers with slight sway; wrap at top
    const pos = geo.attributes.position.array;
    for (let i = 0; i < COUNT; i++) {
      pos[i * 3 + 1] += speeds[i] * dt * boost;
      pos[i * 3] += Math.sin(t * 0.6 + i) * 0.0018;
      if (pos[i * 3 + 1] > 8.5) {
        pos[i * 3 + 1] = -8.5;
        pos[i * 3] = (Math.random() - 0.5) * 24;
      }
    }
    geo.attributes.position.needsUpdate = true;

    // ring: slow revolve + scroll-driven spin, fades past hero
    ringGroup.rotation.x = Math.PI / 2.6 + my * 0.06;
    ringGroup.rotation.z = t * 0.05 + sc * 0.0004;
    const heroH = innerHeight * 2.6;
    const fade = Math.max(0, 1 - sc / heroH);
    ring.material.opacity = 0.16 * fade;
    ring2.material.opacity = 0.22 * fade;
    ringGroup.position.y = -sc * 0.0012;

    camera.position.x += (mx * 0.5 - camera.position.x) * 0.04;
    camera.position.y += (-my * 0.35 - camera.position.y) * 0.04;
    camera.lookAt(0, 0, 0);

    renderer.render(scene, camera);
  };
  // expose for headless verification (canvas capture)
  window.__forgeTick = glTick;

  if (!prefersReduced) {
    gsap.ticker.add(glTick);
  } else {
    glTick(); // render one static frame
  }
})();

/* ============================================================
   5. INTRO REVEAL (after preloader)
   ============================================================ */
function introReveal() {
  const tl = gsap.timeline();
  tl.fromTo('.hero__line > span',
    { yPercent: 110 },
    { yPercent: 0, duration: 1.2, ease: 'power4.out', stagger: 0.12 }, 0.2)
    .fromTo('.hero__eyebrow', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.9, ease: 'power2.out' }, 0.5)
    .fromTo('.hero__sub', { opacity: 0 }, { opacity: 1, duration: 0.9 }, 0.9)
    .fromTo('.hero__meta, .nav', { opacity: 0 }, { opacity: 1, duration: 0.9 }, 1.0);
}

/* ============================================================
   6. SCROLL CHOREOGRAPHY
   ============================================================ */

// --- hero: scrub the film across the tall hero section ---
ScrollTrigger.create({
  trigger: '.hero',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate: (self) => {
    if (heroDuration) {
      // keep a hair away from the exact end to avoid decoder EOF stalls
      heroTargetTime = self.progress * Math.max(heroDuration - 0.08, 0);
    }
  },
});

// hero content drifts up + fades as the film plays
gsap.to('.hero__content', {
  yPercent: -30,
  opacity: 0,
  ease: 'none',
  scrollTrigger: { trigger: '.hero', start: '12% top', end: '55% bottom', scrub: true },
});
gsap.to('.hero__meta, .hero__scrollcue', {
  opacity: 0,
  ease: 'none',
  scrollTrigger: { trigger: '.hero', start: 'top top', end: '25% bottom', scrub: true },
});

// --- manifesto: word-by-word ignition ---
const manifesto = document.getElementById('manifestoText');
(function splitWords() {
  const walk = (node) => {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType === 3) {
        const frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach((piece) => {
          if (/^\s+$/.test(piece) || piece === '') {
            frag.appendChild(document.createTextNode(piece));
          } else {
            const s = document.createElement('span');
            s.className = 'w';
            s.textContent = piece;
            frag.appendChild(s);
          }
        });
        node.replaceChild(frag, child);
      } else if (child.nodeType === 1) walk(child);
    });
  };
  walk(manifesto);
})();
const words = manifesto.querySelectorAll('.w');
ScrollTrigger.create({
  trigger: '.manifesto',
  start: 'top 75%',
  end: 'bottom 55%',
  onUpdate: (self) => {
    const lit = Math.floor(self.progress * words.length);
    words.forEach((w, i) => w.classList.toggle('is-lit', i <= lit));
  },
});
gsap.from('.manifesto__rule', {
  scaleX: 0,
  duration: 1.4,
  ease: 'power3.inOut',
  scrollTrigger: { trigger: '.manifesto__rule', start: 'top 90%' },
});

// --- programs: pinned horizontal scroll ---
const track = document.getElementById('programsTrack');
function horizDistance() {
  return Math.max(track.scrollWidth - innerWidth + innerWidth * 0.06, 0);
}
gsap.to(track, {
  x: () => -horizDistance(),
  ease: 'none',
  scrollTrigger: {
    trigger: '.programs',
    start: 'top top',
    end: () => '+=' + (horizDistance() + innerHeight * 0.5),
    pin: '.programs__sticky',
    scrub: 1,
    invalidateOnRefresh: true,
  },
});
gsap.from('.pcard', {
  opacity: 0,
  y: 60,
  stagger: 0.08,
  duration: 1,
  ease: 'power3.out',
  scrollTrigger: { trigger: '.programs', start: 'top 65%' },
});

// --- film: frame scales from a window to full-bleed ---
const filmFrame = document.getElementById('filmFrame');
gsap.fromTo(filmFrame,
  { scale: 0.32, borderRadius: 24 },
  {
    scale: 1,
    borderRadius: 0,
    ease: 'none',
    scrollTrigger: { trigger: '.film', start: 'top top', end: '60% bottom', scrub: true },
  });
gsap.fromTo('.film__quote',
  { opacity: 0, y: 60 },
  {
    opacity: 1,
    y: 0,
    ease: 'power2.out',
    scrollTrigger: { trigger: '.film', start: '45% bottom', end: '70% bottom', scrub: true },
  });

// --- stats: count up on entry ---
document.querySelectorAll('.stat__num').forEach((el) => {
  const target = +el.dataset.count;
  const suffix = el.dataset.suffix || '';
  const obj = { v: 0 };
  ScrollTrigger.create({
    trigger: el,
    start: 'top 85%',
    once: true,
    onEnter: () =>
      gsap.to(obj, {
        v: target,
        duration: 2.2,
        ease: 'power3.out',
        onUpdate: () => { el.textContent = Math.round(obj.v).toLocaleString('en-US') + suffix; },
      }),
  });
});
gsap.from('.stat', {
  opacity: 0,
  y: 50,
  stagger: 0.1,
  duration: 1,
  ease: 'power3.out',
  scrollTrigger: { trigger: '.stats', start: 'top 75%' },
});

// --- pricing reveal ---
gsap.from('.price', {
  opacity: 0,
  y: 60,
  stagger: 0.12,
  duration: 1,
  ease: 'power3.out',
  scrollTrigger: { trigger: '.pricing__grid', start: 'top 80%' },
});
gsap.from('.pricing__title', {
  opacity: 0,
  y: 40,
  duration: 1,
  ease: 'power3.out',
  scrollTrigger: { trigger: '.pricing', start: 'top 75%' },
});

// --- CTA title ---
gsap.from('.cta__title, .cta__eyebrow, .cta .btn-pill, .cta__note', {
  opacity: 0,
  y: 50,
  stagger: 0.1,
  duration: 1.1,
  ease: 'power3.out',
  scrollTrigger: { trigger: '.cta', start: 'top 70%' },
});

/* ============================================================
   7. LOOPING SECTION VIDEOS (lazy, play only when visible)
   ============================================================ */
function wireLoop(el, src) {
  let loaded = false;
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          if (!loaded) { el.src = src; loaded = true; }
          el.play().catch(() => {});
        } else if (loaded) {
          el.pause();
        }
      });
    },
    { rootMargin: '200px' }
  );
  io.observe(el);
}
wireLoop(document.getElementById('filmVideo'), ASSETS.film);
wireLoop(document.getElementById('ctaVideo'), ASSETS.cta);

/* ============================================================
   8. NAV + RAIL
   ============================================================ */
const nav = document.getElementById('nav');
const railThumb = document.getElementById('railThumb');
let lastY = 0;
ScrollTrigger.create({
  start: 0,
  end: 'max',
  onUpdate: (self) => {
    const y = self.scroll();
    nav.classList.toggle('is-scrolled', y > 60);
    nav.classList.toggle('is-hidden', y > 400 && y > lastY + 4);
    if (y < lastY - 4) nav.classList.remove('is-hidden');
    lastY = y;
    railThumb.style.top = self.progress * (140 - 24) + 'px';
  },
});

// anchor links through Lenis
document.querySelectorAll('a[href^="#"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    const id = a.getAttribute('href');
    if (id.length < 2) { e.preventDefault(); return; }
    const target = document.querySelector(id);
    if (target && lenis) {
      e.preventDefault();
      lenis.scrollTo(target, { offset: 0, duration: 1.6 });
    }
  });
});

/* ============================================================
   9. REDUCED MOTION — show the film as a plain poster
   ============================================================ */
if (prefersReduced) {
  ScrollTrigger.getAll().forEach((st) => st.kill());
  gsap.set('.hero__line > span', { yPercent: 0 });
  gsap.set('.hero__content, .hero__eyebrow, .hero__sub, .nav, .hero__meta, .pcard, .stat, .price, .manifesto__rule', { opacity: 1, y: 0, clearProps: 'transform' });
  words.forEach((w) => w.classList.add('is-lit'));
  gsap.set(filmFrame, { scale: 1, borderRadius: 0 });
  gsap.set('.film__quote', { opacity: 1, y: 0 });
}
