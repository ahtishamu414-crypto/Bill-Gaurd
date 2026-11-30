import React, { Suspense, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  OrbitControls,
  Html,
  Float,
  Sparkles,
  ContactShadows,
  Environment,
  Lightformer,
  useGLTF,
} from '@react-three/drei';
import * as THREE from 'three';
import { Sun, Moon } from 'lucide-react';
import { useEnergy } from '../../context/EnergyContext';
import {
  createSolarPanelTexture,
  createGrassTexture,
  createPavingStoneTexture,
} from './proceduralTextures';

type CameraPreset = 'home' | 'solar' | 'battery' | 'grid';

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  home: { pos: [5.9, 4.1, 6.2], target: [0, 0.4, 0] },
  solar: { pos: [2.4, 4.8, 3.6], target: [-0.35, 2.1, -0.05] },
  battery: { pos: [3.8, 2.0, 3.2], target: [1.55, 0.65, 0.25] },
  grid: { pos: [4.8, 3.2, 2.5], target: [2.5, 1.4, -0.7] },
};

const CameraRig: React.FC<{ preset: CameraPreset; reducedMotion: boolean }> = ({
  preset,
  reducedMotion,
}) => {
  const { camera } = useThree();
  const targetPos = useMemo(() => new THREE.Vector3(...CAMERA_PRESETS[preset].pos), [preset]);

  useFrame((_, delta) => {
    if (reducedMotion) return;
    // Smoothly glide camera only right after preset change or gently settle
    if (camera.position.distanceTo(targetPos) > 0.08 && isPresetTransitioning.current) {
      camera.position.lerp(targetPos, Math.min(1, delta * 3.5));
    } else {
      isPresetTransitioning.current = false;
    }
  });

  const isPresetTransitioning = useRef(false);
  const prevPreset = useRef<CameraPreset>(preset);
  if (prevPreset.current !== preset) {
    prevPreset.current = preset;
    isPresetTransitioning.current = true;
  }

  return null;
};

interface EnergyFlowParticlesProps {
  points: [number, number, number][];
  color: string;
  speed?: number;
  count?: number;
  active?: boolean;
  reducedMotion?: boolean;
}

const EnergyFlowParticles: React.FC<EnergyFlowParticlesProps> = ({
  points,
  color,
  speed = 0.45,
  count = 8,
  active = true,
  reducedMotion = false,
}) => {
  const curve = useMemo(() => {
    const vectors = points.map((p) => new THREE.Vector3(...p));
    return new THREE.CatmullRomCurve3(vectors);
  }, [points]);

  const tubeGeo = useMemo(() => new THREE.TubeGeometry(curve, 40, 0.02, 8, false), [curve]);
  const meshRefs = useRef<(THREE.Mesh | null)[]>([]);

  useFrame(({ clock }) => {
    if (!active || reducedMotion) return;
    const t = clock.getElapsedTime() * speed;
    for (let i = 0; i < count; i++) {
      const mesh = meshRefs.current[i];
      if (!mesh) continue;
      const u = (t + i / count) % 1;
      mesh.position.copy(curve.getPointAt(u));
    }
  });

  if (!active) return null;

  return (
    <group>
      <mesh geometry={tubeGeo}>
        <meshBasicMaterial color={color} transparent opacity={0.28} />
      </mesh>
      {!reducedMotion &&
        Array.from({ length: count }).map((_, idx) => (
          <mesh
            key={idx}
            ref={(el) => {
              meshRefs.current[idx] = el;
            }}
          >
            <sphereGeometry args={[0.048, 10, 10]} />
            <meshBasicMaterial color={color} />
          </mesh>
        ))}
    </group>
  );
};

const RealHouseGLB: React.FC<{
  onSelectHome: () => void;
  onHoverHome: (hovering: boolean) => void;
}> = ({ onSelectHome, onHoverHome }) => {
  const { scene } = useGLTF('/models/house.glb');

  const { normalizedScene, roofY } = useMemo(() => {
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
    const targetScale = 3.85 / maxDim;

    clone.scale.setScalar(targetScale);
    clone.position.set(
      -center.x * targetScale - 0.35,
      -box.min.y * targetScale,
      -center.z * targetScale
    );

    const computedRoofY = size.y * targetScale;
    return { normalizedScene: clone, roofY: computedRoofY };
  }, [scene]);

  return (
    <group
      onPointerOver={(e) => {
        e.stopPropagation();
        onHoverHome(true);
      }}
      onPointerOut={() => onHoverHome(false)}
      onClick={(e) => {
        e.stopPropagation();
        onSelectHome();
      }}
    >
      <primitive object={normalizedScene} />
      <pointLight
        position={[-0.35, Math.max(0.8, roofY * 0.45), 0.3]}
        intensity={1.1}
        distance={4}
        color="#fef3c7"
      />
    </group>
  );
};

const CommercialShop3D: React.FC<{
  onSelectHome: () => void;
  onHoverHome: (hovering: boolean) => void;
}> = ({ onSelectHome, onHoverHome }) => {
  return (
    <group
      position={[-0.35, 0, 0]}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHoverHome(true);
      }}
      onPointerOut={() => onHoverHome(false)}
      onClick={(e) => {
        e.stopPropagation();
        onSelectHome();
      }}
    >
      {/* Shop Interior Floor */}
      <mesh position={[0, 0.06, 0]} receiveShadow>
        <boxGeometry args={[3.4, 0.1, 2.5]} />
        <meshStandardMaterial color="#1e2430" roughness={0.6} />
      </mesh>
      {/* Back & Side Walls */}
      <mesh position={[0, 1.05, -1.18]} castShadow receiveShadow>
        <boxGeometry args={[3.4, 1.9, 0.14]} />
        <meshStandardMaterial color="#273142" roughness={0.75} />
      </mesh>
      <mesh position={[-1.63, 1.05, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.14, 1.9, 2.5]} />
        <meshStandardMaterial color="#273142" roughness={0.75} />
      </mesh>
      <mesh position={[1.63, 1.05, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.14, 1.9, 2.5]} />
        <meshStandardMaterial color="#273142" roughness={0.75} />
      </mesh>
      {/* Roof Slab */}
      <mesh position={[0, 2.05, 0]} castShadow>
        <boxGeometry args={[3.65, 0.16, 2.75]} />
        <meshStandardMaterial color="#11131a" metalness={0.5} roughness={0.35} />
      </mesh>

      {/* Glowing Commercial Signboard Fascia */}
      <mesh position={[0, 1.82, 1.32]} castShadow>
        <boxGeometry args={[3.1, 0.34, 0.12]} />
        <meshStandardMaterial color="#0f172a" metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh position={[0, 1.82, 1.39]}>
        <boxGeometry args={[2.75, 0.18, 0.02]} />
        <meshBasicMaterial color="#E2B96F" />
      </mesh>

      {/* Glass Storefront Windows */}
      <mesh position={[-0.45, 0.88, 1.24]}>
        <boxGeometry args={[2.1, 1.45, 0.04]} />
        <meshPhysicalMaterial
          color="#e0f2fe"
          transparent
          opacity={0.28}
          roughness={0.05}
          reflectivity={0.95}
        />
      </mesh>
      {/* Glass Entrance Door */}
      <mesh position={[1.05, 0.85, 1.24]}>
        <boxGeometry args={[0.75, 1.4, 0.04]} />
        <meshPhysicalMaterial color="#bae6fd" transparent opacity={0.35} roughness={0.05} />
      </mesh>

      {/* Interior Display Beverage Chillers */}
      {[-1.1, -0.55].map((x, i) => (
        <group key={i} position={[x, 0.65, -0.78]}>
          <mesh castShadow>
            <boxGeometry args={[0.45, 1.1, 0.42]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.6} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0.05, 0.215]}>
            <boxGeometry args={[0.36, 0.85, 0.02]} />
            <meshBasicMaterial color="#bae6fd" />
          </mesh>
        </group>
      ))}

      {/* Interior POS Counter */}
      <mesh position={[0.6, 0.45, -0.25]} castShadow>
        <boxGeometry args={[1.1, 0.72, 0.48]} />
        <meshStandardMaterial color="#334155" roughness={0.5} />
      </mesh>
      <mesh position={[0.6, 0.94, -0.25]}>
        <boxGeometry args={[0.36, 0.24, 0.04]} />
        <meshBasicMaterial color="#38bdf8" />
      </mesh>

      {/* Warm Interior Shop Lighting */}
      <pointLight position={[0, 1.75, 0.2]} intensity={1.6} distance={5} color="#fef3c7" />
    </group>
  );
};

const SmartHomeModel: React.FC<{ timeMode: 'day' | 'night' }> = ({ timeMode }) => {
  const {
    telemetry,
    reducedMotion,
    selected3DNode,
    setSelected3DNode,
    hasSolar,
    hasBattery,
    gridOutage,
    consumerMode,
  } = useEnergy();
  const [hovered, setHovered] = useState<string | null>(null);

  const acFanRef = useRef<THREE.Group>(null);
  const solarGlowRef = useRef<THREE.MeshStandardMaterial>(null);
  const tree1Ref = useRef<THREE.Group>(null);
  const tree2Ref = useRef<THREE.Group>(null);
  const evPulseRef = useRef<THREE.MeshBasicMaterial>(null);
  const solarTex = useMemo(() => createSolarPanelTexture(), []);
  const grassTex = useMemo(() => createGrassTexture(), []);
  const pavingTex = useMemo(() => createPavingStoneTexture(), []);

  // Live 3D reaction to appliance load: higher kW -> faster AC fan & particle speed
  const loadFactor = Math.max(0.6, Math.min(2.4, telemetry.currentLoadKw / 1.5));

  useFrame(({ clock }) => {
    if (reducedMotion) return;
    const t = clock.getElapsedTime();
    if (acFanRef.current) acFanRef.current.rotation.z = t * (6.5 * loadFactor);
    if (solarGlowRef.current) {
      solarGlowRef.current.emissiveIntensity =
        (timeMode === 'day' ? 0.25 : 0.08) + Math.sin(t * 2.0) * 0.08;
    }
    if (tree1Ref.current) {
      tree1Ref.current.rotation.z = Math.sin(t * 1.1) * 0.03;
    }
    if (tree2Ref.current) {
      tree2Ref.current.rotation.z = Math.cos(t * 0.95) * 0.028;
    }
    if (evPulseRef.current) {
      evPulseRef.current.opacity =
        (timeMode === 'night' ? 0.75 : 0.35) + Math.sin(t * 3.0) * 0.25;
    }
  });

  const activeNode = hovered || selected3DNode;
  const handleSelect = (id: string) => setSelected3DNode(selected3DNode === id ? null : id);

  const nodeInfo: Record<string, { title: string; metric: string; color: string }> = {
    solar: {
      title: 'Monocrystalline PV Array',
      metric: `${telemetry.solarGenerationKw.toFixed(2)} kW Generating`,
      color: 'text-emerald-400 border-emerald-400/40',
    },
    battery: {
      title: 'LiFePO4 Battery & Hybrid Inverter',
      metric: `${telemetry.batteryPercent}% (${telemetry.batteryPowerKw >= 0 ? '+' : ''}${telemetry.batteryPowerKw} kW)`,
      color: 'text-sky-400 border-sky-400/40',
    },
    grid: {
      title: gridOutage ? 'DISCO Grid (LOAD SHEDDING)' : 'DISCO 11kV / 220V Grid Tie',
      metric: gridOutage
        ? '0.00 kW • Grid Offline'
        : `${Math.abs(telemetry.gridPowerKw).toFixed(2)} kW ${telemetry.gridPowerKw >= 0 ? 'Import' : 'Export'}`,
      color: gridOutage ? 'text-amber-400 border-amber-400/40' : 'text-purple-400 border-purple-400/40',
    },
    meter: {
      title: 'Bi-Directional Smart Meter',
      metric: 'AMI Telemetry Online',
      color: 'text-cyan-300 border-cyan-400/40',
    },
    ac: {
      title:
        consumerMode === 'commercial'
          ? 'Commercial Shop, Chillers & AC'
          : 'Smart Home & Appliances',
      metric: `${telemetry.currentLoadKw.toFixed(2)} kW Active Load`,
      color: 'text-slate-100 border-slate-300/40',
    },
  };

  const batteryHeight = Math.max(0.12, (telemetry.batteryPercent / 100) * 0.72);

  return (
    <group position={[0, -0.65, 0]}>
      {/* REALISTIC ARCHITECTURAL SITE: LAWN, DRIVEWAY, BOUNDARY WALL & TREES */}
      <mesh position={[0, -0.14, 0]} receiveShadow>
        <boxGeometry args={[7.4, 0.24, 6.0]} />
        <meshStandardMaterial color="#0d131f" metalness={0.35} roughness={0.65} />
      </mesh>
      {/* Organic Grass Lawn */}
      <mesh position={[-0.2, -0.01, 0]} receiveShadow>
        <boxGeometry args={[6.9, 0.04, 5.5]} />
        <meshStandardMaterial map={grassTex} roughness={0.95} metalness={0.0} />
      </mesh>
      {/* Interlocking Stone Driveway */}
      <mesh position={[1.4, 0.015, 1.55]} receiveShadow>
        <boxGeometry args={[2.3, 0.03, 2.2]} />
        <meshStandardMaterial map={pavingTex} roughness={0.85} metalness={0.05} />
      </mesh>
      {/* Modern Low Perimeter Boundary Wall & Warm Garden Bollards */}
      <mesh position={[-0.2, 0.22, -2.65]} castShadow receiveShadow>
        <boxGeometry args={[6.8, 0.44, 0.14]} />
        <meshStandardMaterial color="#273244" roughness={0.75} />
      </mesh>
      {[-2.4, -0.8, 0.8].map((x, i) => (
        <group key={i} position={[x, 0.22, 2.35]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.04, 0.045, 0.42, 10]} />
            <meshStandardMaterial color="#1e293b" metalness={0.6} />
          </mesh>
          <mesh position={[0, 0.22, 0]}>
            <cylinderGeometry args={[0.042, 0.042, 0.06, 10]} />
            <meshBasicMaterial color="#fde68a" />
          </mesh>
          <pointLight
            position={[0, 0.28, 0]}
            intensity={timeMode === 'night' ? 0.8 : 0.15}
            distance={2.2}
            color="#fde68a"
          />
        </group>
      ))}
      {/* Realistic Layered Garden Trees with Gentle Wind Sway */}
      {[
        [-2.75, 0, 1.85, tree1Ref],
        [-2.85, 0, -1.75, tree2Ref],
      ].map(([tx, ty, tz, refObj], idx) => (
        <group
          key={idx}
          ref={refObj as React.RefObject<THREE.Group>}
          position={[tx as number, ty as number, tz as number]}
        >
          <mesh position={[0, 0.45, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.09, 0.9, 8]} />
            <meshStandardMaterial color="#3e2723" roughness={0.95} />
          </mesh>
          <mesh position={[0, 1.05, 0]} castShadow>
            <dodecahedronGeometry args={[0.42, 1]} />
            <meshStandardMaterial color="#1b4332" roughness={0.9} />
          </mesh>
          <mesh position={[0.16, 1.28, 0.1]} castShadow>
            <dodecahedronGeometry args={[0.28, 1]} />
            <meshStandardMaterial color="#2d6a4f" roughness={0.9} />
          </mesh>
        </group>
      ))}

      {/* Sleek Modern EV Parked on Driveway */}
      <group position={[1.42, 0.14, 1.65]} rotation={[0, -0.18, 0]}>
        {/* Lower Chassis */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.72, 0.24, 1.48]} />
          <meshPhysicalMaterial color="#1e293b" metalness={0.75} roughness={0.2} clearcoat={0.9} />
        </mesh>
        {/* Cabin / Glass Roof */}
        <mesh position={[0, 0.19, -0.06]} castShadow>
          <boxGeometry args={[0.62, 0.18, 0.82]} />
          <meshPhysicalMaterial color="#0f172a" metalness={0.5} roughness={0.1} clearcoat={1} />
        </mesh>
        {/* Animated LED Headlights */}
        <mesh position={[-0.24, 0.02, 0.745]}>
          <boxGeometry args={[0.14, 0.04, 0.02]} />
          <meshBasicMaterial ref={evPulseRef} color="#e0f2fe" transparent opacity={0.85} />
        </mesh>
        <mesh position={[0.24, 0.02, 0.745]}>
          <boxGeometry args={[0.14, 0.04, 0.02]} />
          <meshBasicMaterial color="#e0f2fe" transparent opacity={0.85} />
        </mesh>
        {/* Wheels */}
        {[
          [-0.36, -0.08, 0.45],
          [0.36, -0.08, 0.45],
          [-0.36, -0.08, -0.45],
          [0.36, -0.08, -0.45],
        ].map(([wx, wy, wz], wi) => (
          <mesh key={wi} position={[wx, wy, wz]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.11, 0.11, 0.08, 14]} />
            <meshStandardMaterial color="#090d16" roughness={0.8} />
          </mesh>
        ))}
      </group>

      {/* REAL 3D HOUSE GLB MODEL OR COMMERCIAL SHOP MODEL */}
      {consumerMode === 'commercial' ? (
        <CommercialShop3D
          onSelectHome={() => handleSelect('ac')}
          onHoverHome={(h) => setHovered(h ? 'ac' : null)}
        />
      ) : (
        <Suspense
          fallback={
            <mesh position={[-0.35, 0.9, 0]}>
              <boxGeometry args={[2.5, 1.6, 2.2]} />
              <meshStandardMaterial color="#1e293b" wireframe />
            </mesh>
          }
        >
          <RealHouseGLB
            onSelectHome={() => handleSelect('ac')}
            onHoverHome={(h) => setHovered(h ? 'ac' : null)}
          />
        </Suspense>
      )}

      {/* ROOFTOP SOLAR ARRAY MOUNTED ABOVE HOUSE (Only when hasSolar) */}
      {hasSolar && (
        <group
          position={[-0.35, 2.35, -0.05]}
          rotation={[0.26, 0, 0]}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHovered('solar');
          }}
          onPointerOut={() => setHovered(null)}
          onClick={(e) => {
            e.stopPropagation();
            handleSelect('solar');
          }}
        >
          {[-0.68, 0, 0.68].map((xOffset, idx) => (
            <group key={idx} position={[xOffset, 0, 0]}>
              <mesh castShadow>
                <boxGeometry args={[0.62, 0.04, 1.25]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} />
              </mesh>
              <mesh position={[0, 0.025, 0]}>
                <boxGeometry args={[0.57, 0.015, 1.19]} />
                <meshStandardMaterial
                  ref={idx === 0 ? solarGlowRef : undefined}
                  map={solarTex}
                  emissive="#10b981"
                  emissiveIntensity={activeNode === 'solar' ? 0.55 : 0.16}
                  metalness={0.65}
                  roughness={0.12}
                />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* LITHIUM BATTERY & HYBRID INVERTER STATION (Only when hasBattery) */}
      {hasBattery && (
        <group
          position={[1.55, 0.55, 0.25]}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHovered('battery');
          }}
          onPointerOut={() => setHovered(null)}
          onClick={(e) => {
            e.stopPropagation();
            handleSelect('battery');
          }}
        >
          <mesh castShadow>
            <boxGeometry args={[0.24, 0.96, 0.58]} />
            <meshPhysicalMaterial
              color="#e2e8f0"
              metalness={0.35}
              roughness={0.2}
              clearcoat={0.6}
              emissive={activeNode === 'battery' ? '#0284c7' : '#000000'}
              emissiveIntensity={0.25}
            />
          </mesh>
          <mesh position={[0.125, -0.36 + batteryHeight / 2, 0]}>
            <boxGeometry args={[0.02, batteryHeight, 0.08]} />
            <meshBasicMaterial color="#38bdf8" />
          </mesh>
          {/* Hybrid Inverter */}
          <mesh position={[0, 0.15, -0.52]} castShadow>
            <boxGeometry args={[0.18, 0.5, 0.34]} />
            <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.3} />
          </mesh>
          <mesh position={[0.095, 0.22, -0.52]}>
            <boxGeometry args={[0.01, 0.12, 0.16]} />
            <meshBasicMaterial color="#10b981" />
          </mesh>
        </group>
      )}

      {/* SMART BI-DIRECTIONAL METER */}
      <group
        position={[1.45, 0.62, 1.08]}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered('meter');
        }}
        onPointerOut={() => setHovered(null)}
        onClick={(e) => {
          e.stopPropagation();
          handleSelect('meter');
        }}
      >
        <mesh position={[0, -0.3, 0]} castShadow>
          <cylinderGeometry args={[0.04, 0.05, 0.65, 8]} />
          <meshStandardMaterial color="#334155" metalness={0.7} />
        </mesh>
        <mesh castShadow>
          <boxGeometry args={[0.14, 0.34, 0.24]} />
          <meshStandardMaterial color="#0f172a" metalness={0.65} roughness={0.25} />
        </mesh>
        <mesh position={[0.075, 0.04, 0]}>
          <boxGeometry args={[0.015, 0.14, 0.16]} />
          <meshBasicMaterial color={activeNode === 'meter' ? '#38bdf8' : '#10b981'} />
        </mesh>
      </group>

      {/* OUTDOOR INVERTER AC CONDENSER */}
      <group
        position={[-2.1, 0.32, -0.55]}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered('ac');
        }}
        onPointerOut={() => setHovered(null)}
        onClick={(e) => {
          e.stopPropagation();
          handleSelect('ac');
        }}
      >
        <mesh castShadow>
          <boxGeometry args={[0.3, 0.56, 0.68]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.4} roughness={0.35} />
        </mesh>
        <mesh position={[-0.155, 0, -0.06]} rotation={[0, Math.PI / 2, 0]}>
          <ringGeometry args={[0.16, 0.2, 24]} />
          <meshStandardMaterial color="#334155" side={THREE.DoubleSide} />
        </mesh>
        <group ref={acFanRef} position={[-0.158, 0, -0.06]}>
          {[0, 1, 2].map((i) => (
            <mesh key={i} rotation={[(i * Math.PI * 2) / 3, 0, 0]}>
              <boxGeometry args={[0.01, 0.3, 0.06]} />
              <meshBasicMaterial color="#38bdf8" />
            </mesh>
          ))}
        </group>
      </group>

      {/* UTILITY GRID POLE & TRANSFORMER */}
      <group
        position={[2.7, 0, -0.85]}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered('grid');
        }}
        onPointerOut={() => setHovered(null)}
        onClick={(e) => {
          e.stopPropagation();
          handleSelect('grid');
        }}
      >
        <mesh position={[0, 1.4, 0]} castShadow>
          <cylinderGeometry args={[0.065, 0.11, 2.8, 12]} />
          <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.28} />
        </mesh>
        <mesh position={[-0.18, 1.95, 0]} castShadow>
          <cylinderGeometry args={[0.16, 0.16, 0.42, 14]} />
          <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.4} />
        </mesh>
        <mesh position={[0, 2.55, 0]}>
          <boxGeometry args={[0.96, 0.07, 0.08]} />
          <meshStandardMaterial color="#64748b" metalness={0.75} roughness={0.25} />
        </mesh>
        {[-0.38, 0, 0.38].map((x, i) => (
          <mesh key={i} position={[x, 2.64, 0]}>
            <cylinderGeometry args={[0.04, 0.05, 0.14, 10]} />
            <meshStandardMaterial
              color="#a855f7"
              emissive="#a855f7"
              emissiveIntensity={activeNode === 'grid' ? 1.8 : 0.85}
            />
          </mesh>
        ))}
      </group>

      {/* ANIMATED ENERGY FLOWS */}
      <EnergyFlowParticles
        points={[
          [-0.35, 2.3, -0.05],
          [-0.35, 1.6, 0.25],
          [-0.35, 0.85, 0.3],
        ]}
        color="#10b981"
        speed={0.55}
        count={6}
        active={hasSolar && telemetry.solarGenerationKw > 0.1}
        reducedMotion={reducedMotion}
      />
      <EnergyFlowParticles
        points={[
          [0.35, 2.3, -0.05],
          [1.25, 1.65, 0.15],
          [1.55, 1.05, 0.25],
        ]}
        color="#34d399"
        speed={0.48}
        count={6}
        active={hasSolar && hasBattery && telemetry.solarGenerationKw > 0.1}
        reducedMotion={reducedMotion}
      />
      <EnergyFlowParticles
        points={[
          [1.45, 0.55, 0.25],
          [0.65, 0.55, 0.25],
          [-0.2, 0.55, 0.25],
        ]}
        color="#38bdf8"
        speed={0.5}
        count={5}
        active={hasBattery}
        reducedMotion={reducedMotion}
      />
      <EnergyFlowParticles
        points={[
          [2.7, 2.55, -0.85],
          [2.0, 1.55, 0.15],
          [1.45, 0.65, 1.08],
          [0.35, 0.55, 0.65],
        ]}
        color="#a855f7"
        speed={0.42}
        count={7}
        active={!gridOutage}
        reducedMotion={reducedMotion}
      />

      {/* Floating Contextual 3D Tooltip */}
      {activeNode && nodeInfo[activeNode] && (
        <Html
          position={
            activeNode === 'solar'
              ? [-0.35, 2.95, -0.05]
              : activeNode === 'battery'
                ? [1.65, 1.35, 0.25]
                : activeNode === 'grid'
                  ? [2.7, 3.1, -0.85]
                  : activeNode === 'meter'
                    ? [1.55, 1.15, 1.15]
                    : [-0.8, 1.55, 0.9]
          }
          center
          distanceFactor={8}
        >
          <div
            className={`px-3 py-2 rounded-xl bg-slate-950/90 backdrop-blur-md border shadow-2xl whitespace-nowrap pointer-events-none ${nodeInfo[activeNode].color}`}
          >
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              {nodeInfo[activeNode].title}
            </div>
            <div className="text-xs font-mono-num font-bold mt-0.5">
              {nodeInfo[activeNode].metric}
            </div>
          </div>
        </Html>
      )}
    </group>
  );
};

useGLTF.preload('/models/house.glb');

export const SmartHome3D: React.FC<{ className?: string; compact?: boolean }> = ({
  className = '',
  compact = false,
}) => {
  const { reducedMotion } = useEnergy();
  const [preset, setPreset] = useState<CameraPreset>('home');
  const [timeMode, setTimeMode] = useState<'day' | 'night'>('night');

  return (
    <div className={`relative w-full h-full min-h-[340px] ${className}`}>
      {/* Interactive 3D Camera Presets & Day/Night Switch */}
      <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-1.5 px-2 py-1 rounded-full bg-[#07080B]/85 backdrop-blur-md border border-white/10">
        {(
          [
            ['home', 'Full Home'],
            ['solar', 'Solar Roof'],
            ['battery', 'Battery'],
            ['grid', 'Grid Pole'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setPreset(id)}
            className={`px-2.5 py-1 rounded-full text-[10px] font-medium transition-colors cursor-pointer ${
              preset === id
                ? 'bg-[#E2B96F] text-[#07080B] font-semibold'
                : 'text-[#D4D4D8] hover:text-[#F5F5F7]'
            }`}
          >
            {label}
          </button>
        ))}

        <span className="h-3 w-px bg-white/15 mx-0.5" />

        <button
          type="button"
          onClick={() => setTimeMode(timeMode === 'day' ? 'night' : 'day')}
          className="px-2.5 py-1 rounded-full text-[10px] font-medium text-[#E2B96F] hover:bg-white/5 inline-flex items-center gap-1 cursor-pointer"
          title="Toggle Day / Night 3D Lighting"
        >
          {timeMode === 'day' ? <Sun className="w-3 h-3" /> : <Moon className="w-3 h-3" />}
          {timeMode === 'day' ? 'Day' : 'Night'}
        </button>
      </div>

      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: compact ? [6.4, 4.5, 6.6] : [5.9, 4.1, 6.2], fov: 39 }}
        gl={{
          antialias: true,
          alpha: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: timeMode === 'day' ? 1.32 : 1.12,
        }}
      >
        <ambientLight intensity={timeMode === 'day' ? 0.72 : 0.36} />
        <fog attach="fog" args={[timeMode === 'day' ? '#121c2e' : '#07080B', 11, 24]} />
        <hemisphereLight
          args={[timeMode === 'day' ? '#e0f2fe' : '#bae6fd', '#1e293b', timeMode === 'day' ? 0.7 : 0.4]}
        />
        <directionalLight
          position={[8, 12, 6]}
          intensity={timeMode === 'day' ? 2.1 : 1.35}
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          color={timeMode === 'day' ? '#fffbeb' : '#cbd5e1'}
        />
        <pointLight position={[-4, 4, -4]} intensity={0.65} color="#38bdf8" />
        <pointLight position={[4, 3, 4]} intensity={0.55} color="#10b981" />

        <Environment resolution={256}>
          <Lightformer form="rect" intensity={2} position={[0, 6, 3]} scale={[8, 2, 1]} color="#bae6fd" />
          <Lightformer form="rect" intensity={1.5} position={[-6, 3, -2]} scale={[6, 3, 1]} color="#10b981" />
          <Lightformer form="rect" intensity={1.5} position={[6, 3, -2]} scale={[6, 3, 1]} color="#a855f7" />
        </Environment>

        {!reducedMotion && (
          <Sparkles count={45} scale={10} size={1.6} speed={0.25} opacity={0.35} color="#E2B96F" />
        )}

        <Float
          speed={reducedMotion ? 0 : 1.1}
          rotationIntensity={reducedMotion ? 0 : 0.06}
          floatIntensity={reducedMotion ? 0 : 0.2}
        >
          <SmartHomeModel timeMode={timeMode} />
        </Float>

        <ContactShadows position={[0, -1.25, 0]} opacity={0.48} scale={12} blur={2.2} far={4} />
        <CameraRig preset={preset} reducedMotion={reducedMotion} />

        <OrbitControls
          enablePan={false}
          enableZoom={true}
          minDistance={3.4}
          maxDistance={11}
          minPolarAngle={Math.PI / 6}
          maxPolarAngle={Math.PI / 2.15}
          target={CAMERA_PRESETS[preset].target}
          autoRotate={!reducedMotion && preset === 'home'}
          autoRotateSpeed={0.45}
        />
      </Canvas>
    </div>
  );
};
