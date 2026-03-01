import { useGameStore } from '../store/gameStore'
import { isBlackKey } from '../types'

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

  const whiteKeyWidth = 100 / WHITE_KEYS.length

  return (
    <div className="relative h-16 mx-4 mb-2 select-none">
      {/* White keys */}
      <div className="relative h-full flex">
        {WHITE_KEYS.map((midi) => {
          const active = activeKeys.has(midi)
          return (
            <div
              key={midi}
              className={`flex-1 border border-white/20 rounded-b-sm transition-colors duration-75 ${
                active
                  ? 'bg-accent-cyan shadow-[0_0_12px_rgba(0,255,255,0.5)]'
                  : 'bg-white/90'
              }`}
            />
          )
        })}
      </div>

      {/* Black keys */}
      {BLACK_KEYS.map((midi) => {
        const active = activeKeys.has(midi)
        const offset = getBlackKeyOffset(midi)
        const left = (offset / WHITE_KEYS.length) * 100

        return (
          <div
            key={midi}
            className={`absolute top-0 rounded-b-sm transition-colors duration-75 ${
              active
                ? 'bg-accent-cyan shadow-[0_0_12px_rgba(0,255,255,0.5)]'
                : 'bg-gray-900'
            }`}
            style={{
              left: `${left}%`,
              width: `${whiteKeyWidth * 0.6}%`,
              height: '60%',
            }}
          />
        )
      })}
    </div>
  )
}
