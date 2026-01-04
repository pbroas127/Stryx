
import React, { useState, useRef, useEffect } from 'react';
import { GameState, PieceType, GameMode, GameVariant, Difficulty, StryxCard, PlayerColor } from '../types';
import { soundManager } from '../SoundManager';
import { getXPForLevel, getLevelFromXP } from '../App';

interface UIOverlayProps {
  gameState: GameState;
  isLoadingMatch?: boolean;
  onStartGame: (variant: GameVariant, mode: GameMode, difficulty: Difficulty) => void;
  onQuit?: () => void;
  onLogout?: () => void;
  onTogglePaused: (val: boolean) => void;
  onSetActiveCard: (id: string | null) => void;
}

const PIECE_VALUES: Record<PieceType, number> = {
  p: 1, n: 3, b: 3, r: 5, q: 9, k: 0
};

const POWERUP_DATA = [
  { id: 'ghost-step', name: 'GHOST STEP', type: 'Utility', desc: 'Phase through one piece. Cannot land on occupied squares.' },
  { id: 'rook-shift', name: 'ROOK SHIFT', type: 'Buff', desc: 'Allows Rook to move diagonally. No Capturing. Must land on empty square.' },
  { id: 'rewrite', name: 'REWRITE', type: 'On-Use', desc: "Undo the opponent's last move. Use before your move." },
  { id: 'shield', name: 'SHIELD', type: 'On-Use', desc: 'Protects a friendly piece from one capture. Invisible to opponent.' },
  { id: 'skip-turn', name: 'STUN', type: 'Utility', desc: 'Force opponent to skip their next turn. Cannot use if in check.' },
];

const formatTime = (seconds: number) => {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
};

const formatDuration = (ms: number) => {
  const seconds = Math.floor(ms / 1000);
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}m ${s}s`;
};

const PieceIcon: React.FC<{ type: PieceType; color: string; size?: string }> = ({ type, color, size = '1.2em' }) => {
  const symbols: Record<PieceType, string> = {
    p: '♟', r: '♜', n: '♞', b: '♝', q: '♛', k: '♚'
  };
  return <span className="inline-block mx-0.5 align-middle" style={{ color, fontSize: size }}>{symbols[type]}</span>;
};

const EloWheel: React.FC<{ 
  selectedElo: number, 
  unlockedElo: number, 
  onSelect: (elo: number) => void 
}> = ({ selectedElo, unlockedElo, onSelect }) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const eloLevels = Array.from({ length: (2800 - 200) / 25 + 1 }, (_, i) => 200 + i * 25);

  const handleWheel = (e: React.WheelEvent) => {
    if (scrollRef.current) {
      scrollRef.current.scrollLeft += e.deltaY;
    }
  };

  const centerOnElo = (elo: number) => {
    const el = document.getElementById(`elo-${elo}`);
    if (el && scrollRef.current) {
      const containerWidth = scrollRef.current.offsetWidth;
      const elOffset = el.offsetLeft;
      const elWidth = el.offsetWidth;
      scrollRef.current.scrollTo({
        left: elOffset - containerWidth / 2 + elWidth / 2,
        behavior: 'smooth'
      });
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => centerOnElo(selectedElo), 100);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="relative w-full py-2 group select-none">
      <div 
        ref={scrollRef}
        onWheel={handleWheel}
        className="flex items-center gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory px-[45%] py-6"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
      >
        {eloLevels.map((elo) => {
          const isLocked = elo > unlockedElo;
          const isSelected = elo === selectedElo;
          return (
            <div 
              key={elo}
              id={`elo-${elo}`}
              onClick={() => {
                if (!isLocked) {
                  onSelect(elo);
                  centerOnElo(elo);
                  soundManager.playMenuSelect();
                }
              }}
              className={`snap-center flex-shrink-0 w-24 h-24 rounded-lg border-2 flex flex-col items-center justify-center transition-all cursor-pointer relative
                ${isSelected ? 'scale-115 border-orange-500 bg-orange-600/20 shadow-[0_0_30px_rgba(234,88,12,0.4)] z-10' : 'border-white/5 bg-white/5'}
                ${isLocked ? 'opacity-20 cursor-not-allowed grayscale' : 'hover:border-white/40 hover:scale-105'}
              `}
            >
              {isLocked && (
                <div className="absolute top-2 right-2 text-[10px] opacity-60">
                  <svg className="w-3 h-3 fill-white/50" viewBox="0 0 24 24"><path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zM9 6c0-1.66 1.34-3 3-3s3 1.34 3 3v2H9V6zm9 14H6V10h12v10zm-6-3c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2z"/></svg>
                </div>
              )}
              {!isLocked && elo < unlockedElo && (
                 <div className="absolute top-1 left-1 flex gap-0.5">
                   <div className="w-1 h-1 rounded-full bg-green-500 animate-pulse" />
                 </div>
              )}
              <span className={`text-[8px] font-black uppercase tracking-widest mb-1 ${isSelected ? 'text-orange-500' : 'text-zinc-500'}`}>Rating</span>
              <span className={`text-xl font-black italic tracking-tighter ${isSelected ? 'text-white' : 'text-white/60'}`}>{elo}</span>
              {isSelected && <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-orange-500 rounded-full" />}
            </div>
          );
        })}
      </div>
      
      <div className="absolute left-1/2 -translate-x-1/2 top-0 bottom-0 w-[2px] bg-orange-600/30 pointer-events-none z-0" />
      <div className="absolute left-4 top-1/2 -translate-y-1/2 text-white/10 pointer-events-none text-2xl font-black">←</div>
      <div className="absolute right-4 top-1/2 -translate-y-1/2 text-white/10 pointer-events-none text-2xl font-black">→</div>
    </div>
  );
};

const LevelDiamond: React.FC<{ level: number; progress: number }> = ({ level, progress }) => {
  const size = 44;
  const stroke = 3;
  const center = size / 2;
  const side = (size - stroke) / Math.sqrt(2);
  const path = `M ${center} ${stroke/2} L ${size - stroke/2} ${center} L ${center} ${size - stroke/2} L ${stroke/2} ${center} Z`;
  const circumference = side * 4;

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="absolute inset-0 -rotate-90">
        <path d={path} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth={stroke} />
        <path 
          d={path} 
          fill="none" 
          stroke="#3b82f6" 
          strokeWidth={stroke} 
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - progress)}
          strokeLinecap="square"
          className="transition-all duration-1000"
        />
      </svg>
      <div className="rotate-0 flex flex-col items-center">
        <span className="text-[10px] font-black text-white/40 leading-none">LVL</span>
        <span className="text-sm font-black italic text-white leading-none">{level}</span>
      </div>
    </div>
  );
};

const StryxCardItem: React.FC<{ 
  card: StryxCard, 
  index: number, 
  total: number, 
  isDragging: boolean, 
  isUnlocked: boolean,
  onDragStart: (e: React.MouseEvent, id: string) => void,
  onMouseEnter: (id: string) => void,
  onMouseLeave: () => void 
}> = ({ card, index, total, isDragging, isUnlocked, onDragStart, onMouseEnter, onMouseLeave }) => {
  const [hasTriggeredUnlock, setHasTriggeredUnlock] = useState(false);

  useEffect(() => {
    if (isUnlocked && !hasTriggeredUnlock) {
      setHasTriggeredUnlock(true);
    } else if (!isUnlocked) {
      setHasTriggeredUnlock(false);
    }
  }, [isUnlocked, hasTriggeredUnlock]);

  const visualIndex = (total - 1) - index;
  const rotation = (visualIndex - (total - 1) / 2) * 10;
  const offsetX = (visualIndex - (total - 1) / 2) * 20;
  const zIndex = (total - index) + 10;

  return (
    <div 
      style={{
        transform: isDragging 
          ? 'scale(0.8) translateY(100px)' 
          : `rotate(${rotation}deg) translateX(${offsetX}px)`,
        zIndex: zIndex,
      }}
      className={`absolute top-0 left-0 transition-transform duration-300 pointer-events-none`}
    >
      <div 
        onMouseDown={(e) => isUnlocked && onDragStart(e, card.id)}
        onMouseEnter={() => onMouseEnter(card.id)}
        onMouseLeave={onMouseLeave}
        className={`w-20 h-28 rounded-lg border-2 transition-all select-none pointer-events-auto shadow-xl
          ${isUnlocked ? 'cursor-grab active:cursor-grabbing hover:-translate-y-4 hover:scale-105 border-zinc-500 bg-zinc-900 shadow-orange-950/20' : 'cursor-default border-white/20 bg-zinc-950'}
          ${isDragging ? 'opacity-0' : 'opacity-100'}
          ${hasTriggeredUnlock ? 'animate-unlock' : ''}
          flex flex-col items-center justify-center p-2 text-center overflow-hidden
        `}
      >
        {!isUnlocked ? (
          <div className="flex flex-col items-center gap-1">
            <div className="text-[10px] font-black text-white/40 uppercase italic tracking-tighter">Locked</div>
          </div>
        ) : (
          <div className="animate-in fade-in duration-500 flex flex-col items-center">
            <div className="text-[6px] font-black text-zinc-400 uppercase tracking-widest mb-1">{card.type}</div>
            <div className="text-[8px] font-black text-white leading-tight uppercase mb-2">{card.name}</div>
            <div className="w-full h-[0.5px] bg-zinc-500/50 mb-2" />
            <div className="text-[6px] text-white/60 leading-normal uppercase">{card.description}</div>
          </div>
        )}
        <div className={`absolute top-1 right-1 w-1.5 h-1.5 rounded-full ${isUnlocked ? 'bg-orange-500 animate-pulse shadow-[0_0_8px_rgba(249,115,22,1)]' : 'bg-white/5'}`} />
      </div>
    </div>
  );
};

const UIOverlay: React.FC<UIOverlayProps> = ({ gameState, isLoadingMatch, onStartGame, onQuit, onLogout, onTogglePaused, onSetActiveCard }) => {
  const [activeTab, setActiveTab] = useState<'default' | 'stryx' | null>(null);
  const [selectedSubMode, setSelectedSubMode] = useState<GameMode | null>(null);
  const [menuNavigation, setMenuNavigation] = useState<'home' | 'progression' | 'settings' | 'powerups'>('home');
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  
  const [selectedEloDefault, setSelectedEloDefault] = useState<number>(gameState.user?.unlockedEloDefault || 200);
  const [selectedEloStryx, setSelectedEloStryx] = useState<number>(gameState.user?.unlockedEloStryx || 200);

  const [dragInfo, setDragInfo] = useState<{ id: string, x: number, y: number } | null>(null);
  const [hoveredCardId, setHoveredCardId] = useState<string | null>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const whiteScoreValue = gameState.captures.w.reduce((acc, p) => acc + PIECE_VALUES[p], 0);
  const blackScoreValue = gameState.captures.b.reduce((acc, p) => acc + PIECE_VALUES[p], 0);
  const scoreDiffVal = whiteScoreValue - blackScoreValue;

  const cardOwner: PlayerColor = gameState.gameMode === 'ai' ? 'w' : gameState.turn;
  const turnState = gameState.playerStates[cardOwner];

  const [annPhase, setAnnPhase] = useState<'in' | 'hold' | 'out' | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setIsProfileOpen(false);
      }
    };
    window.addEventListener('mousedown', handleClickOutside);
    return () => window.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (gameState.announcement?.isActive) {
      setAnnPhase('in');
      setTimeout(() => setAnnPhase('hold'), 400);
      setTimeout(() => setAnnPhase('out'), 1300);
    } else {
      setAnnPhase(null);
    }
  }, [gameState.announcement?.isActive]);

  const onDragStart = (e: React.MouseEvent, id: string) => {
    setDragInfo({ id, x: e.clientX, y: e.clientY });
    setHoveredCardId(null);
  };

  useEffect(() => {
    if (!dragInfo) return;
    const handleMouseMove = (e: MouseEvent) => setDragInfo(p => p ? { ...p, x: e.clientX, y: e.clientY } : null);
    const handleMouseUp = (e: MouseEvent) => {
      if (slotRef.current) {
        const r = slotRef.current.getBoundingClientRect();
        if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
          onSetActiveCard(dragInfo.id);
          soundManager.playMenuSelect();
        }
      }
      setDragInfo(null);
    };
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [dragInfo, onSetActiveCard]);

  const activeCard = turnState?.stryxCards.find(c => c.id === turnState.activeCardId);
  const hoveredCard = turnState?.stryxCards.find(c => c.id === hoveredCardId);
  const isUnlockedHovered = hoveredCard ? turnState.stryxProgress >= hoveredCard.requiredCaptures : false;

  const pendingOnUse = turnState?.stryxCards.find(c => c.id === turnState.pendingOnUseCardId);
  const showBlur = (!!hoveredCard && isUnlockedHovered) || !!gameState.announcement || !!turnState?.pendingOnUseCardId;

  const currentEloSelection = activeTab === 'stryx' ? selectedEloStryx : selectedEloDefault;
  const currentUnlockedElo = activeTab === 'stryx' ? (gameState.user?.unlockedEloStryx || 200) : (gameState.user?.unlockedEloDefault || 200);
  const isEloStageUnlocked = currentEloSelection <= currentUnlockedElo;

  const currentXP = gameState.user?.totalXP || 0;
  const currentLevel = getLevelFromXP(currentXP);
  const nextLevelXP = getXPForLevel(currentLevel + 1);
  const currentLevelXP = getXPForLevel(currentLevel);
  const levelProgress = nextLevelXP === currentLevelXP ? 0 : (currentXP - currentLevelXP) / (nextLevelXP - currentLevelXP);

  if (isLoadingMatch) {
    return (
      <div className="absolute inset-0 z-[100] bg-black flex flex-col items-center justify-center p-8 pointer-events-auto overflow-hidden text-center">
        <div className="text-center space-y-2 animate-pulse">
           <div className="text-4xl font-black italic tracking-tighter text-white uppercase opacity-50">INITIALIZING ARENA</div>
           <div className="text-[10px] font-black text-orange-600 uppercase tracking-[0.5em]">Synchronizing Tactical Grid</div>
        </div>
        
        <div className="absolute bottom-12 right-12 flex items-center gap-4">
           <div className="text-right">
             <div className="text-[10px] font-black text-white/30 uppercase tracking-widest">Deploying</div>
             <div className="text-[8px] font-black text-orange-500 uppercase tracking-[0.3em]">STRYX-CORE v4.2</div>
           </div>
           <div className="w-12 h-12 border-4 border-white/5 border-t-orange-600 rounded-full animate-spin shadow-[0_0_20px_rgba(234,88,12,0.3)]"></div>
        </div>

        <div className="absolute inset-0 pointer-events-none bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(255,0,0,0.06),rgba(0,255,0,0.02),rgba(0,0,255,0.06))] z-[101] bg-[length:100%_4px,3px_100%]" />
      </div>
    );
  }

  if (!gameState.isGameStarted) {
    if (menuNavigation === 'settings' || menuNavigation === 'powerups') {
      return (
        <div className="absolute inset-0 z-[100] flex items-stretch overflow-hidden bg-black pointer-events-auto">
          <button 
            onClick={() => { setMenuNavigation('home'); soundManager.playMenuBack(); }}
            className="absolute top-12 left-12 flex items-center gap-3 text-white/40 hover:text-white transition-colors group z-[101] pointer-events-auto"
          >
            <span className="text-xl group-hover:-translate-x-1 transition-transform">←</span>
            <span className="text-[10px] font-black uppercase tracking-[0.3em]">Back</span>
          </button>

          <div className="w-full h-full flex flex-col items-center justify-center p-12 text-center animate-in fade-in zoom-in duration-500">
            {menuNavigation === 'settings' && (
               <div className="space-y-12 max-w-sm w-full">
                  <h1 className="text-7xl font-black italic tracking-tight text-white uppercase">SETTINGS</h1>
                  <div className="space-y-4">
                    <button className="w-full bg-white/5 hover:bg-white hover:text-black text-white py-5 font-black uppercase tracking-[0.2em] transition-all text-[11px] border border-white/10" onClick={() => { setMenuNavigation('powerups'); soundManager.playMenuSelect(); }}>View Powerups</button>
                    <button className="w-full bg-white/5 hover:bg-white hover:text-black text-white py-5 font-black uppercase tracking-[0.2em] transition-all text-[11px] border border-white/10">Audio Configuration</button>
                    <button className="w-full bg-white/5 hover:bg-white hover:text-black text-white py-5 font-black uppercase tracking-[0.2em] transition-all text-[11px] border border-white/10">Graphics Quality</button>
                    <button className="w-full bg-red-950/20 text-red-500 py-4 font-black uppercase tracking-zinc-[0.2em] transition-all text-[10px] border border-red-500/20 hover:bg-red-600 hover:text-white" onClick={() => window.location.reload()}>Reset Application</button>
                  </div>
               </div>
            )}
            {menuNavigation === 'powerups' && (
              <div className="w-full max-w-4xl">
                 <h1 className="text-6xl font-black italic tracking-tight text-white uppercase mb-12">TACTICAL ARSENAL</h1>
                 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {POWERUP_DATA.map(p => (
                      <div key={p.id} className="bg-zinc-900 border border-white/10 p-6 text-left space-y-3 hover:border-orange-500 transition-colors">
                        <div className="flex justify-between items-start">
                          <span className="text-[8px] font-black text-orange-500 uppercase tracking-widest">{p.type}</span>
                          <div className="w-2 h-2 rounded-full bg-orange-500" />
                        </div>
                        <h3 className="text-xl font-black text-white italic">{p.name}</h3>
                        <p className="text-[10px] text-zinc-500 uppercase font-bold leading-relaxed">{p.desc}</p>
                      </div>
                    ))}
                 </div>
                 <button 
                  onClick={() => { setMenuNavigation('settings'); soundManager.playMenuBack(); }}
                  className="mt-12 text-[10px] font-black uppercase tracking-widest text-zinc-500 hover:text-white transition-colors pointer-events-auto"
                 >
                   Back to Settings
                 </button>
              </div>
            )}
          </div>
        </div>
      );
    }

    return (
      <div className="absolute inset-0 z-50 flex items-stretch overflow-hidden bg-black/0 pointer-events-none">
        
        <div className="fixed top-8 right-8 z-[60] flex items-center gap-6 pointer-events-auto animate-in slide-in-from-top-8 duration-700">
          <LevelDiamond level={currentLevel} progress={levelProgress} />
          <div className="relative" ref={profileRef}>
            <button 
              onClick={() => { setIsProfileOpen(!isProfileOpen); soundManager.playMenuSelect(); }}
              className={`w-12 h-12 rounded-full border-2 transition-all flex items-center justify-center overflow-hidden bg-zinc-900 shadow-xl
                ${isProfileOpen ? 'border-orange-600 scale-110' : 'border-white/20 hover:border-white'}
              `}
            >
              <svg viewBox="0 0 24 24" className="w-7 h-7 fill-white/60">
                <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
              </svg>
            </button>

            {isProfileOpen && (
              <div className="absolute top-full right-0 mt-4 w-56 bg-zinc-950 border border-white/10 shadow-2xl p-2 animate-in slide-in-from-top-4 duration-200">
                <div className="px-4 py-3 border-b border-white/5 mb-2">
                  <div className="text-[8px] font-black text-zinc-500 uppercase tracking-widest">Active Operative</div>
                  <div className="text-sm font-black text-white italic">{gameState.user?.username || 'STRYX_PILOT_01'}</div>
                  <div className="text-[8px] font-black text-blue-500 uppercase mt-1">Total XP: {currentXP.toLocaleString()}</div>
                </div>
                <button 
                  onClick={() => { setMenuNavigation('progression'); setIsProfileOpen(false); soundManager.playMenuSelect(); }}
                  className="w-full text-left px-4 py-2.5 text-[10px] font-black uppercase tracking-widest text-white/60 hover:bg-white hover:text-black transition-all flex justify-between items-center group">
                  <span>View Progression</span>
                  <span className="opacity-0 group-hover:opacity-100 transition-opacity">→</span>
                </button>
                <div className="h-px bg-white/5 my-2" />
                <button 
                  onClick={() => onLogout?.()}
                  className="w-full text-left px-4 py-2.5 text-[10px] font-black uppercase tracking-widest text-red-500 hover:bg-red-600 hover:text-white transition-all"
                >
                  Logout
                </button>
              </div>
            )}
          </div>

          <button 
            onClick={() => { setMenuNavigation('settings'); soundManager.playMenuSelect(); }}
            className="w-12 h-12 flex flex-col items-center justify-center gap-1.5 bg-black/40 hover:bg-orange-600 transition-all border border-white/10 group shadow-lg"
          >
            <div className="w-6 h-0.5 bg-white group-hover:scale-x-110 transition-transform" />
            <div className="w-6 h-0.5 bg-white group-hover:scale-x-110 transition-transform" />
            <div className="w-6 h-0.5 bg-white group-hover:scale-x-110 transition-transform" />
          </button>
        </div>

        <div className="w-[45%] h-full" />
        
        <div className="w-[55%] h-full flex flex-col justify-start pt-32 px-12 pointer-events-auto bg-black border-l border-white/5 overflow-y-auto overflow-x-hidden">
          <div className="mb-10 animate-in slide-in-from-right-12 duration-700">
            <h1 className="text-[90px] font-black italic tracking-tighter text-white leading-[0.85] mb-2">STRYX</h1>
            <div className="flex items-center gap-4">
               <div className="h-1 w-20 bg-orange-600" />
               <p className="text-zinc-500 font-bold tracking-[0.3em] uppercase text-[9px]">Tactical Engagement Simulation</p>
            </div>
          </div>

          <div className="flex items-center gap-1 mb-8 border-b border-white/10 pb-4">
             <button 
               onClick={() => { setMenuNavigation('home'); soundManager.playMenuSelect(); }}
               className={`px-8 py-2 text-[11px] font-black uppercase tracking-[0.4em] transition-all border-b-2 
                 ${menuNavigation === 'home' ? 'text-white border-orange-600' : 'text-zinc-600 border-transparent hover:text-zinc-400'}`}
             >
               Arena
             </button>
             <button 
               onClick={() => { setMenuNavigation('progression'); soundManager.playMenuSelect(); }}
               className={`px-8 py-2 text-[11px] font-black uppercase tracking-[0.4em] transition-all border-b-2 
                 ${menuNavigation === 'progression' ? 'text-white border-orange-600' : 'text-zinc-600 border-transparent hover:text-zinc-400'}`}
             >
               Progression
             </button>
          </div>

          {menuNavigation === 'home' ? (
            <div className="space-y-4 max-w-xl animate-in fade-in slide-in-from-right-4 duration-500">
              <div className="grid grid-cols-1 gap-3">
                <button 
                  onClick={() => { setActiveTab('default'); setSelectedSubMode(null); soundManager.playMenuSelect(); }}
                  className={`group relative overflow-hidden text-left py-3 px-6 transition-all duration-300 border-l-4 ${activeTab === 'default' ? 'bg-white text-black border-orange-600' : 'bg-white/5 text-white border-transparent hover:bg-white/10'}`}
                >
                  <div className="text-[8px] font-black uppercase tracking-[0.2em] mb-1 opacity-60">Classical Rules</div>
                  <div className="text-xl font-black uppercase italic tracking-tight">DEFAULT MODE</div>
                </button>

                {activeTab === 'default' && (
                  <div className="grid grid-cols-2 gap-2 animate-in slide-in-from-top-4 duration-300 ml-4 mb-1">
                    <button onClick={() => { setSelectedSubMode('ai'); soundManager.playMenuSelect(); }} className={`relative py-3 font-black uppercase tracking-widest text-[9px] transition-all border ${selectedSubMode === 'ai' ? 'bg-orange-600 text-white border-orange-400' : 'bg-zinc-800 text-white border-transparent hover:bg-zinc-700'}`}>
                      VS CPU
                      <span className="absolute -top-1.5 -right-1 bg-blue-600 text-[6px] px-1 rounded-sm text-white border border-blue-400 shadow-sm">+XP</span>
                    </button>
                    <button onClick={() => { setSelectedSubMode('local'); soundManager.playMenuSelect(); }} className={`relative py-3 font-black uppercase tracking-widest text-[9px] transition-all border ${selectedSubMode === 'local' ? 'bg-orange-600 text-white border-orange-400' : 'bg-zinc-800 text-white border-transparent hover:bg-zinc-700'}`}>
                      VS PLAYER
                      <span className="absolute -top-1.5 -right-1 bg-zinc-600 text-[6px] px-1 rounded-sm text-white/50 border border-zinc-500">NO XP</span>
                    </button>
                  </div>
                )}

                <button 
                  onClick={() => { setActiveTab('stryx'); setSelectedSubMode(null); soundManager.playMenuSelect(); }}
                  className={`group relative overflow-hidden text-left py-3 px-6 transition-all duration-300 border-l-4 ${activeTab === 'stryx' ? 'bg-white text-black border-orange-600' : 'bg-white/5 text-white border-transparent hover:bg-white/10'}`}
                >
                  <div className="text-[8px] font-black uppercase tracking-[0.2em] mb-1 opacity-60">Enhanced Mechanics</div>
                  <div className="text-xl font-black uppercase italic tracking-tight">STRYX MODE</div>
                </button>

                {activeTab === 'stryx' && (
                  <div className="grid grid-cols-2 gap-2 animate-in slide-in-from-top-4 duration-300 ml-4 mb-1">
                    <button onClick={() => { setSelectedSubMode('ai'); soundManager.playMenuSelect(); }} className={`relative py-3 font-black uppercase tracking-widest text-[9px] transition-all border ${selectedSubMode === 'ai' ? 'bg-orange-600 text-white border-orange-400' : 'bg-zinc-800 text-white border-transparent hover:bg-zinc-700'}`}>
                      VS CPU
                      <span className="absolute -top-1.5 -right-1 bg-blue-600 text-[6px] px-1 rounded-sm text-white border border-blue-400 shadow-sm">+XP</span>
                    </button>
                    <button onClick={() => { setSelectedSubMode('local'); soundManager.playMenuSelect(); }} className={`relative py-3 font-black uppercase tracking-widest text-[9px] transition-all border ${selectedSubMode === 'local' ? 'bg-orange-600 text-white border-orange-400' : 'bg-zinc-800 text-white border-transparent hover:bg-zinc-700'}`}>
                      VS PLAYER
                      <span className="absolute -top-1.5 -right-1 bg-zinc-600 text-[6px] px-1 rounded-sm text-white/50 border border-zinc-500">NO XP</span>
                    </button>
                  </div>
                )}
              </div>

              {activeTab && selectedSubMode === 'ai' && (
                <div className="pt-2 animate-in fade-in slide-in-from-left-4 duration-500 ml-4 bg-black/40 p-4 border border-white/5 rounded-lg overflow-hidden">
                  <div className="flex justify-between items-end mb-2">
                     <div className="text-[9px] font-black text-white/40 uppercase tracking-[0.2em]">Deployment Sector: {activeTab === 'stryx' ? 'STRYX' : 'CLASSICAL'}</div>
                     <div className="text-xl font-black italic text-orange-500">{currentEloSelection} ELO</div>
                  </div>
                  
                  <EloWheel 
                    selectedElo={currentEloSelection} 
                    unlockedElo={currentUnlockedElo} 
                    onSelect={activeTab === 'stryx' ? setSelectedEloStryx : setSelectedEloDefault} 
                  />

                  {!isEloStageUnlocked && (
                    <div className="text-center mt-2 animate-pulse">
                      <span className="text-[8px] font-black text-red-500 uppercase tracking-widest">Sector Locked: Defeat previous Elo levels to proceed</span>
                    </div>
                  )}
                </div>
              )}

              {activeTab && selectedSubMode && (
                <div className="pt-4 animate-in zoom-in fade-in duration-500 ml-4">
                  <button 
                    disabled={selectedSubMode === 'ai' && !isEloStageUnlocked}
                    onClick={() => onStartGame(activeTab, selectedSubMode, currentEloSelection)}
                    className={`w-full group relative overflow-hidden py-4 px-6 transition-all duration-300 flex items-center justify-center gap-3 border-2 shadow-[0_0_20px_rgba(255,255,255,0.1)]
                      ${(selectedSubMode === 'ai' && !isEloStageUnlocked) 
                        ? 'bg-zinc-900 text-zinc-600 border-zinc-800 cursor-not-allowed' 
                        : 'bg-white text-black border-transparent hover:bg-orange-600 hover:text-white hover:border-white'}`}
                  >
                    <div className="text-xl font-black italic uppercase tracking-tighter">
                      {selectedSubMode === 'ai' && !isEloStageUnlocked ? 'SYSTEMS LOCKED' : 'INITIATE MATCH'}
                    </div>
                    {!(selectedSubMode === 'ai' && !isEloStageUnlocked) && <div className="text-orange-600 group-hover:text-white text-lg">→</div>}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-6 max-w-xl animate-in fade-in slide-in-from-right-4 duration-500 pb-12">
               <div className="bg-zinc-900/40 border border-white/5 p-6 relative overflow-hidden group">
                  <div className="absolute top-0 right-0 w-24 h-24 bg-white/5 rotate-45 translate-x-12 -translate-y-12" />
                  <div className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-2">Classical Sector</div>
                  <div className="text-2xl font-black italic text-white uppercase mb-3">DEFAULT RANKING</div>
                  <div className="flex items-baseline gap-2">
                     <span className="text-5xl font-black italic tracking-tighter text-white">{gameState.user?.unlockedEloDefault}</span>
                     <span className="text-[9px] font-black text-zinc-600 uppercase">Points</span>
                  </div>
               </div>

               <div className="bg-zinc-900/40 border border-orange-500/10 p-6 relative overflow-hidden group">
                  <div className="absolute top-0 right-0 w-24 h-24 bg-orange-600/5 rotate-45 translate-x-12 -translate-y-12" />
                  <div className="text-[10px] font-black text-orange-500 uppercase tracking-widest mb-2">Enhanced Sector</div>
                  <div className="text-2xl font-black italic text-white uppercase mb-3">STRYX MASTERY</div>
                  <div className="flex items-baseline gap-2">
                     <span className="text-5xl font-black italic tracking-tighter text-white">{gameState.user?.unlockedEloStryx}</span>
                     <span className="text-[9px] font-black text-zinc-600 uppercase">Points</span>
                  </div>
               </div>

               <div className="grid grid-cols-2 gap-4">
                  <div className="bg-white/5 border border-white/10 p-5">
                    <div className="text-[8px] font-black text-blue-400 uppercase tracking-widest mb-1">Operative Level</div>
                    <div className="text-3xl font-black italic text-white">{currentLevel}</div>
                  </div>
                  <div className="bg-white/5 border border-white/10 p-5">
                    <div className="text-[8px] font-black text-blue-400 uppercase tracking-widest mb-1">Current XP</div>
                    <div className="text-3xl font-black italic text-white">{currentXP} / {nextLevelXP}</div>
                  </div>
               </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (gameState.isPaused) {
    return (
      <div className="absolute inset-0 z-[60] flex items-center justify-center bg-black/95 p-4 pointer-events-auto">
        <div className="max-w-xl w-full text-center space-y-12 animate-in fade-in zoom-in duration-500">
          <h1 className="text-7xl font-black italic tracking-tight text-white uppercase">PAUSED</h1>
          <div className="flex flex-col gap-4 max-w-xs mx-auto">
            <button onClick={() => onTogglePaused(false)} className="w-full bg-white text-black py-5 font-black uppercase tracking-[0.2em] hover:bg-orange-600 hover:text-white transition-all text-xs">Resume Game</button>
            <button onClick={() => onQuit ? onQuit() : window.location.reload()} className="w-full text-red-600 hover:text-red-500 py-4 font-black uppercase tracking-zinc-[0.2em] transition-all text-[10px]">Quit Match</button>
          </div>
        </div>
      </div>
    );
  }

  const getSummaryData = () => {
    const duration = gameState.gameEndTime && gameState.gameStartTime ? gameState.gameEndTime - gameState.gameStartTime : 0;
    const whiteUsed = gameState.initialTimers.w - gameState.timers.w;
    const blackUsed = gameState.initialTimers.b - gameState.timers.b;
    const timeLead = whiteUsed < blackUsed ? { color: 'w', diff: blackUsed - whiteUsed } : { color: 'b', diff: whiteUsed - blackUsed };
    const materialLead = scoreDiffVal > 0 ? { color: 'w', val: scoreDiffVal } : { color: 'b', val: Math.abs(scoreDiffVal) };
    
    let xpEarned = 0;
    if (gameState.winner === 'w' && gameState.gameMode === 'ai') {
        xpEarned = 100 + (Math.max(0, scoreDiffVal) * 10);
    }

    return { duration, timeLead, materialLead, xpEarned };
  };

  const summary = gameState.isGameOver ? getSummaryData() : null;

  return (
    <div className="absolute inset-0 pointer-events-none font-sans text-white p-8 overflow-hidden">
      {showBlur && <div className="fixed inset-0 z-[40] backdrop-blur-md bg-black/20 animate-in fade-in duration-300" />}
      
      {gameState.isGameStarted && !gameState.isGameOver && !gameState.isPaused && (
        <div className="fixed top-8 right-8 z-[50] flex items-center gap-4 pointer-events-auto">
          <div className="flex flex-col items-end gap-1">
             <div className="text-[9px] font-black text-white/30 uppercase tracking-[0.2em]">Pilot Active</div>
             <div className="text-[11px] font-black italic text-white/60">{gameState.user?.username}</div>
          </div>

          {gameState.lastMoveLog && (
            <div className="bg-black/80 border-l-2 border-orange-600 px-5 py-2 flex items-center gap-4 animate-in slide-in-from-right-8 duration-300 shadow-xl backdrop-blur-sm">
              <div className="flex flex-col">
                 <span className="text-[9px] font-black text-white/40 uppercase leading-none mb-1">Last Move</span>
                 <div className="flex items-center gap-2">
                   <PieceIcon type={gameState.lastMoveLog.piece} color={gameState.lastMoveLog.color === 'w' ? '#fff' : '#888'} size="1.4em" />
                   <span className="text-[11px] font-black italic tracking-tighter text-white">
                     {gameState.lastMoveLog.from.toUpperCase()} → {gameState.lastMoveLog.to.toUpperCase()}
                   </span>
                 </div>
              </div>
              <div className="h-6 w-px bg-white/10" />
              <div className="text-2xl font-black italic text-orange-500 tracking-tighter">{gameState.lastMoveLog.san}</div>
            </div>
          )}

          <button 
            onClick={() => { onTogglePaused(true); soundManager.playMenuSelect(); }}
            className="w-12 h-12 flex flex-col items-center justify-center gap-1.5 bg-black/40 hover:bg-orange-600/80 transition-all border border-white/10 group shadow-lg"
          >
            <div className="w-6 h-0.5 bg-white group-hover:scale-x-110 transition-transform" />
            <div className="w-6 h-0.5 bg-white group-hover:scale-x-110 transition-transform" />
            <div className="w-6 h-0.5 bg-white group-hover:scale-x-110 transition-transform" />
          </button>
        </div>
      )}

      {pendingOnUse && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center animate-in zoom-in fade-in duration-300">
          <div className="bg-zinc-900 border-2 border-orange-500 p-8 text-center max-w-sm w-full space-y-6 shadow-2xl pointer-events-auto">
             <div className="text-[10px] font-black text-orange-500 uppercase tracking-[0.5em]">Activation Required</div>
             <div className="text-3xl font-black italic text-white uppercase tracking-tight">{pendingOnUse.name}</div>
             <div className="pt-4 space-y-2">
                <div className="bg-white text-black py-3 px-6 font-black uppercase tracking-[0.2em] text-[11px] animate-pulse">Press SPACE to Confirm</div>
                <div className="text-[9px] font-black text-white/30 uppercase tracking-widest">or ESC to Cancel</div>
             </div>
          </div>
        </div>
      )}

      {turnState?.isSelectingShieldTarget && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-[110] bg-blue-600/80 backdrop-blur-xl border border-blue-400 px-6 py-2 rounded-full shadow-2xl animate-in slide-in-from-top-4 duration-500">
          <div className="text-xs font-black italic text-white tracking-widest uppercase">Select piece to Shield</div>
        </div>
      )}

      {gameState.announcement?.isActive && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center pointer-events-none">
          <div className={`w-full py-8 flex flex-col items-center justify-center transform origin-center border-y-2 border-white
            ${gameState.announcement.variant === 'danger' ? 'bg-red-700 shadow-[0_0_80px_rgba(185,28,28,0.6)]' : 'bg-orange-600 shadow-[0_0_80px_rgba(234,88,12,0.6)]'}
            ${annPhase === 'in' ? 'animate-banner-in' : ''}
            ${annPhase === 'hold' ? 'animate-banner-out' : ''}
          `}>
             <div className="text-5xl font-black italic text-white tracking-tight uppercase px-12 text-center whitespace-nowrap">
               {gameState.announcement.text}
             </div>
          </div>
        </div>
      )}

      {gameState.warning?.isActive && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-[110] bg-red-600 text-white px-8 py-2 font-black italic tracking-wider uppercase text-[10px] animate-in slide-in-from-top-2">
          {gameState.warning.text}
        </div>
      )}

      {hoveredCard && isUnlockedHovered && (
        <div className="fixed inset-0 z-[45] flex items-center justify-center animate-in zoom-in fade-in duration-300 pointer-events-none">
          <div className={`w-[320px] bg-zinc-900 border-4 border-orange-500 shadow-2xl rounded-3xl p-10 text-center flex flex-col items-center`}>
            <div className={`text-[10px] font-black text-orange-500 uppercase tracking-[0.5em] mb-4`}>CORE ABILITY</div>
            <div className={`text-4xl font-black uppercase italic leading-none mb-8 text-white`}>
              {hoveredCard.name}
            </div>
            <div className={`text-sm uppercase font-medium leading-relaxed max-w-xs text-white/80`}>
              {hoveredCard.description}
            </div>
          </div>
        </div>
      )}

      <div className="fixed top-8 left-8 flex flex-col gap-1 z-50">
        <div className="bg-black/60 px-4 py-2 flex items-center gap-4 border-l-2 border-white">
          <div className="flex flex-col"><span className="text-[9px] font-black opacity-40 uppercase">WHITE</span>{scoreDiffVal > 0 && <span className="text-[10px] font-black text-green-400">+{scoreDiffVal}</span>}</div>
          <div className="flex gap-0.5 max-w-[150px] flex-wrap">{gameState.captures.w.map((p, i) => <PieceIcon key={i} type={p} color="#fff" size="0.65em" />)}</div>
        </div>
        <div className="bg-black/60 px-4 py-2 flex items-center gap-4 border-l-2 border-orange-600">
          <div className="flex flex-col"><span className="text-[9px] font-black opacity-40 uppercase">BLACK</span>{scoreDiffVal < 0 && <span className="text-[10px] font-black text-orange-400">+{Math.abs(scoreDiffVal)}</span>}</div>
          <div className="flex gap-0.5 max-w-[150px] flex-wrap">{gameState.captures.b.map((p, i) => <PieceIcon key={i} type={p} color="#888" size="0.65em" />)}</div>
        </div>
      </div>

      {gameState.gameVariant === 'stryx' && (
        <div className="fixed top-[120px] left-8 flex flex-col items-center gap-4 pointer-events-auto z-50">
          <div className="relative w-20 h-32">
            {turnState?.stryxCards.map((card, idx) => (
              <StryxCardItem 
                key={card.id} 
                card={card} 
                index={idx}
                total={turnState.stryxCards.length}
                isDragging={dragInfo?.id === card.id}
                isUnlocked={turnState.stryxProgress >= card.requiredCaptures}
                onDragStart={onDragStart}
                onMouseEnter={setHoveredCardId}
                onMouseLeave={() => setHoveredCardId(null)}
              />
            ))}
          </div>

          <div className="h-10 flex flex-col items-center justify-center">
             {hoveredCard && !isUnlockedHovered && (
               <div className="text-center animate-in fade-in slide-in-from-top-1 duration-200">
                 <div className="text-[12px] font-black text-orange-500 tracking-widest">{turnState.stryxProgress}/{hoveredCard.requiredCaptures}</div>
                 <div className="text-[6px] text-white/50 uppercase font-black">Captures to Unlock</div>
               </div>
             )}
          </div>

          <div ref={slotRef} className={`w-20 h-28 border-2 border-dashed border-black rounded-xl flex flex-col items-center justify-center transition-all p-2 text-center ${activeCard ? 'bg-zinc-600/5' : 'bg-white/[0.02]'} ${dragInfo ? 'scale-110 border-orange-600' : ''}`}>
            {activeCard ? (
              <div className="animate-in fade-in zoom-in">
                <div className="text-[9px] font-black text-white uppercase leading-tight mb-2">{activeCard.name}</div>
                <button 
                  onClick={() => onSetActiveCard(null)} 
                  className="text-[8px] font-black text-red-500 hover:text-red-400 uppercase tracking-widest py-1 px-2 border border-red-900/50 bg-red-950/20 rounded-sm hover:bg-red-900 hover:text-white transition-all pointer-events-auto"
                >
                  Eject
                </button>
              </div>
            ) : (
              <div className="text-[7px] font-black text-white/10 uppercase tracking-widest leading-loose">Socket<br/>Available</div>
            )}
          </div>
        </div>
      )}

      <div className="fixed top-8 left-1/2 -translate-x-1/2 flex items-center gap-1 z-50">
        <div className={`px-5 py-1.5 font-black text-lg italic ${gameState.turn === 'w' ? 'bg-white text-black' : 'bg-black/40 text-white/20'}`}>{formatTime(gameState.timers.w)}</div>
        <div className={`px-5 py-1.5 font-black text-lg italic ${gameState.turn === 'b' ? 'bg-orange-600 text-white' : 'bg-black/40 text-white/20'}`}>{formatTime(gameState.timers.b)}</div>
      </div>

      {gameState.isGameOver && summary && (
        <div className="fixed inset-0 bg-black flex items-center justify-center pointer-events-auto z-[120] animate-in fade-in duration-700">
          <div className="text-center space-y-12 max-w-2xl w-full p-8 overflow-y-auto">
            <div className="space-y-4 animate-in slide-in-from-top-10 duration-700">
               <h2 className={`text-6xl font-black italic tracking-tight uppercase ${gameState.winner === 'w' ? 'text-white' : (gameState.winner === 'b' ? 'text-orange-500' : (gameState.winner === 'draw' ? 'text-zinc-500' : 'text-white'))}`}>
                 {gameState.winner === 'w' ? 'WHITE WINS' : (gameState.winner === 'b' ? 'BLACK WINS' : 'MATCH DRAW')}
               </h2>
               <h1 className="text-8xl font-black italic tracking-tighter text-white/10 uppercase leading-none">ARENA CLOSED</h1>
            </div>
            
            <div className="grid grid-cols-2 gap-8 text-left">
              <div className="space-y-4 bg-white/[0.03] p-6 border border-white/5">
                <div className="text-[10px] font-black text-orange-500 uppercase tracking-widest">General Intel</div>
                <div className="space-y-2">
                  <div className="flex justify-between text-xs"><span className="text-white/40">Total Game Time:</span><span className="font-black text-white">{formatDuration(summary.duration)}</span></div>
                  <div className="flex justify-between text-xs"><span className="text-white/40">Time Lead:</span><span className={`font-black ${summary.timeLead.color === 'w' ? 'text-white' : 'text-orange-500'}`}>{summary.timeLead.color === 'w' ? 'WHITE' : 'BLACK'} USED {formatDuration(summary.timeLead.diff)} LESS</span></div>
                </div>
              </div>
              
              <div className="space-y-4 bg-white/[0.03] p-6 border border-white/5">
                <div className="text-[10px] font-black text-orange-500 uppercase tracking-widest">Tactical Metrics</div>
                <div className="space-y-2">
                  <div className="flex justify-between text-xs"><span className="text-white/40">Material Lead:</span><span className="font-black text-white">{summary.materialLead.color === 'w' ? 'WHITE' : 'BLACK'} +{summary.materialLead.val}</span></div>
                  <div className="flex justify-between text-xs"><span className="text-white/40">Powerups Used:</span><span className="font-black text-white">W: {gameState.powerupsUsedCount.w} | B: {gameState.powerupsUsedCount.b}</span></div>
                </div>
              </div>
            </div>

            <div className="pt-8 flex flex-col items-center">
              {gameState.gameMode === 'ai' && (
                <div className="mb-6 animate-in slide-in-from-bottom-4 duration-1000">
                  <div className="text-blue-500 font-black italic tracking-[0.2em] text-2xl uppercase">+{summary.xpEarned} GRID XP EARNED</div>
                  <div className="text-[8px] font-black text-blue-400/50 uppercase tracking-[0.4em] mt-1">Tactical Proficiency Recognized</div>
                </div>
              )}
              <button className="text-black bg-white px-20 py-6 font-black uppercase tracking-[0.4em] text-[11px] hover:bg-orange-600 hover:text-white transition-all rounded-sm shadow-2xl pointer-events-auto" onClick={() => onQuit ? onQuit() : window.location.reload()}>Return to Menu</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UIOverlay;
