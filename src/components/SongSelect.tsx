import { useState, useCallback } from 'react'
import { useGameStore } from '../store/gameStore'
import { SONGS } from '../data/songIndex'
import { loadSong } from '../data/midiLoader'
import { MidiStatus } from './MidiStatus'
import type { Difficulty, HandSelection, DisplayMode, SongMeta } from '../types'
import { getRankColor } from '../engine/scoring'

const DIFFICULTY_TABS: Difficulty[] = ['easy', 'medium', 'hard']

const DIFFICULTY_COLORS: Record<Difficulty, string> = {
  easy: 'text-accent-emerald border-accent-emerald',
  medium: 'text-yellow-400 border-yellow-400',
  hard: 'text-red-400 border-red-400',
}

const DIFFICULTY_BG: Record<Difficulty, string> = {
  easy: 'bg-accent-emerald/10',
  medium: 'bg-yellow-400/10',
  hard: 'bg-red-400/10',
}

const HAND_OPTIONS: { readonly value: HandSelection; readonly label: string }[] = [
  { value: 'left', label: 'LH' },
  { value: 'right', label: 'RH' },
  { value: 'both', label: 'Both' },
]

const DISPLAY_OPTIONS: { readonly value: DisplayMode; readonly label: string }[] = [
  { value: 'highway', label: 'Highway' },
  { value: 'sheet', label: 'Sheet' },
]

export function SongSelect() {
  const [tab, setTab] = useState<Difficulty>('easy')
  const [inProgressOnly, setInProgressOnly] = useState(false)
  const [loading, setLoading] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const { selectSong, setSongData, setPhase } = useGameStore()
  const bestScores = useGameStore((s) => s.bestScores)
  const inProgressSongs = useGameStore((s) => s.inProgressSongs)
  const toggleInProgress = useGameStore((s) => s.toggleInProgress)
  const handSelection = useGameStore((s) => s.handSelection)
  const setHandSelection = useGameStore((s) => s.setHandSelection)
  const displayMode = useGameStore((s) => s.displayMode)
  const setDisplayMode = useGameStore((s) => s.setDisplayMode)

  const hasInProgress = Object.keys(inProgressSongs).length > 0

  const filteredSongs = inProgressOnly
    ? SONGS.filter((s) => inProgressSongs[s.id])
    : SONGS.filter((s) => s.difficulty === tab)

  const handleSongClick = useCallback(
    async (song: SongMeta) => {
      setLoading(song.id)
      setError(null)

      try {
        selectSong(song)
        const data = await loadSong(song.file, handSelection)
        setSongData(data)
        setPhase('countdown')
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to load song'
        setError(message)
      } finally {
        setLoading(null)
      }
    },
    [selectSong, setSongData, setPhase, handSelection]
  )

  return (
    <div className="h-full flex flex-col bg-bg-primary">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
        <div>
          <h1 className="text-3xl font-bold text-glow-cyan">Piano Trainer</h1>
          <p className="text-sm text-white/40 mt-1">
            Connect your MIDI keyboard and start playing
          </p>
        </div>
        <MidiStatus />
      </div>

      {/* Difficulty tabs + In Progress toggle */}
      <div className="flex items-center gap-1 px-6 pt-4">
        {DIFFICULTY_TABS.map((d) => (
          <button
            key={d}
            onClick={() => {
              setTab(d)
              setInProgressOnly(false)
            }}
            className={`px-5 py-2 rounded-t-lg text-sm font-semibold uppercase tracking-wider transition-all ${
              !inProgressOnly && tab === d
                ? `${DIFFICULTY_COLORS[d]} ${DIFFICULTY_BG[d]} border-b-2`
                : 'text-white/40 hover:text-white/60'
            }`}
          >
            {d}
          </button>
        ))}

        {hasInProgress && (
          <>
            <div className="mx-2 h-5 w-px bg-white/10" />
            <button
              onClick={() => setInProgressOnly((prev) => !prev)}
              className={`px-5 py-2 rounded-t-lg text-sm font-semibold uppercase tracking-wider transition-all ${
                inProgressOnly
                  ? 'text-accent-cyan border-accent-cyan border-b-2 bg-accent-cyan/10'
                  : 'text-white/40 hover:text-white/60'
              }`}
            >
              In Progress
            </button>
          </>
        )}
      </div>

      {/* Hand selection + Display mode */}
      <div className="flex items-center gap-2 px-6 pt-3">
        {HAND_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            onClick={() => setHandSelection(opt.value)}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${
              handSelection === opt.value
                ? 'bg-accent-cyan/20 border border-accent-cyan/50 text-accent-cyan'
                : 'bg-white/5 border border-white/10 text-white/40 hover:text-white/60'
            }`}
          >
            {opt.label}
          </button>
        ))}

        <div className="mx-2 h-5 w-px bg-white/10" />

        {DISPLAY_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            onClick={() => setDisplayMode(opt.value)}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${
              displayMode === opt.value
                ? 'bg-purple-500/20 border border-purple-500/50 text-purple-400'
                : 'bg-white/5 border border-white/10 text-white/40 hover:text-white/60'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Song list */}
      <div className="flex-1 overflow-y-auto px-6 py-4">
        {error && (
          <div className="mb-4 p-3 bg-red-500/20 border border-red-500/40 rounded-lg text-red-300 text-sm">
            {error}
          </div>
        )}

        <div className="grid gap-3">
          {filteredSongs.map((song) => {
            const best = bestScores[song.id]
            const isLoading = loading === song.id
            const isInProgress = !!inProgressSongs[song.id]

            return (
              <div key={song.id} className="flex items-center gap-3">
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    toggleInProgress(song.id)
                  }}
                  className={`w-5 h-5 flex-shrink-0 rounded border transition-all ${
                    isInProgress
                      ? 'bg-accent-cyan border-accent-cyan text-bg-primary'
                      : 'border-white/20 hover:border-white/40'
                  }`}
                  title={isInProgress ? 'Remove from In Progress' : 'Mark as In Progress'}
                >
                  {isInProgress && (
                    <svg viewBox="0 0 16 16" fill="currentColor" className="w-5 h-5">
                      <path d="M12.207 4.793a1 1 0 010 1.414l-5 5a1 1 0 01-1.414 0l-2-2a1 1 0 011.414-1.414L6.5 9.086l4.293-4.293a1 1 0 011.414 0z" />
                    </svg>
                  )}
                </button>

                <button
                  onClick={() => handleSongClick(song)}
                  disabled={isLoading}
                  className="glass-card p-4 text-left hover:bg-white/5 transition-all group disabled:opacity-50 flex-1"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold text-white group-hover:text-accent-cyan transition-colors">
                        {isLoading ? 'Loading...' : song.title}
                      </h3>
                      <p className="text-sm text-white/40 mt-0.5">
                        {song.composer} &middot; {song.bpm} BPM
                      </p>
                    </div>

                    {best && (
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <div className="text-sm text-white/50">Best</div>
                          <div className="text-lg font-bold text-white">
                            {best.score.toLocaleString()}
                          </div>
                        </div>
                        <div
                          className="text-3xl font-black"
                          style={{ color: getRankColor(best.rank) }}
                        >
                          {best.rank}
                        </div>
                      </div>
                    )}

                    {!best && (
                      <div className="text-white/20 text-sm">Not played</div>
                    )}
                  </div>
                </button>
              </div>
            )
          })}
        </div>
      </div>

      {/* Footer */}
      <div className="px-6 py-3 border-t border-white/10 text-center text-white/20 text-xs">
        Use Chrome or Edge for MIDI support &middot; {SONGS.length} songs
        available
      </div>
    </div>
  )
}
