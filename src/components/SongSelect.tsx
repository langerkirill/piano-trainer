import { useState, useCallback } from 'react'
import { useGameStore } from '../store/gameStore'
import { SONGS } from '../data/songIndex'
import { loadSong } from '../data/midiLoader'
import { MidiStatus } from './MidiStatus'
import type { Difficulty, HandSelection, SongMeta } from '../types'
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

export function SongSelect() {
  const [tab, setTab] = useState<Difficulty>('easy')
  const [loading, setLoading] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const { selectSong, setSongData, setPhase } = useGameStore()
  const bestScores = useGameStore((s) => s.bestScores)
  const handSelection = useGameStore((s) => s.handSelection)
  const setHandSelection = useGameStore((s) => s.setHandSelection)

  const filteredSongs = SONGS.filter((s) => s.difficulty === tab)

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

      {/* Difficulty tabs */}
      <div className="flex gap-1 px-6 pt-4">
        {DIFFICULTY_TABS.map((d) => (
          <button
            key={d}
            onClick={() => setTab(d)}
            className={`px-5 py-2 rounded-t-lg text-sm font-semibold uppercase tracking-wider transition-all ${
              tab === d
                ? `${DIFFICULTY_COLORS[d]} ${DIFFICULTY_BG[d]} border-b-2`
                : 'text-white/40 hover:text-white/60'
            }`}
          >
            {d}
          </button>
        ))}
      </div>

      {/* Hand selection */}
      <div className="flex gap-2 px-6 pt-3">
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

            return (
              <button
                key={song.id}
                onClick={() => handleSongClick(song)}
                disabled={isLoading}
                className="glass-card p-4 text-left hover:bg-white/5 transition-all group disabled:opacity-50"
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
