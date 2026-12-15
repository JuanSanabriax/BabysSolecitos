import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

export interface BoutiqueRendererBundle {
  renderer: THREE.WebGLRenderer;
  isSoftwareGl: boolean;
  envTexture: THREE.Texture;
  dispose: () => void;
}

export function createBoutiqueRenderer(
  mountEl: HTMLElement,
  scene: THREE.Scene
): BoutiqueRendererBundle {
  const isSoftwareGl = detectSoftwareGl();
  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    alpha: true,
    powerPreference: 'high-performance',
  });

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.94;
  renderer.setPixelRatio(
    isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
  );
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const width = Math.max(1, mountEl.clientWidth);
  const height = Math.max(1, mountEl.clientHeight);
  renderer.setSize(width, height, false);
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
  mountEl.appendChild(renderer.domElement);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envRenderTarget = pmremGenerator.fromScene(roomEnv, 0.04);
  const envTexture = envRenderTarget.texture;
  scene.environment = envTexture;
  roomEnv.dispose();
  pmremGenerator.dispose();

  return {
    renderer,
    isSoftwareGl,
    envTexture,
    dispose: () => {
      envRenderTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === mountEl) {
        mountEl.removeChild(renderer.domElement);
      }
    },
  };
}

export function createAfterDrawScheduler(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean
) {
  let frameId = 0;
  let disposed = false;

  const scheduleNext = (cb: () => void) => {
    if (disposed) return;
    if (!isSoftwareGl) {
      frameId = window.requestAnimationFrame(cb);
      return;
    }

    const gl = renderer.getContext() as WebGL2RenderingContext | null;
    if (!gl || typeof gl.fenceSync !== 'function') {
      frameId = window.setTimeout(cb, 80);
      return;
    }

    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 6);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 6);
  };

  const cancel = () => {
    disposed = true;
    window.cancelAnimationFrame(frameId);
    window.clearTimeout(frameId);
  };

  return { scheduleNext, cancel };
}

export function createCottonKnitBumpTexture(
  renderer: THREE.WebGLRenderer
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);

    for (let y = 0; y < 256; y += 8) {
      for (let x = 0; x < 256; x += 8) {
        ctx.fillStyle = (x + y) % 16 === 0 ? '#a8a8a8' : '#6b6b6b';
        ctx.beginPath();
        ctx.ellipse(x + 4, y + 4, 2.8, 3.6, 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 4);
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return texture;
}

function getColorLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 200;
  const r = parseInt(clean.slice(0, 2), 16) || 200;
  const g = parseInt(clean.slice(2, 4), 16) || 200;
  const b = parseInt(clean.slice(4, 6), 16) || 200;
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

export function createGarmentPatternTexture(
  renderer: THREE.WebGLRenderer,
  baseHex: string,
  pattern: 'liso' | 'rayas' | 'lunares' | 'flores'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 512, 512);

    const lum = getColorLuminance(baseHex);
    const isDark = lum < 140;

    // Soft organic Pima cotton weave grain
    for (let y = 0; y < 512; y += 8) {
      ctx.fillStyle = isDark
        ? 'rgba(255, 250, 240, 0.045)'
        : 'rgba(59, 45, 38, 0.032)';
      ctx.fillRect(0, y, 512, 2);
    }
    for (let x = 0; x < 512; x += 8) {
      ctx.fillStyle = isDark
        ? 'rgba(0, 0, 0, 0.06)'
        : 'rgba(255, 255, 255, 0.06)';
      ctx.fillRect(x, 0, 2, 512);
    }

    if (pattern === 'rayas') {
      const stripeColor = isDark
        ? 'rgba(250, 245, 236, 0.82)'
        : lum > 225
          ? 'rgba(130, 148, 178, 0.72)'
          : 'rgba(252, 249, 243, 0.88)';
      ctx.fillStyle = stripeColor;
      for (let y = 0; y < 512; y += 44) {
        ctx.fillRect(0, y, 512, 14);
      }
    } else if (pattern === 'lunares') {
      const dotColor = isDark
        ? 'rgba(252, 245, 234, 0.86)'
        : lum > 225
          ? 'rgba(148, 122, 98, 0.55)'
          : 'rgba(255, 252, 247, 0.86)';
      const step = 64;
      for (let row = 0; row * step < 512; row++) {
        for (let col = 0; col * step < 512; col++) {
          const offset = row % 2 === 1 ? step * 0.5 : 0;
          const cx = (col * step + offset) % 512;
          const cy = row * step + 28;
          ctx.fillStyle = dotColor;
          ctx.beginPath();
          ctx.arc(cx, cy, 10, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (pattern === 'flores') {
      const petalColors = isDark
        ? ['#F8DFDF', '#DFEAFA', '#F7E7C4']
        : ['#D87C87', '#89A4CE', '#E2A378'];
      const leafColor = isDark ? '#B9CEB8' : '#7D987B';
      const step = 96;
      for (let row = 0; row * step < 512; row++) {
        for (let col = 0; col * step < 512; col++) {
          const offset = row % 2 === 1 ? step * 0.5 : 0;
          const cx = (col * step + offset + 32) % 512;
          const cy = row * step + 42;
          const petalHex = petalColors[(row + col) % petalColors.length];

          // Tiny leaves
          ctx.fillStyle = leafColor;
          ctx.beginPath();
          ctx.ellipse(cx - 10, cy + 8, 6, 3, -0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(cx + 10, cy + 8, 6, 3, 0.5, 0, Math.PI * 2);
          ctx.fill();

          // 5 flower petals
          ctx.fillStyle = petalHex;
          for (let p = 0; p < 5; p++) {
            const angle = (p / 5) * Math.PI * 2;
            const px = cx + Math.cos(angle) * 7.5;
            const py = cy + Math.sin(angle) * 7.5;
            ctx.beginPath();
            ctx.arc(px, py, 5.2, 0, Math.PI * 2);
            ctx.fill();
          }

          // Honey center
          ctx.fillStyle = '#E6B86A';
          ctx.beginPath();
          ctx.arc(cx, cy, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return texture;
}

export function createWoodGrainTexture(
  renderer: THREE.WebGLRenderer
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#D8BA94';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 42; i++) {
      const y = (i / 42) * 256;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(130, 92, 54, 0.14)' : 'rgba(255, 244, 224, 0.18)';
      ctx.lineWidth = 2 + (i % 3);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(85, y + Math.sin(i) * 5, 170, y - Math.cos(i) * 5, 256, y);
      ctx.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return texture;
}

export function createTagCanvasTexture(
  renderer: THREE.WebGLRenderer,
  options: {
    brand: string;
    subtitle: string;
    footer: string;
    bgHex: string;
    inkHex: string;
    accentHex: string;
    isGold?: boolean;
  }
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 768;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    if (options.isGold) {
      const grad = ctx.createLinearGradient(0, 0, 512, 768);
      grad.addColorStop(0, '#E8C58E');
      grad.addColorStop(0.5, '#D7AB6A');
      grad.addColorStop(1, '#C5934F');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = options.bgHex;
    }
    ctx.fillRect(0, 0, 512, 768);

    // Subtle paper grain
    ctx.fillStyle = 'rgba(59, 45, 38, 0.035)';
    for (let i = 0; i < 400; i++) {
      const gx = (i * 73) % 512;
      const gy = (i * 137) % 768;
      ctx.fillRect(gx, gy, 2, 2);
    }

    // Inner hairline frame
    ctx.strokeStyle = options.isGold
      ? 'rgba(59, 45, 38, 0.42)'
      : 'rgba(166, 124, 70, 0.65)';
    ctx.lineWidth = 4;
    ctx.strokeRect(30, 30, 452, 708);

    // Sun crest motif at top center
    ctx.save();
    ctx.translate(256, 175);
    ctx.strokeStyle = options.inkHex;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.stroke();
    for (let r = 0; r < 12; r++) {
      const angle = (r / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * 34, Math.sin(angle) * 34);
      ctx.lineTo(Math.cos(angle) * 46, Math.sin(angle) * 46);
      ctx.stroke();
    }
    ctx.restore();

    // Brand wordmark
    ctx.fillStyle = options.inkHex;
    ctx.textAlign = 'center';
    ctx.font = 'italic 600 58px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(options.brand, 256, 334);

    // Divider line
    ctx.strokeStyle = options.accentHex;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(150, 376);
    ctx.lineTo(362, 376);
    ctx.stroke();

    // Subtitle
    ctx.font = '600 23px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = options.inkHex;
    ctx.fillText(options.subtitle, 256, 438);

    // Footer micro text
    ctx.font = '600 19px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = 'rgba(59, 45, 38, 0.85)';
    ctx.fillText(options.footer, 256, 650);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

export function createSoftShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(59, 45, 38, 0.28)');
    grad.addColorStop(0.55, 'rgba(59, 45, 38, 0.10)');
    grad.addColorStop(1, 'rgba(59, 45, 38, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function disposeSceneResources(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material];
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial;
        std.map?.dispose();
        std.bumpMap?.dispose();
        std.roughnessMap?.dispose();
        m.dispose();
      }
    }
  });
}
