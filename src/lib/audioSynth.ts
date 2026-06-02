/**
 * Web Audio API Retro Synthwave Music & SFX Engine
 * 100% Client-side synthetic generator.
 * Zero external audio files required, fully reliable, reactive, and offline.
 */

class AudioSynthEngine {
  public ctx: AudioContext | null = null;
  public analyser: AnalyserNode | null = null;
  private isPlaying: boolean = false;
  private currentTrackId: string = 'neon-drifter';
  
  // Scheduler variables
  private timerId: number | null = null;
  private nextNoteTime: number = 0.0;
  private current16thNote: number = 0;
  private tempo: number = 120; // BPM
  private scheduleAheadTime: number = 0.1; // How far ahead to schedule audio (seconds)
  private lookahead: number = 25.0; // How frequently to call scheduler (ms)
  
  // Custom synth nodes for space echo / feedback delay
  private delayNode: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;
  private masterGain: GainNode | null = null;

  // Track settings
  private progressions: Record<string, { chords: number[][], bass: number[], bpm: number }> = {
    'neon-drifter': {
      chords: [[130.81, 196.00, 261.63, 311.13], [146.83, 220.00, 293.66, 349.23], [164.81, 246.94, 329.63, 392.00], [174.61, 261.63, 349.23, 440.00]], // C, D, E, F synthwave style
      bass: [65.41, 73.41, 82.41, 87.31], // C2, D2, E2, F2
      bpm: 125,
    },
    'cyber-chase': {
      chords: [[146.83, 220.00, 293.66, 349.23], [164.81, 246.94, 329.63, 392.00], [196.00, 293.66, 392.00, 466.16], [174.61, 261.63, 349.23, 415.30]], // Dm, Em, Gm, Fm
      bass: [73.42, 82.41, 98.00, 87.31], // D2, E2, G2, F2
      bpm: 142,
    },
    'cosmic-lounge': {
      chords: [[110.00, 164.81, 220.00, 277.18], [116.54, 174.61, 233.08, 293.66], [130.81, 196.00, 261.63, 329.63], [98.00, 146.83, 196.00, 246.94]], // Amaj7, Bbmaj7, Cmaj7, Gmaj7-ish
      bass: [55.00, 58.27, 65.41, 49.00], // A1, Bb1, C2, G1
      bpm: 92,
    },
  };

  constructor() {
    // Audio Context is initialized on first user gesture
  }

  public init() {
    if (this.ctx) return;
    
    // Create AudioContext handles different browser implementations
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) {
      console.error('Web Audio API not supported in this browser.');
      return;
    }
    
    this.ctx = new AudioContextClass();
    
    // Create nodes
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 256;
    
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.setValueAtTime(0.25, this.ctx.currentTime); // keep comfortable volume
    
    // Space Echo / Delay configuration
    this.delayNode = this.ctx.createDelay(1.0);
    this.delayFeedback = this.ctx.createGain();
    
    this.delayNode.delayTime.setValueAtTime(0.35, this.ctx.currentTime);
    this.delayFeedback.gain.setValueAtTime(0.4, this.ctx.currentTime);
    
    // Connect audio routing graph:
    // Synths -> DelayNode -> delayFeedback -> DelayNode
    // Synths -> analyser -> masterGain -> destination
    // DelayNode -> analyser
    this.delayNode.connect(this.delayFeedback);
    this.delayFeedback.connect(this.delayNode);
    this.delayNode.connect(this.analyser);
    
    this.analyser.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);
    
    this.setTempoAndTrack(this.currentTrackId);
  }

  public resumeContext() {
    this.init();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public play() {
    this.resumeContext();
    if (this.isPlaying) return;
    this.isPlaying = true;
    
    if (this.ctx) {
      this.nextNoteTime = this.ctx.currentTime + 0.05;
      this.scheduler();
    }
  }

  public pause() {
    if (!this.isPlaying) return;
    this.isPlaying = false;
    if (this.timerId !== null) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  public toggle() {
    if (this.isPlaying) {
      this.pause();
    } else {
      this.play();
    }
    return this.isPlaying;
  }

  public setTrack(trackId: string) {
    const wasPlaying = this.isPlaying;
    this.pause();
    this.currentTrackId = trackId;
    this.setTempoAndTrack(trackId);
    if (wasPlaying) {
      this.play();
    }
  }

  private setTempoAndTrack(trackId: string) {
    const config = this.progressions[trackId];
    if (config) {
      this.tempo = config.bpm;
    }
    if (this.delayNode && this.ctx) {
      // sync delay time to 8th note
      const beatTime = 60 / this.tempo;
      this.delayNode.delayTime.setValueAtTime(beatTime * 0.75, this.ctx.currentTime);
    }
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  public getCurrentTrackId(): string {
    return this.currentTrackId;
  }

  public setVolume(volume: number) {
    this.resumeContext();
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(volume * 0.35, this.ctx.currentTime);
    }
  }

  // Scheduler loops ahead
  private scheduler = () => {
    while (this.ctx && this.nextNoteTime < this.ctx.currentTime + this.scheduleAheadTime) {
      this.scheduleNote(this.current16thNote, this.nextNoteTime);
      this.advanceNote();
    }
    if (this.isPlaying) {
      this.timerId = window.setTimeout(this.scheduler, this.lookahead);
    }
  };

  private advanceNote() {
    // 16th notes per beat
    const secondsPerBeat = 60.0 / this.tempo;
    this.nextNoteTime += 0.25 * secondsPerBeat; // 16th note step
    
    this.current16thNote = (this.current16thNote + 1) % 16;
  }

  // Actual sound synthesis for each track step
  private scheduleNote(note: number, time: number) {
    if (!this.ctx || !this.analyser) return;

    const prog = this.progressions[this.currentTrackId] || this.progressions['neon-drifter'];
    const chordIndex = Math.floor(note / 4) % prog.chords.length;
    const currentChordFreqs = prog.chords[chordIndex];
    const currentBassFreq = prog.bass[chordIndex];

    // Drums synthesis beats:
    // Kick drum: steps 0, 4, 8, 12 (4/4 on the floor)
    if (note % 4 === 0) {
      this.synthesizeKick(time);
    }

    // Snare drum: steps 4, 12 (backbeat)
    if (note === 4 || note === 12) {
      this.synthesizeSnare(time);
    }

    // Hi-hats: steps 2, 6, 10, 14 (on the offbeats)
    if (note % 4 === 2) {
      this.synthesizeHiHat(time);
    }

    // Bassline synth: plays flowing 16th or 8th notes
    // Pulsing cyber rhythm
    if (this.currentTrackId === 'neon-drifter') {
      // 8th notes rhythmic pumping: play steps 0, 2, 4, 6...
      if (note % 2 === 0) {
        this.synthesizeBass(currentBassFreq, time, 0.15);
      }
    } else if (this.currentTrackId === 'cyber-chase') {
      // Double pumping fast rhythmic bass: steps 0, 1, 3, 4, 5, 7...
      if (note % 4 !== 2) {
        this.synthesizeBass(currentBassFreq, time, 0.1);
      }
    } else if (this.currentTrackId === 'cosmic-lounge') {
      // Slow relaxed bass: steps 0, 8
      if (note === 0 || note === 8) {
        this.synthesizeBass(currentBassFreq, time, 0.4);
      }
    }

    // Melody / Chords Lead Seq
    this.scheduleLeadSynth(note, currentChordFreqs, time);
  }

  private synthesizeKick(time: number) {
    if (!this.ctx || !this.analyser) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    
    // Sweeps pitch down quickly for a fat thud
    osc.frequency.setValueAtTime(120, time);
    osc.frequency.exponentialRampToValueAtTime(45, time + 0.12);

    gain.gain.setValueAtTime(0.7, time);
    gain.gain.exponentialRampToValueAtTime(0.01, time + 0.15);

    osc.connect(gain);
    gain.connect(this.analyser);

    osc.start(time);
    osc.stop(time + 0.16);
  }

  private synthesizeSnare(time: number) {
    if (!this.ctx || !this.analyser) return;

    // Snare noise component
    const bufferSize = this.ctx.sampleRate * 0.15;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    // Snare bandpass filter (tight cyber snare)
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1000;
    filter.Q.value = 1.5;

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.4, time);
    noiseGain.gain.exponentialRampToValueAtTime(0.01, time + 0.15);

    // Body Tone component
    const bodyOsc = this.ctx.createOscillator();
    const bodyGain = this.ctx.createGain();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(180, time);
    bodyOsc.frequency.exponentialRampToValueAtTime(100, time + 0.08);

    bodyGain.gain.setValueAtTime(0.3, time);
    bodyGain.gain.exponentialRampToValueAtTime(0.01, time + 0.08);

    // Wire up
    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.analyser);

    bodyOsc.connect(bodyGain);
    bodyGain.connect(this.analyser);

    noise.start(time);
    noise.stop(time + 0.16);

    bodyOsc.start(time);
    bodyOsc.stop(time + 0.09);
  }

  private synthesizeHiHat(time: number) {
    if (!this.ctx || !this.analyser) return;

    // Sizzling hi-hat noise
    const bufferSize = this.ctx.sampleRate * 0.05;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;

    const highpass = this.ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 7000;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.18, time);
    gain.gain.exponentialRampToValueAtTime(0.005, time + 0.05);

    source.connect(highpass);
    highpass.connect(gain);
    gain.connect(this.analyser);

    source.start(time);
    source.stop(time + 0.06);
  }

  private synthesizeBass(freq: number, time: number, duration: number) {
    if (!this.ctx || !this.analyser) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    // Bass wave
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);

    // Warm filter sweep
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(220, time);
    filter.frequency.exponentialRampToValueAtTime(1000, time + 0.02);
    filter.frequency.exponentialRampToValueAtTime(180, time + duration);

    // Bass gain envelope
    gain.gain.setValueAtTime(0.35, time);
    gain.gain.exponentialRampToValueAtTime(0.005, time + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.analyser);

    osc.start(time);
    osc.stop(time + duration);
  }

  private scheduleLeadSynth(note: number, chordFreqs: number[], time: number) {
    if (!this.ctx || !this.analyser || !this.delayNode) return;

    // Arpeggiator patterns depending on track
    let shouldPlayLead = false;
    let melodyFreq = 0;
    let duration = 0.15;
    let type: OscillatorType = 'triangle';

    if (this.currentTrackId === 'neon-drifter') {
      // Catchy neon synth arpeggiations
      const neonMelody = [0, 2, 1, 3, 2, 0, 1, 3, 2, 1, 3, 2, 0, 3, 1, 2];
      const stepIndex = neonMelody[note];
      melodyFreq = chordFreqs[stepIndex] * 2; // Arpeggiate an octave up
      shouldPlayLead = note % 2 === 0; // Play on 8th notes
      duration = 0.18;
      type = 'sawtooth';
    } else if (this.currentTrackId === 'cyber-chase') {
      // Rapid sequence lead
      const seqIndex = note % 4;
      melodyFreq = chordFreqs[seqIndex] * 4; // Two octaves up
      shouldPlayLead = (note % 4 === 0) || (note % 4 === 1) || (note % 4 === 3);
      duration = 0.08;
      type = 'square';
    } else if (this.currentTrackId === 'cosmic-lounge') {
      // Warm slow retro ambient synthpad chords
      // Play long chord swells on step 0 and 8
      if (note === 0 || note === 8) {
        chordFreqs.forEach((freq, idx) => {
          if (idx < 3 && this.ctx && this.analyser) { // play 3-note chords
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            const filter = this.ctx.createBiquadFilter();

            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq * 2, time);

            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(150, time);
            filter.frequency.linearRampToValueAtTime(700, time + 0.8);
            filter.frequency.exponentialRampToValueAtTime(200, time + 1.8);

            gain.gain.setValueAtTime(0, time);
            gain.gain.linearRampToValueAtTime(0.08, time + 0.4);
            gain.gain.exponentialRampToValueAtTime(0.001, time + 1.9);

            osc.connect(filter);
            filter.connect(gain);
            gain.connect(this.analyser);
            // Ambient leads also feed into the space delay
            gain.connect(this.delayNode!);

            osc.start(time);
            osc.stop(time + 2.0);
          }
        });
      }
      return;
    }

    if (shouldPlayLead && melodyFreq > 0) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const lpf = this.ctx.createBiquadFilter();

      osc.type = type;
      osc.frequency.setValueAtTime(melodyFreq, time);

      lpf.type = 'lowpass';
      lpf.frequency.setValueAtTime(800, time);
      lpf.frequency.exponentialRampToValueAtTime(2500, time + 0.02);
      lpf.frequency.exponentialRampToValueAtTime(400, time + duration);

      gain.gain.setValueAtTime(0.07, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

      osc.connect(lpf);
      lpf.connect(gain);
      gain.connect(this.analyser);
      // Lead melody sounds amazing with delay feed
      gain.connect(this.delayNode);

      osc.start(time);
      osc.stop(time + duration + 0.05);
    }
  }

  /**
   * Sound effect triggering.
   * Completely standalone synth nodes that bypass delay but connect to analyzer for cool visuals
   */
  public triggerEffect(type: 'eat' | 'hurt' | 'start') {
    this.resumeContext();
    if (!this.ctx || !this.analyser) {
      // Fallback log
      console.warn('Audio Context not initialized, skipping SFX', type);
      return;
    }

    const now = this.ctx.currentTime;
    
    if (type === 'eat') {
      // Classic rising arcade chime
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc1.type = 'triangle';
      osc2.type = 'sine';

      // Arpeggiate rapidly from G4 to C5 to E5 to G5
      osc1.frequency.setValueAtTime(392.00, now); // G4
      osc1.frequency.setValueAtTime(523.25, now + 0.05); // C5
      osc1.frequency.setValueAtTime(659.25, now + 0.1); // E5
      osc1.frequency.setValueAtTime(783.99, now + 0.15); // G5

      osc2.frequency.setValueAtTime(392.00 * 2, now); // Octave G5
      osc2.frequency.setValueAtTime(523.25 * 2, now + 0.05);
      osc2.frequency.setValueAtTime(659.25 * 2, now + 0.1);
      osc2.frequency.setValueAtTime(783.99 * 2, now + 0.15);

      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(this.analyser);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.26);
      osc2.stop(now + 0.26);
    } else if (type === 'hurt') {
      // Retro crash & descending game over sweep
      const osc = this.ctx.createOscillator();
      const noise = this.ctx.createBufferSource();
      const noiseGain = this.ctx.createGain();
      const oscGain = this.ctx.createGain();

      // Sweep frequency down sharply
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(40, now + 0.4);

      oscGain.gain.setValueAtTime(0.2, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

      // Distorted high feedback noise crash
      const bufferSize = this.ctx.sampleRate * 0.35;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      noise.buffer = buffer;

      const bandpass = this.ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.setValueAtTime(300, now);
      bandpass.frequency.exponentialRampToValueAtTime(80, now + 0.3);

      noiseGain.gain.setValueAtTime(0.3, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

      osc.connect(oscGain);
      oscGain.connect(this.analyser);

      noise.connect(bandpass);
      bandpass.connect(noiseGain);
      noiseGain.connect(this.analyser);

      osc.start(now);
      noise.start(now);
      osc.stop(now + 0.5);
      noise.stop(now + 0.5);
    } else if (type === 'start') {
      // Multi-chime intro chime
      const osc = this.ctx.createOscillator();
      const sub = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      sub.type = 'triangle';

      osc.frequency.setValueAtTime(261.63, now); // C4
      osc.frequency.exponentialRampToValueAtTime(523.25, now + 0.15); // C5
      osc.frequency.setValueAtTime(783.99, now + 0.25); // G5

      sub.frequency.setValueAtTime(130.81, now); // C3
      sub.frequency.exponentialRampToValueAtTime(261.63, now + 0.25); // C4

      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

      osc.connect(gain);
      sub.connect(gain);
      gain.connect(this.analyser);

      osc.start(now);
      sub.start(now);
      osc.stop(now + 0.5);
      sub.stop(now + 0.5);
    }
  }
}

// Export single instance for application-wide unified sound state
export const audioSynth = new AudioSynthEngine();
