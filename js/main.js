// Transición de la intro
const welcome = document.getElementById('welcome');
const main = document.getElementById('main');
const introCanvas = document.getElementById('intro-canvas');
const introSkip = document.getElementById('intro-skip');

// true  = la intro se ve al entrar o recargar, pero no al volver a "Inicio" desde el menú
// false = la intro se ve siempre
const INTRO_UNA_VEZ_POR_VISITA = true;

// La Biblia se abre sola; cuando se forma la figura, la intro espera un toque (o clic) para entrar.
// Si nadie toca, sigue sola a los segundos que diga aquí. 0 = espera siempre.
const INTRO_ESPERA = 15;

let introTerminada = false;
let introSaltada = false;
let introControl = null;

// Muestra el index debajo y desvanece la intro
// Durante la intro no hay barra de desplazamiento, pero se le guarda su espacio en la página:
// así, cuando vuelve, no aparece una línea a la derecha ni se corre el contenido.
const raiz = document.documentElement;
function quitarBarra() {
  raiz.style.overflowY = 'scroll';
  const ancho = window.innerWidth - raiz.clientWidth;
  raiz.style.overflowY = '';
  raiz.classList.add('en-intro', 'intro-oscura');
  if (ancho > 0) main.style.paddingRight = ancho + 'px';
}
function devolverBarra() {
  raiz.classList.remove('en-intro');
  main.style.paddingRight = '';
}

function startTransition(ms = 1500) {
  raiz.classList.remove('intro-oscura');
  welcome.classList.add('destello');
  if (introTerminada) return;
  introTerminada = true;
  if (introToque) introToque.classList.remove('visible');
  welcome.style.transitionDuration = ms + 'ms';
  welcome.classList.add('fade-out');
  main.classList.add('show');
  setTimeout(() => {
    welcome.style.display = 'none';
    if (!main.classList.contains('santo-en-vuelo')) devolverBarra();   // si el santo aún viaja, al llegar
  }, ms);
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

// ¿Cómo se muestra? '3d'    = en vivo, en computadoras y celulares; se puede jugar con las partículas
//                   'video' = la misma animación ya filmada, para equipos modestos
// Aunque aquí salga '3d', la intro mide el equipo antes de empezar: si no alcanza, usa el video.
function modoIntro() {
  if ((navigator.deviceMemory || 8) < 4 || (navigator.hardwareConcurrency || 8) < 4) return 'video';
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return 'video';
    const d = gl.getExtension('WEBGL_debug_renderer_info');
    const tarjeta = String(gl.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    const suelta = gl.getExtension('WEBGL_lose_context');
    if (suelta) suelta.loseContext();
    if (/swiftshader|llvmpipe|software|basic render/i.test(tarjeta)) return 'video';
  } catch (e) { return 'video'; }
  return '3d';
}

// Los archivos sólo se descargan cuando se van a usar
const cargados = {};
function cargarIntro(archivos) {
  return Promise.all(archivos.map(f => cargados[f] || (cargados[f] = new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = 'js/intro/' + f + '?v=20261226a';
    s.charset = 'utf-8';
    s.async = false;
    s.onload = ok;
    s.onerror = no;
    document.head.appendChild(s);
  }))));
}

// Muestra una invitación y cumple la promesa cuando la persona toca la pantalla
const introToque = document.getElementById('intro-toque');
function esperarToque(accion) {
  const tactil = window.matchMedia('(pointer: coarse)').matches;
  return new Promise(ok => {
    let reloj = 0, x0 = 0, y0 = 0, arrastre = false;
    introToque.querySelector('span').textContent = `${tactil ? 'Toca' : 'Haz clic'} para ${accion}`;
    introToque.classList.add('visible');
    introSkip.classList.add('oculto');   // con la invitación en pantalla, "Saltar" ya no hace falta
    const contar = () => { clearTimeout(reloj); if (INTRO_ESPERA) reloj = setTimeout(seguir, INTRO_ESPERA * 1000); };
    // Deslizar el dedo juega con la luz; sólo un toque corto (o un clic) entra a la página
    const baja = e => { x0 = e.clientX; y0 = e.clientY; arrastre = false; contar(); };
    const mueve = e => {
      if (e.buttons && Math.hypot(e.clientX - x0, e.clientY - y0) > 12) arrastre = true;
      contar();   // mientras juega, no se le interrumpe
    };
    const seguir = e => {
      if (e && (e.target === introSkip || (arrastre && e.detail))) return;
      clearTimeout(reloj);
      welcome.removeEventListener('click', seguir);
      welcome.removeEventListener('pointerdown', baja);
      welcome.removeEventListener('pointermove', mueve);
      introToque.classList.remove('visible');
      ok();
    };
    welcome.addEventListener('click', seguir);
    welcome.addEventListener('pointerdown', baja);
    welcome.addEventListener('pointermove', mueve);
    contar();
  });
}

if (welcome && introCanvas) {
  window.introEntrar = () => {   // la usan el botón "Saltar" y el seguro de index.html
    if (introTerminada) return;
    introSaltada = true;
    main.classList.remove('santo-en-vuelo');
    startTransition(600);
    if (introControl) introControl.stop();
  };
  introSkip.addEventListener('click', window.introEntrar);

  const red = navigator.connection || {};
  const redLenta = red.saveData || /2g/.test(red.effectiveType || '');

  if (debeVerseIntro() && !redLenta) {
    quitarBarra();
    const introVideo = document.getElementById('intro-video');
    const empezar = Promise.resolve();       // sin toque: arranca en cuanto está lista
    welcome.classList.add('preparando');     // sólo se nota si tarda en cargar
    setTimeout(() => { if (!window.introEnMarcha) window.introEntrar(); }, 14000);
    const continuar = () => esperarToque('entrar');
    const mostrar = (modo) => {
      const pantalla = modo === '3d' ? introCanvas : introVideo;
      const opciones = {
        canvas: introCanvas,
        zona: welcome,
        video: introVideo,
        flyCanvas: document.getElementById('intro-vuelo'),
        target: document.querySelector('.welcome-image img'),
        empezar,
        continuar,
        onReady: () => {
          pantalla.classList.add('lista');
          empezar.then(() => {
            window.introEnMarcha = true;
            welcome.classList.remove('preparando');
            setTimeout(() => welcome.classList.add('en-marcha'), 500);
          });
        },
        // El santo viaja en partículas hasta su lugar y ahí aparece la imagen real
        onDepart: () => main.classList.add('santo-en-vuelo'),
        onFlash: trabado => {
          if (trabado) main.classList.remove('santo-en-vuelo');
          introSkip.classList.add('oculto');
          startTransition(900);
        },
        onLand: () => main.classList.add('santo-llego'),
        onEnd: devolverBarra
      };
      const listo = modo === '3d'
        ? cargarIntro(['three.min.js', 'assets.js', 'textos.js', 'luz.js', 'vuelo.js', 'intro.js']).then(() => IntroSADP.play(opciones))
        : cargarIntro(['vuelo.js', 'intro.js']).then(() => IntroSADP.playVideo(opciones));
      return listo.then(control => {
        introControl = control;
        if (introSaltada) control.stop();
      });
    };
    const modo = modoIntro();
    mostrar(modo)
      .catch(err => {
        if (modo !== '3d' || introSaltada) throw err;
        const lienzo = document.getElementById('intro-vuelo');   // lienzo nuevo: el anterior ya se liberó
        lienzo.replaceWith(lienzo.cloneNode(false));
        return mostrar('video');
      })
      .catch(() => window.introEntrar());
  } else {
    startTransition(0);
  }
}

// ===== Menú =====
const menuToggle = document.getElementById('menuToggle');
const navMenu = document.getElementById('navMenu');

if (menuToggle && navMenu) {
  // Fondo oscuro detrás del menú
  const overlay = document.createElement('div');
  overlay.className = 'menu-overlay';
  main.appendChild(overlay);

  const abierto = () => navMenu.classList.contains('active');
  function menu(abrir, devolverFoco = true) {
    if (abrir === abierto()) return;
    [menuToggle, navMenu, overlay].forEach(e => e.classList.toggle('active', abrir));
    menuToggle.setAttribute('aria-expanded', abrir);
    menuToggle.setAttribute('aria-label', abrir ? 'Cerrar menú' : 'Abrir menú');
    if (!abrir && devolverFoco) menuToggle.focus({ preventScroll: true });
  }

  menuToggle.addEventListener('click', () => menu(!abierto()));
  overlay.addEventListener('click', () => menu(false));
  navMenu.addEventListener('click', e => { if (e.target.closest('.nav-link')) menu(false, false); });

  // La página de atrás no se desplaza, pero su barra se queda: así nada cambia de lugar.
  ['wheel', 'touchmove'].forEach(t => overlay.addEventListener(t, e => e.preventDefault(), { passive: false }));

  document.addEventListener('keydown', e => {
    if (!abierto()) return;
    if (e.key === 'Escape') menu(false);
    if (e.key === 'Tab') {   // el foco se queda dentro del menú mientras está abierto
      const foco = [menuToggle, ...navMenu.querySelectorAll('a')], i = foco.indexOf(document.activeElement);
      const sig = e.shiftKey ? i - 1 : i + 1;
      e.preventDefault();
      foco[(sig + foco.length) % foco.length].focus();
    }
  });
}

// ===== Formularios =====
// Los mensajes llegan por correo mediante Web3Forms (https://web3forms.com).
// 1. Entra ahí y escribe el correo de la parroquia: te llega una "Access Key".
// 2. Pégala entre las comillas. No es una contraseña: puede quedar visible.
// Mientras esté vacía, el sitio avisa que el formulario no está habilitado.
const CLAVE_FORMULARIOS = '';
const FACEBOOK_PARROQUIA = 'https://www.facebook.com/Oficialsanantoniodepadua';
const ENLACE_FACEBOOK = `<a href="${FACEBOOK_PARROQUIA}" target="_blank" rel="noopener">Facebook</a>`;

document.querySelectorAll('form[data-formulario]').forEach(form => {
  const trampa = document.createElement('input');
  Object.assign(trampa, { type: 'checkbox', name: 'botcheck', className: 'campo-trampa', tabIndex: -1 });
  trampa.setAttribute('aria-hidden', 'true');
  form.appendChild(trampa);

  const aviso = document.createElement('div');
  aviso.setAttribute('role', 'status');
  const avisar = (html, exito) => {
    aviso.className = 'aviso-formulario' + (exito ? ' exito' : '');
    aviso.innerHTML = html;
    form.appendChild(aviso);
  };

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (!CLAVE_FORMULARIOS) {
      avisar(`Este formulario aún no está habilitado, así que <strong>tu mensaje no se envió</strong>. Tu texto sigue aquí para que puedas copiarlo. Mientras tanto, escríbenos por ${ENLACE_FACEBOOK} o acércate al despacho parroquial.`);
      return;
    }
    const datos = { access_key: CLAVE_FORMULARIOS, subject: form.dataset.formulario, from_name: 'Sitio web de la parroquia' };
    [...form.elements].forEach(c => {
      if (!c.name || c === trampa) return;
      if (c.name === 'email') { datos.email = c.value.trim(); return; }   // para poder responder directo
      const nombre = (form.querySelector(`label[for="${c.id}"]`) || c.closest('label')).textContent.replace(/[*\s]+/g, ' ').trim();
      datos[nombre] = c.type === 'checkbox' ? (c.checked ? 'Sí' : 'No') : c.tagName === 'SELECT' ? c.options[c.selectedIndex].text : c.value.trim() || '(sin llenar)';
    });
    if (trampa.checked) datos.botcheck = true;

    const boton = form.querySelector('[type="submit"]');
    boton.disabled = true;
    try {
      const r = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(datos)
      });
      const j = await r.json();
      if (!r.ok || !j.success) throw new Error(j.message);
      form.reset();
      avisar('<strong>Tu mensaje fue enviado.</strong> Gracias por escribirnos.', true);
    } catch (err) {
      avisar(`<strong>No se pudo enviar tu mensaje.</strong> Tu texto sigue aquí: inténtalo de nuevo en unos minutos o escríbenos por ${ENLACE_FACEBOOK}.`);
    } finally {
      boton.disabled = false;
    }
  });
});

// ===== Publicaciones de Facebook =====
// Facebook usa dos diseños y cada uno muestra las publicaciones con una opción distinta:
//   normal : "show_posts", y se recorta el encabezado para ver sólo el contenido
//   alterna: "tabs=timeline", completa (por si Facebook cambia el diseño de la página)
const FB_ENCABEZADO = 70;   // px que ocupa el encabezado en la vista normal
document.querySelectorAll('[data-facebook]').forEach(caja => {
  const alto = window.innerWidth < 768 ? 700 : 950;   // alto visible en la página
  let alterna = false;
  let marco = null;
  let base = 0;

  const ventana = document.createElement('div');
  ventana.className = 'facebook-window';
  ventana.style.height = `${alto}px`;
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'facebook-switch';
  boton.textContent = '¿No aparecen las publicaciones? Cambiar vista';
  caja.append(ventana, boton);

  // Mensaje detrás del recuadro: sólo se ve si Facebook no muestra nada
  const respaldo = document.createElement('p');
  respaldo.className = 'facebook-respaldo';
  respaldo.textContent = 'Cargando publicaciones… Si no aparecen, este navegador no las permite aquí: puedes verlas en Facebook con el enlace de abajo.';

  // Facebook no pasa de 500 px de ancho: para llenar el espacio, se amplía por escala
  function acomodar() {
    const disponible = caja.clientWidth;
    const nueva = Math.max(180, Math.min(500, Math.floor(disponible)));
    const escala = Math.max(1, Math.min(1.45, disponible / 500));
    const recorte = alterna ? 0 : FB_ENCABEZADO;
    const altoMarco = Math.ceil(alto / escala) + recorte;
    if (!marco || nueva !== base) {
      base = nueva;
      marco = document.createElement('iframe');
      marco.title = 'Publicaciones recientes de la parroquia en Facebook';
      marco.allow = 'encrypted-media; picture-in-picture; web-share';
      marco.allowFullscreen = true;
      marco.src = `https://www.facebook.com/plugins/page.php?href=${encodeURIComponent(FACEBOOK_PARROQUIA)}&${alterna ? 'tabs=timeline' : 'show_posts=true'}&width=${base}&height=${altoMarco}&small_header=true&hide_cover=true&show_facepile=false&adapt_container_width=true&locale=es_LA`;
      ventana.textContent = '';
      ventana.append(respaldo, marco);
    }
    ventana.style.width = `${Math.floor(base * escala)}px`;
    marco.style.width = `${base}px`;
    marco.style.height = `${altoMarco}px`;
    marco.style.transform = `translateY(${-recorte * escala}px) scale(${escala})`;
  }
  boton.addEventListener('click', () => { alterna = !alterna; marco = null; acomodar(); });
  acomodar();
  let espera;
  window.addEventListener('resize', () => { clearTimeout(espera); espera = setTimeout(acomodar, 200); });
});

// ===== Marcos externos que llenan su espacio =====
// data-ancho-base: ancho para el que fue hecho el contenido. Si hay más lugar, se amplía.
document.querySelectorAll('iframe[data-ancho-base]').forEach(marco => {
  const base = Number(marco.dataset.anchoBase);
  function ampliar() {
    const caja = marco.parentElement;
    const escala = Math.max(1, Math.min(1.5, caja.clientWidth / base));
    marco.style.width = `${caja.clientWidth / escala}px`;
    marco.style.height = `${caja.clientHeight / escala}px`;
    marco.style.transform = `scale(${escala})`;
  }
  ampliar();
  window.addEventListener('resize', ampliar);
});

// Año del pie de página
document.querySelectorAll('[data-anio]').forEach(e => { e.textContent = new Date().getFullYear(); });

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
