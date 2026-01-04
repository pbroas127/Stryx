
import React, { useRef } from 'react';
import { useGLTF, Float } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const MODEL_URL = 'https://raw.githubusercontent.com/pbroas127/Siege-Remake/main/knightmodel.glb';

const MenuKnight = () => {
  const groupRef = useRef<THREE.Group>(null);
  const { scene } = useGLTF(MODEL_URL);

  useFrame((state) => {
    if (groupRef.current) {
      // Steady rotation on the Y-axis
      groupRef.current.rotation.y += 0.005;
    }
  });

  // Dramatic material adjustment if needed
  scene.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
      const m = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
      if (m) {
        m.roughness = 0.1;
        m.metalness = 0.1;
      }
    }
  });

  return (
    <group position={[-10, -3, 0]}>
      {/* 
        Float component is configured with zero floatingRange on the Z-axis (towards camera) 
        to ensure the knight stays at a perfectly steady size relative to the screen.
      */}
      <Float 
        speed={1.5} 
        rotationIntensity={0.1} 
        floatIntensity={0.5} 
        floatingRange={[0, 0.4]} // Bob purely on the Y axis
      >
        <primitive 
          object={scene} 
          ref={groupRef} 
          scale={1.5} // Steady 1.5 scale applied directly to the model
          position={[0, 0, 0]} // Centered in its own float container
        />
      </Float>
      
      {/* Visual platform for the knight */}
      <mesh position={[0, -0.1, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[1.5, 64]} />
        <meshStandardMaterial color="#111" metalness={0.9} roughness={0.1} />
      </mesh>
    </group>
  );
};

export default MenuKnight;
