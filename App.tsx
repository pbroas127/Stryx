
import React, { useState, useEffect, useRef, Suspense } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, ContactShadows } from '@react-three/drei';
import { Chess, Square } from 'chess.js';
import * as THREE from 'three';
import GameScene from './components/GameScene';
import UIOverlay from './components/UIOverlay';
import MenuKnight from './components/MenuKnight';
import AuthSystem from './components/AuthSystem';
import { GameState, PieceData, PlayerColor, PieceType, GameMode, GameVariant, Difficulty, PlayerState, StryxCard, User } from './types';
import { CAMERA_VIEWS, SQUARE_SIZE } from './constants';
import { soundManager } from './SoundManager';
import { supabase } from './supabaseClient';

// --- Stryx AI Engine ---
const ENGINE_PIECE_VALUES: Record<string, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };
const XP_PIECE_VALUES: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

const PAWN_PST = [
    [0,  0,  0,  0,  0,  0,  0,  0],
    [50, 50, 50, 50, 50, 50, 50, 50],
    [10, 10, 20, 30, 30, 20, 10, 10],
    [5,  5, 10, 25, 25, 10,  5,  5],
    [0,  0,  0, 20, 20,  0,  0,  0],
    [5, -5,-10,  0,  0,-10, -5,  5],
    [5, 10, 10,-20,-20, 10, 10,  5],
    [0,  0,  0,  0,  0,  0,  0,  0]
];

const KNIGHT_PST = [
    [-50,-40,-30,-30,-30,-30,-40,-50],
    [-40,-20,  0,  0,  0,  0,-20,-40],
    [-30,  0, 10, 15, 15, 10,  0,-30],
    [-30,  5, 15, 20, 20, 15,  5,-30],
    [-30,  0, 15, 20, 20, 15,  0,-30],
    [-30,  5, 10, 15, 15, 10,  5,-30],
    [-40,-20,  0,  5,  5,  0,-20,-40],
    [-50,-40,-30,-30,-30,-30,-40,-50]
];

const evaluateBoard = (chess: Chess) => {
  let totalEvaluation = 0;
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (piece) {
        const val = ENGINE_PIECE_VALUES[piece.type] || 0;
        let positionalBonus = 0;
        const tableRow = piece.color === 'w' ? r : 7 - r;
        if (piece.type === 'p') positionalBonus = PAWN_PST[tableRow][c];
        if (piece.type === 'n') positionalBonus = KNIGHT_PST[tableRow][c];
        const score = val + positionalBonus;
        totalEvaluation += (piece.color === 'w' ? score : -score);
      }
    }
  }
  return totalEvaluation;
};

const minimax = (chess: Chess, depth: number, alpha: number, beta: number, isMaximizing: boolean): number => {
  if (depth === 0 || chess.isGameOver()) return evaluateBoard(chess);
  const moves = chess.moves({ verbose: true });
  moves.sort((a, b) => {
    const scoreA = a.captured ? ENGINE_PIECE_VALUES[a.captured] : 0;
    const scoreB = b.captured ? ENGINE_PIECE_VALUES[b.captured] : 0;
    return scoreB - scoreA;
  });
  if (isMaximizing) {
    let bestScore = -Infinity;
    for (const move of moves) {
      chess.move(move);
      bestScore = Math.max(bestScore, minimax(chess, depth - 1, alpha, beta, false));
      chess.undo();
      alpha = Math.max(alpha, bestScore);
      if (beta <= alpha) break;
    }
    return bestScore;
  } else {
    let bestScore = Infinity;
    for (const move of moves) {
      chess.move(move);
      bestScore = Math.min(bestScore, minimax(chess, depth - 1, alpha, beta, true));
      chess.undo();
      beta = Math.min(beta, bestScore);
      if (beta <= alpha) break;
    }
    return bestScore;
  }
};

const getBestLocalMove = (chess: Chess, elo: number) => {
  const moves = chess.moves({ verbose: true });
  if (moves.length === 0) return null;
  
  const normalizedDifficulty = (elo - 200) / (2800 - 200); // 0 to 1
  const mistakeChance = Math.max(0, (1 - normalizedDifficulty) * 90); 
  
  if (Math.random() * 100 < mistakeChance) {
    return moves[Math.floor(Math.random() * moves.length)];
  }

  let depth = 1;
  if (elo >= 2400) depth = 4;
  else if (elo >= 1800) depth = 3;
  else if (elo >= 1000) depth = 2;

  const isWhite = chess.turn() === 'w';
  let bestMove = moves[0];
  let bestValue = isWhite ? -Infinity : Infinity;
  moves.sort((a, b) => {
    const scoreA = a.captured ? ENGINE_PIECE_VALUES[a.captured] : 0;
    const scoreB = b.captured ? ENGINE_PIECE_VALUES[b.captured] : 0;
    return scoreB - scoreA;
  });
  for (const move of moves) {
    chess.move(move);
    const boardValue = minimax(chess, depth - 1, -Infinity, Infinity, !isWhite);
    chess.undo();
    if (isWhite) {
      if (boardValue > bestValue) { bestValue = boardValue; bestMove = move; }
    } else {
      if (boardValue < bestValue) { bestValue = boardValue; bestMove = move; }
    }
  }
  return bestMove;
};

const getPosFromSquare = (square: string): [number, number, number] => {
  const files = 'abcdefgh';
  const c = files.indexOf(square[0]);
  const r = 8 - parseInt(square[1]);
  return [(c - 3.5) * SQUARE_SIZE, 0, (r - 3.5) * SQUARE_SIZE];
};

const initPieces = (chess: Chess): PieceData[] => {
  const pieces: PieceData[] = [];
  const files = 'abcdefgh';
  const board = chess.board();
  board.forEach((row, rIdx) => {
    row.forEach((cell, cIdx) => {
      if (cell) {
        const square = `${files[cIdx]}${8 - rIdx}` as Square;
        pieces.push({
          id: `piece-${cell.color}-${cell.type}-${rIdx}-${cIdx}-${Math.random().toString(36).substr(2, 5)}`,
          type: cell.type,
          color: cell.color,
          square,
          currentWorldPos: getPosFromSquare(square),
          isDead: false
        });
      }
    });
  });
  return pieces;
};

const CARD_POOL: Omit<StryxCard, 'id' | 'requiredCaptures'>[] = [
  { templateId: 'ghost-step', name: 'GHOST STEP', description: 'Phase through one piece. Cannot land on occupied squares.', isRevealed: false, type: 'utility' },
  { templateId: 'rook-shift', name: 'ROOK SHIFT', description: 'Allows Rook to move diagonally. No Capturing. Must land on empty square.', isRevealed: false, type: 'buff' },
  { templateId: 'rewrite', name: 'REWRITE', description: 'Undo the opponent\'s last move. Use before your move.', isRevealed: false, type: 'on-use' },
  { templateId: 'shield', name: 'SHIELD', description: 'Protects a friendly piece from one capture. Invisible to opponent.', isRevealed: false, type: 'on-use' },
  { templateId: 'skip-turn', name: 'STUN', description: 'Force opponent to skip their next turn. Cannot use if in check.', isRevealed: false, type: 'utility' },
];

const getRandomCardFromPool = () => CARD_POOL[Math.floor(Math.random() * CARD_POOL.length)];

const getInitialStryxCards = (color: PlayerColor): StryxCard[] => [
  { templateId: 'hidden', name: '???', description: 'Unknown Ability', isRevealed: false, type: 'utility', id: `c1-${color}-${Math.random().toString(36).substr(2, 5)}`, requiredCaptures: 1 },
  { templateId: 'hidden', name: '???', description: 'Unknown Ability', isRevealed: false, type: 'utility', id: `c3-${color}-${Math.random().toString(36).substr(2, 5)}`, requiredCaptures: 3 },
  { templateId: 'hidden', name: '???', description: 'Unknown Ability', isRevealed: false, type: 'utility', id: `c5-${color}-${Math.random().toString(36).substr(2, 5)}`, requiredCaptures: 5 },
];

const createPlayerState = (color: PlayerColor): PlayerState => ({
  stryxProgress: 0,
  stryxCards: getInitialStryxCards(color),
  activeCardId: null,
  pendingOnUseCardId: null,
  isSelectingShieldTarget: false,
  isExtraTurnFromStun: false,
});

const CameraController = ({ turn, isGameStarted }: { turn: PlayerColor, isGameStarted: boolean }) => {
  const targetPos = useRef(new THREE.Vector3(...CAMERA_VIEWS.white.position));
  const targetLook = useRef(new THREE.Vector3(...CAMERA_VIEWS.white.lookAt));
  
  useFrame((state) => {
    if (!isGameStarted) {
      const t = state.clock.getElapsedTime() * 0.15;
      state.camera.position.set(
        -8 + Math.cos(t) * 1.5,
        2,
        10
      );
      state.camera.lookAt(-5.5, 0.5, 0);
      return;
    }
    const view = turn === 'w' ? CAMERA_VIEWS.white : CAMERA_VIEWS.black;
    targetPos.current.set(...view.position);
    targetLook.current.set(...view.lookAt);
    state.camera.position.lerp(targetPos.current, 0.05);
    
    // Smooth camera lookAt by pointing at the center offset
    const currentLookAt = new THREE.Vector3();
    state.camera.getWorldDirection(currentLookAt);
    state.camera.lookAt(targetLook.current);
  });
  return null;
};

// --- XP Utility ---
export const getXPForLevel = (level: number) => {
  if (level <= 1) return 0;
  return Math.floor(500 * Math.pow(level - 1, 1.8));
};

export const getLevelFromXP = (xp: number) => {
  let level = 1;
  while (level < 100 && getXPForLevel(level + 1) <= xp) {
    level++;
  }
  return level;
};

const App: React.FC = () => {
  const [chess] = useState(new Chess());
  const [isLoadingMatch, setIsLoadingMatch] = useState(false);
  const [gameState, setGameState] = useState<GameState>(() => ({
    user: null,
    board: Array(8).fill(null).map(() => Array(8).fill(null)),
    pieces: initPieces(chess),
    turn: 'w',
    cameraTurn: 'w',
    selectedPieceId: null,
    validMoves: [],
    castleMoves: [],
    ghostMoves: [],
    specialMoves: [],
    illegalMoves: [],
    lastMove: null,
    lastMoveLog: null,
    isGameOver: false,
    winner: null,
    isCheck: false,
    isCheckmate: false,
    isPaused: false,
    timers: { w: 600, b: 600 },
    initialTimers: { w: 600, b: 600 },
    captures: { w: [], b: [] },
    playerStates: {
      w: createPlayerState('w'),
      b: createPlayerState('b'),
    },
    gameMode: null,
    gameVariant: null,
    difficulty: 200, 
    isGameStarted: false,
    isAIThinking: false,
    announcement: null,
    warning: null,
    shieldedPieceId: null,
    skipNextTurn: false,
    lastTurnWasRewrite: false,
    gameStartTime: null,
    gameEndTime: null,
    powerupsUsedCount: { w: 0, b: 0 }
  }));

  // Supabase Session Management
  useEffect(() => {
    const checkUser = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        fetchProfile(session.user.id, session.user.email || '');
      }
    };
    checkUser();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        fetchProfile(session.user.id, session.user.email || '');
      } else {
        setGameState(prev => ({ ...prev, user: null }));
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchProfile = async (userId: string, email: string) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error) {
      console.error('Error fetching profile:', error);
      return;
    }

    if (data) {
      setGameState(prev => ({
        ...prev,
        user: {
          id: data.id,
          username: data.username,
          email: email,
          joinedAt: new Date(data.created_at || Date.now()).getTime(),
          unlockedEloDefault: data.unlocked_elo_default || 200,
          unlockedEloStryx: data.unlocked_elo_stryx || 200,
          totalXP: data.total_xp || 0
        }
      }));
    }
  };

  const commitUserProgression = async (variant: GameVariant, newElo: number, xpEarned: number) => {
    if (!gameState.user) return;

    const isStryx = variant === 'stryx';
    const currentElo = isStryx ? gameState.user.unlockedEloStryx : gameState.user.unlockedEloDefault;
    const nextElo = Math.max(currentElo, newElo);
    const nextXP = (gameState.user.totalXP || 0) + xpEarned;

    const updatePayload: any = { total_xp: nextXP };
    if (isStryx) updatePayload.unlocked_elo_stryx = nextElo;
    else updatePayload.unlocked_elo_default = nextElo;

    const { error } = await supabase
      .from('profiles')
      .update(updatePayload)
      .eq('id', gameState.user.id);

    if (error) {
      console.error('Failed to sync progression to cloud:', error);
    } else {
      setGameState(prev => {
        if (!prev.user) return prev;
        return {
          ...prev,
          user: { 
            ...prev.user, 
            [isStryx ? 'unlockedEloStryx' : 'unlockedEloDefault']: nextElo, 
            totalXP: nextXP 
          }
        };
      });
    }
  };

  useEffect(() => {
    const handleInteraction = () => { 
      if (!gameState.isGameStarted && gameState.user) soundManager.startMenuMusic(); 
      window.removeEventListener('click', handleInteraction); 
    };
    window.addEventListener('click', handleInteraction);
    return () => window.removeEventListener('click', handleInteraction);
  }, [gameState.isGameStarted, gameState.user]);

  useEffect(() => {
    if (!gameState.isGameStarted || isLoadingMatch) return;
    if (gameState.gameMode === 'local') {
      const timer = setTimeout(() => setGameState(prev => ({ ...prev, cameraTurn: prev.turn })), 1000);
      return () => clearTimeout(timer);
    } else {
      if (gameState.cameraTurn !== 'w') setGameState(prev => ({ ...prev, cameraTurn: 'w' }));
    }
  }, [gameState.turn, gameState.isGameStarted, gameState.gameMode, isLoadingMatch]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameState.isPaused || isLoadingMatch) return;
      const turnState = gameState.playerStates[gameState.turn];
      if (e.code === 'Escape' && gameState.isGameStarted && !gameState.isGameOver) {
        if (turnState.pendingOnUseCardId) {
            setGameState(prev => ({ ...prev, playerStates: { ...prev.playerStates, [prev.turn]: { ...turnState, pendingOnUseCardId: null, activeCardId: null } } }));
        } else {
            setGameState(prev => ({ ...prev, isPaused: !prev.isPaused }));
        }
      }
      if (e.code === 'Space' && turnState.pendingOnUseCardId) handleConfirmOnUse();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState.isGameStarted, gameState.isGameOver, gameState.playerStates, gameState.turn, gameState.isPaused, isLoadingMatch]);

  useEffect(() => {
    const newBoard: (PieceData | null)[][] = Array(8).fill(null).map(() => Array(8).fill(null));
    gameState.pieces.filter(p => !p.isDead).forEach(p => {
      const files = 'abcdefgh';
      const cIdx = files.indexOf(p.square[0]);
      const rIdx = 8 - parseInt(p.square[1]);
      newBoard[rIdx][cIdx] = p;
    });
    setGameState(prev => ({ ...prev, board: newBoard }));
  }, [gameState.pieces]);

  useEffect(() => {
    const turnState = gameState.playerStates[gameState.turn];
    const isAITurn = gameState.isGameStarted && !isLoadingMatch && !gameState.isGameOver && !gameState.isPaused && gameState.gameMode === 'ai' && gameState.turn === 'b' && chess.turn() === 'b' && !gameState.announcement?.isActive && !turnState.pendingOnUseCardId && !turnState.isSelectingShieldTarget;
    
    if (isAITurn && !gameState.isAIThinking) {
      let isMounted = true;
      (async () => {
        setGameState(prev => ({ ...prev, isAIThinking: true }));
        await new Promise(resolve => setTimeout(resolve, 800 + Math.random() * 500));
        if (!isMounted) return;
        try {
          const move = getBestLocalMove(chess, gameState.difficulty);
          if (move) {
            handleMove(move.to, move.from, move.promotion, false);
          }
        } finally {
          if (isMounted) setGameState(prev => ({ ...prev, isAIThinking: false }));
        }
      })();
      return () => { isMounted = false; };
    }
  }, [gameState.turn, gameState.isGameStarted, isLoadingMatch, gameState.gameMode, gameState.isGameOver, gameState.isPaused, gameState.announcement, gameState.playerStates, gameState.difficulty]);

  useEffect(() => {
    if (gameState.isGameOver || !gameState.isGameStarted || isLoadingMatch || gameState.isPaused || gameState.isCheckmate || gameState.announcement?.isActive) return;
    const intervalId = setInterval(() => {
      setGameState(prev => {
        if (prev.isGameOver || !prev.isGameStarted || isLoadingMatch || prev.isPaused || prev.isCheckmate || prev.announcement?.isActive) return prev;
        const newTimers = { ...prev.timers };
        newTimers[prev.turn] = Math.max(0, newTimers[prev.turn] - 1);
        if (newTimers[prev.turn] === 0) {
            const winner = prev.turn === 'w' ? 'b' : 'w';
            return { ...prev, timers: newTimers, isGameOver: true, winner, gameEndTime: Date.now() };
        }
        return { ...prev, timers: newTimers };
      });
    }, 1000);
    return () => clearInterval(intervalId);
  }, [gameState.turn, gameState.isGameOver, gameState.isGameStarted, isLoadingMatch, gameState.isPaused, gameState.isCheckmate, gameState.announcement]);

  const handleLogin = (user: User) => {
    setGameState(prev => ({ ...prev, user }));
    soundManager.startMenuMusic();
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setGameState(prev => ({ ...prev, user: null, isGameStarted: false, isPaused: false }));
    soundManager.stopMusic();
  };

  const handleConfirmOnUse = async () => {
    const turnState = gameState.playerStates[gameState.turn];
    const card = turnState.stryxCards.find(c => c.id === turnState.pendingOnUseCardId);
    if (!card) return;
    const currentTurn = gameState.turn;

    setGameState(prev => ({
        ...prev,
        powerupsUsedCount: {
            ...prev.powerupsUsedCount,
            [currentTurn]: prev.powerupsUsedCount[currentTurn] + 1
        }
    }));

    if (card.templateId !== 'shield') {
      setGameState(prev => ({ ...prev, announcement: { isActive: true, text: `${currentTurn === 'w' ? 'WHITE' : 'BLACK'} USED ${card.name}`, variant: 'powerup' }, playerStates: { ...prev.playerStates, [currentTurn]: { ...prev.playerStates[currentTurn], pendingOnUseCardId: null } } }));
      await new Promise(resolve => setTimeout(resolve, 1500));
      setGameState(prev => ({ ...prev, announcement: null }));
    } else {
      setGameState(prev => ({ ...prev, playerStates: { ...prev.playerStates, [currentTurn]: { ...prev.playerStates[currentTurn], pendingOnUseCardId: null } } }));
    }
    if (card.templateId === 'rewrite') {
      if (chess.history().length > 0) {
        chess.undo();
        const fen = chess.fen().split(' '); fen[1] = currentTurn; chess.load(fen.join(' '));
        setGameState(prev => ({ ...prev, pieces: initPieces(chess), lastTurnWasRewrite: true, turn: currentTurn, playerStates: { ...prev.playerStates, [currentTurn]: { ...prev.playerStates[currentTurn], activeCardId: null, stryxProgress: 0, stryxCards: prev.playerStates[currentTurn].stryxCards.map(c => c.id === card.id ? { templateId: 'hidden', name: '???', description: 'Unknown Ability', isRevealed: false, type: 'utility', id: `${c.id}-refill-${Math.random()}`, requiredCaptures: c.requiredCaptures } as StryxCard : c) } } }));
      }
    } else if (card.templateId === 'shield') {
      setGameState(prev => ({ ...prev, playerStates: { ...prev.playerStates, [currentTurn]: { ...prev.playerStates[currentTurn], isSelectingShieldTarget: true } } }));
    }
  };

  const handleShieldSelection = (pieceId: string) => {
    const piece = gameState.pieces.find(p => p.id === pieceId);
    if (!piece || piece.type === 'k' || piece.color !== gameState.turn) return;
    setGameState(prev => {
      const turnState = prev.playerStates[prev.turn];
      return { ...prev, shieldedPieceId: pieceId, playerStates: { ...prev.playerStates, [prev.turn]: { ...turnState, isSelectingShieldTarget: false, activeCardId: null, stryxProgress: 0, stryxCards: turnState.stryxCards.map(c => c.id === turnState.activeCardId ? { templateId: 'hidden', name: '???', description: 'Unknown Ability', isRevealed: false, type: 'utility', id: `${c.id}-refill-${Math.random()}`, requiredCaptures: c.requiredCaptures } as StryxCard : c) } } };
    });
  };

  const calculateGhostMoves = (piece: PieceData): Square[] => {
    if (piece.type === 'p') return [];
    const files = 'abcdefgh';
    const c = files.indexOf(piece.square[0]);
    const r = 8 - parseInt(piece.square[1]);
    const extra: Square[] = [];
    
    // Determine normal directions based on piece type
    let dirs: [number, number][] = [];
    if (piece.type === 'r') dirs = [[0,1],[0,-1],[1,0],[-1,0]];
    else if (piece.type === 'b') dirs = [[1,1],[1,-1],[-1,1],[-1,-1]];
    else if (piece.type === 'q' || piece.type === 'k') dirs = [[0,1],[0,-1],[1,0],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1]];
    else if (piece.type === 'n') return []; // Knight already jumps, doesn't benefit from ghost pathing in this context

    const maxDist = piece.type === 'k' ? 2 : 8;

    dirs.forEach(([dr, dc]) => {
      let jumpedOne = false;
      for (let i = 1; i < maxDist; i++) {
        const nr = r + dr * i, nc = c + dc * i;
        if (nr < 0 || nr > 7 || nc < 0 || nc > 7) break;
        
        const occupant = gameState.board[nr][nc];
        if (!jumpedOne) {
          if (occupant) {
            if (occupant.type === 'k') break; // Rule: cannot phase through the king
            jumpedOne = true;
          }
        } else {
          // Beyond the first block, we can land on empty squares
          if (occupant) break; // Blocked by a second piece
          extra.push(`${files[nc]}${8 - nr}` as Square);
        }
      }
    });
    return extra;
  };

  const calculateRookShiftMoves = (piece: PieceData): Square[] => {
    if (piece.type !== 'r') return [];
    const files = 'abcdefgh';
    const c = files.indexOf(piece.square[0]), r = 8 - parseInt(piece.square[1]);
    const extra: Square[] = [];
    [[1,1],[1,-1],[-1,1],[-1,-1]].forEach(([dr, dc]) => {
      for (let i = 1; i < 8; i++) {
        const nr = r + dr * i, nc = c + dc * i;
        if (nr < 0 || nr > 7 || nc < 0 || nr > 7) break;
        if (gameState.board[nr][nc]) break;
        extra.push(`${files[nc]}${8 - nr}` as Square);
      }
    });
    return extra;
  };

  const selectPiece = (id: string | null) => {
    if (gameState.isGameOver || gameState.isPaused || !gameState.isGameStarted || isLoadingMatch || gameState.isCheckmate || gameState.announcement?.isActive) return;
    const turnState = gameState.playerStates[gameState.turn];
    if (turnState.isSelectingShieldTarget) { if (id) handleShieldSelection(id); return; }
    if (gameState.gameMode === 'ai' && gameState.turn === 'b') return;
    if (id) {
      const p = gameState.pieces.find(p => p.id === id);
      if (!p || p.color !== gameState.turn) return;
      const verboseMoves = chess.moves({ square: p.square, verbose: true });
      const standard = verboseMoves.map(m => m.to as Square);
      let castle: Square[] = [];
      if (p.type === 'k') {
        castle = verboseMoves.filter(m => m.flags.includes('k') || m.flags.includes('q')).map(m => m.to as Square);
      }
      let ghost: Square[] = [], special: Square[] = [];
      const card = turnState.stryxCards.find(c => c.id === turnState.activeCardId);
      if (card?.templateId === 'ghost-step' && p.type !== 'p') ghost = calculateGhostMoves(p);
      if (card?.templateId === 'rook-shift' && p.type === 'r') special = calculateRookShiftMoves(p);
      setGameState(prev => ({ 
        ...prev, 
        selectedPieceId: id, 
        validMoves: [...standard, ...ghost, ...special], 
        castleMoves: castle,
        ghostMoves: ghost, 
        specialMoves: special 
      }));
    } else {
      setGameState(prev => ({ ...prev, selectedPieceId: null, validMoves: [], castleMoves: [], ghostMoves: [], specialMoves: [] }));
    }
  };

  const handleMove = async (to: string, fromOverride?: string, promotionOverride?: string, delayTurnFlip?: boolean) => {
    let from: string;
    if (fromOverride) { from = fromOverride; } else {
      if (!gameState.selectedPieceId) return;
      const p = gameState.pieces.find(p => p.id === gameState.selectedPieceId);
      if (!p) return;
      from = p.square;
    }
    const currentTurn = gameState.turn;
    const turnState = gameState.playerStates[currentTurn];
    const card = turnState.stryxCards.find(c => c.id === turnState.activeCardId);
    if (card?.templateId === 'skip-turn' && gameState.isCheck) { setGameState(prev => ({ ...prev, announcement: { isActive: true, text: "CANNOT STUN WHILE IN CHECK", variant: 'danger' } })); setTimeout(() => setGameState(p => ({ ...p, announcement: null })), 1500); return; }
    const isSpecial = gameState.ghostMoves.includes(to as Square) || gameState.specialMoves.includes(to as Square);
    let move;
    try {
      const target = gameState.pieces.find(p => p.square === to && !p.isDead);
      if (target && target.id === gameState.shieldedPieceId) {
        soundManager.playCapture();
        const nextTurn = currentTurn === 'w' ? 'b' : 'w';
        const fen = chess.fen().split(' '); fen[1] = nextTurn; chess.load(fen.join(' '));
        setGameState(prev => ({ ...prev, shieldedPieceId: null, announcement: { isActive: true, text: `${target.color === 'w' ? 'WHITE' : 'BLACK'}'S SHIELD BROKEN!`, variant: 'danger' }, turn: nextTurn, selectedPieceId: null, validMoves: [] }));
        setTimeout(() => setGameState(p => ({ ...p, announcement: null })), 2000);
        return;
      }
      if (isSpecial) {
        const piece = chess.get(from as Square); if (!piece || chess.get(to as Square)) throw new Error();
        chess.remove(from as Square); chess.put({ type: piece.type, color: piece.color }, to as Square);
        const f = chess.fen().split(' '); f[1] = piece.color === 'w' ? 'b' : 'w'; f[4] = '0'; if (piece.color === 'b') f[5] = (parseInt(f[5]) + 1).toString(); chess.load(f.join(' '));
        move = { from, to, piece: piece.type, color: piece.color, flags: '', san: `Special ${to}`, captured: null };
      } else {
        move = chess.move({ from, to, promotion: promotionOverride || 'q' });
        if (!move) {
            const p = gameState.pieces.find(p => p.square === from && !p.isDead);
            if (p?.id === gameState.shieldedPieceId) setGameState(prev => ({ ...prev, warning: { isActive: true, text: "CANNOT MOVE SHIELD INTO CHECK" } }));
            else if (turnState.isExtraTurnFromStun) setGameState(prev => ({ ...prev, warning: { isActive: true, text: "CANNOT MOVE STUN MOVE INTO CHECK" } }));
            if (!move) setTimeout(() => setGameState(p => ({ ...p, warning: null })), 3000);
        }
      }
      if (!move) return;
      if (move.captured) soundManager.playCapture(); else soundManager.playMove();
      const isCastle = move.flags.includes('k') || move.flags.includes('q');
      if (isCastle) {
        const playerText = currentTurn === 'w' ? 'WHITE' : 'BLACK';
        setGameState(prev => ({ ...prev, announcement: { isActive: true, text: `${playerText} HAS CASTLED`, variant: 'castle' } }));
        setTimeout(() => setGameState(p => ({ ...p, announcement: null })), 1500);
      }
      const inCheck = chess.inCheck(), inCheckmate = chess.isCheckmate();
      const oppositeTurn: PlayerColor = chess.turn() as PlayerColor;
      if (inCheckmate) {
        setGameState(prev => ({ ...prev, announcement: { isActive: true, text: `${oppositeTurn === 'w' ? 'WHITE' : 'BLACK'} IS IN CHECKMATE`, variant: 'danger' } }));
      } else if (inCheck) {
        setGameState(prev => ({ ...prev, announcement: { isActive: true, text: `${oppositeTurn === 'w' ? 'WHITE' : 'BLACK'} IS IN CHECK`, variant: 'danger' } }));
        setTimeout(() => setGameState(p => ({ ...p, announcement: null })), 1500);
      }
      setGameState(prev => {
        const newPieces = prev.pieces.map(p => {
          if (p.square === move.from && !p.isDead) { 
            const pc = { ...p, square: move.to as Square, currentWorldPos: getPosFromSquare(move.to) }; 
            if ((move as any).promotion) pc.type = (move as any).promotion; 
            return pc; 
          }
          if ((move as any).captured && p.square === move.to && !p.isDead) return { ...p, isDead: true };
          if (isCastle && p.type === 'r' && p.color === currentTurn) {
             if (move.flags.includes('k')) {
                if (p.square === (currentTurn === 'w' ? 'h1' : 'h8')) {
                  const targetRookSquare = currentTurn === 'w' ? 'f1' : 'f8';
                  return { ...p, square: targetRookSquare as Square, currentWorldPos: getPosFromSquare(targetRookSquare) };
                }
             } else if (move.flags.includes('q')) {
                if (p.square === (currentTurn === 'w' ? 'a1' : 'a8')) {
                  const targetRookSquare = currentTurn === 'w' ? 'd1' : 'd8';
                  return { ...p, square: targetRookSquare as Square, currentWorldPos: getPosFromSquare(targetRookSquare) };
                }
             }
          }
          return { ...p, isPhasedThrough: false };
        });
        const captures = { ...prev.captures }; if ((move as any).captured) captures[currentTurn] = [...captures[currentTurn], (move as any).captured];
        let nextTurn = delayTurnFlip ? prev.turn : oppositeTurn;
        const updated = { ...prev.playerStates }; 
        const ps = { ...updated[currentTurn] }; 
        
        if ((move as any).captured) {
          ps.stryxProgress++;
          ps.stryxCards = ps.stryxCards.map(c => {
             if (c.templateId === 'hidden' && ps.stryxProgress >= c.requiredCaptures) {
               return { ...getRandomCardFromPool(), id: c.id, requiredCaptures: c.requiredCaptures } as StryxCard;
             }
             return c;
          });
        }
        
        if (turnState.activeCardId) {
          ps.stryxProgress = 0; ps.activeCardId = null;
          ps.stryxCards = ps.stryxCards.map(c => c.id === turnState.activeCardId ? { templateId: 'hidden', name: '???', description: 'Unknown Ability', isRevealed: false, type: 'utility', id: `${c.id}-refill-${Math.random()}`, requiredCaptures: c.requiredCaptures } as StryxCard : c);
          setGameState(p => ({ ...p, powerupsUsedCount: { ...p.powerupsUsedCount, [currentTurn]: p.powerupsUsedCount[currentTurn] + 1 } }));
        }

        if (card?.templateId === 'skip-turn' && !inCheckmate) {
          const skipped = currentTurn === 'w' ? 'b' : 'w';
          const f = chess.fen().split(' ');
          f[1] = currentTurn;
          chess.load(f.join(' '));
          
          setTimeout(() => {
            setGameState(p => ({ ...p, announcement: { isActive: true, text: `${skipped === 'w' ? 'WHITE' : 'BLACK'} STUNNED`, variant: 'danger' } }));
            setTimeout(() => setGameState(p => ({ ...p, announcement: null })), 1600);
          }, 0);
          
          ps.isExtraTurnFromStun = true;
          nextTurn = currentTurn; 
        } else {
          ps.isExtraTurnFromStun = false; 
        }

        updated[currentTurn] = ps;
        
        return { 
          ...prev, 
          pieces: newPieces, 
          turn: nextTurn, 
          selectedPieceId: null, 
          validMoves: [], 
          castleMoves: [],
          ghostMoves: [], 
          specialMoves: [], 
          captures, 
          playerStates: updated, 
          lastMoveLog: { color: move.color as PlayerColor, piece: move.piece as PieceType, captured: (move as any).captured, from: move.from, to: move.to, san: move.san }, 
          isCheck: inCheck, 
          isCheckmate: inCheckmate, 
          isGameOver: inCheckmate ? false : chess.isGameOver(), 
          winner: inCheckmate ? currentTurn : (chess.isGameOver() ? (chess.isDraw() ? 'draw' : currentTurn) : null),
          lastTurnWasRewrite: false,
          gameEndTime: (inCheckmate || chess.isGameOver()) ? Date.now() : prev.gameEndTime
        };
      });

      if (inCheckmate) {
        setTimeout(() => {
          const board = chess.board();
          let wV = 0, bV = 0;
          board.flat().forEach(p => { if(p) { if(p.color === 'w') wV += XP_PIECE_VALUES[p.type]; else bV += XP_PIECE_VALUES[p.type]; } });
          const materialLead = Math.max(0, wV - bV);
          
          let xpEarned = 0;
          let variant = gameState.gameVariant || 'default';
          let nextElo = variant === 'stryx' ? (gameState.user?.unlockedEloStryx || 200) : (gameState.user?.unlockedEloDefault || 200);

          if (currentTurn === 'w' && gameState.gameMode === 'ai') {
             xpEarned = 100 + (materialLead * 10);
             if (gameState.difficulty === nextElo) {
               nextElo = Math.min(2800, nextElo + 25);
             }
          }

          commitUserProgression(variant, nextElo, xpEarned);

          setGameState(prev => ({ 
            ...prev, 
            isGameOver: true, 
            isCheckmate: false, 
            gameEndTime: Date.now() 
          }));
        }, 3000);
      }
    } catch (e) { 
      setGameState(prev => ({ ...prev, isAIThinking: false, announcement: null })); 
    }
  };

  const startGame = (variant: GameVariant, mode: GameMode, difficulty: Difficulty = 200) => { 
    soundManager.startMusic(); 
    setIsLoadingMatch(true);
    
    chess.reset();

    setGameState(prev => ({ 
      ...prev, 
      gameVariant: variant, 
      gameMode: mode, 
      difficulty,
      isGameStarted: true,
      isPaused: false, 
      isCheck: false, 
      isCheckmate: false, 
      isGameOver: false,
      winner: null,
      pieces: initPieces(chess),
      playerStates: { w: createPlayerState('w'), b: createPlayerState('b') }, 
      captures: { w: [], b: [] }, 
      timers: { w: 600, b: 600 },
      announcement: null, 
      warning: null, 
      shieldedPieceId: null, 
      skipNextTurn: false, 
      lastTurnWasRewrite: false,
      gameStartTime: null, 
      gameEndTime: null,
      turn: 'w',
      cameraTurn: 'w',
      powerupsUsedCount: { w: 0, b: 0 }
    }));

    setTimeout(() => {
      setIsLoadingMatch(false);
      setGameState(prev => ({ ...prev, gameStartTime: Date.now() }));
    }, 5000);
  };

  const handleQuit = () => {
    soundManager.stopMusic();
    soundManager.startMenuMusic();
    chess.reset();
    setGameState(prev => ({
      ...prev,
      isGameStarted: false,
      isLoadingMatch: false,
      isPaused: false,
      isGameOver: false,
      winner: null,
      isCheck: false,
      isCheckmate: false,
      turn: 'w',
      cameraTurn: 'w',
      selectedPieceId: null,
      pieces: initPieces(chess),
      captures: { w: [], b: [] },
      timers: { w: 600, b: 600 },
      gameStartTime: null,
      gameEndTime: null,
      announcement: null,
      warning: null,
      lastMoveLog: null
    }));
  };

  const setActiveCard = (id: string | null) => {
    const turnState = gameState.playerStates[gameState.turn];
    if (id === null) {
      setGameState(prev => ({
        ...prev,
        playerStates: {
          ...prev.playerStates,
          [prev.turn]: { ...turnState, activeCardId: null, pendingOnUseCardId: null }
        }
      }));
      return;
    }
    const card = turnState.stryxCards.find(c => c.id === id); 
    if (!card) return;
    if (card.templateId === 'shield' && gameState.shieldedPieceId !== null) { setGameState(prev => ({ ...prev, warning: { isActive: true, text: "SHIELD ALREADY ACTIVE" } })); setTimeout(() => setGameState(p => ({ ...p, warning: null })), 3000); return; }
    if (card.type === 'on-use') {
      if (card.templateId === 'rewrite' && (chess.history().length === 0 || gameState.lastTurnWasRewrite)) { setGameState(p => ({ ...p, announcement: { isActive: true, text: "CANNOT REWRITE NOW", variant: 'danger' } })); setTimeout(() => setGameState(p => ({ ...p, announcement: null })), 1500); return; }
      setGameState(prev => ({ ...prev, playerStates: { ...prev.playerStates, [prev.turn]: { ...turnState, pendingOnUseCardId: id, activeCardId: id } } }));
    } else setGameState(prev => ({ ...prev, playerStates: { ...prev.playerStates, [prev.turn]: { ...turnState, activeCardId: id } } }));
  };

  const shieldable = gameState.playerStates[gameState.turn].isSelectingShieldTarget ? gameState.pieces.filter(p => p.color === gameState.turn && p.type !== 'k' && !p.isDead).map(p => p.square) : [];

  return (
    <div className="w-full h-full relative overflow-hidden bg-[#000000]">
      {!gameState.user && <AuthSystem onLogin={handleLogin} />}
      
      <Canvas shadows camera={{ fov: 60, position: [0, 8, 12] }} gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}>
        <color attach="background" args={['#000000']} />
        
        <Suspense fallback={null}>
           {(!gameState.isGameStarted) ? (
             <group>
               <Environment preset="night" />
               <MenuKnight />
               <spotLight position={[-4, 6, 4]} angle={0.4} penumbra={1} intensity={100} color="#60a5fa" castShadow />
               <spotLight position={[-8, 2, -2]} angle={0.5} penumbra={1} intensity={100} color="#ffffff" />
               <pointLight position={[-4.5, 1, 2]} intensity={15} color="#3b82f6" />
               <ContactShadows opacity={0.6} scale={10} blur={2.0} far={5} color="#000000" position={[-5.5, -1.01, 0]} />
             </group>
           ) : (
             <group>
               <Environment preset="sunset" blur={0.8} />
               <ambientLight intensity={0.4} />
               <spotLight position={[10, 20, 10]} angle={0.6} penumbra={1} intensity={100} castShadow color="#ffd4a0" />
               <directionalLight position={[-15, 12, 10]} intensity={1.5} castShadow color="#ffaa77" />
               <ContactShadows opacity={0.5} scale={35} blur={2.0} far={15} color="#221100" position={[0, -0.01, 0]} />
               <GameScene gameState={gameState} onSelect={selectPiece} onMove={handleMove} shieldableSquares={shieldable} />
             </group>
           )}
        </Suspense>

        <CameraController turn={gameState.cameraTurn} isGameStarted={gameState.isGameStarted} />
      </Canvas>
      
      {gameState.user && (
        <UIOverlay 
          gameState={gameState} 
          isLoadingMatch={isLoadingMatch}
          onStartGame={startGame} 
          onQuit={handleQuit}
          onLogout={handleLogout}
          onTogglePaused={(val) => setGameState(p => ({ ...p, isPaused: val }))} 
          onSetActiveCard={setActiveCard} 
        />
      )}
    </div>
  );
};

export default App;
