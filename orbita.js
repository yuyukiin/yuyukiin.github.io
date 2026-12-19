// Interseções analíticas em projeção ortográfica. A unidade da cena é o raio do planeta.
(() => {
  const canvas = document.querySelector('#orbita');
  const vertex = `
attribute vec2 position;
void main(){gl_Position=vec4(position,0.,1.);}
`;
  const fragment = `
precision highp float;
uniform vec2 size, tilt;
uniform float time, world;
uniform sampler2D grains;
#define PI 3.14159265

float noise(vec2 uv){
  vec2 i=floor(uv), f=fract(uv);
  return texture2D(grains,(i+f*f*(3.-2.*f)+.5)/256.).r;
}
float fbm(vec2 p){
  float total=0., amp=.51;
  for(int i=0;i<7;i++){
    total+=amp*noise(p);
    p=mat2(1.62,1.23,-1.23,1.62)*p+12.37;
    amp*=.51;
  }
  return total;
}
mat2 rotate(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
vec3 palette(vec3 a,vec3 b,vec3 c){
  return mix(mix(a,b,smoothstep(0.,1.,world)),c,smoothstep(1.,2.,world));
}
vec3 tone, ice, glow;
vec3 light=normalize(vec3(-.65,.77,.04));

float stars(vec2 p,float scale,float density){
  vec2 id=floor(p*scale);
  vec4 sample4=texture2D(grains,(id+.5)/256.);
  vec2 d=fract(p*scale)-.12-sample4.yz*.76;
  float bright=max(0.,(sample4.x-(1.-density))/density);
  return bright*bright*exp(-length(d)*18.)*(.76+.24*sin(time*1.4+sample4.w*125.));
}
vec3 sky(vec2 p){
  vec2 v=rotate(-.47)*p + vec2(11.,18.);
  float mist=fbm(v*1.22);
  float gas=fbm(v*vec2(1.45,2.8)+mist*2.);
  float band=exp(-abs(v.y-18.05+(mist-.5)*1.6)*1.7);
  float dust=pow(gas,3.)*band;
  vec3 col=vec3(.021,.022,.049)+tone*(.035+mist*.062+band*.07+dust*2.0);
  col+=mix(glow,ice,gas)*(.4*stars(p,110.,.18)+.9*stars(p,43.,.15)+1.65*stars(p,16.,.11));
  return col;
}
// Turbulência das nuvens em coordenadas da esfera.
vec3 surface(vec3 n,float radius){
  float ndl=dot(light,n);
  float rim=pow(1.-n.z,3.);
  vec2 uv=vec2(atan(n.x,n.z)+time*.027+tilt.x*.35,asin(n.y)*2.7);
  uv+=vec2(14.,2.)+world*6.;
  float vortex=fbm(uv*vec2(1.4,2.3));
  float veins=fbm(uv*vec2(3.,4.6)+vortex*3.1);
  float coord=uv.y+.28*vortex+.095*veins;
  float bands=fbm(vec2(uv.x*.34,coord*9.));
  float thread=fbm(vec2(uv.x*3.,coord*93.));
  float cloud=mix(bands,veins,.35)+.31*(thread-.5);
  vec3 paint=mix(tone*.37,ice,smoothstep(.21,.83,cloud));
  paint=mix(paint,glow,.62*smoothstep(.54,.81,cloud));
  float day=smoothstep(-.32,.96,ndl);
  vec3 col=mix(vec3(.019,.015,.054)+tone*.034,paint*1.18,day);
  col+=tone*(.32*pow(1.-n.z,1.85)+.11*cloud);
  col+=mix(ice,glow,.45)*(rim*.46+pow(1.-n.z,1.45)*.85)*smoothstep(-.24,.95,ndl);
  col+=glow*.19*pow(max(0.,ndl),5.);
  col+=ice*.52*exp(-abs(radius-1.)*154.);
  if(world>.001){
    vec2 xy=uv*vec2(2.1,.82);
    float terrain=fbm(xy+vortex*3.+veins*.58);
    float coast=smoothstep(.49,.55,terrain);
    float shoal=smoothstep(.28,.55,terrain);
    vec3 ocean=mix(vec3(.008,.11,.24),vec3(.16,.78,.81),shoal);
    vec3 land=mix(vec3(.085,.24,.2),ice,terrain*.55);
    vec3 water=mix(ocean,land,coast)+.68*smoothstep(.53,.75,veins);
    vec3 rock=vec3(.32,.125,.068)*(.5+veins)+.36*thread*terrain;
    float faults=abs(terrain-.52);
    vec3 magma=glow*exp(-faults*115.)*1.46+tone*exp(-faults*27.);
    float heat=smoothstep(1.,2.,world);
    vec3 ground=mix(water,rock,heat)*day+heat*magma*pow(veins,2.)*1.45;
    col=mix(col,ground+tone*(.065+rim*.82)+ice*rim*day,smoothstep(0.,1.,world));
  }
  return col;
}
float stripe(float d,float start,float end,float softness){
  return smoothstep(start-softness,start,d)*(1.-smoothstep(end,end+softness,d));
}
vec3 rings(vec2 p,vec3 color,float opening){
  vec2 plane=vec2(p.x,p.y/opening);
  float r=length(plane);
  if(r>2.36||r<1.16)return color;
  float grain=noise(vec2(r*145.,12.));
  float lines=noise(vec2(r*480.,7.));
  float body=stripe(r,1.28,1.64,.035)*(.53+grain*.4)
    +stripe(r,1.68,1.91,.019)*(.27+grain*.39)+stripe(r,1.95,2.14,.08)*.21;
  body*=.47+.7*lines;
  body+=stripe(r,1.33,1.34,.005)*.38+stripe(r,1.76,1.765,.008)*.57+stripe(r,2.05,2.059,.004)*.42;
  body+=stripe(r,1.18,2.26,.09)*.09;
  vec3 point=vec3(p,-plane.y*sqrt(1.-opening*opening));
  float shadow=smoothstep(.75,1.17,length(point+light*max(0.,-dot(point,light))));
  vec3 tint=mix(tone*.74,ice,grain*.65+.2);
  tint=mix(tint,glow,.54*exp(-abs(r-1.55)*3.));
  float speckle=texture2D(grains,floor(plane*247.+time*vec2(-1.,0.))/256.).r;
  tint*=.99+.32*speckle;
  float lum=.24+.76*shadow;
  return color*(1.-body*.6)+tint*lum*body+ice*lum*.15*exp(-abs(r-1.53)*3.5);
}
vec3 moon(vec2 p,vec3 color,float rad){
  float d=length(p)/rad;
  if(d>1.)return color;
  vec3 normal=vec3(p/rad,sqrt(1.-d*d));
  float k=max(0.,dot(normal,normalize(vec3(-.68,.74,.12))));
  float rough=fbm(normal.xy*4.3+normal.z);
  return mix(vec3(.03,.024,.064),ice*(.44+rough*.73),k)+tone*.28*pow(d,14.);
}
void main(){
  float scale=min(size.x*.205,size.y*.318);
  vec2 p=(gl_FragCoord.xy-size*.5)/scale;
  vec2 pos=p-tilt*.06;
  float angle=.37+.028*sin(time*.21)+tilt.x*.045+world*.45;
  float opening=.245+.022*cos(time*.28)+tilt.y*.055;
  tone=palette(vec3(.35,.22,.78),vec3(.08,.45,.63),vec3(.8,.25,.16));
  ice=palette(vec3(.81,.78,1.),vec3(.42,1.,.94),vec3(1.,.65,.37));
  glow=palette(vec3(1.,.58,.39),vec3(.84,.95,1.),vec3(1.,.9,.74));
  vec3 col=sky(p+tilt*.018);
  vec2 q=rotate(-angle)*pos;
  float r=length(q);
  float sun=max(0.,dot(normalize(q),light.xy));
  float flare=length(q-light.xy);
  if(r<1.) {
    col=surface(vec3(q,sqrt(1.-r*r)),r);
  } else {
    float h=r-1.;
    col+=tone*(.21+.5*sun)*exp(-h*3.3)+ice*(.18+sun*.74)*exp(-h*27.);
    col+=glow*pow(sun,18.)*.64*exp(-h*9.);
  }
  if(q.y<0.||r>1.)col=mix(col,rings(q,col,opening),1.-.96*smoothstep(.1,.99,world)+.22*smoothstep(1.,2.,world));
  col+=glow*(.38*exp(-flare*4.)+.76*exp(-flare*16.));
  col=moon(p-vec2(1.06,1.01)-tilt*.12+vec2(.06*sin(time*.18),.04*cos(time*.18)),col,.108);
  col=moon(p-vec2(-1.12,.84)-tilt*.09,col,.042);
  col=moon(p-vec2(.82,-.92)-tilt*.17-vec2(.08*cos(time*.26),.034*sin(time*.26)),col,.165);
  float grain=texture2D(grains,gl_FragCoord.xy/256.).g-.5;
  // Comprime os realces para manter a cor no lado iluminado.
  col=min(col,vec3(.79))+.21*(1.-exp(-max(col-.79,0.)*4.7));
  gl_FragColor=vec4(col+grain*.026,1.);
}
`;

  function renderer() {
    const gl = canvas.getContext('webgl', {
      alpha: false,
      depth: false,
      antialias: false,
      preserveDrawingBuffer: true,
    });
    if (!gl) return;
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const attr = gl.getAttribLocation(program, 'position');
    gl.enableVertexAttribArray(attr);
    gl.vertexAttribPointer(attr, 2, gl.FLOAT, false, 0, 0);
    const pixels = new Uint8Array(256 * 256 * 4);
    let seed = 15747;
    for (let i = 0; i < pixels.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      pixels[i] = seed >>> 24;
    }
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    const u = (name) => gl.getUniformLocation(program, name);
    const size = u('size'),
      time = u('time'),
      tilt = u('tilt'),
      world = u('world');
    return (t, x, y, w) => {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(size, canvas.width, canvas.height);
      gl.uniform2f(tilt, x, y);
      gl.uniform1f(time, t);
      gl.uniform1f(world, w);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      canvas.classList.add('ready');
    };
  }

  let draw;
  try {
    draw = renderer();
  } catch (error) {
    console.warn(error);
  }
  const hero = document.querySelector('.hero');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const pause = document.querySelector('#pause');
  let t = 0,
    x = 0,
    y = 0,
    mx = 0,
    my = 0,
    w = 0,
    target = 0;
  let playing = !motion.matches,
    visible = true,
    frame,
    last = 0,
    slow = 0,
    quality = 1;
  function tick(now) {
    frame = 0;
    if (!visible || document.hidden || !draw) return;
    const dt = Math.min(80, now - last);
    if (dt >= 31) {
      last = now;
      if (playing) {
        t += dt * 0.001;
        x += (mx - x) * 0.066;
        y += (my - y) * 0.066;
        slow = dt > 54 ? slow + 1 : Math.max(0, slow - 1);
        if (slow > 15 && quality > 0.55) {
          quality *= 0.76;
          slow = 0;
          resize();
        }
      }
      w = playing ? w + (target - w) * 0.1 : target;
      draw(t, x, y, w);
    }
    if (playing || Math.abs(w - target) > 0.002) start();
  }
  function start() {
    if (!frame && draw) frame = requestAnimationFrame(tick);
  }
  function resize() {
    const ratio =
      Math.min(devicePixelRatio, 1.65, Math.sqrt(1800000 / (canvas.clientWidth * canvas.clientHeight))) *
      quality;
    canvas.width = Math.round(canvas.clientWidth * ratio);
    canvas.height = Math.round(canvas.clientHeight * ratio);
    draw?.(t, x, y, w);
  }
  function setPlay(value) {
    playing = value;
    pause.setAttribute('aria-label', playing ? 'Pausar animação' : 'Animar cena');
    pause.classList.toggle('paused', !playing);
    start();
  }
  pause.hidden = !draw;
  setPlay(playing);
  pause.onclick = () => setPlay(!playing);
  motion.onchange = () => setPlay(!motion.matches);
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    start();
  }).observe(hero);
  document.addEventListener('visibilitychange', start);
  hero.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const rect = hero.getBoundingClientRect();
    mx = (2 * e.clientX) / rect.width - 1;
    my = (2 * (e.clientY - rect.top)) / rect.height - 1;
  });
  hero.onpointerleave = () => {
    mx = my = 0;
  };
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    draw = null;
    canvas.classList.remove('ready');
    pause.hidden = true;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    draw = renderer();
    pause.hidden = !draw;
    resize();
    start();
  });
  const names = ['Vésper', 'Nereida', 'Ígnea'];
  function change(dir) {
    target = (target + dir + 3) % 3;
    document.querySelector('#name').textContent = names[target];
    document.querySelector('#number').textContent = '0' + (target + 1);
    hero.dataset.world = target;
    if (!playing) {
      w = target;
      draw?.(t, x, y, w);
    }
    start();
  }
  document.querySelector('#prev').onclick = () => change(-1);
  document.querySelector('#next').onclick = () => change(1);
})();
