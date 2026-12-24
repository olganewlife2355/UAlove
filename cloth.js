// Об'ємна вишита мапа: полотно й хрестики рахує відеокарта (WebGL), без бібліотек.
// Якщо WebGL немає, малюємо пласкі хрестики на звичайному полотні.
const Cloth = (() => {
  const IDS = Object.keys(MAP.regions), hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const half = (row, x) => { const n = row.length, k = x % (2 * n - 2); return row[k < n ? k : 2 * n - 2 - k]; };
  // Колір хрестика області в клітинці; null означає голе полотно
  function pick(id, x, y) {
    const s = STITCH[id], r = s.r;
    const c = s.d ? r[0][(x + y) % r[0].length] : half(r[y % r.length], x);
    return c === '.' ? null : s.p['abcd'.indexOf(c)];
  }
  function weave(cols) {
    const rows = Math.round(cols * MAP.box[1] / MAP.box[0]), k = 5, u = cols * k / MAP.box[0];
    const c = document.createElement('canvas'); c.width = cols * k; c.height = rows * k;
    const g = c.getContext('2d', { willReadFrequently: true }); g.scale(u, u);
    IDS.forEach((id, i) => { const m = MAP.regions[id], p = m.d ? new Path2D(m.d) : new Path2D(); if (!m.d) p.arc(m.dot[0], m.dot[1], 14, 0, 7); g.fillStyle = `rgb(${(i + 1) * 9},0,0)`; g.fill(p); });
    const px = g.getImageData(0, 0, c.width, c.height).data, reg = new Uint8Array(cols * rows), n = cols * rows;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const o = ((y * k + 2) * c.width + x * k + 2) * 4; if (px[o + 3] > 127) reg[y * cols + x] = Math.min(IDS.length, Math.round(px[o] / 9)); }
    const at = (x, y) => x < 0 || y < 0 || x >= cols || y >= rows ? 0 : reg[y * cols + x], seam = new Uint8Array(n);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const r = at(x, y); if (r && [at(x + 1, y), at(x, y + 1)].some(q => q && q !== r)) seam[y * cols + x] = 1; }
    const box = {}; for (let i = 0; i < n; i++) if (reg[i]) { const x = i % cols, y = i / cols | 0, b = box[reg[i]] ||= [x, y, x, y]; b[0] = Math.min(b[0], x); b[2] = Math.max(b[2], x); b[1] = Math.min(b[1], y); b[3] = Math.max(b[3], y); }
    const col = new Uint8Array(n * 4), info = new Uint8Array(n * 4); let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const hub = [.47 * cols, .32 * rows];
    for (let i = 0; i < n; i++) {
      const r = reg[i]; info[i * 4] = r * 8; if (!r) continue; const x = i % cols, y = i / cols | 0, b = box[r], id = IDS[r - 1];
      if (seam[i]) continue;
      const rim = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, d]) => !at(x + a, y + d) || (x + a >= 0 && seam[(y + d) * cols + x + a]));
      // Візерунок центруємо в області, щоб мотиви не різало скраю
      const cx = Math.round((b[0] + b[2]) / 2), hs = STITCH[id].d ? STITCH[id].r[0].length : 2 * STITCH[id].r[0].length - 2, vs = STITCH[id].r.length;
      const h = rim ? STITCH[id].p[STITCH[id].e || 0] : pick(id, x - cx + hs * 40 + (STITCH[id].d ? 0 : hs / 2), y - b[1] + vs * 40);
      if (!h) continue;
      const q = hex(h), w = 1 + (rnd() - .5) * .1; for (let j = 0; j < 3; j++) col[i * 4 + j] = Math.min(255, q[j] * w); col[i * 4 + 3] = 255;
      const far = Math.hypot((x - hub[0]) / cols, (y - hub[1]) / rows) / .68;
      info[i * 4 + 1] = Math.min(250, 250 * (.62 * far + .3 * (y - b[1]) / Math.max(1, b[3] - b[1]) + .05 * (x - b[0]) / Math.max(1, b[2] - b[0]) + .03 * rnd()));
    }
    return { cols, rows, reg, col, info };
  }
  const FS = `precision highp float;
uniform sampler2D C,I;uniform vec2 org,grid,light;uniform float cell,prog,sel,mine;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
bool inside(vec2 q){return q.x>=0.&&q.y>=0.&&q.x<grid.x&&q.y<grid.y;}
float linen(vec2 p){p*=2.;vec2 c=floor(p),f=fract(p)-.5;float o=mod(c.x+c.y,2.);
 float v=(1.-4.*f.x*f.x)*(o>.5?1.:.55)*(.85+.3*hash(vec2(c.x,3.))),h=(1.-4.*f.y*f.y)*(o>.5?.55:1.)*(.85+.3*hash(vec2(9.,c.y)));return max(v,h)*.13;}
// Нитка: x відстань поперек, y уздовж
float strand(float d,float t,float grow,float w){float e=1.-smoothstep(.5,.66,abs(t));float on=step(t,-.7+1.4*grow);float q=1.-d*d/(w*w);return q>0.?sqrt(q)*e*on:0.;}
vec4 info(vec2 q){return texture2D(I,(floor(q)+.5)/grid);}
vec2 stitch(vec2 p){if(!inside(p))return vec2(0.);vec2 uv=(floor(p)+.5)/grid;if(texture2D(C,uv).a<.5)return vec2(0.);
 float a=texture2D(I,uv).g,g=clamp((prog-a*.9)*22.,0.,1.);if(g<=0.)return vec2(0.);
 vec2 f=fract(p)-.5;float s=.70711,u=(f.x+f.y)*s,v=(f.x-f.y)*s;
 float A=strand(v,u,min(1.,g*2.),.25),B=strand(u,v,clamp(g*2.-1.,0.,1.),.25);
 float ha=A>0.?.2+.42*A:0.,hb=B>0.?.42+.46*B:0.;return hb>ha?vec2(hb,2.):vec2(ha,A>0.?1.:0.);}
float H(vec2 p){return max(linen(p),stitch(p).x);}
float fold(vec2 p){return sin(p.x*.031+p.y*.052+sin(p.y*.021)*1.7)*3.2+sin(p.x*.071-p.y*.027+1.3)*1.3+sin(p.y*.11+p.x*.016)*.5;}
void main(){vec2 s=vec2(gl_FragCoord.x,-gl_FragCoord.y);vec2 p=(s-org)/cell;float e=.07;
 float h=H(p),hx=H(p+vec2(e,0.)),hy=H(p+vec2(0.,e));vec2 g=vec2(hx-h,hy-h)/e;
 vec2 fg=vec2(fold(p+vec2(.5,0.))-fold(p-vec2(.5,0.)),fold(p+vec2(0.,.5))-fold(p-vec2(0.,.5)));
 vec3 n=normalize(vec3(-g*.5-fg*.6,1.));vec2 to=(light-p)/grid.x;vec3 l=normalize(vec3(to*1.5+vec2(-.35,-.45),.95));
 float sh=0.;for(int i=1;i<4;i++){float k=float(i)*.13;sh+=max(0.,H(p+l.xy*k*1.5)-h-k*.55);}
 vec2 st=stitch(p);vec3 a=vec3(.80,.735,.63)*(.95+.1*hash(floor(p*2.)));float sp=.03;
 if(st.y>.5){vec2 uv=(floor(p)+.5)/grid;vec3 c=texture2D(C,uv).rgb;vec2 f=fract(p)-.5;
  float d=st.y>1.5?f.x+f.y:f.x-f.y,t=st.y>1.5?f.x-f.y:f.x+f.y;float tw=sin((t*1.+d*1.6)*24.);
  a=c*(.92+.13*tw)+.018*tw;sp=.17+.08*tw;}
 float id=inside(p)?floor(info(p).r*255./8.+.5):0.;
 if(sel>.5&&st.y>.5&&abs(id-sel)>.4){a=mix(a,vec3(.74,.685,.59),.66);sp*=.4;}
 float df=max(0.,dot(n,l));vec3 r=reflect(-l,n);float sc=pow(max(0.,r.z),14.)*sp;
 float gl=smoothstep(.75,0.,length(to));
 vec3 o=a*(.46+.74*df+.08*gl)*(1.-min(.55,sh*1.5))+sc*vec3(1.,.97,.9);
 gl_FragColor=vec4(pow(o,vec3(.97)),1.);}`;
  function make(host, slot, cb) {
    const c = document.createElement('canvas'); c.setAttribute('aria-hidden', 'true'); host.prepend(c);
    let gl = c.getContext('webgl', { antialias: false, preserveDrawingBuffer: false }), U = {}, pr, W, S = { prog: 0, sel: 0, light: [70, 20], cols: 0 }, raf = 0, slow = 1;
    const shader = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(pr, x); };
    function init() {
      try {
        pr = gl.createProgram(); shader(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'); shader(gl.FRAGMENT_SHADER, FS); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('link');
        gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'a'); const al = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(al); gl.vertexAttribPointer(al, 2, gl.FLOAT, false, 0, 0);
        for (const n of ['C', 'I', 'org', 'grid', 'light', 'cell', 'prog', 'sel']) U[n] = gl.getUniformLocation(pr, n);
        for (let i = 0; i < 2; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); }
        gl.uniform1i(U.C, 0); gl.uniform1i(U.I, 1);
      } catch (e) { console.warn('WebGL:', e.message); gl = null; const n = c.cloneNode(); c.replaceWith(n); }
    }
    if (gl) init();
    c.addEventListener('webglcontextlost', e => e.preventDefault()); c.addEventListener('webglcontextrestored', () => { init(); upload(); draw(); });
    function upload() { if (!gl) return; [W.col, W.info].forEach((d, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W.cols, W.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); }); }
    function size() {
      const b = host.getBoundingClientRect(), m = slot.getBoundingClientRect(), cols = m.width < 600 ? 132 : 200; if (!b.width || !m.width) return;
      if (cols !== S.cols) { S.cols = cols; W = weave(cols); upload(); }
      const cv = host.querySelector('canvas'), dpr = Math.min(devicePixelRatio || 1, m.width < 600 ? 3 : 2) * slow; cv.width = Math.round(b.width * dpr); cv.height = Math.round(b.height * dpr);
      S.cell = m.width / cols * dpr; S.x = (m.left - b.left) * dpr; S.y = (m.top - b.top) * dpr; S.h = cv.height; paint();
    }
    function paint() {
      raf = 0; if (!W) return;
      if (!gl) return flat();
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight); gl.uniform2f(U.org, S.x, S.y - S.h); gl.uniform2f(U.grid, W.cols, W.rows); gl.uniform2f(U.light, S.light[0], S.light[1]);
      gl.uniform1f(U.cell, S.cell); gl.uniform1f(U.prog, S.prog); gl.uniform1f(U.sel, S.sel); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function flat() {
      const cv = host.querySelector('canvas'), g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height); g.lineWidth = S.cell * .32; g.lineCap = 'round';
      for (let i = 0; i < W.reg.length; i++) if (W.col[i * 4 + 3] && W.info[i * 4 + 1] / 255 < S.prog) { const x = S.x + i % W.cols * S.cell, y = S.y + (i / W.cols | 0) * S.cell, a = S.cell * .2, b = S.cell * .8; g.globalAlpha = S.sel && W.reg[i] !== S.sel ? .3 : 1; g.strokeStyle = `rgb(${W.col.slice(i * 4, i * 4 + 3).join()})`; g.beginPath(); g.moveTo(x + a, y + a); g.lineTo(x + b, y + b); g.moveTo(x + b, y + a); g.lineTo(x + a, y + b); g.stroke(); }
      g.globalAlpha = 1;
    }
    const draw = () => { raf ||= requestAnimationFrame(paint); };
    new ResizeObserver(size).observe(host); size();
    return {
      draw, select(id) { S.sel = id ? IDS.indexOf(id) + 1 : 0; draw(); },
      light(x, y) { const m = slot.getBoundingClientRect(); S.light = [(x - m.left) / m.width * S.cols, (y - m.top) / m.width * S.cols]; draw(); },
      full() { S.prog = 1.1; draw(); },
      sew(ms = 6500) { let t0 = 0, n = 0; const step = t => { t0 ||= t; if (++n === 12 && (t - t0) / 12 > 70 && slow === 1) { slow = .5; size(); } S.prog = Math.min(1.1, (t - t0) / ms * 1.1); paint(); if (S.prog < 1.1) requestAnimationFrame(step); }; requestAnimationFrame(step); },
      gold(id) { // один золотий хрестик: ваш
        const r = IDS.indexOf(id) + 1, k = []; W.reg.forEach((v, i) => { if (v === r) k.push(i); }); if (!k.length) return;
        // Без області (за кордоном): хрестик на вільному полотні ліворуч угорі від мапи
        const m = r ? k[k.length >> 1] : Math.round(W.rows * .1) * W.cols + Math.round(W.cols * .06); for (const d of [0, 1, -1, W.cols, -W.cols]) { const i = m + d; if (W.reg[i] === r) { W.col.set([255, 196, 30, 255], i * 4); W.info[i * 4 + 1] = 0; } } upload(); draw();
      }
    };
  }
  return { make, pick };
})();
