const canvas = document.getElementById('glCanvas');
const gl = canvas.getContext('webgl2', {
  // antialias: true,
  // preserveDrawingBuffer: false,
});

if (!gl) {
  console.error('context creation failed');
  alert('browser issue');
}

const vertexSrc = `#version 300 es
precision mediump float;

in vec2 position;
out vec2 v_uv;

void main() {
    v_uv = position * 0.5 + 0.5;
    gl_Position = vec4(position, 0.0, 1.0);
}
`;

const fragSrc = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 f_color;

uniform vec2  u_resolution;
uniform float u_time;
uniform float u_split;        // 0 = one orb, 1 = fully split into two
uniform float u_orbit;        // accumulated orbit angle (radians)
uniform vec3  cameraPos;
uniform mat3  cameraRotation;
uniform vec3  orbPos;
uniform float fogDensity;
uniform vec3  fogColor;

const float ORB_RADIUS = 1.8;
const float WAVE_AMP   = 0.1;
const int   MAX_STEPS  = 90;
const float MAX_DIST   = 90.0;
const float SURF_EPS   = 0.009;
const float PI         = 3.14159265;

const float DITHER_LEVELS = 4.0;  // color steps per channel (lower = crunchier)
const float DITHER_SCALE  = 1.0;  // dither cell size in canvas pixels
const vec3 BASE   = vec3(0.835, 0.0, 0.282);    // #D50048
const vec3 SHADOW = vec3(0.208, 0.208, 0.208);  // #353535

float bayer8(ivec2 p) {
    p &= 7;
    int x = p.x;
    int y = p.y ^ x;
    int b = ((y & 1) << 5) | ((x & 1) << 4)
          | ((y & 2) << 2) | ((x & 2) << 1)
          | ((y & 4) >> 1) | ((x & 4) >> 2);
    return (float(b) + 0.5) / 64.0;
}

float smin(float a, float b, float k) {
    float h = max(k - abs(a - b), 0.0) / k;
    return min(a, b) - h * h * k * 0.25;
}

float wave(vec3 q) {
    float energy = 1.0 + 2.5 * sin(PI * u_split);
    float w = sin(q.y * 3.0 + u_time * 2.0)
            * sin(q.x * 3.0 - u_time * 1.5)
            * sin(q.z * 3.0 + u_time * 1.0);
    return w * WAVE_AMP * energy;
}

float blob(vec3 p, vec3 center, float r) {
    vec3 q = p - center;
    return length(q) - r + wave(q);
}

float sceneSDF(vec3 p) {
    vec3 right = cameraRotation[0];
    vec3 up    = cameraRotation[2];
    vec3 fwd   = cameraRotation[1];
    vec3 axis  = normalize(cos(u_orbit) * right
                         + sin(u_orbit) * (fwd * 0.8 + up * 0.6));
    float sep = u_split * 1.8;
    float r   = ORB_RADIUS * mix(1.0, 0.79, u_split);

    float a = blob(p, orbPos + axis * sep, r);
    float b = blob(p, orbPos - axis * sep, r);

    float k = mix(0.5, 0.7, sin(PI * u_split));
    return smin(a, b, k);
}

vec3 estimateNormal(vec3 p) {
    const vec2 k = vec2(1.0, -1.0);
    const float e = 0.0005;
    return normalize(
        k.xyy * sceneSDF(p + k.xyy * e) +
        k.yyx * sceneSDF(p + k.yyx * e) +
        k.yxy * sceneSDF(p + k.yxy * e) +
        k.xxx * sceneSDF(p + k.xxx * e)
    );
}

float rayMarch(vec3 ro, vec3 rd) {
    float t = 0.0;
    for (int i = 0; i < MAX_STEPS; i++) {
        float d = sceneSDF(ro + rd * t);
        if (d < SURF_EPS) return t;
        t += d * 0.8;
        if (t > MAX_DIST) break;
    }
    return -1.0;
}

void main() {
    vec2 uv = v_uv * 2.0 - 1.0;
    uv.x *= u_resolution.x / u_resolution.y;

    vec3 ro = cameraPos;
    vec3 rd = normalize(cameraRotation * vec3(uv, -1.0));

    float t = rayMarch(ro, rd);
    if (t < 0.0) {
        f_color = vec4(0.0);
        return;
    }

        vec3 p = ro + rd * t;
    vec3 n = estimateNormal(p);
    vec3 l = normalize(vec3(2.0, 3.0, 1.0));

    // 0 = full shadow, 1 = full base color (soft "half-lambert" falloff)
    float lit = smoothstep(0.3, 0.9, dot(n, l) * 0.5 + 0.5);

    // Ordered dither on the light amount, then map onto the two colors
    float steps  = DITHER_LEVELS - 1.0;
    float thresh = bayer8(ivec2(floor(gl_FragCoord.xy / DITHER_SCALE)));
    lit = floor(lit * steps + thresh) / steps;

    f_color = vec4(mix(SHADOW, BASE, lit), 1.0);
}
`;

function compileShader(type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error('Shader compile error: ' + log);
  }
  return shader;
}

const vertexShader = compileShader(gl.VERTEX_SHADER, vertexSrc);
const fragmentShader = compileShader(gl.FRAGMENT_SHADER, fragSrc);

const program = gl.createProgram();
gl.attachShader(program, vertexShader);
gl.attachShader(program, fragmentShader);
gl.linkProgram(program);
if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
  throw new Error('Program link error: ' + gl.getProgramInfoLog(program));
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.floor(canvas.clientWidth * dpr);
  const h = Math.floor(canvas.clientHeight * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
    gl.viewport(0, 0, w, h);
  }
}

const vertices = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);

const vao = gl.createVertexArray();
gl.bindVertexArray(vao);

const vbo = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);

const posLoc = gl.getAttribLocation(program, 'position');
gl.enableVertexAttribArray(posLoc);
gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

gl.useProgram(program);
const U = (name) => gl.getUniformLocation(program, name);
const loc = {
  res: U('u_resolution'), time: U('u_time'), split: U('u_split'), orbit: U('u_orbit'),
  camPos: U('cameraPos'), camRot: U('cameraRotation'),
  orbPos: U('orbPos'), fogDensity: U('fogDensity'), fogColor: U('fogColor'),
};

// Split state: click toggles the target, the loop eases toward it
let split = 0;
let target = 0;
let lastMs = null;

// Orbit angle is integrated here (not computed from time in the shader) so
// the speed can ramp up and down with the split without the angle jumping
let orbit = 0;
const ORBIT_SPEED = 2.5; // radians/sec at full split

canvas.addEventListener('click', () => {
  target = target ? 0 : 1;
});

function frame(ms) {
  resize();
  const t = ms * 0.001;

  // Delta time, clamped so a background tab doesn't cause a jump
  const dt = lastMs === null ? 0 : Math.min((ms - lastMs) / 1000, 0.1);
  lastMs = ms;
  split += (target - split) * (1 - Math.exp(-dt * 3.0));
  orbit += dt * ORBIT_SPEED * split * split; // eases in as they separate

  gl.clearColor(1, 1, 1, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);

  gl.uniform2f(loc.res, canvas.width, canvas.height);
  gl.uniform1f(loc.time, t);
  gl.uniform1f(loc.split, split);
  gl.uniform1f(loc.orbit, orbit);
  gl.uniform3f(loc.camPos, 0, 0, 8);
  gl.uniformMatrix3fv(loc.camRot, false, [1, 0, 0, 0, 1, 0, 0, 0, 1]); // identity
  gl.uniform3f(loc.orbPos, 0, 0, 0);
  gl.uniform1f(loc.fogDensity, 0.02);
  gl.uniform3f(loc.fogColor, 1, 1, 1);

  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
