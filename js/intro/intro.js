/* =====================================================================
   INTRO · San Antonio de Padua
   Una Biblia cerrada en un rincón cálido, se abre hoja por hoja y de su
   luz se forma la imagen del santo. Termina con un gran resplandor.

   Todo depende del tiempo "t" (segundos): cambia los valores de T para
   ajustar el ritmo.
   ===================================================================== */
(function () {
  'use strict';

  const T = {
    abrir: 1.1,        // la tapa empieza a levantarse
    luz: 1.5,          // la luz empieza a escapar
    particulas: 3.4,   // las luces salen de la Biblia
    imagen: 6.3,       // la figura de luz se define
    espera: 7.05,      // la figura queda brillando hasta que tocan la pantalla
    resplandor: 7.1,  // comienza el gran resplandor
    indice: 7.8,      // pantalla blanca: aquí aparece la página
    fin: 8.0
  };
  // vuelo hacia el index (segundos desde que INICIA el resplandor)
  const V = { aparece: 0, parte: 0, dura: 2.1, funde: 0.6, ciclo: 8 };

  const W = 2, H = 2.8, TH = 0.5, CT = 0.035;      // página y grosor del libro
  const WC = W + 0.06, HC = H + 0.12;              // tapa
  const PY = CT + TH / 2;                          // eje de giro
  const HOJAS = 96, IZQ = 50, SEG = 24;
  const UU = []; for (let i = 0; i <= SEG; i++) UU.push(Math.pow(i / SEG, 1.35));   // más detalle junto al pliegue
  // instantes de los que se guardó la luz (calculada aparte con trazado de rayos)
  const TK = []; for (let j = 0; j < 50; j++) TK.push(1.1 + .08 * j); TK.push(5.6, 6.3, 7.05);
  const alabeo = s => { s = 2 * s - 1; return .3 * s + .7 * s * s * s; }, MX = s => 16 * alabeo(s), MZ = s => .75 + 8.25 * alabeo(s);
  const desalabeo = v => { let a = 0, b = 1; for (let i = 0; i < 26; i++) { const m = (a + b) / 2; alabeo(m) < v ? a = m : b = m; } return a; };
  const SH = 3.5, SW = SH * 645 / 960, SY = 0.22;  // tamaño y base del santo

  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const sat = x => clamp(x, 0, 1);
  const ss = (a, b, x) => { x = sat((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  const ease = x => { x = sat(x); return x * x * x * (x * (x * 6 - 15) + 10); };
  function rng(s) { return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  function ponRuido(o, n, q, a, r) { const g = new Float32Array(q * q); for (let i = 0; i < q * q; i++) g[i] = r(); const s = q / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = x * s, Y = y * s, i = Math.floor(X), j = Math.floor(Y); let f = X - i, h = Y - j; f = f * f * (3 - 2 * f); h = h * h * (3 - 2 * h); const i1 = (i + 1) % q, j1 = (j + 1) % q; o[y * n + x] += a * ((g[j * q + i] * (1 - f) + g[j * q + i1] * f) * (1 - h) + (g[j1 * q + i] * (1 - f) + g[j1 * q + i1] * f) * h); } }
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  /* ------------------------------------------------ texturas dibujadas */
  function spaced(g, txt, x, y, sp) {
    let w = 0; for (const c of txt) w += g.measureText(c).width + sp; w -= sp; x -= w / 2;
    g.textAlign = 'left'; for (const c of txt) { g.fillText(c, x, y); x += g.measureText(c).width + sp; }
  }
  // Una página a dos columnas con versículos reales (ver textos.js). Sólo entran versículos completos.
  function drawPage(g, ox, oy, h, P) {
    const x0 = ox + 96, cw = 400, LH = 31, F = '500 25px IntroGaramond, serif', FN = '500 17px IntroGaramond, serif', red = '#7a1c14';
    g.fillStyle = red; g.font = '700 30px IntroCinzel, serif'; spaced(g, P.encabezado, ox + 512, oy + 86, 5); g.fillRect(x0, oy + 104, 832, 2);
    if (P.titulo) { g.font = '700 46px IntroCinzel, serif'; spaced(g, P.titulo, ox + 512, oy + 176, 3); }
    const y0 = P.titulo ? 236 : 150, rows = Math.floor((h - 78 - y0) / LH) + 1; g.textAlign = 'left';
    const mW = t => { g.font = F; return g.measureText(t).width; }, sp = mW(' '), big = P.capitulo ? (() => { g.font = '700 112px IntroCinzel, serif'; return g.measureText(P.capitulo).width + 16; })() : 0;
    // reparte en líneas; devuelve null si no cabe en la página
    const lay = V => {
      const L = []; let cur = [], w = 0; const ind = () => (big && L.length < 3 ? big : 0);
      for (const [n, txt] of V) txt.split(/\s+/).forEach((word, i) => {
        const num = !i && !(big && n === 1) ? String(n) : ''; g.font = FN; const nw = num ? g.measureText(num).width + 3 : 0, ww = nw + mW(word);
        if (cur.length && w + sp + ww > cw - ind()) { L.push({ c: cur, w, ind: ind() }); cur = []; w = 0; }
        w += (cur.length ? sp : 0) + ww; cur.push({ word, num, nw, ww });
      });
      if (cur.length) L.push({ c: cur, w, ind: ind(), last: true }); return L.length <= rows * 2 ? L : null;
    };
    let V = P.versiculos.slice(), L = lay(V); while (!L && V.length > 1) { P.ajuste === 'fin' ? V.shift() : V.pop(); L = lay(V); }
    if (big) { g.fillStyle = red; g.font = '700 112px IntroCinzel, serif'; g.fillText(P.capitulo, x0 - 4, oy + y0 + 59); }
    L.forEach((l, i) => {
      const col = i < rows ? 0 : 1; let x = x0 + col * 432 + l.ind; const y = oy + y0 + (i - col * rows) * LH, gap = l.last || l.c.length < 2 ? sp : sp + (cw - l.ind - l.w) / (l.c.length - 1);
      for (const t of l.c) { if (t.num) { g.fillStyle = red; g.font = FN; g.fillText(t.num, x, y - 8); } g.fillStyle = '#2c1c10'; g.font = F; g.fillText(t.word, x + t.nw, y); x += t.ww + gap; }
    });
    return [V[0][0], V[V.length - 1][0]];
  }
  function pagesCanvas(rowsP, k) {
    const h = Math.round(1024 * H / W), c = canvas(Math.round(2048 * k), Math.round(h * rowsP.length * k)), g = c.getContext('2d'), r = rng(11), w = 2048; g.scale(k, k);
    g.fillStyle = '#f0e0bd'; g.fillRect(0, 0, w, h * rowsP.length); c.rango = [];
    for (let i = 0; i < 90 * rowsP.length; i++) { const x = r() * w, y = r() * h * rowsP.length, q = 60 + r() * 200, gr = g.createRadialGradient(x, y, 0, x, y, q); gr.addColorStop(0, 'rgba(165,112,45,.09)'); gr.addColorStop(1, 'rgba(165,112,45,0)'); g.fillStyle = gr; g.fillRect(x - q, y - q, q * 2, q * 2); }
    rowsP.forEach((pp, j) => {
      const oy = j * h; pp.forEach((P, p) => c.rango.push(P.encabezado + ':' + drawPage(g, p * 1024, oy, h, P).join('-')));
      const gr = g.createLinearGradient(824, 0, 1224, 0); gr.addColorStop(0, 'rgba(90,50,15,0)'); gr.addColorStop(.5, 'rgba(90,50,15,.55)'); gr.addColorStop(1, 'rgba(90,50,15,0)'); g.fillStyle = gr; g.fillRect(824, oy, 400, h);
      // bordes tostados por los años
      for (const [x, y, a, b, u, v] of [[0, oy, 90, h, 1, 0], [w - 90, oy, 90, h, -1, 0], [0, oy, w, 70, 0, 1], [0, oy + h - 70, w, 70, 0, -1]]) { const e = g.createLinearGradient(u < 0 ? x + a : x, v < 0 ? y + b : y, u > 0 ? x + a : x, v > 0 ? y + b : y); e.addColorStop(0, 'rgba(120,70,20,.30)'); e.addColorStop(1, 'rgba(120,70,20,0)'); g.fillStyle = e; g.fillRect(x, y, a, b); }
    });
    return c;
  }
  /* ------------------------------------------------ shaders */
  const NOISE = `
    float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
    float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}`;

  const PART_VS = `
    attribute vec3 aTarget; attribute vec3 aColor; attribute vec4 aRand; attribute float aStart;
    uniform float uT,uPx,uReveal,uEnd,uDen,uGone; uniform vec4 uDedo[5]; varying vec3 vC; varying float vA;
    void main(){
      float dur=2.0+.8*aRand.x, k=(uT-aStart)/dur, c=clamp(k,0.,1.);
      vec3 o=vec3((aRand.y-.5)*.12,.24,(aRand.z-.5)*2.3);
      float rise=1.-pow(1.-c,1.7);
      float ang=(floor(aRand.w*3.)/3.)*6.2832+(aRand.z-.5)*1.1+(uT-aStart)*.6+c*(5.5+3.*aRand.x)+uT*.25;
      float rad=sin(min(c*1.25,1.)*3.1416)*(.30+1.25*aRand.y*aRand.y+.45*aRand.y)*(1.25-.24*aTarget.y)+c*.12;
      vec3 sw=vec3(cos(ang)*rad, mix(o.y,aTarget.y+.55*(aRand.z-.3),rise), mix(o.z,sin(ang)*rad*.8,smoothstep(0.,.35,c)));
      sw.x+=o.x;
      float s=smoothstep(.42,1.,c); s=s*s*(3.-2.*s);
      vec3 p=mix(sw,aTarget,s);
      float set=smoothstep(.86,1.,c);
      p+=set*.012*vec3(sin(uT*2.3+aRand.x*40.),cos(uT*1.9+aRand.y*40.),0.);
      // algunas luces se desprenden y suben cuando la imagen ya tomó cuerpo
      float free_=step(.988,aRand.w)*smoothstep(.2,.8,uReveal);
      float life=fract(uT*.16+aRand.y*7.);
      p+=free_*vec3((aRand.x-.5)*1.3*life,life*1.1,.25+aRand.z*.5);
      // el dedo (o el ratón) aparta la luz y la arremolina; al irse, cada grano vuelve a su lugar
      float roce=0.; for(int i=0;i<5;i++){ vec2 q=p.xy-uDedo[i].xy; float f=uDedo[i].w*exp(-dot(q,q)*(7.+9.*aRand.y)); vec2 n=q/(length(q)+.05); p.xy+=(n*(.20+.22*aRand.x)+vec2(-n.y,n.x)*(.16+.30*aRand.z)*uDedo[i].z)*f; p.z+=f*(aRand.w-.3)*.7; roce+=f; }
      roce=min(roce,1.6);
      vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
      vec3 hot=mix(vec3(1.,.55,.16),vec3(1.,.86,.55),aRand.z)*(1.4+1.6*aRand.x);
      float lum=dot(aColor,vec3(.3,.59,.11)); vec3 cs=aColor/(1.+lum*1.1); vC=mix(hot,mix(vec3(1.,.64,.27)*(lum/(1.+lum*1.1)*1.5+.05),cs*1.5,.40),set);
      vC+=hot*2.5*set*pow(max(0.,sin(uT*3.+aRand.x*60.)),24.);
      vC=mix(vC,hot,free_); vC=mix(vC,hot*1.1+vC*.5,min(roce,1.)*.75);
      // brillo repartido: destellos sueltos muy vivos, el resto como bruma de luz
      float star=step(.93,aRand.x), gr=step(.985,fract(aRand.x*57.3));
      float fly=mix((.055+star*.46+gr*.75)*uDen*1.25*mix(.16,1.,smoothstep(.02,.40,c)),(.115+.95*step(.9965,aRand.x))*uDen,set);
      vA=step(0.,k)*smoothstep(0.,.05,c)*mix(fly,step(.988,aRand.w)*sin(life*3.1416)*.42,step(.988,aRand.w)*smoothstep(.25,.9,uReveal))*(1.-uGone)*mix(.42,1.,smoothstep(0.,.75,uReveal));
      float sz=mix(.0042+.0050*fract(aRand.x*31.)+.0110*gr+.010*star*step(.8,aRand.y),.0056+.0070*step(.9965,aRand.x),set); sz=mix(sz,.0065+.0080*aRand.y,free_);
      float foc=length(modelViewMatrix[3].xyz), coc=abs(1./foc+1./mv.z)*foc*.055*(1.-set); float sq=sz; sz=sqrt(sz*sz+coc*coc); vA*=mix(1.,(sq*sq)/(sz*sz),.80);
      float pxs=sz*1.7*uPx/-mv.z; gl_PointSize=max(1.6,pxs); vA*=min(1.,pow(pxs/1.6,2.)); sz*=1.+roce*.35; if(vA<.004) gl_Position=vec4(2.,2.,2.,1.);
    }`;
  const PART_FS = `varying vec3 vC; varying float vA;
    void main(){float d=length(gl_PointCoord-.5)*2.; float a=exp(-d*d*9.)*2.6+exp(-d*d*3.)*.22; a*=smoothstep(1.,.8,d); gl_FragColor=vec4(vC*a*vA*1.75,1.);}`;

  const SPARK_VS = `
    attribute vec4 aRand; uniform float uT,uPx,uI,uDust; varying vec3 vC; varying float vB;
    void main(){ vec3 p; float a;
      if(aRand.w<uDust){ // polvo en el aire
        p=vec3((aRand.x-.5)*9.,aRand.y*4.2,(aRand.z-.5)*6.);
        p+=vec3(sin(uT*.21+aRand.y*30.),sin(uT*.17+aRand.x*30.)*.7,cos(uT*.19+aRand.z*30.))*.35;
        a=(.10+.22*pow(.5+.5*sin(uT*.8+aRand.x*50.),3.))*(1.+uI*.8);
        vC=vec3(1.,.66,.34)*a;
      } else {
        float l=fract(uT*(.22+.3*aRand.x)+aRand.y);
        float an=aRand.z*6.2832+l*4.; float r=l*(.2+1.7*aRand.x*aRand.x);
        p=vec3(cos(an)*r,.24+l*(1.2+3.4*aRand.y),(fract(aRand.z*17.)-.5)*2.4*(1.-l)+sin(an)*r*.7);
        a=uI*sin(l*3.1416)*(.6+.9*aRand.x); vC=mix(vec3(1.,.82,.5),vec3(1.,.45,.12),l)*a*1.6;
      }
      vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
      float s0=.0045+.0085*pow(fract(aRand.x*13.),3.), coc=abs(1./6.+1./mv.z)*.20, s1=sqrt(s0*s0+coc*coc); vB=smoothstep(1.5,4.,s1/s0); vC*=mix(1.,s0*s0/(s1*s1),.95)*2.6; gl_PointSize=clamp(s1*1.6*uPx/-mv.z,1.5,60.);
    }`;
  const SPARK_FS = `varying vec3 vC; varying float vB; void main(){float d=length(gl_PointCoord-.5)*2.; float p=exp(-d*d*7.)*1.5, b=smoothstep(1.,.86,d)*(.42+.30*d*d); gl_FragColor=vec4(vC*mix(p,b,vB)*step(d,1.),1.);}`;

  const QUAD_VS = `varying vec2 vUv; varying vec3 vP; void main(){vUv=uv; vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

  const RAYS_FS = `
    varying vec3 vP; uniform float uT,uI,uHalo,uSpread; uniform vec2 uHead;
    ${NOISE}
    void main(){
      vec2 p=vP.xy; float r=length(p*vec2(1.,1.)); float a=atan(p.x,max(p.y,.0001));
      float up=smoothstep(-.02,.25,p.y);
      float ry=vn(vec2(a*7.+uT*.12,uT*.10))*vn(vec2(a*19.-uT*.2,3.))*1.5+pow(vn(vec2(a*41.+uT*.1,9.)),3.)*.55+pow(vn(vec2(a*83.-uT*.07,2.)),4.)*.45;
      float win=smoothstep(uSpread,uSpread*.15,abs(a));
      float smoke=.18+1.15*fbm(p*1.3+vec2(uT*.06,-uT*.35))*fbm(p*2.7+vec2(3.,-uT*.5))*1.7;
      float I=uI*up*win*smoke*(ry*1.25*exp(-r*.42)+.55*exp(-r*1.7));
      I+=uI*1.1*exp(-dot(p*vec2(1.3,2.6),p*vec2(1.3,2.6))*3.);
      // corona de luz detrás de la cabeza
      vec2 q=p-uHead; float hr=length(q), ha=atan(q.y,q.x);
      float sp=vn(vec2(ha*9.+uT*.10,1.))*.8+pow(vn(vec2(ha*24.-uT*.16,5.)),2.);
      sp*=smoothstep(3.1416,2.6,abs(ha))*.5+.5;
      float hal=uHalo*(sp*exp(-hr*.95)*smoothstep(.2,.75,hr)*.75+.30*exp(-hr*1.9));
      vec3 c=mix(vec3(1.,.46,.13),vec3(1.,.80,.46),clamp(I*.9+hal*.55,0.,1.));
      float edge=smoothstep(6.8,4.5,abs(p.x))*smoothstep(7.6,5.,p.y);
      gl_FragColor=vec4(c*(I+hal)*edge,1.);
    }`;

  const SAINT_FS = `
    varying vec2 vUv; varying vec3 vP; uniform sampler2D uMap; uniform float uT,uReveal,uGlow,uEnd,uGone; uniform vec4 uDedo[5];
    ${NOISE}
    void main(){
      vec4 s=texture2D(uMap,vUv); s.rgb*=s.rgb*(s.rgb*.305306011+.682171111)+.012522878;
      float n=fbm(vUv*vec2(9.,13.))*.62+vUv.y*.38;
      float e=uReveal*1.35-.1; float m=smoothstep(n-.02,n+.16,e);
      float edge=smoothstep(n-.10,n+.03,e)*(1.-smoothstep(n+.03,n+.26,e));
      float a=s.a*m; for(int i=0;i<5;i++){ vec2 q=vP.xy+vec2(.11,${(SY + SH / 2).toFixed(3)})-uDedo[i].xy; a*=1.-min(.8,uDedo[i].w*exp(-dot(q,q)*9.)); }
      float sw=vUv.y*.75+vUv.x*.35; float band=exp(-pow((sw-(uT-${(T.imagen + 1.1).toFixed(2)})*.75)*9.,2.));
      // nunca se muestra la foto: sólo su luz, en oro, con un leve recuerdo del color
      float l=dot(s.rgb,vec3(.3,.59,.11)); float q=pow(l,.92); q=q*1.18/(1.+.62*q*q);
      vec3 oro=mix(vec3(.95,.40,.08),vec3(1.,.84,.55),smoothstep(.1,.75,q))*q;
      float bruma=.62+.76*fbm(vUv*vec2(16.,24.)+vec2(sin(uT*.4)*.4,-uT*.55));
      vec3 c=mix(oro,s.rgb*.85/(1.+.55*l*l),.34)*(.80+.40*(bruma-.62)/.76)*.98+vec3(1.,.72,.4)*band*.10*q;
      c+=vec3(1.,.72,.36)*edge*.35;
      c=mix(c,vec3(2.4,2.0,1.4)*q,uEnd);
      gl_FragColor=vec4(c*a,a*.80)*(1.-uGone);
    }`;
  const AURA_FS = `varying vec2 vUv; uniform sampler2D uMap; uniform float uI,uT;
    void main(){float a=texture2D(uMap,vUv).r; float r=a*(1.-a*.55)*.62; gl_FragColor=vec4(mix(vec3(1.,.5,.16),vec3(1.,.8,.5),a)*r*uI*(.92+.08*sin(uT*2.1)),1.);}`;
  const FLAME_VS = `varying vec2 vUv; uniform float uT,uS; uniform vec2 uSoplo; void main(){vUv=uv; vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.); vec2 q=position.xy+vec2(0.,.325); float h=uv.y; q+=h*h*uSoplo; q.x+=h*h*(sin(uT*5.+uS)*.03+sin(uT*11.3+uS*2.)*.015); c.xy+=q; gl_Position=projectionMatrix*c;}`;
  const FLAME_FS = `varying vec2 vUv; uniform float uT,uS; ${NOISE}
    void main(){ float fl=1.+.07*sin(uT*9.+uS*3.)+.05*sin(uT*5.3+uS); float y=(vUv.y-.03)*1.42/fl; float x=(vUv.x-.5)*2.;
      x+=(vn(vec2(uS*3.,y*2.6-uT*2.4))-.5)*.10*y;
      float w=.215*pow(max(0.,y),.52)*pow(max(0.,1.-y),.80)*2.05; float d=abs(x)/max(w,.0008);
      float cuerpo=smoothstep(1.,.28,d)*step(0.,y)*step(y,1.);
      float nuc=exp(-d*d*2.6)*smoothstep(.06,.34,y)*smoothstep(1.02,.45,y);
      float oscuro=exp(-pow((y-.13)/.10,2.))*exp(-d*d*2.2);                 // zona translúcida junto a la mecha
      vec3 c=mix(vec3(1.,.30,.045),vec3(1.,.62,.20),cuerpo)*cuerpo*1.9+vec3(1.,.74,.36)*nuc*3.6;
      c*=1.-.72*oscuro; c*=mix(.55,1.,smoothstep(.02,.30,y));
      c+=vec3(.10,.22,1.)*exp(-pow((y-.055)/.055,2.))*smoothstep(1.25,.5,d)*.55;
      gl_FragColor=vec4(c,1.);}`;

  /* Luz horneada: cada textura guarda la luz ya calculada (raíz cuadrada, para no perder sombras).
     uK dice entre qué dos instantes estamos y se mezclan. */
  const LUZ = `
    uniform sampler2D tLibro,tMesa; uniform float uK,uF; uniform vec3 uVela[5];
    vec3 dec(vec3 c,float m){return c*c*m;}
    vec3 libro(vec2 p){ float a=floor(uK),b=min(a+1.,52.); vec2 z=vec2(1152.,560.);
      vec3 A=texture2D(tLibro,(vec2(mod(a,8.)*144.,floor(a/8.)*80.)+p)/z).rgb,B=texture2D(tLibro,(vec2(mod(b,8.)*144.,floor(b/8.)*80.)+p)/z).rgb; return mix(dec(A,LMAX),dec(B,LMAX),uK-a)*uF; }
    vec3 mesa(vec2 s){ float a=floor(uK),b=min(a+1.,52.); vec2 p=clamp(s,.002,.998)*vec2(255.,159.)+.5, z=vec2(2048.,1120.);
      vec3 A=texture2D(tMesa,(vec2(mod(a,8.)*256.,floor(a/8.)*160.)+p)/z).rgb,B=texture2D(tMesa,(vec2(mod(b,8.)*256.,floor(b/8.)*160.)+p)/z).rgb; return mix(dec(A,MMAX),dec(B,MMAX),uK-a)*uF; }
    // reflejos: las llamas y el resplandor cálido del cuarto
    float gg(float c,float r){float a=r*r; a*=a; float d=c*c*(a-1.)+1.; return a/(3.1416*d*d);}
    vec3 brillo(vec3 P,vec3 N,vec3 V,float r){ vec3 s=vec3(0.); for(int i=0;i<5;i++){vec3 l=uVela[i]-P; float d2=dot(l,l); l/=sqrt(d2); float n=max(dot(N,l),0.); s+=gg(max(dot(N,normalize(l+V)),0.),max(r,.13))*n/(d2+.02);} s*=vec3(1.,.50,.17)*1.25;
      vec3 R=reflect(-V,N); float q=1.-r*.75; s+=vec3(1.,.66,.34)*1.5*smoothstep(mix(.2,.80,q),mix(1.1,.93,q),dot(R,normalize(vec3(-.6,5.6,-5.2)-P))); s+=vec3(1.,.66,.36)*.5*smoothstep(mix(.2,.86,q),1.,dot(R,normalize(vec3(-4.6,6.4,1.6)-P)))+vec3(1.,.62,.36)*.35*smoothstep(mix(.0,.7,q),1.,dot(R,normalize(vec3(4.5,4.2,7.)-P))); return s+vec3(.012,.008,.006); }
    vec3 lin(vec3 c){return c*(c*(c*.305306011+.682171111)+.012522878);}
    float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}`;
  const HOJA_VS = `attribute vec2 aP; varying vec2 vL,vUv; varying vec3 vW,vN; void main(){vL=aP; vUv=uv; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;}`;
  const HOJA_FS = `varying vec2 vL,vUv; varying vec3 vW; uniform sampler2D tMap,tRuido; ${LUZ}
    void main(){ vec3 L=libro(vL),a=lin(texture2D(tMap,vUv).rgb); vec3 n=texture2D(tRuido,vUv*vec2(3.1,2.2)).rgb, g=texture2D(tRuido,vUv*vec2(.41,.33)+.2).rgb; a*=(.86+.24*n.r)*mix(vec3(1.),vec3(.88,.76,.58),g.g*.55); gl_FragColor=vec4(a*L*mix(vec3(.90,.95,1.05),vec3(1.,1.16,1.5),smoothstep(.1,.9,lum(L))),1.); }`;
  const CANTO_FS = `varying vec2 vL,vUv; varying vec3 vW,vN; uniform sampler2D tRuido; ${LUZ}
    void main(){ vec3 L=libro(vL); float z=texture2D(tRuido,vec2(vW.x*.9+vW.z*.7,vUv.x*7.7+vW.y*2.)).r, t=.62+vUv.x*.5; vec3 a=vec3(1.,.66,.27)*t*(.62+.55*z); vec3 V=normalize(cameraPosition-vW),N=normalize(gl_FrontFacing?vN:-vN); gl_FragColor=vec4(a*L*1.05+a*brillo(vW,N,V,.42)*.34*min(1.,lum(L)*2.),1.); }`;
  const CUERO_FS = `varying vec2 vL,vUv; varying vec3 vW,vN; uniform sampler2D tMap,tDat; uniform float uBase; ${LUZ}
    void main(){ vec3 a=lin(texture2D(tMap,vUv).rgb),d=texture2D(tDat,vUv).rgb,L=(uBase>.5?mesa(vL):libro(vL))+vec3(.045,.030,.020); vec3 V=normalize(cameraPosition-vW),N=normalize(vN);
      vec3 X=dFdx(vW),Y=dFdy(vW); float hx=dFdx(d.b),hy=dFdy(d.b); vec3 r1=cross(Y,N),r2=cross(N,X); float dt=dot(X,r1); N=normalize(abs(dt)*N-sign(dt)*(hx*r1+hy*r2)*.011);
      float m=d.r*.72,r=d.g; vec3 F=mix(vec3(.045),a,m); F+=(1.-F)*pow(1.-max(dot(N,V),0.),5.)*(1.-r)*.6; float oc=clamp(lum(L)*2.2,0.,1.); gl_FragColor=vec4(a*(1.-m)*L*(.90+.25*d.b)+F*brillo(vW,N,V,r)*oc*(1.+m*1.2)+a*m*L*.55,1.); }`;
  const MESA_VS = `varying vec2 vS; varying vec3 vW; void main(){vS=uv; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
  const MESA_FS = `varying vec2 vS; varying vec3 vW; uniform sampler2D tCerca,tLejos; ${LUZ}
    void main(){ vec2 c=(vW.xz-vec2(-6.6,-4.4))/vec2(13.2,7.92), f=(vW.xz-vec2(-16.,-7.5))/vec2(32.,16.5); vec2 e=min(c,1.-c); float k=smoothstep(0.,.05,min(e.x,e.y)); float D=length(cameraPosition-vW);
      vec3 a=lin(texture2D(tLejos,f,smoothstep(7.5,12.,D)*1.5).rgb); if(k>0.) a=mix(a,lin(texture2D(tCerca,c,smoothstep(7.2,11.,D)*2.2).rgb),k);
      vec3 L=mesa(vS),V=normalize(cameraPosition-vW); float r=.50-.30*smoothstep(.02,.22,lum(a))*.4; vec3 N=normalize(vec3((a.r-a.b)*.22-.02,1.,(lum(a)-.06)*.5)); float fr=.035+.55*pow(1.-max(V.y,0.),5.);
      gl_FragColor=vec4(a*L+brillo(vW,N,V,r)*fr*min(1.,lum(L)*3.+.1)*.8*(.6+.4*smoothstep(.004,.05,lum(a))),1.); }`;
  const COSA_VS = `attribute vec3 aA,aB,aC; attribute vec2 aG; uniform vec3 uPeso; uniform float uF; varying vec3 vC,vW,vN; varying vec2 vG; void main(){ vC=(aA*aA*uPeso.x+aB*aB*uPeso.y+aC*aC*uPeso.z)*EMAX*uF; vG=aG; vW=position; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
  const COSA_FS = `varying vec3 vC,vW,vN; varying vec2 vG; ${LUZ} void main(){ vec3 N=normalize(gl_FrontFacing?vN:-vN),V=normalize(cameraPosition-vW); float m=step(.6,vG.x); vec3 F=mix(vec3(vG.x*.12),vec3(1.,.72,.34)*vG.x*.75,m); gl_FragColor=vec4(vC+F*brillo(vW,N,V,vG.y)*mix(.8,1.,m)*min(1.,.25+lum(vC)*4.),1.); }`;

  const FINAL = {
    uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uFade: { value: 0 }, uFlash: { value: 0 }, uC: { value: null }, uAsp: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uT,uFade,uFlash,uAsp; uniform vec2 uC;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      vec3 neutral(vec3 c){float sC=.8-.04,d=.15;float x=min(c.r,min(c.g,c.b));float o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<sC)return c;float e=1.-sC;float np=1.-e*e/(p+e-sC);c*=np/p;float g=1.-1./(d*(p-np)+1.);return mix(c,vec3(np),g);}
      void main(){
        vec2 d=vUv-uC; vec3 c;
        // el resplandor estira la luz en forma radial
        if(uFlash>.001){ vec3 s=vec3(0.); float w=0.; float j=h(vUv+fract(uT)); for(int i=0;i<14;i++){float k=(float(i)+j)/14.; float q=1.-k*.55*min(1.,uFlash*1.6); float ww=1.-k*.6; s+=texture2D(tDiffuse,uC+d*q).rgb*ww; w+=ww;} c=s/w*(1.+uFlash*3.); }
        else c=texture2D(tDiffuse,vUv).rgb;
        vec2 v=(vUv-.5)*vec2(min(uAsp,1.3),1.05); c*=mix(1.,smoothstep(1.08,.20,length(v)),.62*(1.-uFlash));
        float r=length(d*vec2(uAsp,1.));
        float fl=smoothstep(.0,.55,uFlash*2.6-r*.9)*smoothstep(0.,.7,uFlash);
        c+=vec3(1.,.80,.50)*exp(-r*r/(.02+uFlash*uFlash*.9))*uFlash*2.6;
        c=max(c,0.)*vec3(1.34,1.20,.98)*1.04; { float m=max(c.r,max(c.g,c.b)), mm=m*(1.+m*.045)/(1.+m*.62); vec3 k=c/max(m,1e-4)*mm*1.12; float des=smoothstep(.55,1.5,mm*1.12+m*.05)*.55; c=mix(k,vec3(max(k.r,max(k.g,k.b)))*vec3(1.,.90,.70),des); c=min(c,1.); c=mix(c,c*c*(3.-2.*c),.22); }
        c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));
        c+=(h(vUv*vec2(913.,717.)+fract(uT*7.))-.5)*.020*(1.-uFlash);
        c=mix(c,vec3(1.,.973,.918),fl); c*=uFade;
        gl_FragColor=vec4(c,1.);
      }`
  };

  /* ------------------------------------------------ escena */
  async function build(cv, opts) {
    const X = window.THREE, A = window.INTRO_ASSETS, Z = window.INTRO_LUZ || null;   // Z falta sólo al hornear
    const mobile = opts.mobile;
    const fonts = Promise.all([['IntroCinzel', A.cinzel], ['IntroGaramond', A.garamond]].map(([n, u]) => { try { return new FontFace(n, `url(${u})`).load().then(f => document.fonts.add(f), () => { }); } catch (e) { return null; } }));
    const cargaZ = Z ? ['cerca', 'lejos', 'cuero', 'cueroD', 'libro', 'mesa', 'fondo'].map(k => loadImg(Z[k])) : [];
    const [saintImg, auraImg, , zCerca, zLejos, zCuero, zCueroD, zLibro, zMesa, zFondo] = await Promise.all([loadImg(A.saint), loadImg(A.aura), fonts, ...cargaZ]);

    const rd = new X.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance', stencil: false });
    rd.toneMapping = X.NoToneMapping; rd.setClearColor(0x080402, 1);
    const aniso = Math.min(8, rd.capabilities.getMaxAnisotropy());
    const tex = (c, srgb, rep) => { const t = new X.CanvasTexture(c); t.colorSpace = srgb ? X.SRGBColorSpace : X.NoColorSpace; t.anisotropy = aniso; if (rep) { t.wrapS = t.wrapT = X.RepeatWrapping; t.repeat.set(rep, rep); } return t; };

    const sc = new X.Scene(); sc.fog = new X.FogExp2(0x120804, 0.045);
    const cam = new X.PerspectiveCamera(35, 1, 0.1, 60);

    const imagen = (im, mip) => { const t = new X.Texture(im || canvas(4, 4)); t.colorSpace = X.NoColorSpace; t.flipY = false; if (mip) t.anisotropy = aniso; else { t.generateMipmaps = false; t.minFilter = X.LinearFilter; } t.needsUpdate = true; return t; };
    const VELAS = [[-2.95, -1.75, 1.25, .2, 3], [-3.5, -1.15, .62, .23, 8], [-2.45, -2.45, .92, .165, 15], [3.35, -1.95, .74, .22, 22], [3.0, -2.75, 1.42, .18, 31]];
    const def = { LMAX: (Z ? Z.LMAX : 1).toFixed(3), MMAX: (Z ? Z.MMAX : 1).toFixed(3), EMAX: (Z ? Z.EMAX : 1).toFixed(3) };
    const uL = { tLibro: { value: imagen(zLibro) }, tMesa: { value: imagen(zMesa) }, uK: { value: 0 }, uF: { value: 1 }, uVela: { value: VELAS.map(v => new X.Vector3(v[0], v[2] + .22, v[1])) } };
    const mat = (vs, fs, un, ex) => new X.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: { ...uL, ...un }, defines: def, ...ex });
    { // ruido suave para fibras del papel y vetas del canto
    } const ruido = (() => { const n = 256, c = canvas(n, n), g = c.getContext('2d'), im = g.createImageData(n, n), r = rng(21), out = [new Float32Array(n * n), new Float32Array(n * n)]; [[64, .5], [128, .3], [256, .2]].forEach(o => ponRuido(out[0], n, o[0], o[1], r)); [[4, .5], [8, .25], [16, .15], [32, .1]].forEach(o => ponRuido(out[1], n, o[0], o[1], r)); for (let i = 0; i < n * n; i++) { im.data[i * 4] = out[0][i] * 255; im.data[i * 4 + 1] = im.data[i * 4 + 2] = out[1][i] * 255; im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0); const t = tex(c, false, 1); return t; })();

    // mesa y fondo
    const tg0 = new X.BufferGeometry(); { const nx = 72, nz = 48, p = [], q = [], ix = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { p.push(MX(i / nx), 0, MZ(j / nz)); q.push(i / nx, j / nz); if (i < nx && j < nz) { const v = j * (nx + 1) + i; ix.push(v, v + nx + 1, v + 1, v + 1, v + nx + 1, v + nx + 2); } } tg0.setAttribute('position', new X.BufferAttribute(new Float32Array(p), 3)); tg0.setAttribute('uv', new X.BufferAttribute(new Float32Array(q), 2)); tg0.setIndex(ix); }
    const table = new X.Mesh(tg0, mat(MESA_VS, MESA_FS, { tCerca: { value: imagen(zCerca, true) }, tLejos: { value: imagen(zLejos, true) } })); sc.add(table);
    const back = new X.Mesh(new X.PlaneGeometry(34, 17), new X.ShaderMaterial({ depthWrite: false, uniforms: { m: { value: imagen(zFondo) }, uF: { value: 1 } }, vertexShader: 'varying vec2 v; void main(){v=vec2(uv.x,1.-uv.y); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v; uniform sampler2D m; uniform float uF; void main(){vec3 c=texture2D(m,v).rgb; gl_FragColor=vec4(c*c*FMAX*uF,1.);}', defines: { FMAX: (Z ? Z.FMAX : 1).toFixed(3) } })); back.position.set(0, 5.5, -11); sc.add(back);

    /* --- Biblia --- */
    function coverGeo() {
      const s = new X.Shape(), a = WC, b = HC / 2, r = .07, bv = .008; const x0 = bv, x1 = a - bv, y1 = b - bv;
      s.moveTo(x0, -y1); s.lineTo(x1 - r, -y1); s.quadraticCurveTo(x1, -y1, x1, -y1 + r); s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1); s.lineTo(x0, y1); s.lineTo(x0, -y1);
      const g = new X.ExtrudeGeometry(s, { depth: CT - bv * 2, bevelEnabled: true, bevelSize: bv, bevelThickness: bv, bevelSegments: 3, curveSegments: 8 }); g.translate(0, 0, bv); g.rotateX(-Math.PI / 2);
      const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / WC, .5 - p.getZ(i) / HC); return g;
    }
    const book = new X.Group(); sc.add(book);
    // de dónde toma su luz cada vértice dentro de la textura (en puntos)
    const pideLuz = (g, f) => { const p = g.attributes.position, a = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const q = f(p.getX(i), p.getY(i), p.getZ(i), i); a[i * 2] = q[0]; a[i * 2 + 1] = q[1]; } g.setAttribute('aP', new X.BufferAttribute(a, 2)); return g; };
    const tMap = { value: imagen(zCuero, true) }, tDat = { value: imagen(zCueroD, true) }; const cueroM = b => mat(HOJA_VS, CUERO_FS, { tMap, tDat, uBase: { value: b } });
    const cg = pideLuz(coverGeo(), (x, y, z) => [.5 + sat(x / WC) * 11, 62.5 + sat(z / HC + .5) * 15]), cb = pideLuz(coverGeo(), (x, y, z) => { const e = .10, qx = x > WC - .12 ? x + e : x, qz = Math.abs(z) > HC / 2 - .12 ? z + Math.sign(z) * e : z; return [desalabeo(qx / 16), desalabeo((qz - .75) / 8.25)]; }), bottom = new X.Mesh(cb, cueroM(1)), hinge = new X.Group(), topC = new X.Mesh(cg, cueroM(0)), tapaB = new X.Group(), tapaT = new X.Group();
    topC.position.y = TH / 2; hinge.position.y = PY; hinge.add(topC); tapaB.add(bottom); tapaT.add(hinge); book.add(tapaB, tapaT);
    // guarda interior
    const inside = new X.Mesh(pideLuz(new X.PlaneGeometry(W - .02, H), (x, y) => [12.5 + (x / (W - .02) + .5) * 7, 62.5 + (y / H + .5) * 7]), mat(HOJA_VS, `varying vec2 vL; ${LUZ} void main(){gl_FragColor=vec4(vec3(.72,.55,.33)*libro(vL),1.);}`, {}, { side: X.DoubleSide })); inside.rotation.x = Math.PI / 2; inside.position.set(W / 2, TH / 2 - .002, 0); hinge.add(inside);

    // lomo
    const SPN = 14, spine = new X.Mesh(pideLuz(new X.PlaneGeometry(1, 1, SPN, 1), (x, y, z, i) => [20.5 + i % (SPN + 1), 62.5 + (i > SPN ? 1 : 0)]), mat(HOJA_VS, `varying vec2 vL; varying vec3 vW,vN; ${LUZ} void main(){vec3 L=libro(vL)+vec3(.16,.11,.075),N=normalize(gl_FrontFacing?vN:-vN),V=normalize(cameraPosition-vW); gl_FragColor=vec4(vec3(.105,.027,.015)*L+brillo(vW,N,V,.42)*.05*min(1.,lum(L)*2.),1.);}`, {}, { side: X.DoubleSide })); spine.geometry.attributes.position.setUsage(X.DynamicDrawUsage); book.add(spine);

    // hojas
    const nv = HOJAS * 2 * (SEG + 1) * 2, fp = new Float32Array(nv * 3), fn = new Float32Array(nv * 3), fu = new Float32Array(nv * 2), fl = new Float32Array(nv * 2), fA = [], fB = [];
    const ne = HOJAS * (2 * (SEG + 1) * 2 + 4), ep = new Float32Array(ne * 3), en = new Float32Array(ne * 3), ec = new Float32Array(ne * 2), el = new Float32Array(ne * 2), ei = [];
    const R = rng(99), jit = [], tone = []; for (let k = 0; k < HOJAS; k++) { jit.push(R() * .009 + .006 * Math.sin(k * .42)); tone.push(.62 + R() * .5); }
    for (let k = 0; k < HOJAS; k++) {
      const b = k * 4 * (SEG + 1);
      for (let s = 0; s < 2; s++) for (let i = 0; i <= SEG; i++) for (let z = 0; z < 2; z++) {
        const v = b + s * 2 * (SEG + 1) + i * 2 + z, u = UU[i], abierta = (s && k === IZQ - 1) || (!s && k === IZQ), fi = abierta ? fA : fB; fu[v * 2] = s ? .5 - .5 * u : .5 + .5 * u; fl[v * 2] = ((k * 2 + s) % 16) * 9 + .5 + i / 3; fl[v * 2 + 1] = ((k * 2 + s) >> 4) * 4 + .5 + z * 3; fu[v * 2 + 1] = abierta ? 1 - z : (1 - z) * .5 + (k % 2 ? .5 : 0);
        if (i < SEG && !z) s ? fi.push(v, v + 2, v + 1, v + 1, v + 2, v + 3) : fi.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
      }
      const e = k * (4 * (SEG + 1) + 4);
      for (let z = 0; z < 2; z++) for (let i = 0; i <= SEG; i++) { const v = e + z * 2 * (SEG + 1) + i * 2; en[v * 3 + 2] = en[v * 3 + 5] = z ? 1 : -1; if (i < SEG) z ? ei.push(v, v + 1, v + 2, v + 1, v + 3, v + 2) : ei.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); }
      const f = e + 4 * (SEG + 1); ei.push(f, f + 1, f + 2, f + 1, f + 3, f + 2);
      for (let i = e; i < f + 4; i++) { const j = i - e, fore = i >= f; ec[i * 2] = (tone[k] - .62) * 2; el[i * 2] = (k % 14) * 10 + (fore ? 9.5 : .5 + ((j % (2 * (SEG + 1))) >> 1) / 3); el[i * 2 + 1] = 48.5 + Math.floor(k / 14) * 2 + (fore ? (i - f) % 2 : j >= 2 * (SEG + 1) ? 1 : 0); }
    }
    const mkG = (p, nn, idx) => { const g = new X.BufferGeometry(); const a = new X.BufferAttribute(p, 3), b = new X.BufferAttribute(nn, 3); a.setUsage(X.DynamicDrawUsage); b.setUsage(X.DynamicDrawUsage); g.setAttribute('position', a); g.setAttribute('normal', b); g.setIndex(idx); return g; };
    const TX = window.INTRO_TEXTOS, pA = pagesCanvas([[TX.abiertaIzq, TX.abiertaDer]], opts.hojas || 1.5), pB = pagesCanvas([[TX.hojaA1, TX.hojaA2], [TX.hojaB1, TX.hojaB2]], opts.hojas > 1 || !opts.hojas ? 1 : .75); window.INTRO_RANGOS = pA.rango.concat(pB.rango); if (window.INTRO_DEBUG) window.INTRO_PAGINAS = [pA, pB];
    const fg = mkG(fp, fn, fA.concat(fB)), eg = mkG(ep, en, ei); fg.setAttribute('uv', new X.BufferAttribute(fu, 2)); eg.setAttribute('uv', new X.BufferAttribute(ec, 2)); fg.setAttribute('aP', new X.BufferAttribute(fl, 2)); eg.setAttribute('aP', new X.BufferAttribute(el, 2));
    fg.addGroup(0, fA.length, 0); fg.addGroup(fA.length, fB.length, 1);
    const tRuido = { value: ruido }, faceMats = [pA, pB].map(cv2 => mat(HOJA_VS, HOJA_FS, { tMap: { value: tex(cv2, false) }, tRuido })), edgeMat = mat(HOJA_VS, CANTO_FS, { tRuido }, { side: X.DoubleSide });
    const faces = new X.Mesh(fg, faceMats), edges = new X.Mesh(eg, edgeMat); faces.frustumCulled = edges.frustumCulled = spine.frustumCulled = false; book.add(faces, edges);
    // Forma final de una hoja a 'h' de altura sobre la tapa (h = 0 abajo, TH/2 arriba)
    // la tapa sólo apoya por fuera y sube hacia el lomo; el bloque de hojas se arquea sobre él
    const SUBE = .085, base = x => SUBE * (1 - Math.max(0, x) / WC) + .075 * Math.exp(-Math.pow(x / .27, 2)) - .012 * Math.sin(Math.min(1, Math.max(0, x) / WC) * Math.PI);
    const HM = TH / 2, perfil = (h, x) => {
      const q = h / HM, x0 = .003 + (1 - q) * .10, r = .035 + .165 * q, d = clamp((x - x0) / r, 0, 1);
      return base(x) + h * (Math.pow(1 - Math.pow(1 - d, 2.3), 1 / 2.3) + .30 * Math.exp(-Math.pow((x - .46) / .42, 2)) * d - .10 * Math.pow(Math.max(0, x) / W, 2));
    };
    const curva = (h, len) => { // puntos a distancias iguales sobre la hoja: el texto no se estira y el corte queda en bisel
      const X0 = .003 + (1 - h / HM) * .10, tx = new Float32Array(SEG + 1), ty = new Float32Array(SEG + 1), paso = .0006; let x = X0, y = perfil(h, x), acc = 0, i = 1; tx[0] = x; ty[0] = y;
      while (i <= SEG) { const nx = x + paso, ny = perfil(h, nx); const ds = Math.hypot(nx - x, ny - y); while (i <= SEG && acc + ds >= PASO(i) * len) { const f = (PASO(i) * len - acc) / ds; tx[i] = x + paso * f; ty[i] = y + (ny - y) * f; i++; } acc += ds; x = nx; y = ny; }
      return [tx, ty];
    };
    const PASO = i => UU[i];
    const sobre = x => CT + perfil(HM, x) + .010;   // superficie de la pagina abierta
    /* Todo lo que no se mueve va en una sola malla, con su luz por vértice */
    const cosas = [], M4 = new X.Matrix4(), QQ = new X.Quaternion();
    function cosa(tag, g, brillo, rug, m) { if (m) g.applyMatrix4(m); cosas.push({ tag, g, brillo, rug }); }
    // cinta marcadora
    { const pts = [[.07, sobre(.07), -1.385], [.09, sobre(.09), -.9], [.13, sobre(.13), -.3], [.19, sobre(.19), .3], [.27, sobre(.27), .9], [.33, sobre(.33), 1.30], [.345, sobre(.34) - .004, 1.405], [.35, sobre(.34) - .10, 1.46], [.34, .06, 1.52], [.31, .012, 1.72], [.38, .012, 1.98]].map(p => new X.Vector3(...p)), cu = new X.CatmullRomCurve3(pts), N = 70, p = [], ix = [];
      for (let i = 0; i <= N; i++) { const q = cu.getPoint(i / N), tw = .042, yy = x => q.z < 1.38 ? Math.max(sobre(Math.max(.012, x)), 0) : q.y; p.push(q.x - tw, yy(q.x - tw), q.z, q.x + tw, yy(q.x + tw), q.z); if (i < N) { const v = i * 2; ix.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); } }
      const g = new X.BufferGeometry(); g.setAttribute('position', new X.BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix); g.computeVertexNormals(); cosa('cinta', g, .5, .42); }

    const th = new Float32Array(HOJAS), thc = t => Math.PI * ease((t - T.abrir) / 2.5);
    const GR = rng(501), gn = []; for (let i = 0; i < 80; i++) gn.push(GR());
    const grupo = k => { const x = k / 5.5, i = Math.floor(x), f = x - i, q = f * f * f * (f * (f * 6 - 15) + 10); return (gn[i] + i + (gn[i + 1] + 1 - gn[i]) * q) * 5.5; };
    function leafAngle(k0, t) { const k = Math.min(100, grupo(k0 * 2)) / 4, last = Math.max(0, k - 18); return Math.PI * ease((t - (T.abrir + .28 + k * .022 + last * .13)) / (2.5 - last * .10)); }
    const cxA = new Float32Array(SEG + 1), cyA = new Float32Array(SEG + 1), ph = new Float32Array(SEG + 1);
    const dip = [], bmp = []; for (let i = 0; i <= SEG; i++) { const u = UU[i]; dip.push(Math.exp(-Math.pow(u / .075, 2))); bmp.push(Math.pow(u, .7) * Math.exp(-u * 4.2) * 3.6 * (1 - u)); }
    const forma = []; for (let k = 0; k < HOJAS; k++) { const L = k < IZQ, half = L ? TH / 2 / IZQ : TH / 2 / (HOJAS - IZQ), nu = L ? TH / 2 - k * half : -(k - IZQ) * half, nl = nu - half; forma.push([nu, nl].map(n => curva(L ? HM - n : HM + n, W - jit[k]))); }
    let lastBook = -1; const PESO = [0, 0];
    function poseBook(t) {
      const tt = clamp(t, 0, T.abrir + 5); if (tt === lastBook) return; lastBook = tt;
      const c = thc(t); hinge.rotation.z = c;
      let prev = c, avg = 0; const s = TH / HOJAS;
      for (let k = 0; k < HOJAS; k++) {
        const L = k < IZQ; let a = 0, w = 0; if (L) { a = Math.min(prev, leafAngle(k, t)); w = (leafAngle(k, t + .03) - leafAngle(k, t - .03)) / .06; prev = a; avg += a / IZQ; } th[k] = a;
        const o = L ? a / Math.PI : ease(avg / Math.PI), len = W - jit[k], curl = w * (.20 + .10 * (k / IZQ) + .05 * Math.sin(k * 3.4) * Math.sin(k * .74));
        let x = 0, y = 0;
        for (let i = 0; i <= SEG; i++) { const u = UU[i], du = i < SEG ? UU[i + 1] - u : 0; ph[i] = clamp(a - curl * u * u, 0, Math.PI); cxA[i] = x; cyA[i] = y; const m = clamp(a - curl * (u + .5 * du) * (u + .5 * du), 0, Math.PI); x += Math.cos(m) * len * du; y += Math.sin(m) * len * du; }
        // reparto del grosor: la mitad que se abre queda exactamente en TH/2
        const half = L ? TH / 2 / IZQ : TH / 2 / (HOJAS - IZQ), nu = L ? TH / 2 - k * half : -(k - IZQ) * half, nl = nu - half, ab = L ? ss(.60, 1, a / Math.PI) : ss(.25, 1, avg / Math.PI);
        const b = k * 4 * (SEG + 1), e = k * (4 * (SEG + 1) + 4);
        for (let i = 0; i <= SEG; i++) {
          const cs = Math.cos(ph[i]), sn = Math.sin(ph[i]);
          for (let q = 0; q < 2; q++) {
            const nn = q ? nl : nu, h = L ? TH / 2 - nn : TH / 2 + nn, sh = h * o * (1 - ab) * (dip[i] * .92 - bmp[i] * .20), d = L ? nn + sh : nn - sh;
            const fx = forma[k][q][0][i], fy = CT + forma[k][q][1][i], px = (cxA[i] - sn * d) * (1 - ab) + (L ? -fx : fx) * ab, py = Math.max(CT * .5, PY + cyA[i] + cs * d) * (1 - ab) + fy * ab;
            for (let z = 0; z < 2; z++) {
              const v = (b + q * 2 * (SEG + 1) + i * 2 + z) * 3, zz = z ? H / 2 : -H / 2; fp[v] = px; fp[v + 1] = py; fp[v + 2] = zz;
              const w2 = (e + z * 2 * (SEG + 1) + i * 2 + q) * 3; ep[w2] = px; ep[w2 + 1] = py; ep[w2 + 2] = zz;
              if (i === SEG) { const f = (e + 4 * (SEG + 1) + q * 2 + z) * 3; ep[f] = px; ep[f + 1] = py; ep[f + 2] = zz; en[f] = cs; en[f + 1] = sn; en[f + 2] = 0; }
            }
          }
        }
        for (let q = 0; q < 2; q++) for (let i = 0; i <= SEG; i++) {
          const i0 = Math.max(0, i - 1), i1 = Math.min(SEG, i + 1), a0 = (b + q * 2 * (SEG + 1) + i0 * 2) * 3, a1 = (b + q * 2 * (SEG + 1) + i1 * 2) * 3;
          let dx = fp[a1] - fp[a0], dy = fp[a1 + 1] - fp[a0 + 1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; const sg = q ? -1 : 1;
          for (let z = 0; z < 2; z++) { const v = (b + q * 2 * (SEG + 1) + i * 2 + z) * 3; fn[v] = -dy * sg; fn[v + 1] = dx * sg; fn[v + 2] = 0; }
        }
      }
      fg.attributes.position.needsUpdate = fg.attributes.normal.needsUpdate = eg.attributes.position.needsUpdate = eg.attributes.normal.needsUpdate = true;
      { const g = Math.atan(.085 / WC), pone = (G, s, w) => { const a = -s * g * w, c1 = Math.cos(a), s1 = Math.sin(a), px = WC * s; G.rotation.z = a; G.position.set(px - c1 * px, -s1 * px, 0); }; pone(tapaT, -1, ss(.60, 1, c / Math.PI)); pone(tapaB, 1, ss(.25, 1, avg / Math.PI)); }   // cada tapa apoya por su borde de afuera
      PESO[0] = ss(.60, 1, c / Math.PI); PESO[1] = ss(.25, 1, avg / Math.PI);
      const hh = TH / 2 + CT, ax = -Math.sin(c) * hh, ay = PY + Math.cos(c) * hh, bl = .17 * Math.cos(c / 2), dx = -Math.cos(c / 2) * bl, dy = -Math.sin(c / 2) * bl, sp = spine.geometry.attributes.position;
      for (let i = 0; i <= SPN; i++) { const u = i / SPN, q = Math.pow(Math.sin(u * Math.PI), .55) * .8, x = ax * u + dx * q + .012, y = Math.max(.006, ay * u + dy * q); const wa = Math.min(PESO[0], 1), X2 = (x) * (1 - wa) + (.20 - .40 * u) * wa, Y2 = y * (1 - wa) + (.008 + .058 * Math.pow(Math.abs(2 * u - 1), 5)) * wa; sp.setXYZ(i, X2, Y2, -HC / 2 + .006); sp.setXYZ(i + SPN + 1, X2, Y2, HC / 2 - .006); }
      sp.needsUpdate = true; spine.geometry.computeVertexNormals();
    }

    /* --- velas y rosario --- */
    const flames = [];
    const ridge = (a, w) => { a = Math.atan2(Math.sin(a), Math.cos(a)) / w; return Math.abs(a) < 1 ? Math.pow(Math.cos(a * Math.PI / 2), 1.3) : 0; };
    function blob(x, z, q, seed, hh) { // charquito de cera endurecida
      const rr = rng(seed), N = 18, M = 4, ph1 = rr() * 6, ph2 = rr() * 6, p = [], cl = [], ix = [];
      for (let j = 0; j <= M; j++) for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, u = j / M, R0 = q * (1 + .15 * Math.sin(a * 2 + ph1) + .07 * Math.sin(a * 3 + ph2)) * u; p.push(x + Math.cos(a) * R0, .004 + hh * Math.pow(1 - u * u, .55), z + Math.sin(a) * R0); cl.push(.52, .34, .16); if (j < M) { const n1 = (i + 1) % N, b = j * N; ix.push(b + i, b + n1, b + N + i, b + n1, b + N + n1, b + N + i); } }
      const g = new X.BufferGeometry(); g.setAttribute('position', new X.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('color', new X.BufferAttribute(new Float32Array(cl), 3)); g.setIndex(ix); g.computeVertexNormals(); cosa('wax', g, .5, .3);
    }
    function candle(x, z, h, rad, seed) { // cada vela es distinta: torcida, con el borde hundido y cera escurrida
      const rr = rng(seed), N = opts.fina ? 72 : 60, M = 34, ph = [rr() * 6, rr() * 6, rr() * 6, rr() * 6], drips = [], low = rr() * 6.28;
      for (let i = 0, m = 6 + (rr() * 4 | 0); i < m; i++) { const a = i / m * 6.28 + (rr() - .5) * .8, near = .5 + .5 * Math.cos(a - low); drips.push({ a, w: .13 + rr() * .13, end: h * Math.max(.02, .82 - near * .62 - rr() * .35), t: .018 + rr() * .020 + near * .010, wob: rr() * 6 }); }
      const rim = a => h - .035 - .075 * Math.pow(.5 + .5 * Math.cos(a - low), 2) + .016 * Math.sin(a * 3 + ph[0]) + .010 * Math.sin(a * 7 + ph[1]);
      const R = (a, y) => {
        let v = rad * (1 + .035 * Math.sin(a * 2 + ph[0] + y * 2.2) + .022 * Math.sin(a * 5 + ph[1] - y * 4) + .012 * Math.sin(y * 19 + ph[2] + Math.sin(a * 2) * 1.5)) * (1.03 - .05 * y / h);
        let d = 0; for (const q of drips) { const aa = a - q.a - Math.sin(y * 6 + q.wob) * .045, up = 1 / (1 + Math.exp(-(y - q.end) / .012)), bead = Math.exp(-Math.pow((y - q.end - .022) / .034, 2)); d = Math.max(d, q.t * ridge(aa, q.w * (1 + .35 * bead)) * (up * .8 * (1 - .5 * sat((y - h + .16) / .12)) + bead * .95)); }
        return v + d + rad * .55 * Math.exp(-y / .035) * (.55 + .45 * Math.sin(a * 3 + ph[3]) * Math.sin(a * 2 + ph[1]));
      };
      const p = [], cl = [], ix = [], put = (a, q, y, k) => { p.push(Math.cos(a) * q, y, Math.sin(a) * q); const t = Math.pow(sat((y - h * .55) / (h * .45)), 2) * .22; cl.push((.80 + t) * k, (.575 + t * .8) * k, (.30 + t * .45) * k); };
      const rows = M + 7;
      for (let j = 0; j < rows; j++) for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, t = rim(a);
        if (j <= M) { const y = Math.pow(j / M, .92) * t; put(a, R(a, y), y, .90 + .10 * Math.sin(y * 9 + ph[2] + a)); }
        else { const u = (j - M) / 6, e = R(a, t); put(a, Math.max(.0005, e * (1 - u) * (u < .2 ? 1 : .97)), u >= .5 ? h - .125 : t + (h - .125 - t) * Math.pow(u * 2, 1.5) + (u < .2 ? .006 : 0), 1.12); }
        if (j < rows - 1) { const b = j * N, q = (i + 1) % N; ix.push(b + i, b + N + i, b + q, b + q, b + N + i, b + N + q); } }
      const g = new X.BufferGeometry(); g.setAttribute('position', new X.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('color', new X.BufferAttribute(new Float32Array(cl), 3)); g.setIndex(ix); g.computeVertexNormals();
      const G = new X.Group(); G.position.set(x, .045, z); G.rotation.set((rr() - .5) * .07, 0, (rr() - .5) * .07); G.updateMatrix(); sc.add(G); cosa('wax', g, .5, .30, G.matrix);
      const wk = new X.Object3D(); wk.position.y = h - .055; const wa = (rr() - .5) * .45; wk.rotation.z = wa; wk.updateMatrix(); cosa('mecha', new X.CylinderGeometry(.009, .015, .15, 6), 0, .9, wk.matrix.clone().premultiply(G.matrix));
      const f = new X.Mesh(new X.PlaneGeometry(.62, .72), new X.ShaderMaterial({ vertexShader: FLAME_VS, fragmentShader: FLAME_FS, uniforms: { uT: { value: 0 }, uS: { value: x * 7 + z }, uSoplo: { value: new X.Vector2() } }, transparent: true, depthWrite: false, blending: X.AdditiveBlending })); f.position.set(-Math.sin(wa) * .07, h - .055 + Math.cos(wa) * .07, 0); flames.push(f); f.renderOrder = 1; G.add(f);
      const pg = new X.LatheGeometry([[0, .012], [rad * 1.5, .012], [rad * 1.75, .03], [rad * 1.95, .062], [rad * 2.02, .058], [rad * 1.9, .02], [rad * 1.6, 0], [0, 0]].map(q => new X.Vector2(...q)), 32); pg.computeVertexNormals(); cosa('brass', pg, .62, .45, M4.makeScale(1, 1, .97 + rr() * .05).setPosition(x, .012, z));
      // gotas caídas en la mesa
      for (let i = 0, k = 1 + (rr() * 3 | 0); i < k; i++) { const a = low + (rr() - .5) * 2, q = rad * 2.15 + rr() * .28; blob(x + Math.cos(a) * q, z + Math.sin(a) * q, .02 + rr() * .035, seed * 10 + i, .016); }
    }
    VELAS.forEach(v => candle(...v));
    blob(-2.5, -1.15, .075, 77, .02); blob(2.62, -1.75, .06, 78, .018);
    { // rosario: cuentas oscuras, padrenuestros claros, cuentitas doradas y crucifijo
      const rr = rng(33), gau = () => Math.sqrt(-2 * Math.log(rr() + 1e-9)) * Math.cos(6.2832 * rr()), E = new X.Euler(), PO = new X.Vector3(), ES = new X.Vector3();
      const pon = (tag, g, x, y, z, rx, ry, rz, sx, sy, sz, b, r) => cosa(tag, g, b, r, M4.compose(PO.set(x, y, z), QQ.setFromEuler(E.set(rx, ry, rz)), ES.set(sx, sy, sz)));
      const esf = (a, b) => new X.SphereGeometry(1, a, b);
      const linea = (P, cerr) => { const m = P.length, n = 2400 / m | 0, o = [], g = j => cerr ? P[(j + m) % m] : P[clamp(j, 0, m - 1)]; for (let i = 0; i < (cerr ? m : m - 1); i++) { const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); for (let k = 0; k < n; k++) { const t = k / n; o.push([0, 1].map(e => .5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t * t * t))); } } o.push(cerr ? P[0] : P[m - 1]); const s = [0]; for (let i = 1; i < o.length; i++) s.push(s[i - 1] + Math.hypot(o[i][0] - o[i - 1][0], o[i][1] - o[i - 1][1])); return { o, s, l: s[s.length - 1] }; };
      const en = (C, u) => { u = clamp(u, 0, C.l); let a = 0, b = C.s.length - 1; while (b - a > 1) { const m = (a + b) >> 1; C.s[m] <= u ? a = m : b = m; } const f = (u - C.s[a]) / (C.s[b] - C.s[a] || 1); return [C.o[a][0] + (C.o[b][0] - C.o[a][0]) * f, C.o[a][1] + (C.o[b][1] - C.o[a][1]) * f]; };
      const cordon = (C, n) => { const p = []; for (let i = 0; i <= n; i++) { const q = en(C, C.l * i / n); p.push(new X.Vector3(q[0], .036, q[1])); } cosa('hilo', new X.TubeGeometry(new X.CatmullRomCurve3(p), n, .0085, 4), 0, .9); };
      const cuenta = (C, u, r, gr) => { const [x, z] = en(C, u); r *= 1 + gau() * .035; pon(gr ? 'padre' : 'ave', gr ? esf(18, 12) : esf(14, 9), x + gau() * .004, r * .97, z + gau() * .004, rr() * 6, rr() * 6, rr() * 6, r, r, r * (.92 + .08 * rr()), .32, .42); };
      const nudo = (C, u) => { const [x, z] = en(C, u); pon('oro', esf(8, 6), x, .040, z, 0, 0, 0, .0185, .0165, .0185, 1, .2); };
      const M = [2.84, 1.26], L = linea([M, [2.52, .98], [2.42, .46], [2.62, -.04], [2.50, -.52], [2.74, -.98], [3.28, -1.02], [3.74, -.70], [4.02, -.24], [4.48, .10], [4.56, .62], [4.12, 1.00], [3.42, 1.06]], true); cordon(L, 90);
      const tot = 50 * .106 + 4 * .150 + .26, f = L.l / tot, ra = .0455 * Math.min(1.05, f); let u = .13 * f;
      for (let d = 0; d < 5; d++) { for (let i = 0; i < 10; i++) { cuenta(L, u + .053 * f, ra, false); nudo(L, u + .106 * f); u += .106 * f; } if (d < 4) { cuenta(L, u + .075 * f, ra * 1.38, true); nudo(L, u + .15 * f); u += .15 * f; } }
      const C2 = linea([M, [2.90, 1.48], [2.80, 1.72], [2.58, 1.86], [2.36, 1.90]], false); cordon(C2, 24); cuenta(L, .001, ra * 1.42, true); nudo(L, ra * 1.42 + .016); nudo(L, L.l - ra * 1.42 - .016); let v = ra * 1.42 + .03; nudo(C2, v);
      for (const [r, g] of [[ra, 0], [ra, 0], [ra, 0], [ra * 1.38, 1]]) { v += r + .013; cuenta(C2, v, r, g); v += r + .013; nudo(C2, v); }
      { const q = en(C2, v + .03); pon('oro', esf(12, 8), q[0], .040, q[1], 0, 0, 0, .030, .026, .030, 1, .2); }
      const [ex, ez] = en(C2, v + .055), dr = 196 * Math.PI / 180; let ux = Math.cos(dr), uz = Math.sin(14 * Math.PI / 180); const nn = Math.hypot(ux, uz); ux /= nn; uz /= nn; const P = (a, b) => [ex + ux * a - uz * b, ez + uz * a + ux * b], giro = Math.atan2(-uz, ux);
      const caja = (tag, a, b, la, lh, lb, y, br, ru) => { const [x, z] = P(a, b), s = new X.Shape(), bv = Math.min(.006, lh * .45), l = la - bv, w = lb - bv; s.moveTo(-l, -w); s.lineTo(l, -w); s.lineTo(l, w); s.lineTo(-l, w); s.lineTo(-l, -w); const g = new X.ExtrudeGeometry(s, { depth: 2 * lh - 2 * bv, bevelEnabled: true, bevelSize: bv, bevelThickness: bv, bevelSegments: 1, steps: 1 }); g.translate(0, 0, -lh + bv); g.rotateX(-Math.PI / 2); pon(tag, g, x, y, z, 0, giro, 0, 1, 1, 1, br, ru); };
      { const q = P(.028, 0); pon('oro', new X.TorusGeometry(.026, .0055, 6, 16), q[0], .034, q[1], Math.PI / 2 - .5, 0, giro, 1, 1, 1, 1, .2); }
      caja('cruz', .335, 0, .275, .019, .040, .030, .3, .42); caja('cruz', .245, 0, .040, .0185, .185, .030, .3, .42); caja('plata', .138, 0, .014, .003, .028, .050, .8, .3);
      const fig = (a, b, la, lb, lh, g = 0) => { const q = P(a, b); pon('plata', esf(12, 8), q[0], .058, q[1], 0, giro + g, 0, la, lh, lb, .8, .3); };
      [[.205, 0, .021, .019, .019], [.275, 0, .050, .027, .017], [.325, 0, .030, .024, .016], [.375, .006, .052, .0135, .013], [.375, -.006, .052, .0135, .013], [.455, 0, .050, .011, .011], [.505, 0, .020, .011, .010]].forEach(q => fig(...q)); for (const s of [-1, 1]) fig(.222, .075 * s, .0095, .062, .0095, -s * .22);
    }
    // una sola malla
    let quietas = null, uPeso = { value: new X.Vector3(1, 0, 0) };
    { let nV = 0, nI = 0; for (const c of cosas) { nV += c.g.attributes.position.count; nI += c.g.index ? c.g.index.count : c.g.attributes.position.count; }
      const P = new Float32Array(nV * 3), N = new Float32Array(nV * 3), G = new Float32Array(nV * 2), I = new Uint16Array(nI); let v = 0, k = 0;
      for (const c of cosas) { const p = c.g.attributes.position, m = p.count; P.set(p.array, v * 3); N.set(c.g.attributes.normal.array, v * 3); for (let i = 0; i < m; i++) { G[(v + i) * 2] = c.brillo; G[(v + i) * 2 + 1] = c.rug; } const ix = c.g.index; for (let i = 0; i < (ix ? ix.count : m); i++) I[k + i] = (ix ? ix.array[i] : i) + v; c.v = [v, m]; c.i = [k, ix ? ix.count : m]; v += m; k += c.i[1]; c.g.dispose(); }
      if (nV > 65535) throw new Error('demasiados puntos');
      const g = new X.BufferGeometry(); g.setAttribute('position', new X.BufferAttribute(P, 3)); g.setAttribute('normal', new X.BufferAttribute(N, 3)); g.setAttribute('aG', new X.BufferAttribute(G, 2)); g.setIndex(new X.BufferAttribute(I, 1));
      const b = Z ? Uint8Array.from(atob(Z.cosas), c => c.charCodeAt(0)) : new Uint8Array(nV * 9); if (b.length !== nV * 9) throw new Error('la luz guardada no corresponde a esta escena'); ['aA', 'aB', 'aC'].forEach((a, i) => g.setAttribute(a, new X.BufferAttribute(b.subarray(i * nV * 3, (i + 1) * nV * 3), 3, true)));
      quietas = new X.Mesh(g, mat(COSA_VS, COSA_FS, { uPeso }, { side: X.DoubleSide })); quietas.frustumCulled = false; sc.add(quietas); }

    /* --- luz, santo y partículas --- */
    const add = { transparent: true, depthWrite: false, blending: X.AdditiveBlending };
    const u = { uT: { value: 0 }, uPx: { value: 1000 }, uReveal: { value: 0 }, uEnd: { value: 0 }, uGone: { value: 0 }, uI: { value: 0 }, uHalo: { value: 0 }, uSpread: { value: .5 }, uGlow: { value: 0 }, uAura: { value: 0 }, uSp: { value: 0 }, uDedo: { value: [0, 1, 2, 3, 4].map(() => new X.Vector4(0, 0, 0, 0)) } };
    const holy = new X.Group(); sc.add(holy);                 // siempre mira a la cámara (giro horizontal)
    const headPx = [295, 185], hx = (headPx[0] / 645 - .5) * SW + .11, hy = (1 - headPx[1] / 960) * SH + SY;
    const rays = new X.Mesh(new X.PlaneGeometry(14, 8.4), new X.ShaderMaterial({ ...add, vertexShader: `varying vec3 vP; void main(){vP=position+vec3(0.,4.,0.); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: RAYS_FS, uniforms: { uT: u.uT, uI: u.uI, uHalo: u.uHalo, uSpread: u.uSpread, uHead: { value: new X.Vector2(hx, hy - .2) } } }));
    rays.position.set(0, 4.2, -.35); rays.renderOrder = 2; holy.add(rays);
    const stx = new X.Texture(saintImg); stx.colorSpace = X.NoColorSpace; stx.anisotropy = aniso; stx.needsUpdate = true;
    const atx = new X.Texture(auraImg); atx.needsUpdate = true;
    const auraM = new X.Mesh(new X.PlaneGeometry(SW * 1.5, SH * 1.5), new X.ShaderMaterial({ ...add, vertexShader: QUAD_VS, fragmentShader: AURA_FS, uniforms: { uMap: { value: atx }, uI: u.uAura, uT: u.uT } })); auraM.position.set(.11, SY + SH / 2, -.2); auraM.renderOrder = 3; holy.add(auraM);
    const saint = new X.Mesh(new X.PlaneGeometry(SW, SH), new X.ShaderMaterial({ vertexShader: QUAD_VS, fragmentShader: SAINT_FS, uniforms: { uMap: { value: stx }, uT: u.uT, uReveal: u.uReveal, uGlow: u.uGlow, uEnd: u.uEnd, uGone: u.uGone, uDedo: u.uDedo }, transparent: true, depthWrite: false, blending: X.CustomBlending, blendEquation: X.AddEquation, blendSrc: X.OneFactor, blendDst: X.OneMinusSrcAlphaFactor })); saint.position.set(.11, SY + SH / 2, 0); saint.renderOrder = 4; holy.add(saint);

    const luces = [], uAmb = { value: 0 }, uDen = { value: 60000 / (opts.particulas || 220000) }; let granos = null;
    { // cada partícula conoce su lugar y su color dentro de la imagen
      const w = 323, h = 480, c = canvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(saintImg, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data, cdf = new Float32Array(w * h); let sum = 0;
      for (let i = 0; i < w * h; i++) { const a = d[i * 4 + 3] / 255, l = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255; sum += a * a * (.07 + Math.min(l, .50) + .10 * (l > .5)); cdf[i] = sum; }
      const N = opts.particulas || 220000, r = rng(1231), tg = new Float32Array(N * 3), cl = new Float32Array(N * 3), rn = new Float32Array(N * 4), st = new Float32Array(N), lin = v => Math.pow(v / 255, 2.2);
      for (let i = 0; i < N; i++) {
        const q = r() * sum; let lo = 0, hi = w * h - 1; while (lo < hi) { const m = (lo + hi) >> 1; cdf[m] < q ? lo = m + 1 : hi = m; }
        const px = lo % w, py = (lo / w) | 0, yy = 1 - (py + r()) / h; tg.set([((px + r()) / w - .5) * SW + .11, yy * SH + SY, .02 + r() * .05], i * 3); cl.set([lin(d[lo * 4]), lin(d[lo * 4 + 1]), lin(d[lo * 4 + 2])], i * 3); rn.set([r(), r(), r(), r()], i * 4); st[i] = T.particulas + yy * .9 + r() * r() * .5;
      }
      const gg = new X.BufferGeometry(); gg.setAttribute('position', new X.BufferAttribute(tg, 3)); gg.setAttribute('aTarget', new X.BufferAttribute(tg, 3)); gg.setAttribute('aColor', new X.BufferAttribute(cl, 3)); gg.setAttribute('aRand', new X.BufferAttribute(rn, 4)); gg.setAttribute('aStart', new X.BufferAttribute(st, 1));
      const pt = new X.Points(gg, new X.ShaderMaterial({ ...add, vertexShader: PART_VS, fragmentShader: PART_FS, uniforms: { uT: u.uT, uPx: u.uPx, uReveal: u.uReveal, uEnd: u.uEnd, uGone: u.uGone, uDedo: u.uDedo, uDen } })); pt.frustumCulled = false; pt.renderOrder = 5; holy.add(pt); granos = gg;
      const S = mobile ? 3500 : 9000, sr = new Float32Array(S * 4); for (let i = 0; i < S * 4; i++) sr[i] = r(); const sg = new X.BufferGeometry(); sg.setAttribute('position', new X.BufferAttribute(new Float32Array(S * 3), 3)); sg.setAttribute('aRand', new X.BufferAttribute(sr, 4));
      const sp = new X.Points(sg, new X.ShaderMaterial({ ...add, vertexShader: SPARK_VS, fragmentShader: SPARK_FS, uniforms: { uT: uAmb, uPx: u.uPx, uI: u.uSp, uDust: { value: .22 } } })); sp.frustumCulled = false; sp.renderOrder = 6; sc.add(sp); luces.push(sp);
    }

    /* --- posproceso --- */
    const rt = new X.WebGLRenderTarget(4, 4, { type: X.HalfFloatType, samples: mobile ? 2 : 4 }), comp = new X.EffectComposer(rd, rt), bloom = new X.UnrealBloomPass(new X.Vector2(4, 4), .5, .65, .82), fin = new X.ShaderPass(FINAL);
    fin.uniforms.uC.value = new X.Vector2(.5, .5); comp.addPass(new X.RenderPass(sc, cam)); comp.addPass(bloom); comp.addPass(fin);

    /* --- cámara: t, objetivo xyz, distancia, giro°, altura° --- */
    const K = [[.35, .86, .16, .12, 6.9, 9, 41], [2.2, .55, .40, .05, 6.1, 5, 37], [3.9, .08, .62, 0, 5.4, 2, 31], [5.3, 0, 1.45, 0, 6.0, 0, 17], [6.6, 0, 1.92, 0, 6.0, 0, 9.5], [7.5, 0, 2.0, 0, 5.4, 0, 7.5], [8.5, 0, 2.05, 0, 5.1, 0, 7]];
    function key7(t) {
      let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], h = b[0] - a[0], s = clamp((t - a[0]) / h, 0, 1), p = K[i - 1], q = K[i + 2], out = [];
      for (let j = 1; j < 7; j++) { const m0 = p ? (b[j] - p[j]) / (b[0] - p[0]) : 0, m1 = q ? (q[j] - a[j]) / (q[0] - a[0]) : (b[j] - a[j]) / h, s2 = s * s, s3 = s2 * s; out.push((2 * s3 - 3 * s2 + 1) * a[j] + (s3 - 2 * s2 + s) * h * m0 + (-2 * s3 + 3 * s2) * b[j] + (s3 - s2) * h * m1); } return out;
    }
    const pv = new X.Vector3(); let PR = 1, asp = 1;
    function resize(pr) {
      if (pr) PR = pr; const w = Math.max(1, cv.clientWidth), h = Math.max(1, cv.clientHeight); asp = w / h; rd.setPixelRatio(PR); rd.setSize(w, h, false); comp.setPixelRatio(PR); comp.setSize(w, h); if (mobile) bloom.setSize(w * PR * .5, h * PR * .5);   // el resplandor es borroso: a media resolución se ve igual
      bloom.resolution.set(w, h); cam.aspect = asp; const tv = Math.max(Math.tan(17.5 * Math.PI / 180), .235 / asp); cam.fov = 2 * Math.atan(tv) * 180 / Math.PI; cam.updateProjectionMatrix(); u.uPx.value = h * PR / (2 * tv); FINAL.asp = asp;
    }
    function render(t, extra = 0, pausa = 0) {
      const ta = t + extra + pausa;   // pausa: tiempo que la figura lleva esperando, sigue viva
      poseBook(t);
      // Mientras espera el toque, la cámara respira: se acerca y vuelve cada V.ciclo segundos
      const aire = .5 - .5 * Math.cos(pausa / V.ciclo * Math.PI * 2);
      const [x, y, z, d0, az0, el] = key7(t), d = d0 * (1 - .035 * aire), az = az0 + 1.8 * aire, ra = az * Math.PI / 180, re = el * Math.PI / 180; cam.position.set(x + d * Math.sin(ra) * Math.cos(re), y + d * Math.sin(re), z + d * Math.cos(ra) * Math.cos(re)); cam.lookAt(x, y, z);
      holy.rotation.y = Math.atan2(cam.position.x, cam.position.z) * ss(T.particulas - 1, T.particulas + 2, t);
      const leak = ss(T.luz, T.luz + 2.2, t), erupt = ss(T.particulas - .4, T.particulas + 1.2, t), form = ss(T.imagen - 1.1, T.imagen + .5, t), end = ss(T.resplandor, T.fin, t), fk = Math.sin(ta * 9.1) * .06 + Math.sin(ta * 15.7 + 1) * .04 + Math.sin(ta * 4.3) * .05;
      u.uT.value = t + pausa; u.uReveal.value = sat((t - T.imagen) / 1.0); u.uEnd.value = end; u.uGone.value = ss(T.resplandor, T.resplandor + .16, t); u.uGlow.value = form;
      u.uI.value = leak * .42 + erupt * .22 - form * .30 + end * 2.5; u.uSpread.value = .35 + leak * .35 + erupt * .75; u.uHalo.value = form * (.62 + .22 * aire) + end * 3; u.uAura.value = ss(T.particulas + 1.6, T.imagen + .8, t) * (.34 + .12 * aire) + end * 2; u.uSp.value = leak * .35 + erupt * .75 - form * .35;
      luces.forEach(p => { p.renderOrder = u.uReveal.value > .5 ? 3.5 : 6; });   // al final las chispas quedan detrás del santo
      { let k = 0; if (t > TK[0]) { while (k < TK.length - 2 && t > TK[k + 1]) k++; k += sat((t - TK[k]) / (TK[k + 1] - TK[k])); } uL.uK.value = Math.min(k, 51.999); }
      uL.uF.value = 1 + fk * .42 + end * 7; { const a = sat((t - 1.7) / 2.4), b = sat((t - 4.1) / 2.95); uPeso.value.set(1 - a, a - b, b); } back.material.uniforms.uF.value = 1 + end * 5;
flames.forEach(f => { f.material.uniforms.uT.value = ta; }); uAmb.value = ta;
      bloom.strength = (.15 + .05 * leak - .05 * form) * 1. + end * .9;
      const f = fin.uniforms; f.uT.value = ta; f.uFade.value = 1; f.uFlash.value = Math.pow(sat((t - T.resplandor) / (T.indice - T.resplandor)), 1.6); f.uAsp.value = asp; pv.set(.05, 2.5, 0).project(cam); f.uC.value.set(pv.x * .5 + .5, pv.y * .5 + .5);
      comp.render();
    }
    function dispose() { sc.traverse(o => { if (o.geometry) o.geometry.dispose(); [].concat(o.material || []).forEach(m => { for (const k in m.uniforms || {}) { const v = m.uniforms[k].value; if (v && v.isTexture) v.dispose(); } m.dispose(); }); }); comp.dispose(); bloom.dispose(); rt.dispose(); rd.dispose(); rd.forceContextLoss(); }
    // esquinas del santo en pantalla (px): sup-izq, sup-der, inf-izq, inf-der
    function corners() { saint.updateWorldMatrix(true, false); return [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([a, b]) => { pv.set(a * SW / 2, b * SH / 2, 0).applyMatrix4(saint.matrixWorld).project(cam); return [(pv.x * .5 + .5) * cv.clientWidth, (.5 - pv.y * .5) * cv.clientHeight]; }); }
    /* El dedo o el ratón sobre la luz. Se proyecta al plano donde vive la figura; el primer
       punto sigue al dedo y los otros son su estela, que se apaga sola. */
    const D = { x: 0, y: 0, hay: false, pisa: false, ox: 0, oy: 0, vx: 0, vy: 0, f: 0, giro: 1, reloj: 0, i: 0 }, pa = new X.Vector3(), pb = new X.Vector3(), inv = new X.Matrix4();
    function dedo(px, py, pisa) { D.x = px; D.y = py; D.hay = true; D.pisa = pisa; } function sinDedo() { D.hay = D.pisa = false; }
    function mueve(dt, activo) {
      const P = u.uDedo.value, cae = Math.exp(-dt * 2.6); for (let i = 1; i < 5; i++) P[i].w *= cae;
      let nueva = 0;
      if (D.hay && dt > 0) {
        holy.updateMatrixWorld(); inv.copy(holy.matrixWorld).invert(); const nx = D.x / cv.clientWidth * 2 - 1, ny = 1 - D.y / cv.clientHeight * 2;
        pa.set(nx, ny, -1).unproject(cam).applyMatrix4(inv); pb.set(nx, ny, .5).unproject(cam).applyMatrix4(inv).sub(pa); const k = -pa.z / pb.z; pa.addScaledVector(pb, k);
        const e = P[0].w < .02 && !D.f ? 1 : 1 - Math.exp(-dt * 16), x0 = D.ox, y0 = D.oy; D.ox += (pa.x - D.ox) * e; D.oy += (pa.y - D.oy) * e;
        const vx = e === 1 ? 0 : (D.ox - x0) / dt, vy = e === 1 ? 0 : (D.oy - y0) / dt, v = Math.hypot(vx, vy); D.vx += (vx - D.vx) * .2; D.vy += (vy - D.vy) * .2;
        nueva = Math.min(1, v * .55) * .75 + (D.pisa ? .45 : .12); if (Math.abs(vx) > .4) D.giro += (Math.sign(vx) - D.giro) * Math.min(1, dt * 5);
        D.reloj += dt; if (D.reloj > .075 && v > .5) { D.reloj = 0; D.i = D.i % 4 + 1; P[D.i].set(D.ox, D.oy, D.giro, Math.min(.8, v * .3)); }
      } else { D.vx *= cae; D.vy *= cae; }
      if (!activo) nueva = 0;
      D.f += (nueva - D.f) * (1 - Math.exp(-dt * (nueva > D.f ? 12 : 3))); P[0].set(D.ox, D.oy, D.giro, D.f);
      // las llamas ceden al paso de la mano
      for (const f of flames) { f.getWorldPosition(pv).project(cam); const dx = (pv.x * .5 + .5) * cv.clientWidth - D.x, dy = (.5 - pv.y * .5) * cv.clientHeight - D.y, R = cv.clientHeight * .16, c = D.hay ? Math.exp(-(dx * dx + dy * dy) / (R * R)) : 0, S = f.material.uniforms.uSoplo.value, w = 1 - Math.exp(-dt * 9); S.x += (clamp(-D.vx * .16, -.5, .5) * c - S.x) * w; S.y += (-Math.min(.12, Math.hypot(D.vx, D.vy) * .05) * c - S.y) * w; }
    }
    const nivel = f => { const n = granos.attributes.position.count; granos.setDrawRange(0, Math.round(n * f)); uDen.value = 60000 / (n * f); };
    const px1 = new Uint8Array(4), sync = () => { const g = rd.getContext(); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px1); };
    const warm = () => { for (let i = 0; i < 90; i++) poseBook(i * .05); }, wake = () => { lastBook = -1; };
    return { dedo, sinDedo, mueve, nivel, peso: () => PESO, render, resize, dispose, corners, sync, warm, wake, X, sc, cam, rd, comp, bloom, fin, rt, u, uAmb, holy, luces, flames, poseBook, key7, quietas, cosas, table, back, pA, pB, uL, SEG, HOJAS, granos, uDen, m: { topC, bottom, inside, spine, faces, edges, hinge, tapaT, tapaB }, TK };
  }

  /* ------------------------------------------------ vuelo hacia el index
     Un lienzo transparente sobre la página: cada punto es un pixel de la
     imagen; se suelta de la figura de luz y vuelve a armarse sobre <img>. */
  async function flight(cv, mobile) {
    const gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false }); if (!gl) return null;
    const img = await loadImg(window.INTRO_VUELO.imagen), w = mobile ? 215 : 322, h = mobile ? 320 : 480, c = canvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data, r = rng(77), A = [], C = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (d[i + 3] > 10) { A.push((x + .5) / w, (y + .5) / h, r(), r()); C.push(d[i], d[i + 1], d[i + 2], d[i + 3]); } }
    const n = A.length / 4, sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, P = gl.createProgram();
    gl.attachShader(P, sh(gl.VERTEX_SHADER, `
      attribute vec4 a; attribute vec4 c; uniform vec2 uS,uK[4]; uniform vec4 uR; uniform float uT,uPR,uW,uIn,uOut,uLuz,uA; varying vec4 vC; varying float vK;
      const float PI=3.14159265;
      void main(){
        vec2 p0=mix(mix(uK[0],uK[1],a.x),mix(uK[2],uK[3],a.x),a.y), p1=uR.xy+a.xy*uR.zw;
        float del=(1.-a.y)*.10+a.z*a.z*.18, k=clamp((uT-del)/.72,0.,1.); float e=mix(k*k*(3.-2.*k),1.-(1.-k)*(1.-k),.55);
        vec2 dir=p1-p0; float L=length(dir)+1.; vec2 nn=vec2(-dir.y,dir.x)/L; float m=sin(PI*k);
        // tres corrientes que ondulan y se trenzan durante el viaje
        float st=floor(a.w*3.)-1.; float amp=min(L*.22,170.)+30.;
        vec2 p=mix(p0,p1,e)+nn*m*amp*(st*.75*sin(e*PI*2.+st*2.)+(a.z-.5)*.7-.35)+vec2(sin(a.w*50.+uT*9.),cos(a.z*50.+uT*8.))*m*16.;
        float br=.5+.5*sin(a.w*80.+uT*22.); p+=(1.-step(.001,k))*vec2(sin(a.w*90.+uA*2.6),cos(a.z*90.+uA*2.2))*1.1;
        float px0=length(uK[1]-uK[0])/uW, px1=uR.z/uW, set=smoothstep(.9,1.,k);
        float sz=mix(mix(px0,max(1.4,px1*.95)*(1.+a.z*1.3),smoothstep(0.,.15,k)),px1,set);
        vec3 col=c.rgb; float l=dot(col,vec3(.3,.59,.11));
        vec3 oro=mix(vec3(.50,.25,.06),vec3(.97,.76,.40),smoothstep(.05,.8,l));
        vec3 vue=mix(vec3(.80,.50,.14),vec3(1.,.80,.42),br);
        vec3 q=mix(oro,vue,smoothstep(0.,.2,k)); q=mix(q,col,smoothstep(.62,1.,k));
        q=mix(q,mix(vec3(1.,.66,.30),vec3(1.,.90,.66),l)*(.35+.75*l+.35*m),uLuz);
        float al=mix(c.a,max(c.a,.55)*(.55+.45*br),m); al*=mix(1.,.55+.45*sin(a.w*60.+uA*3.5),(1.-step(.001,k))*uLuz); float ini=uIn;
        vC=vec4(q,al*ini*uOut); vK=set;
        gl_Position=vec4(p/uS*vec2(2.,-2.)+vec2(-1.,1.),0.,1.); gl_PointSize=max(1.,(sz+set*.35)*uPR);
      }`)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, `precision mediump float; uniform mediump float uLuzF; varying vec4 vC; varying float vK; void main(){ float d=length(gl_PointCoord-.5)*2.; float f=mix(smoothstep(1.05,.45,d),1.,vK); float a=vC.a*f; gl_FragColor=vec4(vC.rgb*a,a*(1.-uLuzF*.75)); }`));
    gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) return null; gl.useProgram(P);
    const buf = (name, arr, type, norm) => { const b = gl.createBuffer(), l = gl.getAttribLocation(P, name); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, type, norm, 0, 0); };
    buf('a', new Float32Array(A), gl.FLOAT, false); buf('c', new Uint8Array(C), gl.UNSIGNED_BYTE, true); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const U = {}; ['uS', 'uK', 'uR', 'uT', 'uPR', 'uW', 'uIn', 'uOut', 'uLuz', 'uLuzF', 'uA'].forEach(k => { U[k] = gl.getUniformLocation(P, k); }); gl.uniform1f(U.uW, w);
    return {
      // k: esquinas de salida, R: rectángulo de llegada, t: avance 0..1
      draw(k, R, t, vin, vout, luz = 0, vivo = 0) {
        gl.uniform1f(U.uA, vivo);
        gl.uniform1f(U.uLuz, luz); gl.uniform1f(U.uLuzF, luz);
        const cw = cv.clientWidth, ch = cv.clientHeight, pr = Math.min(window.devicePixelRatio || 1, 2), W2 = Math.round(cw * pr), H2 = Math.round(ch * pr); if (cv.width !== W2 || cv.height !== H2) { cv.width = W2; cv.height = H2; }
        gl.viewport(0, 0, W2, H2); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform2f(U.uS, cw, ch); gl.uniform2fv(U.uK, new Float32Array(k.flat())); gl.uniform4f(U.uR, R.left, R.top, R.width, R.height); gl.uniform1f(U.uT, t); gl.uniform1f(U.uPR, pr); gl.uniform1f(U.uIn, vin); gl.uniform1f(U.uOut, vout); gl.drawArrays(gl.POINTS, 0, n);
      },
      dispose() { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
    };
  }

  /* ------------------------------------------------ reproducción */
  // canvas: escena · flyCanvas: lienzo transparente · target: <img> del index donde se arma el santo
  // La historia arranca aquí, y frena suave antes de esperar el toque
  const INICIO = 1 / 3, FRENO = 6.3;
  const freno = t => (t <= FRENO ? 1 : Math.max(.03, Math.sqrt(Math.max(0, 1 - (t - FRENO) / (T.espera - FRENO)))));

  async function play({ canvas: cv, zona, flyCanvas, target, empezar, continuar, onReady, onDepart, onFlash, onLand, onEnd }) {
    const mobile = Math.min(window.innerWidth, window.innerHeight) < 700 || /Android|iPhone|iPad/i.test(navigator.userAgent);
    const celular = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || window.matchMedia('(pointer: coarse)').matches;
    const [s, fly] = await Promise.all([build(cv, { mobile, particulas: celular ? 90000 : 220000 }), flyCanvas && target ? flight(flyCanvas, mobile).catch(() => null) : null]);
    let q = Math.min(window.devicePixelRatio || 1, celular ? 1.75 : 1.5), t = 0, last = 0, alive = true, scene = true, departed = false, flashed = false, landed = false, real = 0, K = null, waiting = true;
    if (!mobile && window.innerWidth * window.innerHeight * q * q > 3.2e6) q = Math.max(.8, Math.sqrt(3.2e6 / (window.innerWidth * window.innerHeight)));
    // niveles: [nitidez, partículas]. Se elige uno antes de empezar y ya no cambia.
    const NIV = [[1, 1], [.86, .8], [.74, .6], [.62, .45], [.52, .32], [.42, .22]]; let niv = 0;
    const pone = i => { niv = i; s.nivel(NIV[i][1]); s.resize(Math.max(.5, q * NIV[i][0])); };
    // Todo lo pesado ocurre aquí, detrás de la imagen inicial: compilar shaders, subir
    // texturas y elegir la resolución. Así nada tironea cuando empieza el movimiento.
    const frame = () => new Promise(ok => requestAnimationFrame(ok));
    pone(0); for (const w of [0, T.abrir + 1.6, T.imagen + .5, T.resplandor + .4]) { s.render(w); s.sync(); await frame(); }
    if (fly) fly.draw(s.corners(), { left: 0, top: 0, width: 1, height: 1 }, 0, 0, 0);
    // El procesador gráfico de un celular arranca dormido: unos cuadros seguidos lo despiertan y la medida es justa
    { const a = performance.now(); for (let i = 0; i < 14 && performance.now() - a < 700; i++) { s.render(T.particulas + 1.5 + i * .05); s.sync(); if (i % 4 === 3) await frame(); } }
    const cost = () => { let b = 1e9; for (let i = 0; i < 3 && (i === 0 || b < 120); i++) { const a = performance.now(); s.render(T.particulas + 1.5 + i * .1); s.sync(); b = Math.min(b, performance.now() - a); } return b; };
    let c = cost(); while (c > 11 && niv < NIV.length - 1) { pone(Math.min(NIV.length - 1, niv + (c > 22 ? 2 : 1))); await frame(); c = cost(); }
    if (c > 34) { window.introMotivo = 'dibuja a ' + Math.round(c) + ' ms por cuadro'; s.dispose(); if (fly) fly.dispose(); throw new Error('equipo lento: se usa el video'); }
    s.warm(); s.render(0); s.sync();
    const medida = window.introMedida = { nivel: niv + 1, costo: c, cuadros: 0, tiempo: 0, peor: 0 };   // sólo informativo
    let rest = 0, calm = 0, sm = 1 / 60; const seen = [];
    let iniciado = false, seguir = false, pedido = false, pausa = 0, suelta = 0; empezar.then(() => { iniciado = true; });
    const onR = () => { if (scene) s.resize(); }; window.addEventListener('resize', onR);
    const mano = e => { const r = cv.getBoundingClientRect(); if (e.type === 'pointerup' && e.pointerType === 'mouse') { s.dedo(e.clientX - r.left, e.clientY - r.top, false); return; } if (/up|cancel|leave/.test(e.type)) s.sinDedo(); else s.dedo(e.clientX - r.left, e.clientY - r.top, e.buttons > 0); };
    const MANO = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'pointerleave']; if (zona) MANO.forEach(k => zona.addEventListener(k, mano, { passive: true }));
    const endScene = () => { if (scene) { scene = false; window.removeEventListener('resize', onR); if (zona) MANO.forEach(k => zona.removeEventListener(k, mano)); setTimeout(s.dispose, 0); } };
    const stop = () => { if (!alive) return; alive = false; endScene(); if (fly) { fly.dispose(); flyCanvas.style.display = 'none'; } };
    if (onReady) onReady();
    function tick(now) {
      if (!alive) return;
      const raw = last ? Math.min(1, (now - last) / 1000) : 0; last = now;
      // En reposo: la cámara y el libro no se mueven; sólo velas y polvo. Se sale de aquí
      // cuando el equipo dibuja parejo (24 cuadros seguidos sin sobresaltos).
      if (waiting) {
        rest += Math.min(raw, .034); real = iniciado ? real + raw : 0; if (raw) seen.push(raw); s.wake(); s.mueve(Math.min(raw, .05), false); s.render(0, rest);   // wake: mismo trabajo que en movimiento
        if (seen.length > 12) {
          const w = seen.slice(-12).sort((a, b) => a - b), med = w[6]; calm = raw < med * 1.6 + .004 ? calm + 1 : 0;
          if (calm > 10 && med > .024 && niv < NIV.length - 1) { pone(niv + 1); calm = 0; seen.length = 0; }   // en reposo el cambio de resolución no se nota
          else if (iniciado && ((calm >= 24 && real > .8) || real > 4)) { waiting = false; sm = med; real = 0; t = INICIO; rest -= INICIO; }
        } else if (real > 4) { waiting = false; sm = raw || sm; real = 0; t = INICIO; rest -= INICIO; }
        requestAnimationFrame(tick); return;
      }
      medida.nivel = niv + 1; medida.cuadros++; medida.tiempo += raw; if (raw > medida.peor) medida.peor = raw;
      // un cuadro tardío nunca se convierte en salto: el avance sigue al ritmo promedio
      sm += (Math.min(raw, .25) - sm) * .15; const paso = Math.min(raw, sm * 1.35);
      // La historia frena y vuelve a arrancar suave; velas, chispas y luz siguen siempre a ritmo
      // normal: lo que la historia no avanza se suma a la pausa.
      let ritmo;
      if (seguir) { suelta += paso; ritmo = Math.min(1, .1 + suelta / .35); t += paso * ritmo; real += raw; }
      else {
        ritmo = t < T.espera ? freno(t) : 0; const n0 = t; t = Math.min(T.espera, t + paso * ritmo);
        if (t >= T.espera - .002) t = T.espera; else real += raw;
        ritmo = paso ? (t - n0) / paso : 0;
        if (t === T.espera && !pedido) { pedido = true; continuar().then(() => { seguir = true; }); }
      }
      pausa += paso * (1 - ritmo);
      if (real > 20) t = Math.max(t, T.indice);                      // nunca deja esperando a un equipo muy lento
      if (scene) { s.mueve(Math.min(raw, .05), t > T.particulas && t < T.resplandor); s.render(t, rest, pausa); K = s.corners(); }
      if (fly && !departed && t >= T.resplandor) { departed = true; if (onDepart) onDepart(); }
      if (!flashed && t >= T.indice) { flashed = true; if (onFlash) onFlash(!!fly); }
      if (scene && t >= T.fin) endScene();                           // la escena 3D ya no se ve: se libera
      const v = t - T.resplandor, arr = V.parte + V.dura;
      if (fly && v > V.aparece) {
        const R = target.getBoundingClientRect();
        if (!landed && v >= arr) { landed = true; if (onLand) onLand(); }
        fly.draw(K, R, sat((v - V.parte) / V.dura), sat((v - V.aparece) / .12), 1 - sat((v - arr - .35) / (V.funde - .35)), 1 - ss(.15, .55, v));
      }
      if (v >= (fly ? arr + V.funde : T.fin - T.resplandor)) { stop(); if (onEnd) onEnd(); return; }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
    return { stop };
  }
  /* ------------------------------------------------ versión filmada
     La misma animación en video, para celulares y equipos modestos. El vuelo
     final de partículas sí es en vivo: es liviano y depende de la página. */
  // En la versión filmada el dedo también deja luz: una estela de chispas sobre el video
  function chispas(zona, video, activa) {
    const cv = document.createElement('canvas'), g = cv.getContext('2d'), P = [], S = canvas(32, 32), h = S.getContext('2d'), q = h.createRadialGradient(16, 16, 0, 16, 16, 16);
    q.addColorStop(0, 'rgba(255,244,214,1)'); q.addColorStop(.22, 'rgba(255,214,140,.85)'); q.addColorStop(1, 'rgba(255,160,60,0)'); h.fillStyle = q; h.fillRect(0, 0, 32, 32);
    cv.className = 'intro-chispas'; cv.setAttribute('aria-hidden', 'true'); video.parentNode.insertBefore(cv, video.nextSibling);
    let x0 = 0, y0 = 0, hay = false, limpio = true;
    const mano = e => {
      if (e.type !== 'pointermove') { hay = e.type === 'pointerdown'; x0 = e.clientX; y0 = e.clientY; if (!hay) return; }
      if (!activa()) return; const dx = hay || e.pointerType === 'mouse' ? e.clientX - x0 : 0, dy = hay || e.pointerType === 'mouse' ? e.clientY - y0 : 0, n = Math.min(16, 4 + Math.hypot(dx, dy) / 3 | 0); x0 = e.clientX; y0 = e.clientY; hay = true;
      for (let i = 0; i < n && P.length < 260; i++) { const a = Math.random() * 6.28, r = Math.random(), f = Math.random(); P.push({ x: x0 - dx * f + Math.cos(a) * r * 26, y: y0 - dy * f + Math.sin(a) * r * 26, vx: Math.cos(a) * 46 * r + dx * 2.5, vy: Math.sin(a) * 46 * r + dy * 2.5, v: 0, d: .7 + Math.random() * .9, s: 5 + Math.random() * Math.random() * 20, g: Math.random() < .5 ? -1 : 1 }); }
    };
    const K = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'pointerleave']; K.forEach(k => zona.addEventListener(k, mano, { passive: true }));
    return {
      draw(dt) {
        if (!P.length && limpio) return; const w = cv.clientWidth, H = cv.clientHeight; if (cv.width !== w || cv.height !== H) { cv.width = w; cv.height = H; }
        g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, H); g.globalCompositeOperation = 'lighter'; const roce = Math.exp(-dt * 1.8), gi = dt * 2.6; limpio = !P.length;
        for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.v += dt; if (p.v >= p.d) { P.splice(i, 1); continue; } const c = Math.cos(gi * p.g), s = Math.sin(gi * p.g), vx = p.vx * c - p.vy * s; p.vy = (p.vx * s + p.vy * c) * roce - 26 * dt; p.vx = vx * roce; p.x += p.vx * dt; p.y += p.vy * dt; const u = p.v / p.d; g.globalAlpha = Math.min(1, u * 8) * (1 - u); g.drawImage(S, p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); }
      },
      fin() { K.forEach(k => zona.removeEventListener(k, mano)); cv.remove(); }
    };
  }
  async function playVideo({ video, zona, flyCanvas, target, empezar, continuar, onReady, onDepart, onFlash, onLand, onEnd }) {
    const datos = window.INTRO_VUELO, M = datos.marcas;   // marcas: segundos del video
    const film = window.innerWidth / window.innerHeight <= .745 ? datos.movil : datos.ancho;
    const fly = await flight(flyCanvas, true).catch(() => null);
    let alive = true, t = 0, last = 0, seguir = false, pedido = false, departed = false, flashed = false, landed = false, K = null;

    video.muted = true; video.playsInline = true; video.preload = 'auto'; video.src = film.src; video.load();
    await empezar;
    // Arranca o avisa: sin video en marcha a los 8 s, se entra a la página
    await new Promise((ok, no) => {
      const limite = setTimeout(() => no(new Error('el video no arrancó')), 8000);
      const fin = f => e => { clearTimeout(limite); f(e); };
      video.addEventListener('playing', fin(ok), { once: true });
      video.addEventListener('error', fin(no), { once: true });
      const p = video.play(); if (p) p.catch(fin(no));
    });

    // Segundo del video -> segundo de la historia
    function historia(s) {
      if (s >= M.destello) return M.t2 + s - M.destello;
      if (s <= M.freno) return INICIO + s;
      const u = sat((s - M.freno) / (M.figura - M.freno)); return FRENO + (T.espera - FRENO) * u * (2 - u);
    }
    function corners() {   // esquinas del santo, medidas al filmar, llevadas a esta pantalla
      const e = film.esquinas; let i = 0; while (i < e.length - 2 && e[i + 1][0] < t) i++;
      const u = sat((t - e[i][0]) / (e[i + 1][0] - e[i][0])), W0 = video.clientWidth, H0 = video.clientHeight, s = Math.max(W0 / film.w, H0 / film.h);
      return e[i][1].map((p, k) => [video.offsetLeft + W0 / 2 + (p[0] + (e[i + 1][1][k][0] - p[0]) * u) * s, video.offsetTop + H0 / 2 + (p[1] + (e[i + 1][1][k][1] - p[1]) * u) * s]);
    }
    const luz = zona ? chispas(zona, video, () => t > T.particulas && !flashed) : null;
    const stop = () => { if (!alive) return; alive = false; clearInterval(vigia); video.pause(); foto.remove(); if (luz) luz.fin(); if (fly) { fly.dispose(); flyCanvas.style.display = 'none'; } };

    // Vigía: si el video se traba 3 s, no deja a nadie esperando
    let visto = -1, quieto = 0;
    const vigia = setInterval(() => {
      if (document.hidden || video.ended || flashed) { quieto = 0; return; }
      if (video.paused) { const p = video.play(); if (p) p.catch(() => {}); }   // al volver de otra app
      quieto = Math.abs(video.currentTime - visto) > .05 ? 0 : quieto + 1; visto = video.currentTime;
      if (quieto >= 3) { stop(); if (onFlash) onFlash(true); }
    }, 1000);

    // Saltar dentro del video sin que se note: una foto del cuadro actual lo tapa mientras busca
    const foto = document.createElement('canvas'); foto.className = 'intro-foto'; foto.setAttribute('aria-hidden', 'true');
    video.parentNode.insertBefore(foto, video.nextSibling);
    let saltando = false, nSalto = 0;
    function saltar(a, fundir) {
      const n = ++nSalto; saltando = true;
      try {
        if (!foto.width || foto.width !== video.videoWidth) { foto.width = video.videoWidth; foto.height = video.videoHeight; }
        foto.getContext('2d').drawImage(video, 0, 0, foto.width, foto.height);
        foto.style.transition = 'none'; foto.style.opacity = 1;
      } catch (e) { /* sin foto: sólo se vería un cambio más seco */ }
      const listo = () => {
        if (n !== nSalto || !saltando || !alive) return;
        saltando = false; s = video.currentTime;
        foto.style.transition = fundir ? 'opacity ' + fundir + 's linear' : 'none'; foto.style.opacity = 0;
      };
      video.addEventListener('seeked', () => {
        if (video.requestVideoFrameCallback) { video.requestVideoFrameCallback(listo); setTimeout(listo, 250); }
        else requestAnimationFrame(() => requestAnimationFrame(listo));
      }, { once: true });
      video.currentTime = a;
      if (video.paused) { const p = video.play(); if (p) p.catch(() => {}); }
    }

    if (onReady) onReady();
    let s = 0;
    function tick(now) {
      if (!alive) return; const raw = last ? Math.min(.25, (now - last) / 1000) : 0; last = now; if (luz) luz.draw(Math.min(raw, .05));
      if (!saltando) {
        s += raw; if (!video.ended && Math.abs(s - video.currentTime) > .12) s = video.currentTime;   // reloj suave, atado al video
        if (seguir) t = historia(Math.max(s, M.destello));
        else {
          t = Math.min(T.espera, historia(s));
          if (s >= M.figura && !pedido) {
            pedido = true;
            continuar().then(() => { if (alive) { seguir = true; quieto = 0; saltar(M.destello, .3); } });   // el toque: destello y entrada
          }
          if (video.currentTime >= M.vuelta) saltar(video.currentTime - M.ciclo + .05);   // la espera se repite sin costura
        }
      }
      if (fly && !departed && t >= T.resplandor) { departed = true; if (onDepart) onDepart(); }
      if (!flashed && t >= T.indice) { flashed = true; if (onFlash) onFlash(); }
      const v = t - T.resplandor, arr = V.parte + V.dura;
      if (fly && v > V.aparece) {
        if (t <= T.fin || !K) K = corners();
        if (!landed && v >= arr) { landed = true; if (onLand) onLand(); }
        fly.draw(K, target.getBoundingClientRect(), sat((v - V.parte) / V.dura), sat((v - V.aparece) / .12), 1 - sat((v - arr - .35) / (V.funde - .35)), 1 - ss(.15, .55, v));
      }
      if (v >= (fly ? arr + V.funde : T.fin - T.resplandor)) { stop(); if (onEnd) onEnd(); return; }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
    return { stop };
  }

  window.IntroSADP = { play, playVideo, build, flight, T, V };
})();
