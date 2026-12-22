// Transición de la intro
const welcome = document.getElementById('welcome');
const main = document.getElementById('main');
const introCanvas = document.getElementById('intro-canvas');
const introSkip = document.getElementById('intro-skip');

// true  = la intro se ve al entrar o recargar, pero no al volver a "Inicio" desde el menú
// false = la intro se ve siempre
const INTRO_UNA_VEZ_POR_VISITA = true;

let introTerminada = false;
let introSaltada = false;
let introControl = null;

// Muestra el index debajo y desvanece la intro
function startTransition(ms = 1500) {
  if (introTerminada) return;
  introTerminada = true;
  welcome.style.transitionDuration = ms + 'ms';
  welcome.classList.add('fade-out');
  main.classList.add('show');
  setTimeout(() => { welcome.style.display = 'none'; }, ms);
}

function debeVerseIntro() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  if (!INTRO_UNA_VEZ_POR_VISITA) return true;
  let vista = null;
  try {
    vista = sessionStorage.getItem('introVista');
    sessionStorage.setItem('introVista', '1');
  } catch (e) { /* almacenamiento bloqueado: se muestra siempre */ }
  const nav = performance.getEntriesByType('navigation')[0];
  return !vista || (nav && nav.type === 'reload');
}

// La animación sólo se descarga cuando se va a mostrar
function cargarIntro() {
  return Promise.all(['three.min.js', 'assets.js', 'textos.js', 'intro.js'].map(f => new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = 'js/intro/' + f;
    s.charset = 'utf-8';
    s.async = false;
    s.onload = ok;
    s.onerror = no;
    document.head.appendChild(s);
  })));
}

if (welcome && introCanvas) {
  if (debeVerseIntro()) {
    introSkip.addEventListener('click', () => {
      if (introTerminada) return;
      introSaltada = true;
      main.classList.remove('santo-en-vuelo');
      startTransition(600);
      if (introControl) introControl.stop();
    });
    // Si el equipo no puede mostrar la animación, se entra directo a la página
    const seguro = setTimeout(() => { introSaltada = true; startTransition(600); }, 10000);
    cargarIntro().then(() => IntroSADP.play({
      canvas: introCanvas,
      flyCanvas: document.getElementById('intro-vuelo'),
      target: document.querySelector('.welcome-image img'),
      onReady: () => { clearTimeout(seguro); introCanvas.classList.add('lista'); setTimeout(() => welcome.classList.add('en-marcha'), 500); introSkip.classList.add('visible'); },
      // El santo viaja en partículas hasta su lugar y ahí aparece la imagen real
      onDepart: () => main.classList.add('santo-en-vuelo'),
      onFlash: () => {
        introSkip.classList.remove('visible');
        startTransition(900);
      },
      onLand: () => main.classList.add('santo-llego')
    })).then(control => {
      introControl = control;
      if (introSaltada) control.stop();
    }).catch(() => { clearTimeout(seguro); startTransition(600); });
  } else {
    startTransition(0);
  }
}

// Menú Hamburguesa
const menuToggle = document.getElementById('menuToggle');
const navMenu = document.getElementById('navMenu');

if (menuToggle && navMenu) {
  menuToggle.addEventListener('click', () => {
    menuToggle.classList.toggle('active');
    navMenu.classList.toggle('active');
    
    // Prevenir scroll del body cuando el menú está abierto
    document.body.style.overflow = navMenu.classList.contains('active') ? 'hidden' : '';
  });

  // Cerrar menú al hacer clic en un enlace
  document.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', () => {
      menuToggle.classList.remove('active');
      navMenu.classList.remove('active');
      document.body.style.overflow = '';
    });
  });

  // Cerrar menú al hacer clic fuera
  document.addEventListener('click', (e) => {
    if (!navMenu.contains(e.target) && !menuToggle.contains(e.target)) {
      menuToggle.classList.remove('active');
      navMenu.classList.remove('active');
      document.body.style.overflow = '';
    }
  });
}

// Observer para el footer
const footer = document.querySelector('footer');
if (footer) {
  const observerOptions = {
    threshold: 0.1
  };

  const observer = new IntersectionObserver(function(entries) {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        footer.classList.add('show');
      }
    });
  }, observerOptions);

  observer.observe(footer);
}

// Resaltar enlace activo en el menú
function setActiveNavLink() {
  const currentPage = window.location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-link').forEach(link => {
    link.classList.remove('active');
    const linkHref = link.getAttribute('href');
    if (linkHref === currentPage || (currentPage === 'index.html' && linkHref === 'index.html')) {
      link.classList.add('active');
    }
  });
}

// Ejecutar cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', function() {
  setActiveNavLink();
  
  // Smooth scroll para anclas internas
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
      const href = this.getAttribute('href');
      if (href !== '#' && href.startsWith('#')) {
        e.preventDefault();
        const target = document.querySelector(href);
        if (target) {
          target.scrollIntoView({
            behavior: 'smooth',
            block: 'start'
          });
        }
      }
    });
  });
});

// Precargar imágenes importantes
function preloadImages() {
  const images = [
    'images/sadp.png'
  ];
  
  images.forEach(src => {
    const img = new Image();
    img.src = src;
  });
}

// Ejecutar precarga
preloadImages();