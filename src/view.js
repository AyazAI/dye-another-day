// Shows the cloth. The shader is given what each block printed and, for the stage before and the stage
// after, the colour of every way the blocks can overlap. It mixes those and adds the weave and the light.
const VERT = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a,0.,1.); }`;
const FRAG = `#version 300 es
precision highp float;
uniform sampler2D mask; uniform vec2 res, size, mid; uniform vec4 field; uniform float scale, turn, flipField, t, time, sway, bare;
uniform int kind; uniform vec4 A[8], B[8];
out vec4 o;
float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ return noise(p)*.5+noise(p*2.1+7.)*.3+noise(p*4.3+3.)*.2; }
vec4 mixed(vec4 c[8], vec3 m){
  vec4 a=mix(c[0],c[1],m.x), b=mix(c[2],c[3],m.x), d=mix(c[4],c[5],m.x), e=mix(c[6],c[7],m.x);
  return mix(mix(a,b,m.y), mix(d,e,m.y), m.z); }
void main(){
  vec2 px = vec2(gl_FragCoord.x, res.y-gl_FragCoord.y) - res*.5;
  if (turn > .5) px = vec2(px.y, -px.x);
  vec2 p = px/scale + mid;
  // a slow swell, as if hung on a line
  float ph = p.x*1.05 + p.y*.5 - time*1.3, ph2 = p.x*.47 - p.y*.8 - time*.8;
  p.y += sway*.07*(sin(ph)+.6*sin(ph2)); p.x += sway*.035*cos(ph2);
  float light = 1. + sway*(.12*cos(ph)+.09*cos(ph2));
  vec2 inset = min(p, size-p); float d = min(inset.x, inset.y), aa = 1./scale;
  float edge = smoothstep(-aa, aa, d + .012*(noise(p*9.)-.5));
  float sh = bare > .5 ? 0. : smoothstep(.2, 0., length(max(max(-p+vec2(.05,.05), p-size-vec2(.03,.07)), 0.)))*.3;
  if (edge <= 0.) { o = vec4(0.,0.,0.,sh); return; }
  vec3 m = texture(mask, p/size).rgb;
  vec2 f = p-field.xy;
  if (flipField > .5 && f.x>0. && f.y>0. && f.x<field.z && f.y<field.w) m.z = clamp(1.-m.x-m.y-m.z,0.,1.);
  vec4 a = mixed(A,m), b = mixed(B,m), c;
  float done, green = 0.;
  if (kind == 1) { // printing: one press at a time, column by column
    vec2 cell = floor(p-fract(field.xy)); vec2 n = ceil(size)+1.;
    done = step((cell.x+1. + (cell.y+1.)/n.y)/n.x, t);
  } else if (kind == 2) { // into the vat, then the air turns green to blue
    float at = p.x/size.x + .035*(fbm(p*1.6)-.5), front = t*1.75;
    done = smoothstep(0., .02, front-at);
    float took = smoothstep(.06,.3,length(a.rgb-b.rgb));
    green = done*took*(1.-smoothstep(.06,.62,front-at+.1*(noise(p*2.)-.5)));
  } else { done = smoothstep(0.,.16, t*1.3 - p.x/size.x - .12*(fbm(p*1.3)-.5)*step(.001,t)*step(t,.999)); if (t>=1.) done=1.; }
  if (t<=0.) done=0.; if (t>=1.) { done=1.; green=0.; }
  c = mix(a,b,done);
  c.rgb = mix(c.rgb, mix(vec3(.55,.58,.22), vec3(.16,.42,.42), smoothstep(1.,.2,green)), green*.92);
  float deep = 1.-dot(c.rgb,vec3(.33));
  c.rgb *= 1. + (fbm(p*2.3)-.5)*.16*deep + (noise(p*26.)-.5)*.09;            // dye never takes evenly
  c.rgb *= 1. + c.a*((noise(p*60.)-.5)*.3 + (noise(p*17.)-.5)*.2);            // wet mud
  float close = smoothstep(110., 420., scale);                                  // threads, once you are near enough
  vec2 w = p*68.; float over = mod(floor(w.x)+floor(w.y),2.); vec2 q = fract(w)-.5;
  float thread = mix(1.-q.x*q.x*1.9, 1.-q.y*q.y*1.9, over)*(.9+.16*hash(floor(mix(w.xy, w.yx, over))));
  c.rgb *= mix(1., thread*1.09, close*.42);
  c.rgb *= light;
  o = vec4(c.rgb*edge, mix(sh,1.,edge));
}`;

export function makeView(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: true });
  if (!gl) return null;
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(prog, 'a'), 2, gl.FLOAT, false, 0, 0);
  const at = (n) => gl.getUniformLocation(prog, n), u = {};
  for (const n of ['res', 'size', 'mid', 'field', 'scale', 'turn', 'flipField', 't', 'time', 'sway', 'kind', 'bare', 'A', 'B']) u[n] = at(n);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  return {
    maxSize: Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), 4096),
    load(source) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    },
    draw(s) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(u.res, canvas.width, canvas.height); gl.uniform2f(u.size, s.plan.w, s.plan.h);
      gl.uniform2f(u.mid, s.mid[0], s.mid[1]);
      gl.uniform4f(u.field, s.plan.field.x, s.plan.field.y, s.plan.field.w, s.plan.field.h);
      gl.uniform1f(u.scale, s.scale); gl.uniform1f(u.turn, s.turn ? 1 : 0); gl.uniform1f(u.flipField, s.redField ? 1 : 0);
      gl.uniform1f(u.t, s.t); gl.uniform1f(u.time, s.time); gl.uniform1f(u.sway, s.sway); gl.uniform1f(u.bare, s.bare ? 1 : 0);
      gl.uniform1i(u.kind, { print: 1, dip: 2 }[s.kind] || 0);
      gl.uniform4fv(u.A, s.before); gl.uniform4fv(u.B, s.after);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
