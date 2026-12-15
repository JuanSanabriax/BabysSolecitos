import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  createAfterDrawScheduler,
  createBoutiqueRenderer,
  createTagCanvasTexture,
  disposeSceneResources,
  isWebGLAvailable,
} from './threeUtils';
import { WebGLFallbackCard } from './WebGLFallbackCard';

interface HeroTagsSceneProps {
  storeName: string;
  onEnterShop: () => void;
}

const _targetPointer = new THREE.Vector2(0, 0);

function createRoundedTagShape(width: number, height: number, bevel = 0.14) {
  const hw = width / 2;
  const hh = height / 2;
  const s = new THREE.Shape();
  s.moveTo(-hw + bevel, -hh);
  s.lineTo(hw - bevel, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + bevel);
  s.lineTo(hw, hh - bevel * 1.4);
  s.lineTo(hw - bevel * 1.5, hh);
  s.lineTo(-hw + bevel * 1.5, hh);
  s.lineTo(-hw, hh - bevel * 1.4);
  s.lineTo(-hw, -hh + bevel);
  s.quadraticCurveTo(-hw, -hh, -hw + bevel, -hh);
  return s;
}

export const HeroTagsScene: React.FC<HeroTagsSceneProps> = ({
  storeName,
  onEnterShop,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const storeNameRef = useRef(storeName);
  const onEnterRef = useRef(onEnterShop);
  const [webglOk, setWebglOk] = useState(true);
  const [pullProgress, setPullProgress] = useState(0);

  storeNameRef.current = storeName;
  onEnterRef.current = onEnterShop;

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    if (!isWebGLAvailable()) {
      setWebglOk(false);
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      36,
      Math.max(1, mount.clientWidth) / Math.max(1, mount.clientHeight),
      0.1,
      50
    );
    camera.position.set(0, 0.1, 7.2);

    const bundle = createBoutiqueRenderer(mount, scene);
    const { renderer, isSoftwareGl } = bundle;
    const scheduler = createAfterDrawScheduler(renderer, isSoftwareGl);

    // Three-point warm boutique lighting
    const hemi = new THREE.HemisphereLight(0xfff5e8, 0xc9b098, 0.78);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffefd6, 1.15);
    keyLight.position.set(3.5, 5, 4.5);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xeecbb0, 0.75);
    rimLight.position.set(-4, 2, -3);
    scene.add(rimLight);

    // Root hanging rig
    const rigGroup = new THREE.Group();
    scene.add(rigGroup);

    // Top brushed brass bar
    const brassMat = new THREE.MeshPhysicalMaterial({
      color: 0xd3af78,
      metalness: 0.9,
      roughness: 0.22,
      clearcoat: 0.4,
    });
    const topBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 2.8, 16),
      brassMat
    );
    topBar.rotation.z = Math.PI / 2;
    topBar.position.set(0, 2.55, 0);
    rigGroup.add(topBar);

    const threadMat = new THREE.MeshStandardMaterial({
      color: 0xcab8a2,
      roughness: 0.9,
      metalness: 0.0,
    });

    // Helper to build a composite 4-part tag assembly (thread + grommet + card body + front graphic plate)
    const buildHangingTag = (opts: {
      x: number;
      y: number;
      z: number;
      rotZ: number;
      rotY: number;
      threadLen: number;
      cardMat: THREE.Material;
      frontTex: THREE.CanvasTexture;
    }) => {
      const pivot = new THREE.Group();
      pivot.position.set(opts.x, 2.55, opts.z);

      const thread = new THREE.Mesh(
        new THREE.CylinderGeometry(0.011, 0.011, opts.threadLen, 8),
        threadMat
      );
      thread.position.set(0, -opts.threadLen / 2, 0);
      pivot.add(thread);

      const tagGroup = new THREE.Group();
      tagGroup.position.set(0, -opts.threadLen - 1.05, 0);
      tagGroup.rotation.set(0, opts.rotY, opts.rotZ);

      const shape = createRoundedTagShape(1.55, 2.35, 0.16);
      const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.045,
        bevelEnabled: true,
        bevelThickness: 0.014,
        bevelSize: 0.014,
        bevelSegments: 3,
      });
      extrudeGeo.center();
      const bodyMesh = new THREE.Mesh(extrudeGeo, opts.cardMat);
      bodyMesh.castShadow = true;
      bodyMesh.receiveShadow = true;
      tagGroup.add(bodyMesh);

      // Printed front face plane offset cleanly to avoid z-fighting
      const facePlane = new THREE.Mesh(
        new THREE.PlaneGeometry(1.42, 2.18),
        new THREE.MeshStandardMaterial({
          map: opts.frontTex,
          roughness: 0.72,
          metalness: 0.04,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      );
      facePlane.position.z = 0.039;
      tagGroup.add(facePlane);

      // Brass eyelet grommet at top of tag
      const eyelet = new THREE.Mesh(
        new THREE.TorusGeometry(0.085, 0.022, 12, 24),
        brassMat
      );
      eyelet.position.set(0, 0.94, 0.025);
      tagGroup.add(eyelet);

      pivot.add(tagGroup);
      rigGroup.add(pivot);
      return { pivot, tagGroup };
    };

    const creamTex = createTagCanvasTexture(renderer, {
      brand: storeNameRef.current,
      subtitle: '100% ALGODÓN',
      footer: 'SUAVE · DESDE 0M',
      bgHex: '#F3E9D8',
      inkHex: '#3B2D26',
      accentHex: '#B88B4E',
    });

    const goldTex = createTagCanvasTexture(renderer, {
      brand: 'Rayito',
      subtitle: 'HIPOALERGÉNICO',
      footer: 'SUAVIDAD SOLAR',
      bgHex: '#D9B174',
      inkHex: '#3B2D26',
      accentHex: '#7A572A',
      isGold: true,
    });

    const creamMat = new THREE.MeshStandardMaterial({
      color: 0xefe3ce,
      roughness: 0.85,
      metalness: 0.02,
    });
    const goldMat = new THREE.MeshPhysicalMaterial({
      color: 0xd6ab6c,
      roughness: 0.36,
      metalness: 0.42,
      clearcoat: 0.25,
    });

    const leftTag = buildHangingTag({
      x: -0.52,
      y: 0.1,
      z: 0.18,
      rotZ: 0.07,
      rotY: 0.18,
      threadLen: 1.45,
      cardMat: creamMat,
      frontTex: creamTex,
    });

    const rightTag = buildHangingTag({
      x: 0.62,
      y: -0.1,
      z: -0.22,
      rotZ: -0.11,
      rotY: -0.24,
      threadLen: 1.72,
      cardMat: goldMat,
      frontTex: goldTex,
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Pointer & pull-down drag interaction
    let isDragging = false;
    let dragStartY = 0;
    let pullAmount = 0;
    let triggeredScroll = false;

    const onPointerMove = (e: PointerEvent) => {
      const rect = mount.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const ny = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      _targetPointer.set(
        THREE.MathUtils.clamp(nx, -1, 1),
        THREE.MathUtils.clamp(ny, -1, 1)
      );

      if (isDragging) {
        const dy = Math.max(0, e.clientY - dragStartY);
        pullAmount = THREE.MathUtils.clamp(dy / 160, 0, 1);
        setPullProgress(pullAmount);
        if (pullAmount >= 0.72 && !triggeredScroll) {
          triggeredScroll = true;
          isDragging = false;
          setPullProgress(0);
          pullAmount = 0;
          onEnterRef.current();
          window.setTimeout(() => {
            triggeredScroll = false;
          }, 900);
        }
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      dragStartY = e.clientY;
    };

    const onPointerUp = () => {
      isDragging = false;
      pullAmount = 0;
      setPullProgress(0);
    };

    const canvasEl = renderer.domElement;
    canvasEl.addEventListener('pointermove', onPointerMove);
    canvasEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
    };
    canvasEl.addEventListener('webglcontextlost', onContextLost);

    const onResize = () => {
      if (!mount) return;
      const w = Math.max(1, mount.clientWidth);
      const h = Math.max(1, mount.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(mount);

    const startTime = performance.now();
    let lastTime = startTime;
    let smoothX = 0;
    let smoothY = 0;
    let smoothPull = 0;
    let disposed = false;

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;
      const elapsed = (now - startTime) / 1000;

      smoothX = THREE.MathUtils.damp(smoothX, _targetPointer.x, 4.5, dt);
      smoothY = THREE.MathUtils.damp(smoothY, _targetPointer.y, 4.5, dt);
      smoothPull = THREE.MathUtils.damp(smoothPull, pullAmount, 8, dt);

      leftTag.pivot.rotation.z =
        Math.sin(elapsed * 1.15) * 0.04 + smoothX * 0.14;
      leftTag.pivot.rotation.x =
        Math.cos(elapsed * 0.9) * 0.025 - smoothY * 0.08;
      leftTag.tagGroup.rotation.y = 0.18 + smoothX * 0.25;

      rightTag.pivot.rotation.z =
        Math.cos(elapsed * 1.05 + 0.8) * 0.045 + smoothX * 0.11;
      rightTag.pivot.rotation.x =
        Math.sin(elapsed * 0.85) * 0.025 - smoothY * 0.06;
      rightTag.tagGroup.rotation.y = -0.24 + smoothX * 0.22;

      rigGroup.position.y = -smoothPull * 0.65;

      renderer.render(scene, camera);
      scheduler.scheduleNext(tick);
    };

    tick();

    return () => {
      disposed = true;
      scheduler.cancel();
      resizeObserver.disconnect();
      canvasEl.removeEventListener('pointermove', onPointerMove);
      canvasEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      canvasEl.removeEventListener('webglcontextlost', onContextLost);
      disposeSceneResources(scene);
      bundle.dispose();
    };
  }, []);

  if (!webglOk) {
    return (
      <WebGLFallbackCard
        title={storeName}
        subtitle="Etiquetas artesanales en tejido suave orgánico."
      />
    );
  }

  return (
    <div className="relative w-full h-full select-none">
      <div
        ref={mountRef}
        data-testid="hero-3d-canvas"
        className="w-full h-full cursor-grab active:cursor-grabbing touch-pan-y"
        aria-label="Escena 3D interactiva de etiquetas Babysolecito"
      />
      {pullProgress > 0.05 && (
        <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 text-xs font-medium text-[#766257] bg-[#FBF8F3]/95 px-3 py-1 rounded-full border border-[#3B2D26]/10">
          Sigue bajando para entrar a la tienda…
        </div>
      )}
    </div>
  );
};
