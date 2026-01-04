
import { Square } from 'chess.js';

export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type PlayerColor = 'w' | 'b';
export type GameMode = 'local' | 'ai';
export type GameVariant = 'stryx' | 'default';
export type Difficulty = number; // Numeric scale 1-100 (mapped to Elo)

export interface User {
  id: string; // Supabase UID
  username: string;
  email: string;
  joinedAt: number;
  unlockedEloDefault: number; // Classical progression
  unlockedEloStryx: number;   // Kinetic/Power-up progression
  totalXP: number; // Cumulative experience across all matches
}

export interface StryxCard {
  id: string;
  templateId: string;
  name: string;
  description: string;
  isRevealed: boolean;
  type: 'buff' | 'utility' | 'hazard' | 'on-use';
  requiredCaptures: number;
}

export interface PieceData {
  id: string;
  type: PieceType;
  color: PlayerColor;
  square: Square;
  currentWorldPos: [number, number, number]; // [x, y, z] target position
  isDead: boolean;
  isPhasedThrough?: boolean; // For visual feedback
}

export interface Move {
  from: string;
  to: string;
  promotion?: string;
}

export interface MoveLogEntry {
  color: PlayerColor;
  piece: PieceType;
  captured?: PieceType;
  from: string;
  to: string;
  san: string;
}

export interface PlayerState {
  stryxProgress: number;
  stryxCards: StryxCard[];
  activeCardId: string | null;
  pendingOnUseCardId: string | null;
  isSelectingShieldTarget: boolean;
  isExtraTurnFromStun: boolean;
}

export interface GameState {
  user: User | null;
  board: (PieceData | null)[][]; // 8x8 grid for UI lookups
  pieces: PieceData[]; // Flat list of stable piece objects
  turn: PlayerColor;
  cameraTurn: PlayerColor; // Separated for the 1s delay
  selectedPieceId: string | null;
  validMoves: Square[];
  castleMoves: Square[]; // Moves that trigger a castle
  ghostMoves: Square[]; // Moves possible only via Ghost Step
  specialMoves: Square[]; // Generic container for power-up logic moves (Rook Shift, etc)
  illegalMoves: Square[]; // Squares showing a Red 'X'
  lastMove: Move | null;
  lastMoveLog: MoveLogEntry | null; // Tactical HUD
  isGameOver: boolean;
  winner: PlayerColor | 'draw' | null;
  isCheck: boolean; // Is current side in check
  isCheckmate: boolean; // Is current side in checkmate (dramatic pause phase)
  isPaused: boolean; 
  timers: { w: number; b: number };
  initialTimers: { w: number; b: number };
  captures: { w: PieceType[]; b: PieceType[] };
  playerStates: { w: PlayerState; b: PlayerState };
  gameMode: GameMode | null;
  gameVariant: GameVariant | null;
  difficulty: Difficulty;
  isGameStarted: boolean;
  isAIThinking: boolean;
  announcement: { 
    isActive: boolean; 
    text: string; 
    variant?: 'powerup' | 'castle' | 'danger' 
  } | null;
  warning: { isActive: boolean; text: string } | null;
  
  // Stryx Mechanics
  shieldedPieceId: string | null;
  skipNextTurn: boolean;
  lastTurnWasRewrite: boolean;

  // Statistics
  gameStartTime: number | null;
  gameEndTime: number | null;
  powerupsUsedCount: { w: number; b: number };
}
