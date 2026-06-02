import { useState, useEffect, useRef, useCallback, ChangeEvent } from 'react';
import { audioSynth } from '../lib/audioSynth';
import { DUMMY_AI_TRACKS } from '../lib/tracks';
import { Track } from '../types';
import { Play, Pause, SkipForward, SkipBack, Volume2, Sparkles, Music, Activity, Layers, Radio, Infinity as InfinityIcon } from 'lucide-react';

interface MusicPlayerProps {
  currentTrackId: string;
  onTrackChange: (trackId: string) => void;
  speedMode: 'manual' | 'bpm-sync';
  onSpeedModeChange: (mode: 'manual' | 'bpm-sync') => void;
  manualSpeed: number;
  onManualSpeedChange: (speed: number) => void;
  gameScore: number;
}

export default function MusicPlayer({
  currentTrackId,
  onTrackChange,
  speedMode,
  onSpeedModeChange,
  manualSpeed,
  onManualSpeedChange,
  gameScore
}: MusicPlayerProps) {
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [volume, setVolume] = useState<number>(0.5); // Default comfortable volume
  const [visualizerType, setVisualizerType] = useState<'wave' | 'frequency'>('frequency');
  const [isAudioEngineUnlocked, setIsAudioEngineUnlocked] = useState<boolean>(false);

  const visualizerCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  const selectedTrack = DUMMY_AI_TRACKS.find(t => t.id === currentTrackId) || DUMMY_AI_TRACKS[0];

  // Resume or start synths
  const handleTogglePlay = () => {
    audioSynth.resumeContext();
    setIsAudioEngineUnlocked(true);
    const state = audioSynth.toggle();
    setIsPlaying(state);
  };

  const handleNext = () => {
    audioSynth.resumeContext();
    setIsAudioEngineUnlocked(true);
    const currentIndex = DUMMY_AI_TRACKS.findIndex(t => t.id === currentTrackId);
    const nextIndex = (currentIndex + 1) % DUMMY_AI_TRACKS.length;
    const nextTrack = DUMMY_AI_TRACKS[nextIndex];
    onTrackChange(nextTrack.id);
    audioSynth.setTrack(nextTrack.id);
    // keep playing if active
    if (isPlaying) {
      audioSynth.play();
    }
  };

  const handlePrev = () => {
    audioSynth.resumeContext();
    setIsAudioEngineUnlocked(true);
    const currentIndex = DUMMY_AI_TRACKS.findIndex(t => t.id === currentTrackId);
    const prevIndex = (currentIndex - 1 + DUMMY_AI_TRACKS.length) % DUMMY_AI_TRACKS.length;
    const prevTrack = DUMMY_AI_TRACKS[prevIndex];
    onTrackChange(prevTrack.id);
    audioSynth.setTrack(prevTrack.id);
    if (isPlaying) {
      audioSynth.play();
    }
  };

  const handleVolumeChange = (e: ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setVolume(val);
    audioSynth.setVolume(val);
  };

  // Select track directly from playlist
  const handleSelectTrack = (trackId: string) => {
    audioSynth.resumeContext();
    setIsAudioEngineUnlocked(true);
    onTrackChange(trackId);
    audioSynth.setTrack(trackId);
    if (!isPlaying) {
      audioSynth.play();
      setIsPlaying(true);
    }
  };

  // Sync state between HTML elements and audio engine
  useEffect(() => {
    setIsPlaying(audioSynth.getIsPlaying());
  }, [currentTrackId]);

  // Visualizer loop pulling real bytes from analyzer context
  useEffect(() => {
    const canvas = visualizerCanvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const render = () => {
      ctx.fillStyle = 'rgba(10, 10, 20, 0.255)'; // long persistence tail trail
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      if (audioSynth.ctx && audioSynth.analyser) {
        const bufferLength = audioSynth.analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);

        if (visualizerType === 'wave') {
          // Draw wave visualization (oscilloscope timeline)
          audioSynth.analyser.getByteTimeDomainData(dataArray);
          
          ctx.beginPath();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = selectedTrack.glowColor;
          ctx.shadowBlur = 10;
          ctx.shadowColor = selectedTrack.glowColor;

          const sliceWidth = canvas.width / bufferLength;
          let x = 0;

          for (let i = 0; i < bufferLength; i++) {
            const v = dataArray[i] / 128.0;
            const y = (v * canvas.height) / 2;

            if (i === 0) {
              ctx.moveTo(x, y);
            } else {
              ctx.lineTo(x, y);
            }

            x += sliceWidth;
          }

          ctx.stroke();
          ctx.shadowBlur = 0;

        } else {
          // Draw cyber frequency bars
          audioSynth.analyser.getByteFrequencyData(dataArray);
          
          const barWidth = (canvas.width / (bufferLength * 0.5)) * 1.6;
          let barHeight;
          let x = 0;

          for (let i = 0; i < bufferLength * 0.5; i++) {
            barHeight = dataArray[i] * 0.5;

            // Gradient fill matching neon tone
            ctx.fillStyle = selectedTrack.glowColor;
            ctx.shadowBlur = Math.max(1, barHeight * 0.12);
            ctx.shadowColor = selectedTrack.glowColor;

            ctx.fillRect(
              x,
              canvas.height - barHeight,
              barWidth - 2,
              barHeight
            );

            x += barWidth;
          }
          ctx.shadowBlur = 0;
        }
      } else {
        // Flat line visualizer before engine starts
        ctx.beginPath();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
        ctx.moveTo(0, canvas.height / 2);
        ctx.lineTo(canvas.width, canvas.height / 2);
        ctx.stroke();
      }

      animationFrameRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [selectedTrack, visualizerType]);

  return (
    <div className="flex flex-col gap-5 w-full bg-black border-[4px] border-[#ff00ff] p-5 jarring-border shadow-none">
      
      {/* Header Deck */}
      <div className="flex justify-between items-center pb-3 border-b-[2px] border-[#00ffff] screen-tear">
        <div className="flex items-center gap-2">
          <Radio className="w-6 h-6 text-[#ff00ff] animate-pulse" />
          <span className="font-sans text-sm font-bold uppercase tracking-widest text-[#00ffff] glitch" data-text="NEON SYNTH DECK">
            NEON SYNTH DECK
          </span>
        </div>
        <div className="flex items-center gap-1 bg-[#ff00ff] px-2 py-0.5 text-xs text-black font-mono border-2 border-black">
          <Sparkles className="w-4 h-4" />
          <span className="animate-pulse">AI-GENERATED TUNES</span>
        </div>
      </div>

      {/* Real-time Integrated Visualizer Screen */}
      <div className="relative w-full h-24 bg-black border-[3px] border-[#00ffff] overflow-hidden shadow-none jarring-border">
        <canvas
          ref={visualizerCanvasRef}
          width={360}
          height={96}
          className="w-full h-full block"
        />
        
        {/* Visualizer Type Controller overlays */}
        <div className="absolute top-2 right-2 flex gap-1 z-10">
          <button
            onClick={() => setVisualizerType('frequency')}
            className={`px-2 py-0.5 font-mono text-[9px] uppercase font-bold tracking-wider transition-none border-2 ${
              visualizerType === 'frequency'
                ? 'bg-[#00ffff] text-black border-[#00ffff]'
                : 'bg-black text-[#00ffff] border-[#00ffff]'
            }`}
          >
            Spectrum
          </button>
          <button
            onClick={() => setVisualizerType('wave')}
            className={`px-2 py-0.5 font-mono text-[9px] uppercase font-bold tracking-wider transition-none border-2 ${
              visualizerType === 'wave'
                ? 'bg-[#00ffff] text-black border-[#00ffff]'
                : 'bg-black text-[#00ffff] border-[#00ffff]'
            }`}
          >
            Timeline
          </button>
        </div>

        {/* Dynamic Track Text Details overlay */}
        <div className="absolute bottom-2 left-2 pointer-events-none flex flex-col font-mono">
          <span className="text-[10px] text-gray-400 leading-none uppercase tracking-wide">
            NOW INTEGRATING
          </span>
          <span className="text-sm text-white font-extrabold flex items-center gap-1" style={{ textShadow: `0 0 6px ${selectedTrack.glowColor}` }}>
            {selectedTrack.title}
          </span>
        </div>
      </div>

      {/* Primary Deck Controls */}
      <div className="flex items-center justify-between gap-4 mt-2">
        <div className="flex items-center gap-2">
          <button
            onClick={handlePrev}
            className="p-2 border-[2px] border-[#ff00ff] bg-black text-[#ff00ff] hover:bg-[#ff00ff] hover:text-black transition-none screen-tear"
            title="Previous AI Track"
          >
            <SkipBack className="w-5 h-5 fill-current" />
          </button>

          <button
            id="play-music-button"
            onClick={handleTogglePlay}
            className="p-3 border-[3px] border-[#00ffff] bg-[#00ffff] text-black hover:bg-black hover:text-[#00ffff] transition-none jarring-border"
            title={isPlaying ? 'Pause Music' : 'Start Music'}
          >
            {isPlaying ? (
              <Pause className="w-6 h-6 fill-current" />
            ) : (
              <Play className="w-6 h-6 fill-current translate-x-0.5" />
            )}
          </button>

          <button
            onClick={handleNext}
            className="p-2 border-[2px] border-[#ff00ff] bg-black text-[#ff00ff] hover:bg-[#ff00ff] hover:text-black transition-none screen-tear"
            title="Next AI Track"
          >
            <SkipForward className="w-5 h-5 fill-current" />
          </button>
        </div>

        {/* Volume slider */}
        <div className="flex items-center gap-2 flex-1 max-w-[130px] bg-black px-3 py-1.5 border-[2px] border-[#00ffff]">
          <Volume2 className="w-4 h-4 text-[#00ffff]" />
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={volume}
            onChange={handleVolumeChange}
            className="w-full accent-[#00ffff] bg-[#ff00ff] h-1.5 appearance-none cursor-pointer outline-none block"
            title="Adjust Output Volume"
          />
        </div>
      </div>

      {/* AI Generate Details Info */}
      <div className="bg-black border-[3px] border-[#00ffff] p-3 flex flex-col gap-1.5 text-sm text-[#00ffff] font-mono jarring-border">
        <span className="text-xs text-[#ff00ff] font-bold uppercase tracking-wider flex items-center gap-1.5">
          <Activity className="w-4 h-4" /> SYSTEM NOISE SPECS:
        </span>
        <p className="text-[#00ffff] text-xs leading-relaxed">
          {selectedTrack.description}
        </p>
        <div className="flex flex-wrap gap-2 text-xs text-[#ff00ff] mt-1 border-t-[2px] border-[#00ffff] pt-1.5 font-bold">
          <span>TEMPO: <b className="text-black bg-[#ff00ff] px-1">{selectedTrack.tempo} BPM</b></span>
          <span>//</span>
          <span>RAW_DATA: <b className="text-black bg-[#ff00ff] px-1">{selectedTrack.genre}</b></span>
          <span>//</span>
          <span>HEX_VAL: <b className="text-black bg-[#ff00ff] px-1">{selectedTrack.notes}</b></span>
        </div>
      </div>

      {/* Synced Speed / Connection Center */}
      <div className="bg-black border-[3px] border-[#ff00ff] p-4 flex flex-col gap-3 jarring-border">
        <div className="flex items-center justify-between border-b-[2px] border-[#00ffff] pb-2">
          <span className="font-mono text-sm font-black uppercase tracking-wider text-[#00ffff] flex items-center gap-1.5 glitch" data-text="SYSTEM BUS LINK">
            <Layers className="w-5 h-5" /> SYSTEM BUS LINK
          </span>
          <span className="text-xs text-[#ff00ff] font-mono bg-black border border-[#ff00ff] px-1">OVERRIDE</span>
        </div>

        {/* Selector speed modes */}
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => onSpeedModeChange('bpm-sync')}
            className={`px-3 py-2.5 font-mono text-[10px] font-extrabold uppercase tracking-widest text-center transition-none flex flex-col items-center gap-1 border-2 ${
              speedMode === 'bpm-sync'
                ? 'bg-[#00ffff] border-[#00ffff] text-black'
                : 'bg-black border-[#00ffff]/50 text-[#00ffff]/50 hover:border-[#00ffff] hover:text-[#00ffff]'
            }`}
          >
            <InfinityIcon className="w-3.5 h-3.5" />
            BPM-Sync Speed
          </button>

          <button
            onClick={() => onSpeedModeChange('manual')}
            className={`px-3 py-2.5 font-mono text-[10px] font-extrabold uppercase tracking-widest text-center transition-none flex flex-col items-center gap-1 border-2 ${
              speedMode === 'manual'
                ? 'bg-[#ff00ff] border-[#ff00ff] text-black'
                : 'bg-black border-[#ff00ff]/50 text-[#ff00ff]/50 hover:border-[#ff00ff] hover:text-[#ff00ff]'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            Manual Speed
          </button>
        </div>

        {/* Adaptive speed configuration elements block */}
        {speedMode === 'bpm-sync' ? (
          <div className="p-2.5 bg-black border-2 border-[#ff00ff] text-center font-mono text-xs text-[#00ffff] leading-relaxed">
            🚀 <b className="bg-[#ff00ff] text-black px-1">TEMPO_SYNC_ACTIVE:</b> SCALE=<b>{selectedTrack.tempo} BPM</b>.
          </div>
        ) : (
          <div className="flex flex-col gap-1.5 bg-black p-2.5 border-2 border-[#00ffff]">
            <span className="font-mono text-xs text-[#ff00ff] uppercase font-black bg-black px-1 border border-[#ff00ff] inline-block w-fit">SPEED CONFIG</span>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { level: 1, label: 'CRUISER' },
                { level: 2, label: 'RETRO' },
                { level: 3, label: 'HYPER' }
              ].map(opt => (
                <button
                  key={opt.level}
                  onClick={() => onManualSpeedChange(opt.level)}
                  className={`py-1.5 px-2 font-mono text-[9px] font-black border tracking-wide transition-none ${
                    manualSpeed === opt.level
                      ? 'bg-[#00ffff] border-[#00ffff] text-black'
                      : 'bg-black border-[#00ffff] text-[#00ffff] hover:bg-[#ff00ff]/20'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Playlist Grid selector */}
      <div className="flex flex-col gap-1.5 mt-2">
        <span className="font-mono text-xs text-[#00ffff] uppercase tracking-widest bg-black border border-[#00ffff] p-1 inline-block w-fit">
          AUDIO_DIRECTORY_LISTING
        </span>
        <div className="flex flex-col gap-1">
          {DUMMY_AI_TRACKS.map(track => {
            const isActive = track.id === currentTrackId;
            return (
              <button
                key={track.id}
                onClick={() => handleSelectTrack(track.id)}
                className={`flex justify-between items-center px-3 py-2 text-left font-mono text-xs border-[3px] transition-none ${
                  isActive
                    ? 'bg-[#ff00ff] border-[#ff00ff] text-black font-bold'
                    : 'bg-black border-[#ff00ff]/30 text-[#00ffff] hover:border-[#00ffff]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Music className="w-3.5 h-3.5" style={{ color: isActive ? 'black' : '#00ffff' }} />
                  <span>{track.title}</span>
                </div>
                <span className="text-[10px]" style={{ color: isActive ? 'black' : '#00ffff' }}>
                  {track.tempo} BPM
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Unlock Notice if user hasn't active-interacted */}
      {!isAudioEngineUnlocked && (
        <button
          onClick={() => {
            audioSynth.resumeContext();
            audioSynth.triggerEffect('start');
            setIsAudioEngineUnlocked(true);
          }}
          className="mt-1 w-full py-2 bg-black border-[4px] border-[#ff00ff] hover:bg-[#ff00ff] hover:text-black font-mono text-sm text-[#00ffff] transition-none text-center tracking-widest uppercase animate-pulse jar-border glitch" data-text="UNMUTE MATRIX&gt;">
          UNMUTE MATRIX&gt;
        </button>
      )}

    </div>
  );
}
