import { useState, useEffect, useRef, useCallback } from 'react';
import { audioSynth } from '../lib/audioSynth';
import { DUMMY_AI_TRACKS } from '../lib/tracks';
import { Position, Direction } from '../types';
import { Play, RotateCcw, Flame, Sparkles, Volume2, Gamepad2, AlertCircle } from 'lucide-react';

interface SnakeGameProps {
  currentTrackId: string;
  onScoreChange: (score: number) => void;
  gameActive: boolean;
  setGameActive: (active: boolean) => void;
  speedMode: 'manual' | 'bpm-sync';
  manualSpeed: number; // 1 (slow), 2 (medium), 3 (fast)
}

export default function SnakeGame({
  currentTrackId,
  onScoreChange,
  gameActive,
  setGameActive,
  speedMode,
  manualSpeed,
}: SnakeGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  
  // Game parameters
  const GRID_SIZE = 20; // 20x20 grid
  
  // High Score state
  const [highScore, setHighScore] = useState<number>(() => {
    const saved = localStorage.getItem('neon_snake_high_score');
    return saved ? parseInt(saved, 10) : 0;
  });

  // State for snake logic
  const [snake, setSnake] = useState<Position[]>([
    { x: 10, y: 10 },
    { x: 10, y: 11 },
    { x: 10, y: 12 },
  ]);
  const [food, setFood] = useState<Position>({ x: 5, y: 5 });
  const [direction, setDirection] = useState<Direction>('UP');
  const [gameOver, setGameOver] = useState<boolean>(false);
  const [score, setScore] = useState<number>(0);
  const [consecutiveEats, setConsecutiveEats] = useState<number>(0); // Combo system
  const particlesRef = useRef<Array<{ x: number, y: number, vx: number, vy: number, alpha: number, color: string }>>([]);

  // Ref tracking to bypass closure staleness in intervals
  const snakeRef = useRef<Position[]>(snake);
  const directionRef = useRef<Direction>(direction);
  const foodRef = useRef<Position>(food);
  const gameOverRef = useRef<boolean>(gameOver);
  const scoreRef = useRef<number>(score);
  const gameActiveRef = useRef<boolean>(gameActive);

  // Update refs on change
  useEffect(() => { snakeRef.current = snake; }, [snake]);
  useEffect(() => { directionRef.current = direction; }, [direction]);
  useEffect(() => { foodRef.current = food; }, [food]);
  useEffect(() => { gameOverRef.current = gameOver; }, [gameOver]);
  useEffect(() => { scoreRef.current = score; }, [score]);
  useEffect(() => { gameActiveRef.current = gameActive; }, [gameActive]);

  // Track specific glow and aesthetic parameters
  const currentTrack = DUMMY_AI_TRACKS.find(t => t.id === currentTrackId) || DUMMY_AI_TRACKS[0];
  const neonColorHex = currentTrack.glowColor;

  // Retrieve speed interval duration in ms
  const getSpeedInterval = useCallback(() => {
    if (speedMode === 'bpm-sync') {
      // Scale game ticks/speed directly synchronized to music tempo
      // A faster BPM means faster snake updates!
      const track = DUMMY_AI_TRACKS.find(t => t.id === currentTrackId) || DUMMY_AI_TRACKS[0];
      // Map 92 BPM to 180ms delay, and 142 BPM to 100ms delay
      // Formula: higher bpm -> shorter delay
      const baseDelay = (60 / track.tempo) * 280; // Scalable delay matching beats
      return Math.max(70, Math.min(220, baseDelay));
    } else {
      // Manual Speeds
      switch (manualSpeed) {
        case 1: return 180; // Cruise
        case 3: return 85;  // Hyper Drive
        case 2:
        default: return 120; // Medium
      }
    }
  }, [speedMode, currentTrackId, manualSpeed]);

  // Spawn food avoiding snake bodies
  const spawnFood = useCallback((currentSnake: Position[]) => {
    let attempts = 0;
    while (attempts < 100) {
      const newFoodX = Math.floor(Math.random() * GRID_SIZE);
      const newFoodY = Math.floor(Math.random() * GRID_SIZE);
      
      const collidesWithSnake = currentSnake.some(p => p.x === newFoodX && p.y === newFoodY);
      if (!collidesWithSnake) {
        setFood({ x: newFoodX, y: newFoodY });
        return;
      }
      attempts++;
    }
    // Fallback
    setFood({ x: 3, y: 3 });
  }, []);

  // Set initial game conditions
  const startNewGame = useCallback(() => {
    const initialSnake = [
      { x: 10, y: 10 },
      { x: 10, y: 11 },
      { x: 10, y: 12 },
    ];
    setSnake(initialSnake);
    setDirection('UP');
    setScore(0);
    onScoreChange(0);
    setConsecutiveEats(0);
    setGameOver(false);
    setGameActive(true);
    spawnFood(initialSnake);
    particlesRef.current = [];
    audioSynth.triggerEffect('start');
  }, [spawnFood, onScoreChange, setGameActive]);

  // Handles movement inputs
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (gameOverRef.current) return;
    
    // Resume audio context on keystroke if not already unlocked
    audioSynth.resumeContext();

    const currentDir = directionRef.current;
    let newDir: Direction | null = null;

    switch (e.key) {
      case 'ArrowUp':
      case 'w':
      case 'W':
        if (currentDir !== 'DOWN') newDir = 'UP';
        break;
      case 'ArrowDown':
      case 's':
      case 'S':
        if (currentDir !== 'UP') newDir = 'DOWN';
        break;
      case 'ArrowLeft':
      case 'a':
      case 'A':
        if (currentDir !== 'RIGHT') newDir = 'LEFT';
        break;
      case 'ArrowRight':
      case 'd':
      case 'D':
        if (currentDir !== 'LEFT') newDir = 'RIGHT';
        break;
      case ' ': // Space plays/pauses game
        e.preventDefault();
        setGameActive(!gameActiveRef.current);
        break;
    }

    if (newDir) {
      e.preventDefault();
      // Ensure we haven't already started the game and need to activate it
      if (!gameActiveRef.current && !gameOverRef.current) {
        setGameActive(true);
      }
      setDirection(newDir);
    }
  }, [setGameActive]);

  // Native touch handler directions
  const handleDpadPress = useCallback((newDir: Direction) => {
    audioSynth.resumeContext();
    if (gameOverRef.current) return;
    
    const currentDir = directionRef.current;
    let allowChange = false;

    if (newDir === 'UP' && currentDir !== 'DOWN') allowChange = true;
    if (newDir === 'DOWN' && currentDir !== 'UP') allowChange = true;
    if (newDir === 'LEFT' && currentDir !== 'RIGHT') allowChange = true;
    if (newDir === 'RIGHT' && currentDir !== 'LEFT') allowChange = true;

    if (allowChange) {
      if (!gameActiveRef.current) {
        setGameActive(true);
      }
      setDirection(newDir);
    }
  }, [setGameActive]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [handleKeyDown]);

  // Particle spawning on food consumption
  const spawnParticles = useCallback((pos: Position, color: string) => {
    const freshParticles = Array.from({ length: 12 }).map(() => {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 3 + 1;
      return {
        x: pos.x * 20 + 10,
        y: pos.y * 20 + 10,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        alpha: 1.0,
        color: color
      };
    });
    particlesRef.current = [...particlesRef.current, ...freshParticles];
  }, []);

  // Perform active game ticks
  const performTick = useCallback(() => {
    if (!gameActiveRef.current || gameOverRef.current) return;

    const currentSnake = [...snakeRef.current];
    const currentDir = directionRef.current;
    const currentFood = foodRef.current;
    const head = { ...currentSnake[0] };

    // Move head to new cell
    switch (currentDir) {
      case 'UP': head.y -= 1; break;
      case 'DOWN': head.y += 1; break;
      case 'LEFT': head.x -= 1; break;
      case 'RIGHT': head.x += 1; break;
    }

    // Grid wraps around (cyber retro theme wrap-around or crash?)
    // Let's implement classic boundary crash because it makes the gameplay real with an absolute retro feeling,
    // but glowing boundaries will visually signal this!
    if (head.x < 0 || head.x >= GRID_SIZE || head.y < 0 || head.y >= GRID_SIZE) {
      // Crash boundary
      setGameOver(true);
      setGameActive(false);
      audioSynth.triggerEffect('hurt');
      return;
    }

    // Body collisions check
    const bodyHit = currentSnake.some((p, i) => i > 0 && p.x === head.x && p.y === head.y);
    if (bodyHit) {
      setGameOver(true);
      setGameActive(false);
      audioSynth.triggerEffect('hurt');
      return;
    }

    const newSnake = [head, ...currentSnake];

    // Check if head hit food
    if (head.x === currentFood.x && head.y === currentFood.y) {
      // Eat sound
      audioSynth.triggerEffect('eat');
      
      // Points calculations including tempo speeds!
      const basePoints = 10;
      const multiplier = speedMode === 'bpm-sync' ? 1.5 : manualSpeed * 0.8 + 0.2;
      const addedPoints = Math.round(basePoints * multiplier);
      const newScore = scoreRef.current + addedPoints;
      
      setScore(newScore);
      onScoreChange(newScore);
      setConsecutiveEats(v => v + 1);

      // Multiplier visuals
      spawnParticles(currentFood, neonColorHex);

      // Handle custom high score updating
      if (newScore > highScore) {
        setHighScore(newScore);
        localStorage.setItem('neon_snake_high_score', newScore.toString());
      }

      // Spawn next nutrient pellet
      spawnFood(currentSnake);
    } else {
      // Pop tail to make snake walk forward
      newSnake.pop();
    }

    setSnake(newSnake);
  }, [speedMode, manualSpeed, neonColorHex, spawnFood, spawnParticles, onScoreChange, highScore, setGameActive]);

  // Main game interval clock
  useEffect(() => {
    let interval: number;

    const runClock = () => {
      performTick();
      interval = window.setTimeout(runClock, getSpeedInterval());
    };

    if (gameActive && !gameOver) {
      interval = window.setTimeout(runClock, getSpeedInterval());
    }

    return () => {
      if (interval) clearTimeout(interval);
    };
  }, [gameActive, gameOver, performTick, getSpeedInterval]);

  // Canvas Drawing & Animating Loops (Grid, Snake, Particles, Glow)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;

    // Redraw loop
    const render = () => {
      // Update particles
      particlesRef.current = particlesRef.current
        .map(p => ({
          ...p,
          x: p.x + p.vx,
          y: p.y + p.vy,
          alpha: p.alpha - 0.05
        }))
        .filter(p => p.alpha > 0);

      // Clear layout
      ctx.fillStyle = '#000000'; // pitch black
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Draw subtle technical gridlines
      ctx.strokeStyle = 'rgba(0, 255, 255, 0.1)';
      ctx.lineWidth = 1;
      const cellW = canvas.width / GRID_SIZE;
      const cellH = canvas.height / GRID_SIZE;

      for (let i = 0; i <= GRID_SIZE; i++) {
        // Vertical lines
        ctx.beginPath();
        ctx.moveTo(i * cellW, 0);
        ctx.lineTo(i * cellW, canvas.height);
        ctx.stroke();

        // Horizontal lines
        ctx.beginPath();
        ctx.moveTo(0, i * cellH);
        ctx.lineTo(canvas.width, i * cellH);
        ctx.stroke();
      }

      // Draw neon grid boundary glow
      ctx.strokeStyle = '#ff00ff';
      ctx.lineWidth = 4;
      ctx.shadowBlur = 0;
      ctx.strokeRect(0, 0, canvas.width, canvas.height);

      // Draw synthetic food particle (power core)
      const pulseScalar = Math.sin(Date.now() * 0.01) * 2.5 + 4;
      ctx.fillStyle = '#ff00ff';
      ctx.shadowBlur = pulseScalar > 5 ? 10 : 0;
      ctx.shadowColor = '#00ffff';
      ctx.fillRect(
        food.x * cellW + 2,
        food.y * cellH + 2,
        cellW - 4,
        cellH - 4
      );
      ctx.shadowBlur = 0;

      // Outer rings of the food core
      ctx.strokeStyle = '#00ffff';
      ctx.lineWidth = 2;
      ctx.strokeRect(
        food.x * cellW,
        food.y * cellH,
        cellW,
        cellH
      );

      // Draw cyber snake segments
      snake.forEach((segment, index) => {
        const isHead = index === 0;
        
        ctx.fillStyle = isHead ? '#ff00ff' : '#00ffff';
        
        const segX = segment.x * cellW;
        const segY = segment.y * cellH;
        const segW = cellW;
        const segH = cellH;

        ctx.fillRect(segX + 1, segY + 1, segW - 2, segH - 2);

        // Give the head detailed "eyes"
        if (isHead) {
          ctx.fillStyle = '#000000';
          const eyeSize = 3;
          // Adjust look details based on direction
          if (direction === 'UP' || direction === 'DOWN') {
            ctx.fillRect(segX + segW * 0.2, segY + segH * 0.5, eyeSize, eyeSize);
            ctx.fillRect(segX + segW * 0.8 - eyeSize, segY + segH * 0.5, eyeSize, eyeSize);
          } else {
            ctx.fillRect(segX + segW * 0.5, segY + segH * 0.2, eyeSize, eyeSize);
            ctx.fillRect(segX + segW * 0.5, segY + segH * 0.8 - eyeSize, eyeSize, eyeSize);
          }
        }
      });

      // Draw visual explosions
      particlesRef.current.forEach(p => {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.alpha;
        ctx.fillRect(p.x, p.y, 4, 4);
        ctx.globalAlpha = 1.0;
      });

      animId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animId);
    };
  }, [snake, food, neonColorHex, direction]);

  return (
    <div id="game-container" className="flex flex-col items-center w-full max-w-lg">
      
      {/* Game Head Metrics */}
      <div className="flex justify-between items-center w-full mb-3 px-1">
        <div className="flex items-center gap-2 screen-tear">
          <Gamepad2 className="w-6 h-6" style={{ color: neonColorHex }} />
          <span className="font-mono text-sm text-[#ff00ff] font-bold tracking-wider uppercase glitch" data-text="ARCADE PANEL">
            ARCADE PANEL
          </span>
        </div>
        
        {/* Status Line */}
        <div className="flex items-center gap-4 font-mono text-sm">
          <div className="flex items-center gap-1.5 border-[2px] border-[#00ffff] bg-black px-2">
            <span className="text-[#00ffff]">HI-SCORE:</span>
            <span className="text-[#ff00ff] font-bold">{highScore}</span>
          </div>
          <div className="flex items-center gap-1.5 bg-black border-[3px] border-[#ff00ff] px-2 py-0.5 jarring-border">
            <span className="text-[#00ffff]">SCORE:</span>
            <span className="text-[#ff00ff] font-black glow-soft">
              {score}
            </span>
          </div>
        </div>
      </div>

      {/* Main Canvas Area */}
      <div className="relative w-full aspect-square bg-[#000000] overflow-hidden border-[4px] border-[#00ffff] jarring-border">
        
        <canvas
          id="snake-canvas"
          ref={canvasRef}
          width={400}
          height={400}
          className="w-full h-full block"
        />

        {/* Start Game & Warm Instructions Overlay */}
        {!gameActive && !gameOver && (
          <div className="absolute inset-0 flex flex-col justify-center items-center bg-black/90 p-6 text-center transition-all duration-300">
            <div className="p-3 bg-black border-[3px] border-[#00ffff] jarring-border mb-4 animate-pulse">
              <Sparkles className="w-10 h-10 text-[#ff00ff]" />
            </div>
            
            <h3 className="font-sans font-semibold text-2xl text-[#00ffff] mb-2 tracking-tight glitch" data-text="NEON MATRIX READY">
              NEON MATRIX READY
            </h3>
            <p className="font-mono text-sm text-[#ff00ff] max-w-xs mb-6 leading-relaxed bg-black border-[2px] border-[#ff00ff] p-2">
              &gt; INITIALIZING_SNAKE_PROTOCOL
              <br/>
              &gt; <strong className="text-[#00ffff]">USE ARROWS OR WASD</strong>
            </p>

            <button
              id="start-arcade-button"
              onClick={startNewGame}
              className="flex items-center gap-2 px-5 py-3 font-mono text-sm font-bold uppercase tracking-wider text-black bg-[#ff00ff] transition-all hover:bg-[#00ffff] border-[3px] border-[#00ffff] hover:border-[#ff00ff]"
            >
              <Play className="w-5 h-5 fill-black" />
              Engage Arcade
            </button>
          </div>
        )}

        {/* Game Over Screen */}
        {gameOver && (
          <div className="absolute inset-0 flex flex-col justify-center items-center bg-black/95 p-6 text-center z-10 glitch-screen">
            <div className="p-3 bg-black border-[4px] border-[#ff00ff] jarring-border mb-3 screen-tear">
              <AlertCircle className="w-10 h-10 text-[#ff00ff]" />
            </div>
            
            <h3 className="font-sans font-bold text-3xl text-[#ff00ff] mb-1 tracking-tight glitch" data-text="SYSTEM OVERLOAD">
              SYSTEM OVERLOAD
            </h3>
            <span className="font-mono text-[12px] text-[#00ffff] bg-black border border-[#00ffff] px-1 uppercase tracking-widest mb-4">
              FATAL COLLISION DETECTED
            </span>
            
            <div className="bg-black border-[3px] border-[#ff00ff] p-3 w-56 mb-6">
              <div className="flex justify-between font-mono text-sm mb-1 border-b border-[#ff00ff]">
                <span className="text-[#00ffff]">Score Achieved:</span>
                <span className="text-[#ff00ff] font-bold">{score}</span>
              </div>
              <div className="flex justify-between font-mono text-sm pt-1">
                <span className="text-[#00ffff]">All-time High:</span>
                <span className="text-[#ff00ff] font-bold">{highScore}</span>
              </div>
            </div>

            <button
              id="restart-arcade-button"
              onClick={startNewGame}
              className="flex items-center gap-2 px-6 py-2.5 font-mono text-sm font-bold uppercase tracking-wide text-black bg-[#00ffff] transition-all hover:bg-[#ff00ff] border-[3px] border-[#ff00ff] hover:border-[#00ffff]"
            >
              <RotateCcw className="w-4 h-4" />
              Reboot Matrix
            </button>
          </div>
        )}

        {/* Audio Engine Notice */}
        {gameActive && (
          <div className="absolute bottom-2 left-2 bg-black/75 border border-white/10 px-2.5 py-1 rounded font-mono text-[9px] text-gray-400 pointer-events-none flex items-center gap-1.5 backdrop-blur-sm">
            <div className="w-1.5 h-1.5 rounded-full animate-ping" style={{ backgroundColor: neonColorHex }} />
            <span>SPEED:</span>
            <span className="text-white font-bold">
              {speedMode === 'bpm-sync' ? `BPM SYNC (${currentTrack.tempo})` : `MANUAL x${manualSpeed}`}
            </span>
          </div>
        )}
      </div>

      {/* On-Screen Cyber Controllers for touch/mobile or mouse layout */}
      <div className="mt-4 flex flex-col items-center gap-1.5 w-full bg-black/30 border border-white/5 p-3 rounded-xl backdrop-blur-sm">
        <span className="font-mono text-[9px] text-gray-500 uppercase tracking-wide mb-1">
          RETRO INTEGRATED GAMEPAD
        </span>
        
        {/* d-pad grid layout */}
        <div className="grid grid-cols-3 gap-1 w-36">
          <div />
          <button
            id="dpad-up"
            onClick={() => handleDpadPress('UP')}
            className="flex justify-center items-center h-10 w-10 bg-white/5 border border-white/10 rounded-md text-gray-300 hover:text-white hover:bg-white/10 active:bg-white/20 transition-all font-mono text-xs"
          >
            ▲
          </button>
          <div />

          <button
            id="dpad-left"
            onClick={() => handleDpadPress('LEFT')}
            className="flex justify-center items-center h-10 w-10 bg-white/5 border border-white/10 rounded-md text-gray-300 hover:text-white hover:bg-white/10 active:bg-white/20 transition-all font-mono text-xs"
          >
            ◀
          </button>
          <div className="flex justify-center items-center h-10 w-10 bg-white/5 rounded-md text-[9px] text-gray-500 font-mono font-bold select-none">
            DRV
          </div>
          <button
            id="dpad-right"
            onClick={() => handleDpadPress('RIGHT')}
            className="flex justify-center items-center h-10 w-10 bg-white/5 border border-white/10 rounded-md text-gray-300 hover:text-white hover:bg-white/10 active:bg-white/20 transition-all font-mono text-xs"
          >
            ▶
          </button>

          <div />
          <button
            id="dpad-down"
            onClick={() => handleDpadPress('DOWN')}
            className="flex justify-center items-center h-10 w-10 bg-white/5 border border-white/10 rounded-md text-gray-300 hover:text-white hover:bg-white/10 active:bg-white/20 transition-all font-mono text-xs"
          >
            ▼
          </button>
          <div />
        </div>
      </div>

    </div>
  );
}
