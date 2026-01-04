
import React, { useMemo, useEffect } from 'react';
import { useGLTF } from '@react-three/drei';
import Board from './Board';
import Piece from './Piece';
import { GameState } from '../types';
import * as THREE from 'three';

const PARK_MODEL_URL = 'https://raw.githubusercontent.com/pbroas127/Siege-Remake/main/city_park_at_sunset.glb';

const ParkModel = () => {
  const { scene } = useGLTF(PARK_MODEL_URL);
  useEffect(() => {
    scene.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.receiveShadow = true;
        child.castShadow = true;
      }
    });
  }, [scene]);
  return <primitive object={scene} position={[-50, -10, -50]} scale={4.5} rotation={[0, Math.PI, 0]} />;
};

const ParkEnvironment = () => (
  <group position={[0, -0.41, 0]}>
    <React.Suspense fallback={null}><ParkModel /></React.Suspense>
    <mesh receiveShadow castShadow><boxGeometry args={[25, 0.8, 18]} /><meshStandardMaterial color="#8b5a2b" roughness={0.2} metalness={0.05} /></mesh>
    {[[-11, -5, -7], [11, -5, -7], [-11, -5, 7], [11, -5, 7]].map((pos, i) => (
      <mesh key={i} position={pos as [number, number, number]}><cylinderGeometry args={[0.5, 0.4, 10, 8]} /><meshStandardMaterial color="#5c3d2e" roughness={0.5} /></mesh>
    ))}
  </group>
);

interface GameSceneProps {
  gameState: GameState;
  onSelect: (id: string | null) => void;
  onMove: (to: string) => void;
  shieldableSquares?: string[];
}

const GameScene: React.FC<GameSceneProps> = ({ gameState, onSelect, onMove, shieldableSquares = [] }) => {
  const pieces = useMemo(() => {
    return gameState.pieces
      .filter(p => !p.isDead)
      .map((pData) => {
        const isSelected = gameState.selectedPieceId === pData.id;
        const isKingInCheck = pData.type === 'k' && pData.color === gameState.turn && gameState.isCheck;
        const isLosingTeamMate = pData.color === gameState.turn && gameState.isCheckmate;
        const shouldShowShield = pData.id === gameState.shieldedPieceId && gameState.turn === pData.color;
        return (
          <Piece 
            key={pData.id} 
            data={pData} 
            isSelected={isSelected}
            isCheck={isKingInCheck}
            isCheckmate={isLosingTeamMate}
            isShielded={shouldShowShield}
            onSelect={() => onSelect(pData.id)}
          />
        );
      });
  }, [gameState.pieces, gameState.selectedPieceId, gameState.turn, gameState.isCheck, gameState.isCheckmate, gameState.shieldedPieceId, onSelect]);

  return (
    <>
      <ParkEnvironment />
      <Board 
        validMoves={gameState.validMoves} 
        castleMoves={gameState.castleMoves}
        boardData={gameState.board}
        illegalMoves={gameState.illegalMoves}
        shieldableSquares={shieldableSquares}
        onSelect={() => onSelect(null)}
        onSquareClick={(alg) => onMove(alg)}
      />
      {pieces}
    </>
  );
};

export default GameScene;
