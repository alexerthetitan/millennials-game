// The 16 °C sting: one second of old-TV static ("purici") over the whole screen, drawn by a fragment shader
// (black-and-white snow, a vertical roll, horizontal tear lines), no video file. The TV and every phone start it on
// the server's `sting` event, so all screens hit it together. A tiny canvas scaled up: the snow should be coarse.
const fragment = /* glsl */ `
precision mediump float;
uniform float time;
uniform vec2 size;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 uv = gl_FragCoord.xy / size;
  // Vertical roll: the picture slips upward, with a dark bar where the frames meet.
  float roll = fract(uv.y + time * 1.7);
  float bar = smoothstep(.0, .06, roll) * smoothstep(1., .94, roll);
  // Tear lines: some rows are shoved sideways for a few frames.
  float row = floor(uv.y * 48.);
  float tear = step(.9, hash(vec2(row, floor(time * 14.)))) * (hash(vec2(row, 3.)) - .5) * .35;
  vec2 cell = floor(vec2((uv.x + tear) * size.x, roll * size.y));
  float snow = hash(cell + floor(time * 60.) * 17.);
  float line = .82 + .18 * sin(roll * size.y * 3.1416);
  gl_FragColor = vec4(vec3(snow * line * bar), 1.);
}`;

/** M-009: how black the calm flip is at `t` (0-1 of its length): in over the first 35 %, out over the last 25 %. */
export const fadeLevel = (t: number) => Math.max(0, Math.min(1, t / .35, (1 - t) / .25));

export function createStatic(host: HTMLElement) {
  const canvas = document.createElement('canvas');
  canvas.className = 'static';
  canvas.width = 256;
  canvas.height = 144;
  // Not `hidden`: both pages style their canvases `display: block`, which beats the [hidden] rule.
  canvas.style.display = 'none';
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', zIndex: '40',
    imageRendering: 'pixelated', pointerEvents: 'none' });
  host.append(canvas);
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  let draw: (seconds: number) => void = () => {};
  let release = () => {};
  const setup = (gl: WebGLRenderingContext) => {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, 'attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }'],
      [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, 'p');
    gl.linkProgram(program);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const time = gl.getUniformLocation(program, 'time');
    gl.uniform2f(gl.getUniformLocation(program, 'size'), canvas.width, canvas.height);
    // Compiled and drawn once now, so the sting itself starts on the frame the event arrives.
    draw = (seconds) => { gl.uniform1f(time, seconds); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    draw(0);
  };
  if (gl) {
    setup(gl);
    // This small context can be lost with the page's main one (a GPU process restart): take it back and build
    // the program again, or a later sting would be a second of black.
    let released = false;
    canvas.addEventListener('webglcontextlost', (event) => {
      if (released) return;
      event.preventDefault();
      draw = () => {};
    });
    canvas.addEventListener('webglcontextrestored', () => { if (!released) setup(gl); });
    release = () => { released = true; gl.getExtension('WEBGL_lose_context')?.loseContext(); };
  } else {
    // No second WebGL context to spare: plain random pixels from a 2D canvas.
    const ctx = canvas.getContext('2d')!;
    const image = ctx.createImageData(canvas.width, canvas.height);
    draw = () => {
      for (let i = 0; i < image.data.length; i += 4) {
        image.data[i] = image.data[i + 1] = image.data[i + 2] = Math.random() * 255;
        image.data[i + 3] = 255;
      }
      ctx.putImageData(image, 0, 0);
    };
  }
  // M-009: without static, a plain black sheet that fades in and out over the same time.
  const black = document.createElement('div');
  black.className = 'fade-black';
  black.setAttribute('aria-hidden', 'true');
  Object.assign(black.style, { position: 'absolute', inset: '0', zIndex: '40', background: '#000', opacity: '0', display: 'none', pointerEvents: 'none' });
  host.append(black);
  let frame = 0;
  let playing = false;

  /** Show the static for `ms` (`calm`: fade to black and back instead). Resolves when it is gone. */
  function play(ms: number, calm = false) {
    if (playing) return Promise.resolve();
    playing = true;
    const sheet = calm ? black : canvas;
    sheet.style.display = 'block';
    const paint = (elapsed: number) => {
      if (calm) black.style.opacity = String(fadeLevel(elapsed / ms));
      else draw(elapsed / 1000);
    };
    const start = performance.now();
    // For the sync check (tests and the tester): when this screen started its sting, in wall-clock ms.
    canvas.dataset.startedAt = String(Date.now());
    return new Promise<void>((done) => {
      const step = (now: number) => {
        const elapsed = now - start;
        if (elapsed >= ms) {
          sheet.style.display = 'none';
          playing = false;
          done();
          return;
        }
        paint(elapsed);
        frame = requestAnimationFrame(step);
      };
      paint(0);
      frame = requestAnimationFrame(step);
    });
  }
  return { play, dispose() { cancelAnimationFrame(frame); playing = false; release(); canvas.remove(); black.remove(); } };
}
