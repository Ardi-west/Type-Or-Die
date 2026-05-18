/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Terminal, 
  Heart, 
  Shield, 
  Zap, 
  Trophy, 
  Settings, 
  BarChart3, 
  Play, 
  HelpCircle,
  Skull,
  RefreshCw,
  Home,
  Keyboard as KeyboardIcon
} from 'lucide-react';

// --- Constants & Types ---

type GameState = 'MENU' | 'PLAYING' | 'BOSS_INCOMING' | 'BOSS_FIGHT' | 'GAMEOVER';

interface Enemy {
  id: string;
  word: string;
  typedLength: number;
  x: number;
  y: number;
  speed: number;
  type: 'NORMAL' | 'FAST' | 'HEAVY';
  assetUrl: string;
}

const ASSETS = {
  ENEMY1: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAcmy4Vv2uhQQya18yxWJIudkaFVFAa_ZUeqCNzUJoDQsULczNDt80T2j_IEh3dXmLHpU5H9Hihc-Vo7KdWpg4iT48w_NefS1gk75cRbN6TxqAfG0TnyvbgdErWjVncZ1hzkZQkXXwqs5AF51NiQaDEcek18vSidSC6PdW7NqfKM7CNXWfFMADCYSWCMLQff7NgH_HjKIbQaPHQqOMC_rcQZNJgkF_0BNQ6DW-GoGejFDQRx6r92YLPwILjUc7fTnYHnf7n0TMKC54h',
  ENEMY2: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDgKxBlISaiVp9KdLDislROSsuzR-doIFGXmfMBmDczGqKCjugljqBGlsHyg34RrzTj1H5gMa_1XXINElApXHNXIESFK4qvfD0hhLtjVWdpMlAC60VrAg5zjwBvd5VXiDj6K3HQ38SmsAyXCvPQ7nktN_b6vbohMvrt9bTahn77cMLonDvG11VuGXdP41nsy4wTpDwn58V8nD4kTV-lXXIvDSs0hodItBswbbp4GiFq67Bow-iuCFLp7Ye8xMvmdZElhOqKDKHQRO_s',
  BOSS: 'https://lh3.googleusercontent.com/aida-public/AB6AXuARERdmP_FBgIfRlk2yv94-bQGqsazGF3EzKPjJDqH4rhHmi_3R7doMXS6ChGtjyqI0_i8UCxpwocw_jUgf13nE0Rismgh2n0eL0u6tbqEf_O967JAgKqmiHpp5TgPbmFB9WHc0T_cSANg2HAfQ0PnQHvKYloPXIfxSWGLhhDjN6zOkQ6rjrMJsK11mFT4wc0wFnSoDmF8Dk9DLetD4_qxLNi4WPI-a9btHE655OeTuR8Pv_VAuZGz_TeSiuwsdg2RVXVLc_quxjN6w',
};

const WORDS_POOL = [
  'SYNTAX', 'COMPILER', 'ALGORITHM', 'BINARY', 'DATABASE', 'NETWORK', 'SECURITY', 
  'INTERFACE', 'RUNTIME', 'DEBUGGER', 'MEMORY', 'PROTOCOL', 'ENCRYPTION', 'TERMINAL',
  'SHELL', 'KERNEL', 'HARDWARE', 'SOFTWARE', 'VARIABLE', 'FUNCTION', 'CLASS', 'OBJECT',
  'REACT', 'MOTION', 'TAILWIND', 'FRONTEND', 'BACKEND', 'FULLSTACK', 'REPOSITORY',
  'DEPLOYMENT', 'INTEGRATION', 'FRAMEWORK', 'LIBRARY', 'COLLECTION', 'MUTATION'
];

const INITIAL_HEALTH = 3;
const BOSS_HEALTH_INITIAL = 100;

// --- Helper Components ---

const HUDItem = ({ label, value, colorClass = "text-primary" }: { label: string, value: string | number, colorClass?: string }) => (
  <div className="flex flex-col items-center px-2 sm:px-4">
    <span className="font-label-caps text-on-surface-variant mb-0.5 text-[8px] sm:text-[10px] md:text-[12px]">{label}</span>
    <span className={`font-mono text-sm sm:text-base md:text-lg font-bold ${colorClass}`}>{value}</span>
  </div>
);

const HeartDisplay = ({ lives }: { lives: number }) => (
  <div className="flex gap-0.5 sm:gap-1 px-2 sm:px-4">
    {[...Array(3)].map((_, i) => (
      <Heart 
        key={i} 
        size={16} 
        className={`${i < lives ? "text-secondary fill-secondary" : "text-on-surface-variant/20"} sm:w-5 sm:h-5`} 
      />
    ))}
  </div>
);

// --- Main App ---

export default function App() {
  const [gameState, setGameState] = useState<GameState>('MENU');
  const [score, setScore] = useState(0);
  const [wave, setWave] = useState(5);
  const [lives, setLives] = useState(INITIAL_HEALTH);
  const [combo, setCombo] = useState(1);
  const [enemies, setEnemies] = useState<Enemy[]>([]);
  const [integrity, setIntegrity] = useState(100); 
  const [bossHealth, setBossHealth] = useState(BOSS_HEALTH_INITIAL);
  const [totalWordsTyped, setTotalWordsTyped] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [timeLeft, setTimeLeft] = useState(7);
  const [lastResult, setLastResult] = useState<'SUCCESS' | 'MISTAKE' | null>(null);
  const [currentTargetId, setCurrentTargetId] = useState<string | null>(null);

  const gameLoopRef = useRef<number | null>(null);
  const spawnTimerRef = useRef<number | null>(null);
  const countdownRef = useRef<number | null>(null);
  const arenaRef = useRef<HTMLDivElement>(null);

  const [bossWords, setBossWords] = useState<string[]>([]);
  const [bossPhraseIndex, setBossPhraseIndex] = useState(0);
  const [bossTargetWord, setBossTargetWord] = useState('');
  const [bossTargetTyped, setBossTargetTyped] = useState(0);

  const loseLife = useCallback(() => {
    setLives(l => {
      const next = l - 1;
      if (next <= 0) setGameState('GAMEOVER');
      return next;
    });
    setCombo(1);
    setIntegrity(i => Math.max(0, i - 20));
    setLastResult('MISTAKE');
    setTimeout(() => setLastResult(null), 300);
  }, []);

  const spawnEnemy = useCallback(() => {
    const word = WORDS_POOL[Math.floor(Math.random() * WORDS_POOL.length)];
    const id = Math.random().toString(36).substr(2, 9);
    // Increase complexity or speed based on wave?
    const speedBase = 0.05 + (wave * 0.01);
    const typeIndex = Math.floor(Math.random() * 2);
    const newEnemy: Enemy = {
      id,
      word,
      typedLength: 0,
      x: 100 + Math.random() * 20, // Spawn just off-screen
      y: 20 + Math.random() * 60,
      speed: speedBase + Math.random() * 0.05,
      type: typeIndex === 0 ? 'NORMAL' : 'FAST',
      assetUrl: typeIndex === 0 ? ASSETS.ENEMY1 : ASSETS.ENEMY2
    };
    setEnemies(prev => [...prev, newEnemy]);
  }, [wave]);

  const startBossFight = useCallback(() => {
    setGameState('BOSS_INCOMING');
    setEnemies([]);
    setBossHealth(BOSS_HEALTH_INITIAL);
    const phrases = ["COMPILATION FAILURE", "SYSTEM MALFUNCTION", "OVERRIDE INITIATED", "SYNTAX SOVEREIGN AWAKENS"];
    setBossWords(phrases);
    setBossPhraseIndex(0);
    setBossTargetWord(phrases[0]);
    setBossTargetTyped(0);

    setTimeout(() => {
      setGameState('BOSS_FIGHT');
      setTimeLeft(8);
    }, 3000);
  }, []);

  useEffect(() => {
    if (gameState === 'PLAYING' || gameState === 'BOSS_FIGHT') {
      countdownRef.current = window.setInterval(() => {
        setTimeLeft(t => {
          if (t <= 0) {
            loseLife();
            // Reset timer based on mode
            return gameState === 'BOSS_FIGHT' ? 8 : 7;
          }
          return t - 1;
        });
      }, 1000);
    } else {
      if (countdownRef.current) clearInterval(countdownRef.current);
    }
    return () => {
      if (countdownRef.current) clearInterval(countdownRef.current);
    };
  }, [gameState, loseLife]);

  useEffect(() => {
    if (gameState === 'PLAYING') {
      spawnTimerRef.current = window.setInterval(spawnEnemy, Math.max(1000, 3000 - wave * 200));
      
      const update = () => {
        setEnemies(prev => {
          let hitLeft = false;
          const next = prev.map(e => ({ ...e, x: e.x - e.speed })).filter(e => {
            if (e.x < 0) {
              hitLeft = true;
              return false;
            }
            return true;
          });
          
          if (hitLeft) {
            loseLife();
          }
          return next;
        });
        gameLoopRef.current = requestAnimationFrame(update);
      };
      gameLoopRef.current = requestAnimationFrame(update);

      // Wave progression check
      if (totalWordsTyped > 0 && totalWordsTyped % 10 === 0 && enemies.length === 0) {
        setWave(w => w + 1);
        if ((wave + 1) % 5 === 0) {
          startBossFight();
        }
      }
    } else {
      if (spawnTimerRef.current) clearInterval(spawnTimerRef.current);
      if (gameLoopRef.current) cancelAnimationFrame(gameLoopRef.current);
    }
    return () => {
      if (spawnTimerRef.current) clearInterval(spawnTimerRef.current);
      if (gameLoopRef.current) cancelAnimationFrame(gameLoopRef.current);
    };
  }, [gameState, spawnEnemy, totalWordsTyped, wave, enemies.length, startBossFight]);

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (gameState !== 'PLAYING' && gameState !== 'BOSS_FIGHT') return;

      const char = e.key.toUpperCase();
      if (char.length !== 1 && e.key !== '_') return;

      if (gameState === 'BOSS_FIGHT') {
        const targetWord = bossTargetWord;
        const targetTyped = bossTargetTyped;
        const charToMatch = targetWord[targetTyped].toUpperCase();

        if (char === charToMatch || (e.key === ' ' && charToMatch === ' ')) {
          const nextTyped = targetTyped + 1;
          if (nextTyped === targetWord.length) {
            setBossHealth(h => Math.max(0, h - 25));
            setTimeLeft(8); 
            const nextIndex = bossPhraseIndex + 1;
            if (nextIndex < bossWords.length) {
              setBossPhraseIndex(nextIndex);
              setBossTargetWord(bossWords[nextIndex]);
              setBossTargetTyped(0);
            } else {
              setScore(s => s + 5000);
              setWave(w => w + 1);
              setGameState('PLAYING');
              setTimeLeft(7);
            }
          } else {
            setBossTargetTyped(nextTyped);
          }
          setLastResult('SUCCESS');
          setTimeout(() => setLastResult(null), 100);
        } else {
          setCombo(1);
          setMistakes(m => m + 1);
          setLastResult('MISTAKE');
          setTimeout(() => setLastResult(null), 200);
        }
        return;
      }

      setEnemies(prev => {
        let matchEnemyId = currentTargetId;
        
        if (!matchEnemyId) {
          const found = prev.find(e => e.word[0] === char);
          if (found) {
            matchEnemyId = found.id;
            setCurrentTargetId(found.id);
          }
        }

        let foundMatch = false;
        const next = prev.map(enemy => {
          if (enemy.id === matchEnemyId && enemy.word[enemy.typedLength] === char) {
            foundMatch = true;
            const newTypedLength = enemy.typedLength + 1;
            if (newTypedLength === enemy.word.length) {
              setScore(s => s + (enemy.word.length * 10 * combo));
              setTotalWordsTyped(t => t + 1);
              setCombo(c => Math.min(c + 1, 10));
              setCurrentTargetId(null);
              setTimeLeft(7); 
              return null;
            }
            return { ...enemy, typedLength: newTypedLength };
          }
          return enemy;
        }).filter(Boolean) as Enemy[];

        if (!foundMatch) {
           setMistakes(m => m + 1);
           setCombo(1);
           setLastResult('MISTAKE');
           setTimeout(() => setLastResult(null), 200);
        } else {
          setLastResult('SUCCESS');
          setTimeout(() => setLastResult(null), 100);
        }

        return next;
      });
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [gameState, bossTargetWord, bossTargetTyped, bossPhraseIndex, bossWords, currentTargetId, combo]);

  const startGame = () => {
    setGameState('PLAYING');
    setScore(0);
    setLives(INITIAL_HEALTH);
    setEnemies([]);
    setWave(1);
    setCombo(1);
    setIntegrity(100);
    setTotalWordsTyped(0);
    setMistakes(0);
    setTimeLeft(7);
    setCurrentTargetId(null);
  };

  const goToMenu = () => {
    setGameState('MENU');
  };

  // --- Render Functions ---

  const renderBossFight = () => (
    <div className="relative h-screen w-full bg-[radial-gradient(circle_at_center,_rgba(186,0,44,0.1)_0%,_rgba(248,249,250,1)_70%)] pt-16 overflow-hidden">
      <div className="absolute inset-0 bg-grid-emerald opacity-10 pointer-events-none" />
      
      {/* Top HUD */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-xl border-b border-outline-variant shadow-sm flex justify-between items-center px-4 sm:px-6 h-16">
        <div className="flex items-center gap-2 sm:gap-3">
          <Terminal size={20} className="text-primary sm:w-6 sm:h-6" />
          <span className="font-headline-lg text-lg sm:text-2xl font-extrabold text-primary tracking-tighter uppercase whitespace-nowrap">Boss Wave</span>
        </div>
        <div className="flex items-center">
          <div className="flex flex-col items-end mr-2 sm:mr-4">
            <span className="font-label-caps text-on-surface-variant uppercase text-[8px] sm:text-[10px]">Multiplier</span>
            <span className="font-mono text-sm sm:text-xl font-bold text-secondary">{combo}x</span>
          </div>
          <div className="h-8 w-px bg-outline-variant mx-1 sm:mx-2" />
          <HeartDisplay lives={lives} />
        </div>
      </header>

      {/* Boss Health Bar */}
      <div className="absolute top-20 sm:top-24 left-1/2 -translate-x-1/2 w-[90%] max-w-[800px] z-10">
        <div className="flex justify-between items-end mb-1 sm:mb-2">
          <span className="font-headline-lg text-sm sm:text-2xl text-secondary uppercase italic font-bold">Syntax Sovereign</span>
          <span className="font-mono text-[10px] sm:text-lg text-secondary font-bold">{bossHealth * 840} / {BOSS_HEALTH_INITIAL * 840} HP</span>
        </div>
        <div className="w-full h-3 sm:h-4 bg-secondary/10 rounded-full overflow-hidden border border-outline-variant">
          <motion.div 
            animate={{ width: `${bossHealth}%` }}
            className="h-full bg-gradient-to-r from-secondary to-error transition-all duration-500" 
          />
        </div>
      </div>

      {/* Warning Overlay */}
      {gameState === 'BOSS_INCOMING' && (
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="absolute inset-0 z-40 bg-secondary/5 flex items-center justify-center backdrop-blur-sm"
        >
          <div className="bg-secondary text-white px-12 py-6 rounded-full shadow-2xl border-4 border-white flex items-center gap-6 animate-pulse">
             <Zap size={48} fill="white" />
             <div className="text-left">
               <h2 className="font-headline-lg text-4xl font-black italic tracking-tighter">BOSS INCOMING</h2>
               <p className="font-label-caps tracking-[0.3em]">THREAT LEVEL: TERMINAL</p>
             </div>
          </div>
        </motion.div>
      )}

      {/* Boss Area */}
      <div className="relative w-full h-full flex flex-col items-center justify-center pt-24 pb-32">
        {/* Boss Speech Bubble */}
        <motion.div 
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          className="mb-4 sm:mb-8 relative mx-4"
        >
          <div className="bg-white border-2 border-secondary rounded-2xl p-4 sm:p-6 shadow-xl relative z-10">
            <p className="font-mono text-sm sm:text-xl text-on-surface text-center max-w-xs sm:max-w-md">
              "Your keystrokes are <span className="text-secondary italic font-bold">inefficient</span>. Witness the ultimate compilation error!"
            </p>
            <div className="absolute bottom-[-10px] left-1/2 -translate-x-1/2 w-4 h-4 bg-white border-r-2 border-b-2 border-secondary rotate-45" />
          </div>
        </motion.div>

        {/* Boss Sprite */}
        <div className="relative w-48 h-48 sm:w-80 sm:h-80 flex items-center justify-center">
          <div className="absolute inset-0 bg-secondary/5 rounded-full blur-3xl animate-pulse" />
          <img src={ASSETS.BOSS} alt="Boss" className="w-full h-full object-contain relative z-10 drop-shadow-2xl" referrerPolicy="no-referrer" />
        </div>

        {/* Active Typing Card */}
        <div className="mt-8 sm:mt-12 w-full flex flex-col items-center gap-4 px-4">
          <div className="bg-white border-2 border-secondary px-4 sm:px-8 py-2 sm:py-4 rounded-xl shadow-lg transform scale-100 sm:scale-110 overflow-x-auto max-w-full">
            <div className="flex items-center justify-center font-mono text-lg sm:text-2xl font-bold tracking-widest leading-none whitespace-nowrap">
              <span className="text-primary">{bossTargetWord.slice(0, bossTargetTyped)}</span>
              {bossTargetTyped < bossTargetWord.length && (
                <span className="w-[3px] h-6 bg-primary mx-1 animate-pulse" />
              )}
              <span className="text-on-surface-variant/40">{bossTargetWord.slice(bossTargetTyped)}</span>
            </div>
          </div>
          <div className="font-label-caps text-on-surface-variant/60 tracking-widest mt-2 uppercase">Type the phrase to strike</div>
        </div>
      </div>

      {/* Progress / Timer HUD */}
      <aside className="fixed left-4 sm:left-6 top-1/2 -translate-y-1/2 hidden md:flex flex-col gap-4">
        <div className="glass-panel p-4 rounded-xl w-48">
          <span className="font-label-caps text-on-surface-variant block mb-2 uppercase">Time Remaining</span>
          <div className="h-2 w-full bg-surface-container rounded-full overflow-hidden">
            <motion.div 
              animate={{ width: `${(timeLeft / 8) * 100}%` }}
              className={`h-full ${timeLeft < 3 ? 'bg-secondary' : 'bg-primary'}`} 
            />
          </div>
          <div className="flex justify-between mt-2 font-mono text-xs font-bold text-on-surface-variant">
            <span>{timeLeft}s</span>
            <span>CRITICAL</span>
          </div>
        </div>

        <div className="glass-panel p-4 rounded-xl w-48">
          <span className="font-label-caps text-on-surface-variant block mb-2">COMBO BAR</span>
          <div className="h-2 w-full bg-surface-container rounded-full overflow-hidden">
            <div className="h-full bg-tertiary" style={{ width: `${(combo / 10) * 100}%` }} />
          </div>
          <div className="flex justify-between mt-2 font-mono text-xs font-bold">
            <span className="text-tertiary">{combo * 10}%</span>
            <span className="text-on-surface-variant">x{combo}</span>
          </div>
        </div>
      </aside>

      {/* Bottom HUD */}
      <div className="fixed bottom-24 left-1/2 -translate-x-1/2 flex gap-4 z-40">
        <div className="px-4 py-2 bg-white/80 backdrop-blur-md border border-outline-variant rounded-full flex items-center gap-2 shadow-lg">
          <Heart size={16} className="text-secondary fill-secondary" />
          <span className="font-label-caps text-on-surface font-bold">{lives} Lives</span>
        </div>
        <div className="px-4 py-2 bg-white/80 backdrop-blur-md border border-outline-variant rounded-full flex items-center gap-2 shadow-lg">
          <Zap size={16} className="text-tertiary fill-tertiary" />
          <span className="font-label-caps text-on-surface font-bold">ALPHA CHARGE</span>
        </div>
      </div>
    </div>
  );

  const renderMenu = () => (
    <div className="flex-grow flex flex-col items-center justify-center relative z-10 px-6">
      <div className="absolute inset-0 bg-grid-emerald opacity-30 z-0" />
      
      {/* Silhouettes */}
      <div className="absolute top-[20%] left-[10%] opacity-10 rotate-[-12deg] pointer-events-none">
        <Terminal size={120} className="text-primary" />
      </div>
      <div className="absolute bottom-[15%] right-[12%] opacity-10 rotate-[6deg] pointer-events-none">
        <Skull size={150} className="text-secondary" />
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center z-10 px-4"
      >
        <h1 className="font-headline-lg text-4xl sm:text-6xl font-extrabold text-primary tracking-tighter mb-4">TYPE OR DIE</h1>
        <div className="inline-flex items-center gap-2 bg-white/80 backdrop-blur-md px-3 sm:px-4 py-1 rounded-full border border-outline-variant mb-8 sm:mb-12">
          <Zap size={14} className="text-primary fill-primary" />
          <span className="font-label-caps text-[10px] sm:text-xs text-on-surface-variant">SURVIVAL TYPING PROTOCOL V2.4</span>
        </div>

        <div className="w-full max-w-sm flex flex-col gap-3">
          <motion.button 
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={startGame}
            className="group w-full h-16 bg-primary text-white rounded-xl shadow-[0_4px_0_0_#004c1b] active:shadow-none active:translate-y-1 transition-all flex items-center justify-between px-6 hover:bg-primary-container"
          >
            <span className="font-mono text-xl font-bold">PLAY</span>
            <Play size={24} fill="currentColor" />
          </motion.button>
          
          <motion.button 
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="w-full h-14 bg-white text-on-surface border border-outline-variant rounded-xl shadow-sm hover:bg-surface-container transition-colors flex items-center justify-between px-6"
          >
            <span className="font-mono text-lg font-bold">HOW TO PLAY</span>
            <HelpCircle size={24} className="text-on-surface-variant" />
          </motion.button>
          
          <motion.button 
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="w-full h-14 bg-white text-on-surface border border-outline-variant rounded-xl shadow-sm hover:bg-surface-container transition-colors flex items-center justify-between px-6"
          >
            <span className="font-mono text-lg font-bold">LEADERBOARD</span>
            <Trophy size={24} className="text-on-surface-variant" />
          </motion.button>
        </div>

        <div className="mt-8 bg-white/60 backdrop-blur-md border border-white/50 rounded-full px-6 py-2 shadow-sm flex items-center gap-4">
          <span className="font-label-caps text-primary">DAILY MULTIPLIER ACTIVE</span>
          <div className="h-1 w-24 bg-primary-container/20 rounded-full overflow-hidden">
            <div className="h-full bg-primary w-2/3" />
          </div>
          <span className="font-mono text-primary font-bold">1.5x</span>
        </div>
      </motion.div>
    </div>
  );

  const renderArena = () => (
    <div className="relative h-screen w-full bg-grid-emerald pt-16 overflow-hidden">
      {/* Top HUD */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-xl border-b border-outline-variant shadow-sm flex justify-between items-center px-2 sm:px-6 h-16">
        <div className="flex items-center gap-1 sm:gap-3">
          <Terminal size={18} className="text-primary sm:w-6 sm:h-6" />
          <span className="font-headline-lg text-sm sm:text-2xl font-extrabold text-primary tracking-tighter uppercase whitespace-nowrap">Type or Die</span>
        </div>
        
        <div className="flex items-center">
          <HUDItem label="WAVE" value={String(wave).padStart(2, '0')} />
          <div className="h-8 w-px bg-outline-variant mx-0.5 sm:mx-2" />
          <HUDItem label="SCORE" value={score.toLocaleString()} />
          <div className="h-8 w-px bg-outline-variant mx-0.5 sm:mx-2" />
          <HeartDisplay lives={lives} />
        </div>

        <div className="hidden sm:flex gap-2">
          <button className="p-2 rounded-full hover:bg-surface-container-high transition-colors"><BarChart3 size={20} className="text-on-surface-variant" /></button>
          <button className="p-2 rounded-full hover:bg-surface-container-high transition-colors"><Settings size={20} className="text-on-surface-variant" /></button>
        </div>
      </header>

      {/* Integrity Wall (Left) */}
      <aside className="absolute left-0 top-16 bottom-0 w-8 sm:w-24 bg-white border-r-2 sm:border-r-4 border-primary/20 flex flex-col items-center justify-center gap-2 sm:gap-4 z-10 shadow-2xl">
        <div className="w-1 sm:w-2 h-3/4 bg-surface-container rounded-full relative overflow-hidden">
          <motion.div 
            animate={{ height: `${integrity}%` }}
            className="absolute bottom-0 left-0 right-0 bg-primary-container rounded-full shadow-[0_0_15px_rgba(0,200,83,0.5)]" 
          />
        </div>
        <span className="font-label-caps text-primary [writing-mode:vertical-lr] rotate-180 text-[8px] sm:text-[12px]">INTEGRITY</span>
        <div className="w-6 h-6 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl bg-surface-container-high border sm:border-2 border-outline-variant flex items-center justify-center">
          <Shield size={16} className="text-primary sm:w-6 sm:h-6" />
        </div>
      </aside>

      {/* Combo Popup (Top Right) */}
      <AnimatePresence>
        {combo > 1 && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            className="absolute top-24 right-12 z-20"
          >
            <div className="glass-panel px-6 py-3 rounded-2xl border-2 border-primary animate-pulse">
              <div className="flex items-center gap-2">
                <Zap size={24} className="text-primary fill-primary" />
                <span className="font-headline-lg text-2xl text-primary uppercase">X{combo} Combo</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* Timer Bar (Arena-specific) */}
      <div className="fixed top-16 left-0 right-0 z-40 h-1 bg-surface-container overflow-hidden">
        <motion.div 
          animate={{ width: `${(timeLeft / 7) * 100}%` }}
          className={`h-full ${timeLeft < 3 ? 'bg-secondary' : 'bg-primary'}`} 
        />
      </div>

      {/* Enemies */}
      <div className="relative w-full h-full">
        <AnimatePresence>
          {enemies.map(enemy => (
            <motion.div
              key={enemy.id}
              initial={{ opacity: 0, x: '100%' }}
              animate={{ opacity: 1, x: `${enemy.x}%`, y: `${enemy.y}%` }}
              exit={{ opacity: 0, scale: 0.5 }}
              className="absolute flex flex-col items-center pointer-events-none"
              style={{ transform: 'translate(-50%, -50%)' }}
            >
              <div className="glass-panel px-3 sm:px-4 py-1 sm:py-1.5 rounded-full shadow-md border-primary border sm:border-2 mb-1 sm:mb-2 max-w-[120px] sm:max-w-none overflow-hidden">
                <span className="font-mono text-xs sm:text-lg font-bold whitespace-nowrap">
                  <span className="text-primary">{enemy.word.slice(0, enemy.typedLength)}</span>
                  <span className="text-on-surface-variant/40">{enemy.word.slice(enemy.typedLength)}</span>
                </span>
              </div>
              <div className="w-10 h-10 sm:w-14 sm:h-14 rounded-full bg-white border-2 sm:border-4 border-white shadow-lg overflow-hidden">
                <img src={enemy.assetUrl} alt="enemy" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Input Placeholder Area (Floating bottom) */}
      <div className="fixed bottom-4 sm:bottom-12 left-0 right-0 z-50 flex justify-center flex-col items-center gap-2 sm:gap-4 px-4 overflow-x-hidden">
        <div className="w-full max-w-xl group relative">
          <div className="absolute -inset-1 bg-gradient-to-r from-primary to-primary-container rounded-2xl blur opacity-10 group-focus-within:opacity-30 transition duration-500" />
          <motion.div 
            animate={{ 
              borderColor: lastResult === 'MISTAKE' ? '#ba002c' : lastResult === 'SUCCESS' ? '#00c853' : '#bbcbb8',
              x: lastResult === 'MISTAKE' ? [0, -10, 10, -10, 10, 0] : 0
            }}
            className="relative flex items-center bg-white border-2 border-outline-variant rounded-2xl p-3 sm:p-4 shadow-xl transition-all"
          >
            <KeyboardIcon size={20} className={`${lastResult === 'MISTAKE' ? 'text-secondary' : 'text-primary'} sm:w-6 sm:h-6`} />
            <div className="flex-grow font-mono text-sm sm:text-xl uppercase tracking-widest text-on-surface mx-2 sm:mx-4 truncate">
              {gameState === 'BOSS_FIGHT' ? (
                <span>
                  <span className="text-primary">{bossTargetWord.slice(0, bossTargetTyped)}</span>
                  <span className="text-on-surface-variant/40">{bossTargetWord.slice(bossTargetTyped)}</span>
                </span>
              ) : (
                enemies.find(e => e.id === currentTargetId)?.word ? (
                  <span>
                    <span className="text-primary">{enemies.find(e => e.id === currentTargetId)?.word.slice(0, enemies.find(e => e.id === currentTargetId)?.typedLength)}</span>
                    <span className="text-on-surface-variant/40">{enemies.find(e => e.id === currentTargetId)?.word.slice(enemies.find(e => e.id === currentTargetId)?.typedLength)}</span>
                  </span>
                ) : "Type to target..."
              )}
              <span className="animate-pulse border-r-2 border-primary ml-1" />
            </div>
            <div className="flex items-center gap-1 sm:gap-2">
              <span className={`w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full animate-pulse ${timeLeft < 2 ? 'bg-secondary' : 'bg-primary'}`} />
              <span className="font-label-caps text-[10px] sm:text-xs text-on-surface-variant font-bold">{timeLeft}s</span>
            </div>
          </motion.div>
        </div>

        {/* HUD NAV */}
        <nav className="w-full max-w-[500px] bg-white/90 backdrop-blur-md border border-outline-variant rounded-full shadow-lg p-1 sm:p-1.5 flex justify-around items-center">
          <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} className="flex flex-col items-center justify-center bg-primary-container text-on-primary-container rounded-full px-4 sm:px-6 py-1 sm:py-1.5 transition-all">
            <Play size={16} fill="currentColor" className="sm:w-[18px] sm:h-[18px]" />
            <span className="font-label-caps mt-0.5 sm:mt-1 text-[8px] sm:text-[10px]">ARENA</span>
          </motion.button>
          <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} className="flex flex-col items-center justify-center text-on-surface-variant px-2 sm:px-4 hover:text-primary transition-colors">
            <Zap size={16} className="sm:w-[18px] sm:h-[18px]" />
            <span className="font-label-caps mt-0.5 sm:mt-1 text-[8px] sm:text-[10px]">UPGRADES</span>
          </motion.button>
          <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} className="flex flex-col items-center justify-center text-on-surface-variant px-2 sm:px-4 hover:text-primary transition-colors">
            <Trophy size={16} className="sm:w-[18px] sm:h-[18px]" />
            <span className="font-label-caps mt-0.5 sm:mt-1 text-[8px] sm:text-[10px]">LEADERBOARD</span>
          </motion.button>
          <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} className="flex flex-col items-center justify-center text-on-surface-variant px-2 sm:px-4 hover:text-primary transition-colors">
            <Settings size={16} className="sm:w-[18px] sm:h-[18px]" />
            <span className="font-label-caps mt-0.5 sm:mt-1 text-[8px] sm:text-[10px]">SETTINGS</span>
          </motion.button>
        </nav>
      </div>
    </div>
  );

  const renderGameOver = () => (
    <div className="flex-grow flex flex-col items-center justify-center relative z-10 px-4 sm:px-gutter bg-surface">
      <div className="absolute inset-0 bg-grid-emerald opacity-10 z-0 pointer-events-none" />
      
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-lg flex flex-col items-center"
      >
        <div className="mb-8 sm:mb-12 text-center">
          <h1 className="font-headline-lg text-4xl sm:text-6xl font-extrabold text-secondary tracking-tighter mb-2 italic">GAME OVER</h1>
          <div className="h-1 sm:h-1.5 w-24 sm:w-32 bg-secondary mx-auto rounded-full" />
        </div>

        <div className="w-full bg-white border border-outline-variant p-6 sm:p-10 rounded-2xl sm:rounded-3xl shadow-2xl space-y-6 sm:space-y-8 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-secondary to-transparent opacity-50" />
          
          <div className="text-center">
            <p className="font-label-caps text-on-surface-variant mb-1 text-[10px] sm:text-xs">FINAL SCORE</p>
            <p className="font-mono text-4xl sm:text-6xl font-extrabold text-primary tracking-tight">{score.toLocaleString()}</p>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-4 border-t border-outline-variant pt-6 sm:pt-8">
            <div className="flex flex-col items-center">
              <span className="font-label-caps text-on-surface-variant mb-0.5 text-[8px] sm:text-[10px]">WAVE</span>
              <span className="font-mono text-lg sm:text-2xl font-bold">{wave}</span>
            </div>
            <div className="flex flex-col items-center border-x border-outline-variant">
              <span className="font-label-caps text-on-surface-variant mb-0.5 text-[8px] sm:text-[10px]">WORDS</span>
              <span className="font-mono text-lg sm:text-2xl font-bold">{totalWordsTyped}</span>
            </div>
            <div className="flex flex-col items-center">
              <span className="font-label-caps text-on-surface-variant mb-0.5 text-[8px] sm:text-[10px]">MISTAKES</span>
              <span className="font-mono text-lg sm:text-2xl font-bold text-secondary">{mistakes}</span>
            </div>
          </div>

          <div className="flex justify-center">
            <div className="bg-primary/10 text-primary px-3 sm:px-4 py-1 sm:py-2 rounded-full border border-primary/20 flex items-center gap-2">
              <Trophy size={14} className="fill-primary sm:w-[18px] sm:h-[18px]" />
              <span className="font-label-caps font-bold text-[8px] sm:text-[10px]">NEW PERSONAL BEST!</span>
            </div>
          </div>
        </div>

        <div className="mt-8 sm:mt-10 flex flex-col sm:flex-row gap-3 sm:gap-4 w-full px-4 sm:px-0">
          <button 
            onClick={startGame}
            className="flex-1 bg-secondary text-white font-bold h-14 sm:h-16 rounded-xl sm:rounded-2xl shadow-lg hover:shadow-xl active:scale-[0.98] transition-all flex items-center justify-center gap-3"
          >
            <RefreshCw size={20} className="sm:w-6 sm:h-6" />
            <span className="text-sm sm:text-base">TRY AGAIN</span>
          </button>
          <button 
            onClick={goToMenu}
            className="flex-1 bg-white text-on-surface-variant border border-outline-variant font-bold h-14 sm:h-16 rounded-xl sm:rounded-2xl hover:bg-surface-container transition-all flex items-center justify-center gap-3"
          >
            <Home size={20} className="sm:w-6 sm:h-6" />
            <span className="text-sm sm:text-base">MAIN MENU</span>
          </button>
        </div>

        <p className="mt-8 font-label-caps text-on-surface-variant/40 italic">
          Ranked #242 globally for Wave 40+ runs
        </p>
      </motion.div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-surface overflow-hidden selection:bg-primary/20">
        <AnimatePresence mode="wait">
          {gameState === 'MENU' && <motion.div key="menu" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="contents">{renderMenu()}</motion.div>}
          {gameState === 'PLAYING' && <motion.div key="arena" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="contents">{renderArena()}</motion.div>}
          {(gameState === 'BOSS_INCOMING' || gameState === 'BOSS_FIGHT') && <motion.div key="boss" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="contents">{renderBossFight()}</motion.div>}
          {gameState === 'GAMEOVER' && <motion.div key="gameover" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="contents">{renderGameOver()}</motion.div>}
        </AnimatePresence>
    </div>
  );
}
