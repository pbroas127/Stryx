
import React, { useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PieceData } from '../types';
import PieceModel from './PieceModel';

interface PieceProps {
  data: PieceData;
  isSelected: boolean;
  isHidden?: boolean;
  isCheck?: boolean;
  isCheckmate?: boolean;
  isShielded?: boolean;
  onSelect: () => void;
}

const Piece: React.FC<PieceProps> = ({ data, isSelected, isHidden, isCheck, isCheckmate, isShielded, onSelect }) => {
  const { type, color, currentWorldPos, isPhasedThrough } = data;
  const groupRef = useRef<THREE.Group>(null);
  
  // Set initial position on mount
  useEffect(() => {
    if (groupRef.current) {
      groupRef.current.position.set(...currentWorldPos);
    }
  }, []);

  // Use frame-based interpolation for smooth sliding movement
  useFrame(() => {
    if (groupRef.current && !isHidden) {
      const target = new THREE.Vector3(...currentWorldPos);
      groupRef.current.position.lerp(target, 0.08);
    }
  });
  
  return (
    <group 
      ref={groupRef}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {!isHidden && (
        <PieceModel 
          type={type} 
          color={color} 
          isSelected={isSelected} 
          isCheck={isCheck} 
          isCheckmate={isCheckmate} 
          isPhasedThrough={isPhasedThrough}
          isShielded={isShielded}
        />
      )}
    </group>
  );
};

export default Piece;
