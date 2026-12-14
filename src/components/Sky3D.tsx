import React, { useEffect, useRef } from 'react';

/**
 * WebGL 3D backdrop for the journey: a perspective terrain with
 * scrolling ridges, a drifting star field and a moving sun/moon.
 * Falls back to nothing (the CSS Sky remains underneath) when WebGL
 * is unavailable.
 */

interface Sky3DProps {
  mode: 'flight' | 'train' | 'bus';
  weather?: 'clear' | 'rain' | 'cloudy';
  /** 0..1 progress through the session, drives camera speed. */
  progress?: number;
  className?: string;
}

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAG = `
precision mediump float;
varying vec2 vUv;
uniform float uTime;
uniform float uPhase;
uniform float uSpeed;
uniform float uHorizon;
uniform float uRain;

float hash(float n) { return fract(sin(n) * 43758.5453123); }

float ridge(float x, float seed) {
  return (sin(x * 1.7 + seed) * 0.5 + sin(x * 3.9 + seed * 2.1) * 0.3
        + sin(x * 8.3 + seed * 4.7) * 0.2) * 0.5 + 0.5;
}

vec3 palette(float p) {
  if (p < 0.5) {
    return mix(vec3(0.05, 0.07, 0.16), vec3(0.36, 0.23, 0.41), p * 2.0);
  }
  return mix(vec3(0.36, 0.23, 0.41), vec3(0.94, 0.66, 0.33), (p - 0.5) * 2.0);
}

void main() {
  vec2 uv = vUv;
  float h = uHorizon;
  vec3 skyTop = palette(uPhase) * 0.75;
  vec3 skyLow = palette(min(1.0, uPhase + 0.35));
  vec3 col = mix(skyLow, skyTop, smoothstep(h, 1.0, uv.y));

  // Ground plane below the horizon.
  if (uv.y < h) {
    float depth = (h - uv.y) / h;
    float z = 1.0 / (depth * 9.0 + 0.25);
    float gx = (uv.x - 0.5) * z * 1.6 + uTime * uSpeed;
    float band = ridge(gx, 1.7) * 0.55 + ridge(gx * 2.3 + 11.0, 4.3) * 0.45;
    float ridgeY = h - band * 0.26 * z;
    float g = smoothstep(ridgeY - 0.004, ridgeY + 0.004, uv.y);
    vec3 far = mix(vec3(0.10, 0.14, 0.22), vec3(0.05, 0.07, 0.12), depth);
    vec3 near = mix(vec3(0.16, 0.22, 0.30), vec3(0.06, 0.09, 0.15), depth * 0.6);
    vec3 ground = mix(near, far, clamp(g * 0.8 + depth * 0.3, 0.0, 1.0));
    // subtle grid lines for a vector-dashboard look
    float line = abs(fract(gx * 0.6) - 0.5);
    ground += vec3(0.03, 0.08, 0.11) * smoothstep(0.48, 0.5, line) * (1.0 - depth);
    col = mix(ground, col, smoothstep(ridgeY - 0.02, ridgeY + 0.03, uv.y));
  }

  // Stars above the horizon at night.
  float night = smoothstep(0.55, 0.9, uPhase);
  if (uv.y > h) {
    vec2 sp = uv * vec2(120.0, 70.0);
    float cell = hash(floor(sp.x) + floor(sp.y) * 57.0);
    float star = step(0.996, cell) * smoothstep(0.9, 1.0, fract(sin((sp.x + sp.y) * 12.9898) * 43758.5453));
    col += vec3(0.85, 0.92, 1.0) * star * night * 0.9;
  }

  // Rain streaks.
  if (uRain > 0.5) {
    float rx = fract((uv.x * 60.0) + uTime * 2.5 + floor(uv.y * 3.0));
    float ry = fract(uv.y * 26.0 - uTime * 3.2);
    col += vec3(0.55, 0.65, 0.8) * smoothstep(0.985, 1.0, rx) * smoothstep(0.2, 0.0, ry) * 0.5;
  }

  // Vignette.
  float v = smoothstep(0.0, 0.75, length(uv - 0.5));
  col *= 1.0 - v * 0.45;

  gl_FragColor = vec4(col, 1.0);
}`;

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

export const Sky3D: React.FC<Sky3DProps> = ({ mode, weather = 'clear', progress = 0, className }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const progressRef = useRef(progress);
  progressRef.current = progress;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext('webgl', { antialias: false, alpha: false });
    if (!gl) return;

    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW
    );

    const aPos = gl.getAttribLocation(program, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uTime = gl.getUniformLocation(program, 'uTime');
    const uPhase = gl.getUniformLocation(program, 'uPhase');
    const uSpeed = gl.getUniformLocation(program, 'uSpeed');
    const uHorizon = gl.getUniformLocation(program, 'uHorizon');
    const uRain = gl.getUniformLocation(program, 'uRain');

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.floor(canvas.clientWidth * dpr);
      const h = Math.floor(canvas.clientHeight * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
    };
    resize();
    window.addEventListener('resize', resize);

    let raf = 0;
    const start = performance.now();
    const phaseBase = (() => {
      const hr = new Date().getHours();
      return Math.min(1, Math.max(0, (hr - 6) / 16));
    })();

    const draw = (now: number) => {
      resize();
      const t = reduceMotion ? 0 : (now - start) / 1000;
      const phase = Math.min(1, Math.max(0, phaseBase + progressRef.current * 0.25));

      gl.useProgram(program);
      gl.uniform1f(uTime, t);
      gl.uniform1f(uPhase, phase);
      gl.uniform1f(uSpeed, mode === 'flight' ? 0.35 : mode === 'train' ? 0.55 : 0.42);
      gl.uniform1f(uHorizon, mode === 'flight' ? 0.34 : 0.42);
      gl.uniform1f(uRain, weather === 'rain' ? 1 : 0);

      gl.drawArrays(gl.TRIANGLES, 0, 3);

      if (!reduceMotion) {
        raf = requestAnimationFrame(draw);
      }
    };
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [mode, weather]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={className ?? 'pointer-events-none fixed inset-0 z-0 h-full w-full opacity-80'}
    />
  );
};
