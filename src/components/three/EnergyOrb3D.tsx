import React, { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Sparkles, Float } from '@react-three/drei';
import * as THREE from 'three';
import { useEnergy } from '../../context/EnergyContext';

export type OrbState = 'idle' | 'listening' | 'thinking' | 'responding';

interface OrbMeshProps {
  state: OrbState;
  reducedMotion: boolean;
}

const STATE_CONFIG: Record<
  OrbState,
  { color: string; emissive: string; speed: number; scale: number }
> = {
  idle: { color: '#38bdf8', emissive: '#0284c7', speed: 0.7, scale: 1.0 },
  listening: { color: '#10b981', emissive: '#059669', speed: 1.4, scale: 1.08 },
  thinking: { color: '#a855f7', emissive: '#7e22ce', speed: 2.8, scale: 1.04 },
  responding: { color: '#34d399', emissive: '#10b981', speed: 1.8, scale: 1.12 },
};

const OrbCore: React.FC<OrbMeshProps> = ({ state, reducedMotion }) => {
  const outerRef = useRef<THREE.Mesh>(null);
  const innerRef = useRef<THREE.Mesh>(null);
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);

  const cfg = STATE_CONFIG[state];

  useFrame(({ clock }) => {
    if (reducedMotion) return;
    const t = clock.getElapsedTime() * cfg.speed;
    if (outerRef.current) {
      outerRef.current.rotation.y = t * 0.45;
      outerRef.current.rotation.x = t * 0.25;
      const pulse = cfg.scale + Math.sin(t * 2.2) * 0.05;
      outerRef.current.scale.setScalar(pulse);
    }
    if (innerRef.current) {
      innerRef.current.rotation.y = -t * 0.6;
      const innerPulse = 0.72 + Math.cos(t * 3) * 0.04;
      innerRef.current.scale.setScalar(innerPulse);
    }
    if (ring1Ref.current) {
      ring1Ref.current.rotation.z = t * 0.8;
      ring1Ref.current.rotation.x = Math.PI / 3 + Math.sin(t * 0.5) * 0.15;
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.z = -t * 0.65;
      ring2Ref.current.rotation.y = Math.PI / 4 + Math.cos(t * 0.5) * 0.15;
    }
  });

  return (
    <group>
      {/* Inner glowing core */}
      <mesh ref={innerRef}>
        <icosahedronGeometry args={[1, 2]} />
        <meshStandardMaterial
          color={cfg.color}
          emissive={cfg.emissive}
          emissiveIntensity={1.6}
          roughness={0.15}
          metalness={0.3}
        />
      </mesh>

      {/* Outer geodesic energy cage */}
      <mesh ref={outerRef}>
        <icosahedronGeometry args={[1.25, 1]} />
        <meshBasicMaterial color={cfg.color} wireframe transparent opacity={0.45} />
      </mesh>

      {/* Orbiting Energy Rings */}
      <mesh ref={ring1Ref}>
        <torusGeometry args={[1.65, 0.022, 12, 64]} />
        <meshBasicMaterial color={cfg.color} transparent opacity={0.65} />
      </mesh>
      <mesh ref={ring2Ref}>
        <torusGeometry args={[1.88, 0.016, 12, 64]} />
        <meshBasicMaterial color="#f8fafc" transparent opacity={0.3} />
      </mesh>

      {!reducedMotion && (
        <Sparkles
          count={36}
          scale={4.2}
          size={2.1}
          speed={cfg.speed * 0.5}
          color={cfg.color}
        />
      )}
    </group>
  );
};

export const EnergyOrb3D: React.FC<{ state: OrbState; className?: string }> = ({
  state,
  className = '',
}) => {
  const { reducedMotion } = useEnergy();

  return (
    <div className={`w-full h-full min-h-[220px] ${className}`}>
      <Canvas camera={{ position: [0, 0, 5.2], fov: 42 }} gl={{ antialias: true, alpha: true }}>
        <ambientLight intensity={0.5} />
        <pointLight position={[3, 3, 3]} intensity={1.4} color="#38bdf8" />
        <pointLight position={[-3, -2, 2]} intensity={1.0} color="#10b981" />
        <Float speed={reducedMotion ? 0 : 1.5} floatIntensity={reducedMotion ? 0 : 0.35}>
          <OrbCore state={state} reducedMotion={reducedMotion} />
        </Float>
      </Canvas>
    </div>
  );
};
