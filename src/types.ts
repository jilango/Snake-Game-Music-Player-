export interface Track {
  id: string;
  title: string;
  genre: string;
  tempo: number; // BPM
  color: string; // Tailwind color name like 'cyan' or 'fuchsia'
  glowColor: string; // Hex or CSS color
  description: string;
  notes: string; // Musical description
}

export interface Position {
  x: number;
  y: number;
}

export type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export interface GameSettings {
  gridSize: number;
  speed: number;
}
