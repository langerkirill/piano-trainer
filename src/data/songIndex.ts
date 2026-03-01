import type { SongMeta } from '../types'
import { PIANO_MIDI_SONGS } from './pianoMidiSongs'

export const SONGS: readonly SongMeta[] = PIANO_MIDI_SONGS

export function getSongsByDifficulty(difficulty: SongMeta['difficulty']): readonly SongMeta[] {
  return SONGS.filter(s => s.difficulty === difficulty)
}

export function getSongById(id: string): SongMeta | undefined {
  return SONGS.find(s => s.id === id)
}
