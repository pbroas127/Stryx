
import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Sparkles, Text } from '@react-three/drei';
import { SQUARE_SIZE, COLORS } from '../constants';
import * as THREE from 'three';

const IllegalMarker = ({ position }: { position: [number, number, number] }) => {
  const groupRef = useRef<THREE.Group>(null);
  
  useFrame((state) => {
    if (groupRef.current) {
      const t = state.clock.getElapsedTime();
      groupRef.current.position.y = position[1] + 0.5 + Math.sin(t * 4) * 0.1;
    }
  });

  return (
    <group ref={groupRef} position={position}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.1, 0]}>
        <planeGeometry args={[SQUARE_SIZE * 0.8, SQUARE_SIZE * 0.8]} />
        <meshBasicMaterial color="#ff0000" transparent opacity={0.3} />
      </mesh>
      <Text
        position={[0, 0.4, 0]}
        fontSize={1.2}
        color="#ff0000"
        anchorX="center"
        anchorY="middle"
        font="https://fonts.gstatic.com/s/pressstart2p/v15/e3t4Cs9798a7WkW5ivC02S0f1Oc.woff"
      >
        X
      </Text>
    </group>
  );
};

const PulsingBorder = ({ position, isCapture, isShield, isCastle, onClick }: { position: [number, number, number], isCapture: boolean, isShield?: boolean, isCastle?: boolean, onClick: () => void }) => {
  const ringRef = useRef<THREE.Mesh>(null);
  const fillRef = useRef<THREE.Mesh>(null);
  
  let color = isCapture ? COLORS.capture : COLORS.highlight;
  if (isShield || isCastle) color = "#3b82f6"; // Blue for both shields and castle moves
  
  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    const pulse = Math.sin(t * 3) * 0.5 + 0.5;
    
    if (ringRef.current) {
      const scale = 1 + pulse * 0.05;
      ringRef.current.scale.set(scale, scale, 1);
    }
    
    if (fillRef.current) {
      const material = fillRef.current.material as THREE.MeshBasicMaterial;
      material.opacity = (isShield || isCastle ? 0.2 : 0.4) + pulse * 0.35;
    }
  });

  return (
    <group position={position} onClick={(e) => { e.stopPropagation(); onClick(); }}>
      <mesh position={[0, 0.11, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[SQUARE_SIZE * 0.38, SQUARE_SIZE * 0.52, 32]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.7} />
      </mesh>

      <mesh ref={ringRef} position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[SQUARE_SIZE * 0.40, SQUARE_SIZE * 0.48, 32]} />
        <meshBasicMaterial color={color} transparent opacity={1.0} />
      </mesh>

      <mesh ref={fillRef} position={[0, 0.105, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[SQUARE_SIZE * 0.95, SQUARE_SIZE * 0.95]} />
        <meshBasicMaterial color={color} transparent opacity={0.4} />
      </mesh>

      {!(isShield || isCastle) && (
        <mesh position={[0, 0.4, 0]}>
          <cylinderGeometry args={[SQUARE_SIZE * 0.4, SQUARE_SIZE * 0.4, 0.8, 32, 1, true]} />
          <meshBasicMaterial color={color} transparent opacity={0.08} side={THREE.DoubleSide} />
        </mesh>
      )}

      {isCapture && (
        <group position={[0, 0.3, 0]}>
          <Sparkles 
            count={60} 
            scale={[SQUARE_SIZE * 0.9, 2.0, SQUARE_SIZE * 0.9]} 
            size={6} 
            speed={1.2} 
            color={COLORS.capture} 
            noise={1}
          />
        </group>
      )}
    </group>
  );
};

interface BoardProps {
  validMoves: string[];
  castleMoves?: string[];
  boardData: any[][];
  illegalMoves?: string[];
  shieldableSquares?: string[];
  onSelect: () => void;
  onSquareClick: (algebraic: string) => void;
}

const Board: React.FC<BoardProps> = ({ validMoves, castleMoves = [], boardData, illegalMoves = [], shieldableSquares = [], onSelect, onSquareClick }) => {
  const squares = [];
  const files = 'abcdefgh';

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const isBlack = (r + c) % 2 === 1;
      const algebraic = `${files[c]}${8 - r}`;
      const isTarget = validMoves.includes(algebraic);
      const isCastleTarget = castleMoves.includes(algebraic);
      const isShieldTarget = shieldableSquares.includes(algebraic);
      const isIllegal = illegalMoves.includes(algebraic);
      const targetPiece = boardData[r][c];
      const isCapture = isTarget && targetPiece !== null && !isCastleTarget;

      const pos: [number, number, number] = [(c - 3.5) * SQUARE_SIZE, 0, (r - 3.5) * SQUARE_SIZE];
      
      squares.push(
        <React.Fragment key={algebraic}>
          <mesh 
            position={pos} 
            receiveShadow
            onClick={(e) => {
              e.stopPropagation();
              onSelect();
            }}
          >
            <boxGeometry args={[SQUARE_SIZE, 0.2, SQUARE_SIZE]} />
            <meshStandardMaterial 
              color={isBlack ? '#1a1a1a' : '#f5f5f5'} 
              roughness={0.2}
              metalness={0.1}
            />
          </mesh>
          {isTarget && (
            <PulsingBorder 
              position={pos} 
              isCapture={isCapture} 
              isCastle={isCastleTarget}
              onClick={() => onSquareClick(algebraic)} 
            />
          )}
          {isShieldTarget && (
            <PulsingBorder 
              position={pos} 
              isCapture={false} 
              isShield={true} 
              onClick={() => onSquareClick(algebraic)} 
            />
          )}
          {isIllegal && <IllegalMarker position={pos} />}
        </React.Fragment>
      );
    }
  }

  return (
    <group>
      <mesh position={[0, -0.2, 0]} castShadow receiveShadow>
        <boxGeometry args={[SQUARE_SIZE * 8.4, 0.4, SQUARE_SIZE * 8.4]} />
        <meshStandardMaterial color="#0a0a0a" roughness={0.1} metalness={0.5} />
      </mesh>
      {squares}
    </group>
  );
};

export default Board;
