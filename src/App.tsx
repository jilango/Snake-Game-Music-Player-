/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import SnakeGame from './components/SnakeGame';
import MusicPlayer from './components/MusicPlayer';
import { Sparkles, HelpCircle, LayoutGrid, Gamepad2, Info } from 'lucide-react';
import { motion } from 'motion/react';

export default function App() {
  const [currentTrackId, setCurrentTrackId] = useState<string>('neon-drifter');
  const [speedMode, setSpeedMode] = useState<'manual' | 'bpm-sync'>('bpm-sync');
  const [manualSpeed, setManualSpeed] = useState<number>(2); // 1 = easy/slow, 2 = medium, 3 = fast
  const [gameActive, setGameActive] = useState<boolean>(false);
  const [gameScore, setGameScore] = useState<number>(0);

  const handleScoreChange = (score: number) => {
    setGameScore(score);
  };

  return (
    <div className="min-h-screen bg-black text-[#00ffff] flex flex-col justify-between selection:bg-[#ff00ff] selection:text-black pb-8 relative overflow-hidden">
      
      {/* Glitch decorative accent */}
      <div className="absolute inset-x-0 top-0 h-4 bg-[#ff00ff] pointer-events-none skew-x-[-15deg] opacity-80" />

      {/* Retro-Futurist Header */}
      <header className="relative w-full border-b-[4px] border-[#ff00ff] py-4 px-6 md:px-12 bg-black z-10 screen-tear">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          
          {/* Logo Name */}
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 bg-black border-[3px] border-[#00ffff] flex items-center justify-center jarring-border">
              <Gamepad2 className="w-6 h-6 text-[#ff00ff]" />
            </div>
            <div>
              <h1 className="font-sans text-xl font-bold tracking-tight text-[#00ffff] flex items-center gap-2 uppercase glitch" data-text="SYSTEM V.99">
                SYSTEM V.99
              </h1>
              <p className="font-mono text-xs text-[#ff00ff] uppercase tracking-widest leading-none mt-2 font-bold">
                {">>>"} SYNTH_DECK_ACTIVE
              </p>
            </div>
          </div>

          {/* Real-time score indicator */}
          <div className="flex items-center gap-4 bg-black border-[3px] border-[#ff00ff] px-4 py-2 jarring-border shadow-none">
            <span className="font-mono text-sm text-[#00ffff] font-bold uppercase tracking-wider">
              SCORE:
            </span>
            <span className="font-mono text-xl font-black text-[#ff00ff] glow-soft">
              {gameScore}
            </span>
          </div>

        </div>
      </header>

      {/* Main Grid Content Area */}
      <main className="relative max-w-6xl w-full mx-auto px-4 md:px-12 my-8 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left column - The main retro Snake Game container */}
        <section id="game-section" className="lg:col-span-7 flex justify-center w-full">
          <div className="w-full flex justify-center">
            <SnakeGame
              currentTrackId={currentTrackId}
              onScoreChange={handleScoreChange}
              gameActive={gameActive}
              setGameActive={setGameActive}
              speedMode={speedMode}
              manualSpeed={manualSpeed}
            />
          </div>
        </section>

        {/* Right column - Synthesizer deck controls and playlist selections */}
        <section id="synth-section" className="lg:col-span-5 w-full">
          <div className="w-full">
            <MusicPlayer
              currentTrackId={currentTrackId}
              onTrackChange={setCurrentTrackId}
              speedMode={speedMode}
              onSpeedModeChange={setSpeedMode}
              manualSpeed={manualSpeed}
              onManualSpeedChange={setManualSpeed}
              gameScore={gameScore}
            />
          </div>
        </section>

      </main>

      {/* Informative / Decorative instructions footer */}
      <footer className="w-full max-w-6xl mx-auto px-4 md:px-12">
        <div className="bg-black border-[4px] border-[#00ffff] p-6 grid grid-cols-1 md:grid-cols-3 gap-6 font-mono text-sm text-[#00ffff] jarring-border">
          
          {/* Card 1: Arcade instructions */}
          <div className="flex flex-col gap-2 p-1">
            <span className="text-[#ff00ff] font-bold tracking-wide uppercase flex items-center gap-2 border-b-[2px] border-[#ff00ff] pb-2">
              <Gamepad2 className="w-5 h-5 text-[#00ffff]" /> PILOT INSTRUCT
            </span>
            <p className="leading-relaxed mt-2 text-[#00ffff]">
              FEED THE SNAKE. MASH <b className="text-[#ff00ff] bg-black px-1 border border-[#ff00ff]">ARROWS</b> OR <b className="text-[#ff00ff] bg-black px-1 border border-[#ff00ff]">WASD</b>. AVOID SYSTEM CRASH.
            </p>
          </div>

          {/* Card 2: AI Generated tracks */}
          <div className="flex flex-col gap-2 p-1">
            <span className="text-[#ff00ff] font-bold tracking-wide uppercase flex items-center gap-2 border-b-[2px] border-[#ff00ff] pb-2">
              <Sparkles className="w-5 h-5 text-[#00ffff]" /> SYNTHESIS AUDIO
            </span>
            <p className="leading-relaxed mt-2 text-[#00ffff]">
              DUMMY AI AUDIO LOADED. REAL-TIME MULTIPLEXING. RAW WAVES GENERATED CLIENT-SIDE.
            </p>
          </div>

          {/* Card 3: Deep integration explained */}
          <div className="flex flex-col gap-2 p-1">
            <span className="text-[#ff00ff] font-bold tracking-wide uppercase flex items-center gap-2 border-b-[2px] border-[#ff00ff] pb-2">
              <Info className="w-5 h-5 text-[#00ffff]" /> SYNC MODE
            </span>
            <p className="leading-relaxed mt-2 text-[#00ffff]">
              <b className="text-black bg-[#00ffff] px-1">BPM-SYNC</b> FORCES TICK RATES TO MATCH TRACK TEMPO. ADAPT OR DIE.
            </p>
          </div>

        </div>

        {/* Corporate baseline text */}
        <div className="mt-8 text-center text-sm text-[#ff00ff] font-mono glitch" data-text="TRANSMISSION END [EOF]">
          TRANSMISSION END [EOF]
        </div>
      </footer>

    </div>
  );
}
