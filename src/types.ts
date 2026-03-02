export interface SongNote {
  readonly id: number
  readonly midi: number
  readonly time: number
  readonly duration: number
}

export interface TimeSig {
  readonly numerator: number
  readonly denominator: number
}

export interface SongData {
  readonly melody: readonly SongNote[]
  readonly accompaniment: readonly SongNote[]
  readonly timeSig: TimeSig
  readonly keySig: number
}

export type Difficulty = 'easy' | 'medium' | 'hard'

export type HandSelection = 'left' | 'right' | 'both'

export type DisplayMode = 'highway' | 'sheet'

export interface SongMeta {
  readonly id: string
  readonly title: string
  readonly composer: string
  readonly difficulty: Difficulty
  readonly bpm: number
  readonly file: string
  readonly keySig: number
}

export type HitGrade = 'perfect' | 'great' | 'good' | 'miss'

export type Rank = 'S' | 'A' | 'B' | 'C' | 'D' | 'F'

export type GamePhase = 'menu' | 'loading' | 'countdown' | 'playing' | 'paused' | 'results'

export interface HitStats {
  readonly perfect: number
  readonly great: number
  readonly good: number
  readonly miss: number
}

export interface SongResult {
  readonly songId: string
  readonly score: number
  readonly rank: Rank
  readonly accuracy: number
  readonly maxCombo: number
  readonly stats: HitStats
  readonly timestamp: number
}

export interface InProgressSongs {
  readonly [songId: string]: true
}

export type NoteState = 'pending' | 'hit' | 'missed'

export interface GameNoteState {
  readonly noteId: number
  readonly state: NoteState
  readonly grade?: HitGrade
}

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const

export function midiToNoteName(midi: number): string {
  const octave = Math.floor(midi / 12) - 1
  const note = NOTE_NAMES[midi % 12]
  return `${note}${octave}`
}

export function isBlackKey(midi: number): boolean {
  const note = midi % 12
  return [1, 3, 6, 8, 10].includes(note)
}

export const NOTE_COLORS: Record<number, string> = {
  0: '#ff4444',
  1: '#ff5533',
  2: '#ff8844',
  3: '#ffaa33',
  4: '#ffcc44',
  5: '#44dd44',
  6: '#44dd88',
  7: '#44dddd',
  8: '#4488ff',
  9: '#4444ff',
  10: '#8844ff',
  11: '#cc44ff',
}

export function getNoteColor(midi: number): string {
  return NOTE_COLORS[midi % 12] ?? '#ffffff'
}
