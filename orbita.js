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
uniform sampler2D grains, atlas, clouds;
uniform vec3 accent;
uniform vec3 orbit; // inclinação, meridiano inicial e velocidade visual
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
vec3 tone, ice, glow;
vec3 light;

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
  vec3 col=vec3(.003)+tone*(.006+mist*.018+band*.045+dust*2.12);
  col+=glow*(.54*stars(p,110.,.22)+1.2*stars(p,43.,.18)+1.8*stars(p,16.,.12));
  return col;
}
// Projeção equiretangular com nuvens independentes para a Terra.
vec3 surface(vec3 n,float radius){
  float longitude=atan(n.x,n.z)/(2.*PI)+orbit.y+time*orbit.z+tilt.x*.065;
  vec2 uv=vec2(fract(longitude),.5-asin(clamp(n.y,-1.,1.))/PI);
  vec3 mapColor=texture2D(atlas,uv).rgb;
  float luminance=dot(mapColor,vec3(.2126,.7152,.0722));
  vec3 paint=mix(vec3(luminance),mapColor,1.19);
  float diffuse=dot(n,light);
  float rim=clamp(1.-n.z,0.,1.);
  float haze=.38;
  if(world==0.){
    // Rocha com reflexos prateados.
    paint=(paint-.46)*1.34+.51;
    haze=.06;
  }else if(world==1.){
    // Preserva a estrutura das nuvens sob a luz rosada.
    paint=(luminance-.68)*1.45*vec3(1.,1.18,.98)+vec3(.91,.50,.63);
    haze=.8;
  }else if(world==2.){
    vec2 wind=vec2(fract(longitude-time*.0015),uv.y);
    float cloud=texture2D(clouds,wind).r;
    float ocean=smoothstep(.02,.18,mapColor.b-mapColor.r);
    float specular=pow(max(0.,dot(n,normalize(light+vec3(0.,0.,1.)))),27.);
    paint*=mix(vec3(1.05,1.54,1.12),vec3(.54,1.31,1.31),ocean);
    // Sombra das nuvens deslocada em direção ao terminador.
    float shade=texture2D(clouds,wind-light.xy*vec2(.0016,-.003)).r;
    paint*=1.-shade*.29;
    paint+=ocean*specular*.46;
    paint=mix(paint,vec3(1.18),cloud*.92);
    haze=.82;
  }else if(world==3.){
    paint=paint*vec3(1.22,.71,.88)+vec3(.05,.02,.03);
    haze=.19;
  }else if(world==4.){
    paint=(paint-.54)*1.46+vec3(.66,.535,.43);
  }else if(world==5.){
    float band=noise(vec2(uv.y*340.,9.));
    paint=(paint-.71)*1.58+.61+.10*band;
  }else if(world==6.){
    paint=(paint-.72)*1.45+.67;
    haze=.55;
  }else{
    paint=paint*vec3(1.31,.98,1.35)+vec3(.14,.034,.04);
    haze=.72;
  }
  // Penumbra na transição entre noite e dia.
  float day=pow(max(0.,(diffuse+sqrt(diffuse*diffuse+.004))*.5),.78);
  if(world==5.){
    // A sombra dos anéis segue a direção da luz incidente no equador.
    float opening=.245+.022*cos(time*.28)+tilt.y*.055;
    vec3 sol=light;
    sol.yz=rotate(asin(opening))*sol.yz;
    float dist=-n.y/max(.05,sol.y);
    float hit=length(n.xz+sol.xz*dist);
    float mask=smoothstep(1.22,1.32,hit)*(1.-smoothstep(1.86,2.16,hit));
    mask*=1.-.71*exp(-abs(hit-1.66)*56.);
    day*=1.-.47*step(0.,dist)*mask;
  }
  vec3 color=.006+max(paint,vec3(.025))*(.062+day);
  color+=accent*haze*pow(rim,2.)*(.29+1.24*day);
  color+=ice*(.09+.29*haze)*exp(-abs(radius-1.)*174.);
  return color;
}
float stripe(float d,float start,float end,float softness){
  return smoothstep(start-softness,start,d)*(1.-smoothstep(end,end+softness,d));
}
vec3 rings(vec2 p,vec3 color,float opening){
  vec2 plane=vec2(p.x,p.y/opening);
  float r=length(plane);
  if(r>2.36||r<1.16)return color;
  if(world==6.){
    float arc=stripe(r,1.71,1.713,.009)+stripe(r,1.82,1.824,.008)+stripe(r,2.02,2.028,.012);
    return color+ice*arc*.38;
  }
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
  return mix(vec3(.018),glow*(.44+rough*.73),k)+tone*.28*pow(d,14.);
}
void main(){
  tone=.54*accent*accent;
  ice=mix(accent,vec3(1.),.34);
  glow=mix(accent,vec3(1.),.58);
  float scale=min(size.x*.205,size.y*.318);
  vec2 p=(gl_FragCoord.xy-size*.5)/scale;
  vec2 pos=p-tilt*.06;
  float angle=orbit.x+tilt.x*.045;
  float opening=.245+.022*cos(time*.28)+tilt.y*.055;
  vec3 col=sky(p+tilt*.018);
  vec2 q=rotate(-angle)*pos;
  light=normalize(vec3(rotate(-angle)*vec2(-.88,.48),.27));
  float r=length(q);
  float sun=max(0.,dot(q/max(r,.00001),light.xy));
  float flare=length(q-normalize(light.xy));
  if(r<1.) {
    vec3 normal=vec3(q,sqrt(max(0.,1.-r*r)));
    if(world==5. || world==6.) normal.yz=rotate(asin(opening))*normal.yz;
    vec3 disk=surface(normal,r);
    col=mix(col+ice*(.13+sun*.42),disk,smoothstep(0.,1.15,(1.-r)*scale));
  } else {
    float h=r-1.;
    float atm=world==0.?.1:1.;
    col+=atm*(tone*(.18+.5*sun)*exp(-h*4.)+ice*(.13+sun*.6)*exp(-h*32.));
    col+=ice*pow(sun,18.)*.32*exp(-h*10.);
  }
  if((world==5.||world==6.)&&(q.y<0.||r>1.))col=rings(q,col,opening);
  col+=glow*(.21*exp(-flare*4.)+.68*exp(-flare*20.));
  if(world>=2.){
    float radius=world==2.?.158:(world==3.?.035:.092);
    col=moon(p-vec2(1.06,.98)-tilt*.12+vec2(.06*sin(time*.18),.04*cos(time*.18)),col,radius);
  }
  if(world>=3.)col=moon(p-vec2(-1.12,.84)-tilt*.09,col,.042);
  if(world==4.||world==5.)col=moon(p-vec2(.82,-.92)-tilt*.17-vec2(.08*cos(time*.26),.034*sin(time*.26)),col,.124);
  float grain=texture2D(grains,gl_FragCoord.xy/256.).g-.5;
  // Comprime os realces para manter a cor no lado iluminado.
  col=min(col,vec3(.79))+.21*(1.-exp(-max(col-.79,0.)*4.7));
  gl_FragColor=vec4(col+grain*.012,1.);
}
`;

  // Ordem solar. Os valores de rotação são artísticos e não representam períodos reais.
  const planets = [
    { name: 'Mercúrio', map: 'mercury', accent: '#d7d9dd', orbit: [0.03, 0.72, -0.005] },
    { name: 'Vênus', map: 'venus_atmosphere', accent: '#ff91cf', orbit: [-0.05, 0.56, 0.003] },
    { name: 'Terra', map: 'earth_daymap', accent: '#62e89b', orbit: [0.4, 0.412, -0.006] },
    { name: 'Marte', map: 'mars', accent: '#ff6263', orbit: [0.44, 0.32, -0.006] },
    { name: 'Júpiter', map: 'jupiter', accent: '#ff9b46', orbit: [0.055, 0.413, -0.009] },
    { name: 'Saturno', map: 'saturn', accent: '#ffe16b', orbit: [0.37, 0.5, -0.007] },
    { name: 'Urano', map: 'uranus', accent: '#50e4f9', orbit: [1.71, 0.5, -0.005] },
    { name: 'Netuno', map: 'neptune', accent: '#9790ff', orbit: [0.49, 0.58, -0.007] },
  ];
  let world = 5;
  function renderer() {
    if (location.protocol === 'file:') return;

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
      worldUniform = u('world');
    const orbit = u('orbit');
    const accent = u('accent');
    function texture(unit, name) {
      const tex = gl.createTexture();
      gl.uniform1i(u(name), unit);
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      return (image) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      };
    }
    const uploadMap = texture(1, 'atlas'),
      uploadClouds = texture(2, 'clouds');
    let loaded = -1;
    const render = (t, x, y, w) => {
      if (loaded !== w) return;
      gl.uniform3fv(orbit, planets[w].orbit);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(size, canvas.width, canvas.height);
      gl.uniform2f(tilt, x, y);
      gl.uniform1f(time, t);
      gl.uniform1f(worldUniform, w);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      canvas.classList.add('ready');
    };
    render.load = async (index) => {
      async function image(map) {
        const img = new Image();
        img.src = 'assets/mapas/' + map + '.webp';
        await img.decode();
        return img;
      }
      const [map, cloudMap] = await Promise.all([
        image(planets[index].map),
        index === 2 ? image('earth_clouds') : null,
      ]);
      if (world !== index || draw !== render) return;
      uploadMap(map);
      if (cloudMap) uploadClouds(cloudMap);
      const rgb = planets[index].accent.slice(1).match(/../g);
      gl.uniform3fv(
        accent,
        rgb.map((channel) => parseInt(channel, 16) / 255),
      );
      loaded = index;
      render(t, x, y, index);
    };
    return render;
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
    my = 0;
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
        if (slow > 15 && quality > .75) {
          quality = Math.max(.75, quality * .84);
          slow = 0;
          resize();
        }
      }
      draw(t, x, y, world);
    }
    if (playing) start();
  }
  function start() {
    if (!frame && draw) frame = requestAnimationFrame(tick);
  }
  function resize() {
    const ratio =
      Math.min(Math.max(1.25, devicePixelRatio), 2,
        Math.sqrt(3600000 / Math.max(1, canvas.clientWidth * canvas.clientHeight))) *
      (playing ? quality : 1);
    canvas.width = Math.round(canvas.clientWidth * ratio);
    canvas.height = Math.round(canvas.clientHeight * ratio);
    draw?.(t, x, y, world);
  }
  function setPlay(value) {
    playing = value;
    resize();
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
    resize();
    change(0);
  });
  function change(dir) {
    world = (world + dir + planets.length) % planets.length;
    const planet = planets[world];
    document.querySelector('#name').textContent = planet.name;
    document.querySelector('#number').textContent = String(world + 1).padStart(2, '0');
    document.documentElement.style.setProperty('--accent', planet.accent);
    hero.dataset.world = world;
    hero.style.setProperty('--still', 'url(assets/' + planet.map + '.webp)');
    canvas.classList.remove('ready');
    pause.hidden = !draw;
    if (draw) {
      const index = world;
      draw.load(index).catch((error) => {
        if (index === world) {
          pause.hidden = true;
          console.warn('Usando a imagem estática', error);
        }
      });
    }
    start();
  }
  // Um gesto horizontal troca o planeta sem interceptar a rolagem vertical.
  let touch = null;
  hero.addEventListener('touchstart', (event) => {
    touch = event.touches.length === 1 && !event.target.closest('a, button, nav')
      ? event.touches[0] : null;
  }, { passive: true });
  hero.addEventListener('touchcancel', () => { touch = null; });
  hero.addEventListener('touchend', (event) => {
    if (!touch) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - touch.clientX;
    const dy = end.clientY - touch.clientY;
    touch = null;
    if (Math.abs(dx) > 58 && Math.abs(dx) > 2 * Math.abs(dy)) change(dx < 0 ? 1 : -1);
  }, { passive: true });
  change(0);
  document.querySelector('.worlds').addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      change(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  document.querySelector('#prev').onclick = () => change(-1);
  document.querySelector('#next').onclick = () => change(1);
})();
