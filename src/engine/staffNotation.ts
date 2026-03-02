export type Clef = 'treble' | 'bass'
export type NoteDuration = 'whole' | 'half' | 'quarter' | 'eighth' | 'sixteenth'

// Chromatic index → diatonic step (sharp interpretation for positioning)
const DIATONIC_STEPS = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6] as const
const IS_SHARP = [false, true, false, true, false, false, true, false, true, false, true, false] as const

// Treble clef: E4 (MIDI 64) = bottom line, diatonic position 30
const TREBLE_BOTTOM_POS = 30
// Bass clef: G2 (MIDI 43) = bottom line, diatonic position 18
const BASS_BOTTOM_POS = 18

// Major scale intervals from tonic (in semitones)
const MAJOR_INTERVALS = [0, 2, 4, 5, 7, 9, 11] as const

// Tonic pitch class for each key signature count
const SHARP_TONICS = [0, 7, 2, 9, 4, 11, 6, 1] as const
const FLAT_TONICS = [0, 5, 10, 3, 8, 1, 6, 11] as const

// Cached scale pitch-class sets keyed by keySig
const scaleCache = new Map<number, Set<number>>()

function getScalePitchClasses(keySig: number): Set<number> {
  const cached = scaleCache.get(keySig)
  if (cached) return cached

  const absKey = Math.min(Math.abs(keySig), 7)
  const tonic = keySig >= 0 ? SHARP_TONICS[absKey] : FLAT_TONICS[absKey]
  const scale = new Set(MAJOR_INTERVALS.map(i => (tonic + i) % 12))
  scaleCache.set(keySig, scale)
  return scale
}

export function midiToDiatonic(midi: number): number {
  const octave = Math.floor(midi / 12) - 1
  return octave * 7 + DIATONIC_STEPS[midi % 12]
}

export function needsAccidental(
  midi: number,
  keySig: number
): { show: boolean; type: 'sharp' | 'flat' | 'natural' } {
  const pitchClass = midi % 12
  const scale = getScalePitchClasses(keySig)

  if (scale.has(pitchClass)) {
    return { show: false, type: 'natural' }
  }

  // Note is outside the key's major scale
  if (IS_SHARP[pitchClass]) {
    // Black key: show sharp in sharp keys, flat in flat keys
    return keySig >= 0
      ? { show: true, type: 'sharp' }
      : { show: true, type: 'flat' }
  }

  // White key not in scale → natural canceling a key-sig alteration
  return { show: true, type: 'natural' }
}

export function getNoteDuration(durationBeats: number): NoteDuration {
  if (durationBeats >= 3) return 'whole'
  if (durationBeats >= 1.5) return 'half'
  if (durationBeats >= 0.75) return 'quarter'
  if (durationBeats >= 0.375) return 'eighth'
  return 'sixteenth'
}

export function shouldStemUp(midi: number, clef: Clef): boolean {
  const pos = midiToDiatonic(midi)
  const refBottom = clef === 'treble' ? TREBLE_BOTTOM_POS : BASS_BOTTOM_POS
  const middleLinePos = refBottom + 4
  return pos < middleLinePos
}

export function getStaffY(
  midi: number,
  clef: Clef,
  staffBottomY: number,
  halfLineSpace: number
): number {
  const pos = midiToDiatonic(midi)
  const refBottom = clef === 'treble' ? TREBLE_BOTTOM_POS : BASS_BOTTOM_POS
  return staffBottomY - (pos - refBottom) * halfLineSpace
}

export function getLedgerLines(
  midi: number,
  clef: Clef,
  staffBottomY: number,
  halfLineSpace: number
): number[] {
  const pos = midiToDiatonic(midi)
  const refBottom = clef === 'treble' ? TREBLE_BOTTOM_POS : BASS_BOTTOM_POS
  const lines: number[] = []

  const bottomLinePos = refBottom
  const topLinePos = refBottom + 8

  // Ledger lines below the staff
  if (pos <= bottomLinePos - 2) {
    for (let p = bottomLinePos - 2; p >= pos; p -= 2) {
      lines.push(staffBottomY - (p - refBottom) * halfLineSpace)
    }
  }

  // Ledger lines above the staff
  if (pos >= topLinePos + 2) {
    for (let p = topLinePos + 2; p <= pos; p += 2) {
      lines.push(staffBottomY - (p - refBottom) * halfLineSpace)
    }
  }

  return lines
}

// Standard key-signature placement offsets (half-line-spaces from bottom line)
const TREBLE_SHARP_POS = [8, 5, 9, 6, 3, 7, 4] as const
const TREBLE_FLAT_POS = [4, 7, 3, 6, 2, 5, 1] as const
const BASS_SHARP_POS = [6, 3, 7, 4, 1, 5, 2] as const
const BASS_FLAT_POS = [2, 5, 1, 4, 0, 3, -1] as const

export function getKeySigPositions(
  keySig: number,
  clef: Clef,
  staffBottomY: number,
  halfLineSpace: number
): { x: number; y: number; symbol: string }[] {
  if (keySig === 0) return []

  const positions: { x: number; y: number; symbol: string }[] = []

  if (keySig > 0) {
    const posArr = clef === 'treble' ? TREBLE_SHARP_POS : BASS_SHARP_POS
    for (let i = 0; i < Math.min(keySig, 7); i++) {
      const y = staffBottomY - posArr[i] * halfLineSpace
      positions.push({ x: i * 10, y, symbol: '\u266F' })
    }
  } else {
    const posArr = clef === 'treble' ? TREBLE_FLAT_POS : BASS_FLAT_POS
    for (let i = 0; i < Math.min(-keySig, 7); i++) {
      const y = staffBottomY - posArr[i] * halfLineSpace
      positions.push({ x: i * 10, y, symbol: '\u266D' })
    }
  }

  return positions
}

export function selectClef(midi: number): Clef {
  return midi >= 60 ? 'treble' : 'bass'
}

export type HandRole = 'melody' | 'accompaniment'

export function selectClefForHand(
  midi: number,
  hand: 'left' | 'right' | 'both',
  role: HandRole
): Clef {
  if (hand === 'both') return selectClef(midi)

  if (role === 'melody') {
    return hand === 'right' ? 'treble' : 'bass'
  }

  // Accompaniment: opposite staff from melody
  return hand === 'right' ? 'bass' : 'treble'
}

const KEY_NAMES_SHARP = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#'] as const
const KEY_NAMES_FLAT = ['C', 'F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb'] as const

export function getKeyName(keySig: number): string {
  const absKey = Math.min(Math.abs(keySig), 7)
  const name = keySig >= 0 ? KEY_NAMES_SHARP[absKey] : KEY_NAMES_FLAT[absKey]
  return `${name} Major`
}
