import { useGameStore } from '../store/gameStore'
import { isBlackKey } from '../types'
import type { SongData, NoteState, HandSelection } from '../types'

const OCTAVE_START = 48 // C3
const OCTAVE_END = 84 // C6
const WHITE_KEYS: number[] = []
const BLACK_KEYS: number[] = []

for (let i = OCTAVE_START; i <= OCTAVE_END; i++) {
  if (isBlackKey(i)) {
    BLACK_KEYS.push(i)
  } else {
    WHITE_KEYS.push(i)
  }
}

const LOOKAHEAD = 0.5

const COLOR_GREEN = '#22c55e'
const COLOR_GREEN_GLOW = 'rgba(34,197,94,0.5)'
const COLOR_BLUE = '#3b82f6'
const COLOR_BLUE_GLOW = 'rgba(59,130,246,0.5)'
const COLOR_RED = '#ef4444'
const COLOR_RED_GLOW = 'rgba(239,68,68,0.5)'

type KeyColor = { bg: string; glow: string } | null

function getExpectedKeys(
  songData: SongData | null,
  gameTime: number,
  noteStates: Map<number, NoteState>,
  handSelection: HandSelection,
  phase: string
): Map<number, KeyColor> {
  const colors = new Map<number, KeyColor>()
  if (!songData || phase !== 'playing') return colors

  const isRight = handSelection === 'right'
  const isLeft = handSelection === 'left'

  const melodyColor = isLeft
    ? { bg: COLOR_GREEN, glow: COLOR_GREEN_GLOW }
    : { bg: COLOR_BLUE, glow: COLOR_BLUE_GLOW }

  const accompColor = isRight
    ? { bg: COLOR_GREEN, glow: COLOR_GREEN_GLOW }
    : isLeft
      ? { bg: COLOR_BLUE, glow: COLOR_BLUE_GLOW }
      : null

  for (const note of songData.melody) {
    if (noteStates.get(note.id) !== 'pending') continue
    if (note.time >= gameTime - 0.2 && note.time <= gameTime + LOOKAHEAD) {
      colors.set(note.midi, melodyColor)
    }
  }

  if (accompColor) {
    for (const note of songData.accompaniment) {
      if (note.time >= gameTime - 0.1 && note.time <= gameTime + LOOKAHEAD) {
        if (!colors.has(note.midi)) {
          colors.set(note.midi, accompColor)
        }
      }
    }
  }

  return colors
}

function getBlackKeyOffset(midi: number): number {
  const note = midi % 12
  const octave = Math.floor(midi / 12) - Math.floor(OCTAVE_START / 12)
  const offsets: Record<number, number> = {
    1: 0.6,
    3: 1.6,
    6: 3.6,
    8: 4.6,
    10: 5.6,
  }
  return (offsets[note] ?? 0) + octave * 7
}

export function PianoKeyboard() {
  const activeKeys = useGameStore((s) => s.activeKeys)
  const songData = useGameStore((s) => s.songData)
  const gameTime = useGameStore((s) => s.gameTime)
  const noteStates = useGameStore((s) => s.noteStates)
  const handSelection = useGameStore((s) => s.handSelection)
  const phase = useGameStore((s) => s.phase)

  const expectedKeys = getExpectedKeys(songData, gameTime, noteStates, handSelection, phase)
  const whiteKeyWidth = 100 / WHITE_KEYS.length

  return (
    <div className="relative h-16 mx-4 mb-2 select-none">
      {/* White keys */}
      <div className="relative h-full flex">
        {WHITE_KEYS.map((midi) => {
          const pressed = activeKeys.has(midi)
          const expected = expectedKeys.get(midi)

          const bg = pressed
            ? COLOR_RED
            : expected
              ? expected.bg
              : 'rgba(255,255,255,0.9)'
          const glow = pressed
            ? COLOR_RED_GLOW
            : expected
              ? expected.glow
              : undefined

          return (
            <div
              key={midi}
              className="flex-1 border border-white/20 rounded-b-sm transition-colors duration-75"
              style={{
                backgroundColor: bg,
                boxShadow: glow ? `0 0 12px ${glow}` : undefined,
              }}
            />
          )
        })}
      </div>

      {/* Black keys */}
      {BLACK_KEYS.map((midi) => {
        const pressed = activeKeys.has(midi)
        const expected = expectedKeys.get(midi)

        const bg = pressed
          ? COLOR_RED
          : expected
            ? expected.bg
            : '#111827'
        const glow = pressed
          ? COLOR_RED_GLOW
          : expected
            ? expected.glow
            : undefined
        const offset = getBlackKeyOffset(midi)
        const left = (offset / WHITE_KEYS.length) * 100

        return (
          <div
            key={midi}
            className="absolute top-0 rounded-b-sm transition-colors duration-75"
            style={{
              left: `${left}%`,
              width: `${whiteKeyWidth * 0.6}%`,
              height: '60%',
              backgroundColor: bg,
              boxShadow: glow ? `0 0 12px ${glow}` : undefined,
            }}
          />
        )
      })}
    </div>
  )
}
