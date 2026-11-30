import React, { Suspense, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import {
  OrbitControls,
  Html,
  ContactShadows,
  Sparkles,
  Environment,
  Lightformer,
  useGLTF,
} from '@react-three/drei';
import * as THREE from 'three';
import { useEnergy } from '../../context/EnergyContext';
import {
  createSolarPanelTexture,
  createGrassTexture,
  createPavingStoneTexture,
} from './proceduralTextures';

interface SolarSceneProps {
  panelCount: number;
  inverterKw: number;
  batteryKwh: number;
  dailyGenKwh: number;
  sunHour?: number; // 6 to 18
}

const FlowStream: React.FC<{
  points: [number, number, number][];
  color: string;
  reducedMotion: boolean;
  active?: boolean;
}> = ({ points, color, reducedMotion, active = true }) => {
  const curve = useMemo(
    () => new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))),
    [points]
  );
  const tubeGeo = useMemo(() => new THREE.TubeGeometry(curve, 36, 0.022, 8, false), [curve]);
  const refs = useRef<(THREE.Mesh | null)[]>([]);

  useFrame(({ clock }) => {
    if (!active || reducedMotion) return;
    const t = clock.getElapsedTime() * 0.52;
    for (let i = 0; i < 6; i++) {
      const m = refs.current[i];
      if (!m) continue;
      m.position.copy(curve.getPointAt((t + i / 6) % 1));
    }
  });

  if (!active) return null;

  return (
    <group>
      <mesh geometry={tubeGeo}>
        <meshBasicMaterial color={color} transparent opacity={0.32} />
      </mesh>
      {!reducedMotion &&
        Array.from({ length: 6 }).map((_, i) => (
          <mesh
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
          >
            <sphereGeometry args={[0.048, 10, 10]} />
            <meshBasicMaterial color={color} />
          </mesh>
        ))}
    </group>
  );
};

const SolarHouseBase: React.FC = () => {
  const { scene } = useGLTF('/models/house.glb');

  const normalized = useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });

    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const targetScale = 3.6 / maxDim;

    clone.scale.setScalar(targetScale);
    clone.position.set(
      -center.x * targetScale - 0.85,
      -box.min.y * targetScale,
      -center.z * targetScale
    );
    return clone;
  }, [scene]);

  return <primitive object={normalized} />;
};

const SolarCommercialShopBase: React.FC = () => (
  <group position={[-0.85, 0, 0]}>
    <mesh position={[0, 0.06, 0]} receiveShadow>
      <boxGeometry args={[3.3, 0.1, 2.5]} />
      <meshStandardMaterial color="#1e2430" roughness={0.6} />
    </mesh>
    <mesh position={[0, 1.0, -1.15]} castShadow receiveShadow>
      <boxGeometry args={[3.3, 1.8, 0.14]} />
      <meshStandardMaterial color="#273142" roughness={0.75} />
    </mesh>
    <mesh position={[-1.58, 1.0, 0]} castShadow receiveShadow>
      <boxGeometry args={[0.14, 1.8, 2.45]} />
      <meshStandardMaterial color="#273142" roughness={0.75} />
    </mesh>
    <mesh position={[1.58, 1.0, 0]} castShadow receiveShadow>
      <boxGeometry args={[0.14, 1.8, 2.45]} />
      <meshStandardMaterial color="#273142" roughness={0.75} />
    </mesh>
    <mesh position={[0, 1.98, 0]} castShadow>
      <boxGeometry args={[3.5, 0.14, 2.65]} />
      <meshStandardMaterial color="#11131a" metalness={0.5} roughness={0.35} />
    </mesh>
    <mesh position={[0, 1.76, 1.28]}>
      <boxGeometry args={[2.9, 0.3, 0.1]} />
      <meshStandardMaterial color="#0f172a" />
    </mesh>
    <mesh position={[0, 1.76, 1.34]}>
      <boxGeometry args={[2.6, 0.16, 0.02]} />
      <meshBasicMaterial color="#E2B96F" />
    </mesh>
    <mesh position={[-0.4, 0.85, 1.2]}>
      <boxGeometry args={[2.0, 1.4, 0.04]} />
      <meshPhysicalMaterial color="#e0f2fe" transparent opacity={0.28} roughness={0.05} />
    </mesh>
    {[-1.0, -0.45].map((x, i) => (
      <mesh key={i} position={[x, 0.62, -0.75]} castShadow>
        <boxGeometry args={[0.42, 1.05, 0.4]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.6} roughness={0.25} />
      </mesh>
    ))}
    <pointLight position={[0, 1.65, 0.2]} intensity={1.4} distance={4.5} color="#fef3c7" />
  </group>
);

const SolarSystemModel: React.FC<SolarSceneProps> = ({
  panelCount,
  inverterKw,
  batteryKwh,
  dailyGenKwh,
  sunHour = 12,
}) => {
  const { reducedMotion, consumerMode } = useEnergy();
  const [hovered, setHovered] = useState<string | null>(null);
  const displayPanels = Math.min(12, Math.max(4, panelCount));
  const solarTex = useMemo(() => createSolarPanelTexture(), []);
  const grassTex = useMemo(() => createGrassTexture(), []);
  const pavingTex = useMemo(() => createPavingStoneTexture(), []);

  // Sun arc from 6 AM to 6 PM
  const sunProgress = Math.max(0, Math.min(1, (sunHour - 6) / 12));
  const sunAngle = sunProgress * Math.PI;
  const sunX = -Math.cos(sunAngle) * 5.2;
  const sunY = Math.max(1.2, Math.sin(sunAngle) * 4.8 + 0.8);
  const sunIntensity = Math.max(0.2, Math.sin(sunAngle));

  return (
    <group position={[0, -0.7, 0]}>
      {/* Dynamic 3D Sun Orb & Sunlight */}
      <group position={[sunX, sunY, -1.8]}>
        <mesh>
          <sphereGeometry args={[0.32, 24, 24]} />
          <meshBasicMaterial color="#fde047" />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.46, 24, 24]} />
          <meshBasicMaterial color="#fbbf24" transparent opacity={0.22} />
        </mesh>
        <directionalLight
          intensity={1.5 * sunIntensity + 0.35}
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          color="#fffbeb"
        />
      </group>

      {/* Realistic Grounded Landscape Base */}
      <mesh position={[0, -0.14, 0]} receiveShadow>
        <boxGeometry args={[7.6, 0.24, 5.4]} />
        <meshStandardMaterial color="#0d131f" metalness={0.35} roughness={0.65} />
      </mesh>
      <mesh position={[0, -0.01, 0]} receiveShadow>
        <boxGeometry args={[7.2, 0.04, 5.0]} />
        <meshStandardMaterial map={grassTex} roughness={0.95} />
      </mesh>
      <mesh position={[1.6, 0.015, 0.1]} receiveShadow>
        <boxGeometry args={[2.2, 0.03, 3.6]} />
        <meshStandardMaterial map={pavingTex} roughness={0.85} />
      </mesh>
      {/* Garden Trees */}
      <group position={[-3.0, 0, 1.7]}>
        <mesh position={[0, 0.45, 0]} castShadow>
          <cylinderGeometry args={[0.06, 0.09, 0.9, 8]} />
          <meshStandardMaterial color="#3e2723" roughness={0.95} />
        </mesh>
        <mesh position={[0, 1.05, 0]} castShadow>
          <dodecahedronGeometry args={[0.42, 1]} />
          <meshStandardMaterial color="#1b4332" roughness={0.9} />
        </mesh>
      </group>

      {/* Real 3D House or Commercial Shop Underneath Solar Array */}
      {consumerMode === 'commercial' ? (
        <SolarCommercialShopBase />
      ) : (
        <Suspense fallback={null}>
          <SolarHouseBase />
        </Suspense>
      )}

      {/* Elevated 3D Rooftop Solar Array */}
      <group
        position={[-0.85, 2.25, -0.05]}
        rotation={[0.25, 0, 0]}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered('panels');
        }}
        onPointerOut={() => setHovered(null)}
      >
        {[-0.85, 0, 0.85].map((z, i) => (
          <mesh key={i} position={[0, -0.025, z]}>
            <boxGeometry args={[2.95, 0.035, 0.05]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.2} />
          </mesh>
        ))}
        {Array.from({ length: displayPanels }).map((_, idx) => {
          const row = Math.floor(idx / 4);
          const col = idx % 4;
          const x = -1.08 + col * 0.72;
          const z = -0.85 + row * 0.85;
          return (
            <group key={idx} position={[x, 0.04, z]}>
              <mesh castShadow>
                <boxGeometry args={[0.66, 0.04, 0.78]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} />
              </mesh>
              <mesh position={[0, 0.026, 0]}>
                <boxGeometry args={[0.6, 0.015, 0.72]} />
                <meshStandardMaterial
                  map={solarTex}
                  emissive="#10b981"
                  emissiveIntensity={hovered === 'panels' ? 0.55 : 0.2 * sunIntensity}
                  metalness={0.7}
                  roughness={0.14}
                />
              </mesh>
            </group>
          );
        })}
      </group>

      {/* 3D Hybrid Inverter with Heatsink Fins & LCD */}
      <group
        position={[1.55, 0.85, -0.85]}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered('inverter');
        }}
        onPointerOut={() => setHovered(null)}
      >
        <mesh position={[0, -0.45, 0]} castShadow>
          <boxGeometry args={[0.12, 0.9, 0.12]} />
          <meshStandardMaterial color="#334155" metalness={0.7} />
        </mesh>
        <mesh castShadow>
          <boxGeometry args={[0.48, 0.8, 0.28]} />
          <meshPhysicalMaterial
            color="#e2e8f0"
            metalness={0.4}
            roughness={0.22}
            clearcoat={0.6}
          />
        </mesh>
        {/* 3D Cooling Fins */}
        {[-0.16, -0.08, 0, 0.08, 0.16].map((x, i) => (
          <mesh key={i} position={[x, -0.22, 0.15]}>
            <boxGeometry args={[0.025, 0.28, 0.04]} />
            <meshStandardMaterial color="#64748b" metalness={0.8} />
          </mesh>
        ))}
        {/* Digital Display */}
        <mesh position={[0, 0.16, 0.145]}>
          <boxGeometry args={[0.28, 0.18, 0.015]} />
          <meshBasicMaterial color="#10b981" />
        </mesh>
        <Html position={[0, 0.65, 0]} center distanceFactor={8}>
          <div className="px-2.5 py-1 rounded-lg bg-[#060913]/90 border border-white/15 text-[10px] font-mono-num text-[#F8FAFC] whitespace-nowrap pointer-events-none">
            {inverterKw} kW Hybrid Inverter
          </div>
        </Html>
      </group>

      {/* 3D Modular LiFePO4 Battery Tower */}
      <group
        position={[1.55, 0.58, 0.85]}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered('battery');
        }}
        onPointerOut={() => setHovered(null)}
      >
        {[0, 0.34, 0.68].map((y, i) => (
          <group key={i} position={[0, y - 0.28, 0]}>
            <mesh castShadow>
              <boxGeometry args={[0.46, 0.28, 0.64]} />
              <meshPhysicalMaterial
                color="#cbd5e1"
                metalness={0.45}
                roughness={0.25}
                clearcoat={0.5}
              />
            </mesh>
            <mesh position={[0.235, 0, 0]}>
              <boxGeometry args={[0.02, 0.1, 0.42]} />
              <meshBasicMaterial color="#38bdf8" />
            </mesh>
          </group>
        ))}
        <Html position={[0, 0.82, 0]} center distanceFactor={8}>
          <div className="px-2.5 py-1 rounded-lg bg-[#060913]/90 border border-sky-400/40 text-[10px] font-mono-num text-sky-400 whitespace-nowrap pointer-events-none">
            {batteryKwh} kWh LiFePO4 Bank
          </div>
        </Html>
      </group>

      {/* Grid Tie Pylon */}
      <group position={[2.95, 0, 0]}>
        <mesh position={[0, 1.25, 0]} castShadow>
          <cylinderGeometry args={[0.06, 0.1, 2.5, 12]} />
          <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.28} />
        </mesh>
        <mesh position={[0, 2.3, 0]}>
          <boxGeometry args={[0.72, 0.07, 0.07]} />
          <meshStandardMaterial color="#a855f7" emissive="#a855f7" emissiveIntensity={0.85} />
        </mesh>
      </group>

      <Html position={[-0.85, 2.85, 0]} center distanceFactor={8}>
        <div className="px-2.5 py-1 rounded-lg bg-[#060913]/90 border border-emerald-400/40 text-[10px] font-mono-num text-emerald-400 whitespace-nowrap pointer-events-none">
          {panelCount} Panels • {(dailyGenKwh * sunIntensity).toFixed(1)} kWh/day @ {sunHour}:00
        </div>
      </Html>

      <FlowStream
        points={[
          [0.1, 2.15, -0.4],
          [0.85, 1.55, -0.65],
          [1.55, 0.9, -0.85],
        ]}
        color="#10b981"
        reducedMotion={reducedMotion}
        active={sunIntensity > 0.15}
      />
      <FlowStream
        points={[
          [1.55, 0.65, -0.7],
          [1.55, 0.65, 0.0],
          [1.55, 0.65, 0.7],
        ]}
        color="#38bdf8"
        reducedMotion={reducedMotion}
      />
      <FlowStream
        points={[
          [1.75, 0.9, -0.75],
          [2.35, 1.55, -0.35],
          [2.95, 2.25, 0],
        ]}
        color="#a855f7"
        reducedMotion={reducedMotion}
      />
    </group>
  );
};

export const SolarEnvironment3D: React.FC<SolarSceneProps> = (props) => {
  const { reducedMotion } = useEnergy();
  return (
    <div className="w-full h-full min-h-[380px]">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [5.6, 3.8, 5.8], fov: 39 }}
        gl={{
          alpha: true,
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.18,
        }}
      >
        <ambientLight intensity={0.42} />
        <hemisphereLight args={['#bae6fd', '#1e293b', 0.42]} />
        <pointLight position={[-3, 4, 2]} intensity={0.75} color="#10b981" />
        <pointLight position={[3, 2, 3]} intensity={0.65} color="#38bdf8" />
        <Environment resolution={256}>
          <Lightformer form="rect" intensity={2} position={[0, 6, 3]} scale={[8, 2, 1]} color="#bae6fd" />
          <Lightformer form="rect" intensity={1.5} position={[-5, 3, -2]} scale={[5, 3, 1]} color="#10b981" />
        </Environment>
        {!reducedMotion && <Sparkles count={35} scale={10} size={1.5} speed={0.2} color="#10b981" />}
        <SolarSystemModel {...props} />
        <ContactShadows position={[0, -0.82, 0]} opacity={0.48} scale={11} blur={2.2} />
        <OrbitControls
          enablePan={false}
          minDistance={4.4}
          maxDistance={10.5}
          minPolarAngle={Math.PI / 6}
          maxPolarAngle={Math.PI / 2.15}
          autoRotate={!reducedMotion}
          autoRotateSpeed={0.45}
        />
      </Canvas>
    </div>
  );
};
