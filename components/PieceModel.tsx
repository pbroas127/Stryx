
import React, { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PieceType, PlayerColor } from '../types';

interface PieceModelProps {
  type: PieceType;
  color: PlayerColor;
  isSelected?: boolean;
  isCheck?: boolean;
  isCheckmate?: boolean;
  isPhasedThrough?: boolean;
  isShielded?: boolean;
}

const PieceModel: React.FC<PieceModelProps> = ({ type, color, isSelected, isCheck, isCheckmate, isPhasedThrough, isShielded }) => {
  const meshRef = useRef<THREE.Group>(null);
  const materialRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const shieldRef = useRef<THREE.Mesh>(null);

  // Disable raycasting for the shield so it doesn't block clicks to the board
  useEffect(() => {
    if (shieldRef.current) {
      shieldRef.current.raycast = () => null;
    }
  }, [isShielded]);

  const points = useMemo(() => {
    const p = [];
    p.push(new THREE.Vector2(0, 0));
    p.push(new THREE.Vector2(0.55, 0));
    p.push(new THREE.Vector2(0.55, 0.08));
    p.push(new THREE.Vector2(0.48, 0.12));
    p.push(new THREE.Vector2(0.52, 0.16));
    p.push(new THREE.Vector2(0.45, 0.22));
    p.push(new THREE.Vector2(0.38, 0.28));
    
    let height = 1.0;
    if (type === 'p') height = 0.75;
    if (type === 'k' || type === 'q') height = 1.45;
    if (type === 'b' || type === 'r' || type === 'n') height = 1.15;

    p.push(new THREE.Vector2(0.28, height * 0.5));
    p.push(new THREE.Vector2(0.22, height * 0.8));
    p.push(new THREE.Vector2(0.32, height));
    p.push(new THREE.Vector2(0.35, height + 0.05));
    return p;
  }, [type]);

  const basePieceColor = color === 'w' ? '#ffffff' : '#1a1a1a';
  const emissiveBase = isSelected ? (color === 'w' ? '#3b82f6' : '#60a5fa') : '#000000';
  const metalness = color === 'w' ? 0.2 : 0.9; 
  const roughness = color === 'w' ? 0.3 : 0.1;

  const tempColor = new THREE.Color();

  useFrame((state) => {
    if (!materialRef.current) return;
    
    // Ghost Step: Phased piece flashes opacity
    if (isPhasedThrough) {
      const t = state.clock.getElapsedTime();
      const pulse = Math.sin(t * 15) * 0.4 + 0.5;
      materialRef.current.opacity = pulse;
      materialRef.current.transparent = true;
    } else {
      materialRef.current.opacity = 1.0;
      materialRef.current.transparent = false;
    }

    // Check effect: High-frequency Neon Red Flash
    if (isCheck) {
      const pulse = Math.sin(state.clock.getElapsedTime() * 20) * 0.5 + 0.5;
      tempColor.set(basePieceColor).lerp(new THREE.Color('#ff0000'), pulse);
      materialRef.current.color.copy(tempColor);
      materialRef.current.emissive.setRGB(1, 0, 0);
      materialRef.current.emissiveIntensity = pulse * 50; 
      
      if (meshRef.current) {
        const s = 1 + pulse * 0.05;
        meshRef.current.scale.set(s, s, s);
      }
    } else if (isCheckmate) {
      materialRef.current.color.set('#ff0000');
      materialRef.current.emissive.set('#ff0000');
      materialRef.current.emissiveIntensity = 15.0; 
      if (meshRef.current) meshRef.current.scale.set(1.1, 1.1, 1.1);
    } else {
      materialRef.current.color.set(basePieceColor);
      materialRef.current.emissive.set(emissiveBase);
      materialRef.current.emissiveIntensity = isSelected ? 2.5 : 0;
      if (meshRef.current) meshRef.current.scale.set(1, 1, 1);
    }

    // Shield pulsing effect
    if (shieldRef.current) {
      const t = state.clock.getElapsedTime();
      shieldRef.current.scale.setScalar(1 + Math.sin(t * 2) * 0.03);
      (shieldRef.current.material as THREE.MeshBasicMaterial).opacity = 0.3 + Math.sin(t * 4) * 0.1;
    }
  });

  const material = (
    <meshPhysicalMaterial 
      ref={materialRef}
      color={basePieceColor} 
      roughness={roughness} 
      metalness={metalness} 
      emissive={emissiveBase}
      emissiveIntensity={isSelected ? 1.5 : 0}
      envMapIntensity={3.0}
      clearcoat={1.0}
      clearcoatRoughness={0.1}
      reflectivity={1}
    />
  );

  return (
    <group ref={meshRef}>
      <mesh castShadow receiveShadow>
        <latheGeometry args={[points, 64]} />
        {material}
      </mesh>

      {isShielded && (
        <mesh ref={shieldRef} position={[0, 0.7, 0]}>
          <sphereGeometry args={[1.1, 32, 32]} />
          <meshBasicMaterial color="#3b82f6" transparent opacity={0.4} wireframe />
        </mesh>
      )}

      {type === 'p' && (
        <group position={[0, 0.95, 0]}>
          <mesh castShadow receiveShadow>
            <sphereGeometry args={[0.32, 32, 32]} />
            {material}
          </mesh>
          <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
            <sphereGeometry args={[0.08, 16, 16]} />
            {material}
          </mesh>
        </group>
      )}

      {type === 'r' && (
        <group position={[0, 1.25, 0]}>
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[0.48, 0.45, 0.5, 32]} />
            {material}
          </mesh>
          {[0, 60, 120, 180, 240, 300].map((angle) => (
            <mesh key={angle} position={[
              Math.cos(THREE.MathUtils.degToRad(angle)) * 0.4,
              0.3,
              Math.sin(THREE.MathUtils.degToRad(angle)) * 0.4
            ]} rotation={[0, -THREE.MathUtils.degToRad(angle), 0]} castShadow receiveShadow>
              <boxGeometry args={[0.12, 0.2, 0.12]} />
              {material}
            </mesh>
          ))}
        </group>
      )}

      {type === 'n' && (
        <group position={[0, 1.2, 0]}>
          <mesh castShadow receiveShadow rotation={[0.3, 0, 0]} position={[0, 0.2, 0.1]}>
            <boxGeometry args={[0.45, 0.8, 0.7]} />
            {material}
          </mesh>
          <mesh position={[0, 0.3, 0.45]} rotation={[0.6, 0, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.35, 0.4, 0.5]} />
            {material}
          </mesh>
          <mesh position={[0, 0, -0.25]} castShadow receiveShadow>
            <boxGeometry args={[0.15, 0.9, 0.3]} />
            {material}
          </mesh>
          <mesh position={[0.15, 0.6, 0.05]} rotation={[0.2, 0, -0.2]} castShadow receiveShadow>
            <coneGeometry args={[0.08, 0.25, 4]} />
            {material}
          </mesh>
          <mesh position={[-0.15, 0.6, 0.05]} rotation={[0.2, 0, 0.2]} castShadow receiveShadow>
            <coneGeometry args={[0.08, 0.25, 4]} />
            {material}
          </mesh>
        </group>
      )}

      {type === 'b' && (
        <group position={[0, 1.3, 0]}>
          <mesh castShadow receiveShadow scale={[1, 1.3, 1]}>
            <sphereGeometry args={[0.35, 32, 32]} />
            {material}
          </mesh>
          <mesh position={[0, -0.1, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
            <torusGeometry args={[0.32, 0.04, 16, 32]} />
            {material}
          </mesh>
          <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
            <sphereGeometry args={[0.12, 16, 16]} />
            {material}
          </mesh>
        </group>
      )}

      {type === 'q' && (
        <group position={[0, 1.6, 0]}>
          <mesh castShadow receiveShadow>
            <sphereGeometry args={[0.42, 32, 32, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
            {material}
          </mesh>
          {[0, 45, 90, 135, 180, 225, 270, 315].map(angle => (
            <mesh 
              key={angle} 
              position={[Math.cos(THREE.MathUtils.degToRad(angle))*0.35, 0.15, Math.sin(THREE.MathUtils.degToRad(angle))*0.35]}
              rotation={[-0.2, -THREE.MathUtils.degToRad(angle), 0]}
              castShadow receiveShadow
            >
              <coneGeometry args={[0.08, 0.3, 8]} />
              {material}
            </mesh>
          ))}
          <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
            <sphereGeometry args={[0.18, 16, 16]} />
            {material}
          </mesh>
        </group>
      )}

      {type === 'k' && (
        <group position={[0, 1.6, 0]}>
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[0.45, 0.45, 0.3, 32]} />
            {material}
          </mesh>
          <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
             <sphereGeometry args={[0.4, 32, 32, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
             {material}
          </mesh>
          <group position={[0, 0.7, 0]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[0.12, 0.5, 0.12]} />
              {material}
            </mesh>
            <mesh position={[0, 0.1, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.35, 0.12, 0.12]} />
              {material}
            </mesh>
          </group>
        </group>
      )}
    </group>
  );
};

export default PieceModel;
