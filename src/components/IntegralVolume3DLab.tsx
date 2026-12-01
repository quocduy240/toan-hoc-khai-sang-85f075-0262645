import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ChevronLeft, ChevronRight, Layers, RotateCcw } from 'lucide-react';
import type { Lang } from '../types/app';
import {
  INTEGRAL_SOLID_DEFS,
  type IntegralSolidType,
} from '../data/interactiveMathScripts';
import {
  createDepthPrepassMesh,
  createDepthSplitCircle,
  createDepthSplitPolyline,
} from '../utils/depthHiddenLine';
import { MathFormula } from './MathFormula';

interface IntegralVolume3DLabProps {
  lang?: Lang;
  height?: number;
}

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function disposeGroup(root: THREE.Object3D) {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.LineSegments) {
      obj.geometry?.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => m?.dispose());
    }
  });
}

export function IntegralVolume3DLab({ lang = 'vi', height = 340 }: IntegralVolume3DLabProps) {
  const [solidType, setSolidType] = useState<IntegralSolidType>('parabola_square');
  const [sliceCount, setSliceCount] = useState<number>(12);
  const [probeT, setProbeT] = useState<number>(0.48);
  const [showEnvelope, setShowEnvelope] = useState<boolean>(true);
  const [activeStepIdx, setActiveStepIdx] = useState<number>(0);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({ solidType, sliceCount, probeT, showEnvelope });
  stateRef.current = { solidType, sliceCount, probeT, showEnvelope };

  const sceneApiRef = useRef<{
    rebuild: () => void;
    requestRender: () => void;
    resetCamera: () => void;
  } | null>(null);

  const solidDef = useMemo(
    () => INTEGRAL_SOLID_DEFS.find((d) => d.id === solidType) || INTEGRAL_SOLID_DEFS[0],
    [solidType]
  );

  // Compute Riemann Midpoint Sum & Active Probe Cross-Section Area
  const stats = useMemo(() => {
    const { a, b, areaAt, exactVolume } = solidDef;
    const dx = (b - a) / sliceCount;
    let riemannSum = 0;
    for (let i = 0; i < sliceCount; i++) {
      const xm = a + (i + 0.5) * dx;
      riemannSum += areaAt(xm) * dx;
    }
    const probeX = a + probeT * (b - a);
    const probeArea = areaAt(probeX);
    const errorPct = (Math.abs(riemannSum - exactVolume) / Math.max(1e-6, exactVolume)) * 100;
    return { dx, riemannSum, probeX, probeArea, errorPct };
  }, [solidDef, sliceCount, probeT]);

  const applyStep = (idx: number) => {
    const safeIdx = Math.max(0, Math.min(solidDef.steps.length - 1, idx));
    const st = solidDef.steps[safeIdx];
    setActiveStepIdx(safeIdx);
    setSliceCount(st.sliceCount);
    setProbeT(st.probeT);
    setShowEnvelope(st.showEnvelope);
  };

  // Initialize Three.js WebGL scene ONCE
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const w = Math.max(300, mount.clientWidth || 560);
    const h = Math.max(260, mount.clientHeight || height);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf4f7fb);
    scene.fog = new THREE.Fog(0xf4f7fb, 18, 42);

    const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 100);
    camera.position.set(5.4, 4.1, 6.2);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    scene.add(new THREE.HemisphereLight(0xdbeafe, 0x94a3b8, 0.95));
    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.45);
    keyLight.position.set(7, 10, 6);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.65);
    rimLight.position.set(-7, 5, -6);
    scene.add(rimLight);

    // Subtle ground grid
    const grid = new THREE.GridHelper(12, 12, 0x94a3b8, 0xcbd5e1);
    grid.position.y = -0.02;
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.45;
    scene.add(grid);

    // Main Ox axis along X
    const oxGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-3.2, 0, 0),
      new THREE.Vector3(3.4, 0, 0),
    ]);
    scene.add(new THREE.Line(oxGeo, new THREE.LineBasicMaterial({ color: 0xc8102e })));

    const dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.9, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 3.2;
    controls.maxDistance = 18;
    controls.update();

    let disposed = false;
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;

    const afterDraw = (cb: () => void) => {
      try {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } catch {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const moved = controls.update();
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (!disposed && (renderDirty || (moved && controls.enableDamping))) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    const rebuild = () => {
      disposeGroup(dynamicGroup);
      dynamicGroup.clear();

      const { solidType: kind, sliceCount: N, probeT: pT, showEnvelope: envelope } = stateRef.current;

      const sliceMat = new THREE.MeshPhysicalMaterial({
        color: 0x2563eb,
        transparent: true,
        opacity: 0.36,
        roughness: 0.22,
        metalness: 0.05,
        clearcoat: 0.4,
        side: THREE.DoubleSide,
        depthWrite: false,
      });

      const sliceEdgeMat = new THREE.LineBasicMaterial({
        color: 0x1e3a8a,
        transparent: true,
        opacity: 0.42,
      });

      const probeMat = new THREE.MeshPhysicalMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 0.25,
        transparent: true,
        opacity: 0.72,
        roughness: 0.2,
        side: THREE.DoubleSide,
        depthWrite: false,
      });

      const probeOutlineMat = new THREE.LineBasicMaterial({
        color: 0xb45309,
        depthTest: false,
      });

      if (kind === 'parabola_square') {
        // x in [0, 4] mapped to world X in [-2, 2]
        const a = 0;
        const b = 4;
        const dx = (b - a) / N;
        const xToW = (x: number) => x - 2;

        // Draw Riemann square slabs
        for (let i = 0; i < N; i++) {
          const xm = a + (i + 0.5) * dx;
          const side = Math.sqrt(Math.max(0.01, 4 * xm - xm * xm));
          const boxGeo = new THREE.BoxGeometry(dx * 0.94, side, side);
          const mesh = new THREE.Mesh(boxGeo, sliceMat);
          mesh.position.set(xToW(xm), side / 2, 0);
          dynamicGroup.add(mesh);

          if (N <= 20) {
            const edges = new THREE.LineSegments(new THREE.EdgesGeometry(boxGeo), sliceEdgeMat);
            edges.position.copy(mesh.position);
            dynamicGroup.add(edges);
          }
        }

        // Smooth curved envelope + Depth-buffered dashed hidden arcs
        if (envelope) {
          const topLeftPts: THREE.Vector3[] = [];
          const topRightPts: THREE.Vector3[] = [];
          const baseLeftPts: THREE.Vector3[] = [];
          const baseRightPts: THREE.Vector3[] = [];
          for (let i = 0; i <= 48; i++) {
            const x = (i / 48) * 4;
            const side = Math.sqrt(Math.max(0, 4 * x - x * x));
            const wx = xToW(x);
            topLeftPts.push(new THREE.Vector3(wx, side, -side / 2));
            topRightPts.push(new THREE.Vector3(wx, side, side / 2));
            baseLeftPts.push(new THREE.Vector3(wx, 0, -side / 2));
            baseRightPts.push(new THREE.Vector3(wx, 0, side / 2));
          }
          dynamicGroup.add(createDepthSplitPolyline(topLeftPts, { visibleColor: 0x0f2d52 }));
          dynamicGroup.add(createDepthSplitPolyline(topRightPts, { visibleColor: 0x0f2d52 }));
          dynamicGroup.add(createDepthSplitPolyline(baseLeftPts, { visibleColor: 0x0f2d52 }));
          dynamicGroup.add(createDepthSplitPolyline(baseRightPts, { visibleColor: 0x0f2d52 }));
        }

        // Highlighted active probe cross-section square at probeX
        const px = a + pT * (b - a);
        const pSide = Math.sqrt(Math.max(0.02, 4 * px - px * px));
        const probeGeo = new THREE.PlaneGeometry(pSide, pSide);
        probeGeo.rotateY(Math.PI / 2);
        const probeMesh = new THREE.Mesh(probeGeo, probeMat);
        probeMesh.position.set(xToW(px), pSide / 2, 0);
        probeMesh.renderOrder = 14;
        dynamicGroup.add(probeMesh);

        const outline = new THREE.LineSegments(new THREE.EdgesGeometry(probeGeo), probeOutlineMat);
        outline.position.copy(probeMesh.position);
        outline.renderOrder = 16;
        dynamicGroup.add(outline);
      } else if (kind === 'revolution_sqrt') {
        // y = sqrt(x) rotated around Ox (x in [0, 4] -> world X in [-2, 2], centered at y=1.8)
        const a = 0;
        const b = 4;
        const dx = (b - a) / N;
        const xToW = (x: number) => x - 2;
        const axisY = 1.9;

        // Smooth Lathe envelope with GPU Depth Pre-pass for solid/dashed circles!
        if (envelope) {
          const lathePts: THREE.Vector2[] = [];
          for (let i = 0; i <= 36; i++) {
            const x = (i / 36) * 4;
            lathePts.push(new THREE.Vector2(Math.sqrt(x), x));
          }
          const latheGeo = new THREE.LatheGeometry(lathePts, 44);
          // Lathe revolves around Y; rotate so axis aligns with +X starting at world x=-2
          latheGeo.rotateZ(-Math.PI / 2);
          latheGeo.translate(-2, axisY, 0);

          dynamicGroup.add(createDepthPrepassMesh(latheGeo.clone()));

          const shellMesh = new THREE.Mesh(
            latheGeo,
            new THREE.MeshPhysicalMaterial({
              color: 0x0f2d52,
              transparent: true,
              opacity: 0.16,
              roughness: 0.18,
              clearcoat: 0.7,
              side: THREE.DoubleSide,
              depthWrite: false,
            })
          );
          shellMesh.renderOrder = 4;
          dynamicGroup.add(shellMesh);

          // Depth-split circular rim at x = 4 (automatically dashed on back half!)
          dynamicGroup.add(
            createDepthSplitCircle({
              radius: 2,
              center: new THREE.Vector3(2, axisY, 0),
              plane: 'yz',
              segments: 64,
              options: { visibleColor: 0x0f2d52, hiddenColor: 0x475569, autoDashed: true },
            })
          );

          // Upper generating curve y = sqrt(x)
          const genPts: THREE.Vector3[] = [];
          for (let i = 0; i <= 40; i++) {
            const x = (i / 40) * 4;
            genPts.push(new THREE.Vector3(xToW(x), axisY + Math.sqrt(x), 0));
          }
          dynamicGroup.add(
            new THREE.Line(
              new THREE.BufferGeometry().setFromPoints(genPts),
              new THREE.LineBasicMaterial({ color: 0xc8102e })
            )
          );
        }

        // Riemann cylindrical disks
        for (let i = 0; i < N; i++) {
          const xm = a + (i + 0.5) * dx;
          const r = Math.sqrt(Math.max(0.01, xm));
          const cylGeo = new THREE.CylinderGeometry(r, r, dx * 0.92, 32);
          cylGeo.rotateZ(Math.PI / 2);
          const disk = new THREE.Mesh(cylGeo, sliceMat);
          disk.position.set(xToW(xm), axisY, 0);
          disk.renderOrder = 5;
          dynamicGroup.add(disk);
        }

        // Active probe circular cross-section
        const px = a + pT * (b - a);
        const pr = Math.sqrt(Math.max(0.04, px));
        const discGeo = new THREE.CircleGeometry(pr, 44);
        discGeo.rotateY(Math.PI / 2);
        const probeDisc = new THREE.Mesh(discGeo, probeMat);
        probeDisc.position.set(xToW(px), axisY, 0);
        probeDisc.renderOrder = 14;
        dynamicGroup.add(probeDisc);

        dynamicGroup.add(
          createDepthSplitCircle({
            radius: pr,
            center: new THREE.Vector3(xToW(px), axisY, 0),
            plane: 'yz',
            segments: 56,
            options: { visibleColor: 0xb45309, hiddenColor: 0xd97706, autoDashed: true },
          })
        );
      } else {
        // Cylinder Wedge: base is semicircle x in [-2, 2], z in [0, sqrt(4 - x^2)], right-isosceles triangle cross-section
        const a = -2;
        const b = 2;
        const dx = (b - a) / N;

        for (let i = 0; i < N; i++) {
          const xm = a + (i + 0.5) * dx;
          const yLen = Math.sqrt(Math.max(0.02, 4 - xm * xm));
          const triShape = new THREE.Shape();
          triShape.moveTo(0, 0);
          triShape.lineTo(yLen, 0);
          triShape.lineTo(yLen, yLen);
          triShape.closePath();

          const extrudeGeo = new THREE.ExtrudeGeometry(triShape, {
            depth: dx * 0.92,
            bevelEnabled: false,
          });
          // Map shape (z, y) & extrude along X
          extrudeGeo.rotateY(-Math.PI / 2);
          const mesh = new THREE.Mesh(extrudeGeo, sliceMat);
          mesh.position.set(xm + dx * 0.46, 0, -yLen * 0.35);
          dynamicGroup.add(mesh);
        }

        if (envelope) {
          const baseArc: THREE.Vector3[] = [];
          const ridgeArc: THREE.Vector3[] = [];
          for (let i = 0; i <= 48; i++) {
            const x = -2 + (i / 48) * 4;
            const yLen = Math.sqrt(Math.max(0, 4 - x * x));
            baseArc.push(new THREE.Vector3(x, 0, yLen * 0.65));
            ridgeArc.push(new THREE.Vector3(x, yLen, yLen * 0.65));
          }
          dynamicGroup.add(createDepthSplitPolyline(baseArc, { visibleColor: 0x0f2d52 }));
          dynamicGroup.add(createDepthSplitPolyline(ridgeArc, { visibleColor: 0x0f2d52 }));
        }

        // Active triangular slice at probeX
        const px = a + pT * (b - a);
        const py = Math.sqrt(Math.max(0.04, 4 - px * px));
        const z0 = -py * 0.35;
        const triGeo = new THREE.BufferGeometry();
        triGeo.setAttribute(
          'position',
          new THREE.Float32BufferAttribute(
            [px, 0, z0, px, 0, z0 + py, px, py, z0 + py],
            3
          )
        );
        triGeo.computeVertexNormals();
        const probeTri = new THREE.Mesh(triGeo, probeMat);
        probeTri.renderOrder = 14;
        dynamicGroup.add(probeTri);

        const outlinePts = [
          new THREE.Vector3(px, 0, z0),
          new THREE.Vector3(px, 0, z0 + py),
          new THREE.Vector3(px, py, z0 + py),
          new THREE.Vector3(px, 0, z0),
        ];
        const triOutline = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(outlinePts),
          probeOutlineMat
        );
        triOutline.renderOrder = 16;
        dynamicGroup.add(triOutline);
      }
    };

    const resetCamera = () => {
      camera.position.set(5.4, 4.1, 6.2);
      controls.target.set(0, 0.9, 0);
      controls.update();
      requestRender();
    };

    const onControlChange = () => requestRender();
    controls.addEventListener('change', onControlChange);

    const ro = new ResizeObserver(() => {
      if (disposed || !mount) return;
      const nw = Math.max(260, mount.clientWidth);
      const nh = Math.max(220, mount.clientHeight);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
      requestRender();
    });
    ro.observe(mount);

    sceneApiRef.current = { rebuild, requestRender, resetCamera };
    rebuild();
    if (!isSoftwareGl) renderer.compile(scene, camera);
    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      disposeGroup(dynamicGroup);
      envTarget.dispose();
      renderer.dispose();
      sceneApiRef.current = null;
    };
  }, [height]);

  useEffect(() => {
    sceneApiRef.current?.rebuild();
    sceneApiRef.current?.requestRender();
  }, [solidType, sliceCount, probeT, showEnvelope]);

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden text-slate-900">
      {/* Header Bar */}
      <div className="px-4 py-2.5 bg-[#0F2D52] text-white flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold tracking-tight">
            {lang === 'vi'
              ? 'Thể Tích Vật Thể Theo Thiết Diện & Tổng Riemann 3D'
              : '3D Cross-Section Integral Volume & Riemann Slicer'}
          </p>
          <p className="text-[11px] text-slate-300">
            Lớp 12 · Ứng dụng Tích phân V = ∫ S(x)dx · Depth-Buffer nét liền/nét đứt mặt cong
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {INTEGRAL_SOLID_DEFS.map((def) => (
            <button
              key={def.id}
              type="button"
              onClick={() => {
                setSolidType(def.id);
                setActiveStepIdx(0);
                setSliceCount(def.steps[0].sliceCount);
                setProbeT(def.steps[0].probeT);
              }}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                solidType === def.id
                  ? 'bg-[#C8102E] text-white'
                  : 'bg-white/10 text-slate-200 hover:bg-white/20'
              }`}
            >
              {def.id === 'parabola_square'
                ? 'Thiết diện vuông'
                : def.id === 'revolution_sqrt'
                  ? 'Khối tròn xoay Ox'
                  : 'Nêm hình trụ'}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* LEFT: 3D WebGL Viewport + Live Riemann Readouts */}
        <div className="lg:col-span-7 flex flex-col border-b lg:border-b-0 lg:border-r border-slate-200">
          <div className="relative bg-[#F4F7FB]">
            <div
              ref={mountRef}
              style={{ height: `${height}px` }}
              className="w-full select-none overflow-hidden"
              aria-label="Mô phỏng 3D lát cắt thể tích tích phân"
            />
            <div className="absolute top-2.5 left-2.5 pointer-events-none max-w-[75%]">
              <div className="bg-white/95 border border-slate-200 rounded-lg px-2.5 py-1.5 shadow-sm">
                <p className="text-[11px] font-bold text-[#0F2D52]">{solidDef.titleVi}</p>
                <p className="text-[10px] text-slate-600 mt-0.5">{solidDef.subtitleVi}</p>
              </div>
            </div>
            <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowEnvelope((v) => !v)}
                className={`px-2 py-1 rounded-md text-[10px] font-semibold border cursor-pointer inline-flex items-center gap-1 ${
                  showEnvelope
                    ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                <Layers className="w-3 h-3" />
                <span>Vỏ bao</span>
              </button>
              <button
                type="button"
                onClick={() => sceneApiRef.current?.resetCamera()}
                className="p-1 rounded-md bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer"
                title="Đặt lại góc nhìn"
                aria-label="Đặt lại góc nhìn"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Sliders & Riemann Convergence Strip */}
          <div className="p-3.5 bg-[#F8FAFC] border-t border-slate-200 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                <div className="flex justify-between text-[11px] font-semibold text-slate-700 mb-1">
                  <span>Số lát cắt tích phân (N)</span>
                  <span className="font-mono text-[#0F2D52] tabular-nums">
                    {sliceCount} lát (Δx = {stats.dx.toFixed(2)})
                  </span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={40}
                  step={1}
                  value={sliceCount}
                  onChange={(e) => setSliceCount(Number(e.target.value))}
                  className="w-full accent-[#0F2D52] cursor-pointer"
                />
              </div>

              <div className="bg-white p-2.5 rounded-lg border border-amber-200">
                <div className="flex justify-between text-[11px] font-semibold text-amber-900 mb-1">
                  <span>Trượt lát cắt màu hổ phách (x₀)</span>
                  <span className="font-mono tabular-nums">
                    x₀ = {stats.probeX.toFixed(2)} · S = {stats.probeArea.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.08}
                  max={0.92}
                  step={0.02}
                  value={probeT}
                  onChange={(e) => setProbeT(Number(e.target.value))}
                  className="w-full accent-amber-600 cursor-pointer"
                />
              </div>
            </div>

            {/* Quantitative Convergence Metrics */}
            <div className="grid grid-cols-3 gap-2 text-center bg-white p-2.5 rounded-lg border border-slate-200 tabular-nums">
              <div>
                <p className="text-[10px] text-slate-500 font-medium">Tổng N lát (Riemann)</p>
                <p className="text-sm font-mono font-bold text-[#0F2D52]">
                  {stats.riemannSum.toFixed(3)}
                </p>
              </div>
              <div className="border-x border-slate-200">
                <p className="text-[10px] text-slate-500 font-medium">Tích phân chính xác</p>
                <p className="text-sm font-mono font-bold text-[#C8102E]">
                  {solidDef.exactVolume.toFixed(3)}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500 font-medium">Sai số xấp xỉ</p>
                <p className="text-sm font-mono font-bold text-emerald-700">
                  {stats.errorPct.toFixed(2)}%
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT: Synchronized Proof Script + Formulas */}
        <div className="lg:col-span-5 p-4 bg-white flex flex-col justify-between gap-3">
          <div className="space-y-3">
            <div className="p-3 bg-[#F8FAFC] border border-slate-200 rounded-lg space-y-1.5">
              <p className="text-[11px] font-semibold text-slate-500">Thiết diện & Công thức tích phân</p>
              <div className="overflow-x-auto">
                <MathFormula latex={solidDef.areaFormulaLatex} />
              </div>
              <div className="overflow-x-auto pt-1 text-[#0F2D52]">
                <MathFormula latex={solidDef.volumeFormulaLatex} />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-[#0F2D52]">
                  Kịch bản giảng từng bước ({solidDef.steps.length} bước)
                </h4>
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    disabled={activeStepIdx === 0}
                    onClick={() => applyStep(activeStepIdx - 1)}
                    className="p-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                    aria-label="Bước trước"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-[11px] font-mono text-slate-600 px-1 tabular-nums">
                    {activeStepIdx + 1}/{solidDef.steps.length}
                  </span>
                  <button
                    type="button"
                    disabled={activeStepIdx === solidDef.steps.length - 1}
                    onClick={() => applyStep(activeStepIdx + 1)}
                    className="p-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                    aria-label="Bước tiếp theo"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                {solidDef.steps.map((st, idx) => {
                  const active = idx === activeStepIdx;
                  return (
                    <button
                      key={st.stepNumber}
                      type="button"
                      onClick={() => applyStep(idx)}
                      className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-baseline gap-2">
                        <span
                          className={`text-[11px] font-mono font-bold tabular-nums ${
                            active ? 'text-amber-300' : 'text-[#C8102E]'
                          }`}
                        >
                          0{st.stepNumber}.
                        </span>
                        <span className="text-xs font-semibold leading-snug">{st.titleVi}</span>
                      </div>
                      {active && (
                        <div className="mt-2 pt-2 border-t border-white/15 space-y-2">
                          <p className="text-[11px] text-slate-200 leading-relaxed">
                            {st.explanationVi}
                          </p>
                          <div className="bg-white/10 rounded px-2 py-1.5 overflow-x-auto text-white">
                            <MathFormula latex={st.formulaLatex} />
                          </div>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <p className="text-[11px] text-slate-500 pt-2 border-t border-slate-100 leading-relaxed">
            Kéo chuột xoay 360° quanh trục Ox để thấy từng lát thiết diện mỏng ghép thành vật thể trơn mượt khi tăng N.
          </p>
        </div>
      </div>
    </div>
  );
}
