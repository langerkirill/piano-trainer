import { useGameStore } from '../store/gameStore'
import { calculateAccuracy, calculateRank, getRankColor } from '../engine/scoring'

export function ResultsScreen() {
  const selectedSong = useGameStore((s) => s.selectedSong)
  const score = useGameStore((s) => s.score)
  const maxCombo = useGameStore((s) => s.maxCombo)
  const stats = useGameStore((s) => s.stats)
  const resetGame = useGameStore((s) => s.resetGame)
  const bestScores = useGameStore((s) => s.bestScores)

  const accuracy = calculateAccuracy(stats)
  const rank = calculateRank(stats)
  const rankColor = getRankColor(rank)
  const total = stats.perfect + stats.great + stats.good + stats.miss
  const best = selectedSong ? bestScores[selectedSong.id] : null
  const isNewBest = best?.score === score

  const handSelection = useGameStore((s) => s.handSelection)

  const handlePlayAgain = async () => {
    if (!selectedSong) return

    try {
      const { loadSong } = await import('../data/midiLoader')
      const data = await loadSong(selectedSong.file, handSelection)
      const store = useGameStore.getState()
      store.resetGame()
      store.selectSong(selectedSong)
      store.setSongData(data)
      store.setPhase('countdown')
    } catch {
      resetGame()
    }
  }

  return (
    <div className="h-full flex items-center justify-center bg-bg-primary">
      <div className="glass-card p-10 max-w-lg w-full mx-4">
        {/* Song title */}
        <div className="text-center mb-2">
          <h2 className="text-white/50 text-sm uppercase tracking-wider">
            Results
          </h2>
          <h3 className="text-xl font-semibold text-white mt-1">
            {selectedSong?.title}
          </h3>
          <p className="text-white/40 text-sm">{selectedSong?.composer}</p>
        </div>

        {/* Rank */}
        <div className="text-center my-8">
          <div
            className="text-9xl font-black leading-none"
            style={{
              color: rankColor,
              textShadow: `0 0 30px ${rankColor}60, 0 0 60px ${rankColor}30`,
            }}
          >
            {rank}
          </div>
          {isNewBest && (
            <div className="text-accent-gold text-sm font-bold mt-2 text-glow-gold">
              New Best Score!
            </div>
          )}
        </div>

        {/* Score & Stats */}
        <div className="grid grid-cols-2 gap-4 mb-8">
          <div className="text-center glass-card p-3">
            <div className="text-xs text-white/40 uppercase">Score</div>
            <div className="text-2xl font-bold text-accent-gold">
              {score.toLocaleString()}
            </div>
          </div>
          <div className="text-center glass-card p-3">
            <div className="text-xs text-white/40 uppercase">Accuracy</div>
            <div className="text-2xl font-bold text-white">
              {accuracy.toFixed(1)}%
            </div>
          </div>
          <div className="text-center glass-card p-3">
            <div className="text-xs text-white/40 uppercase">Max Combo</div>
            <div className="text-2xl font-bold text-accent-cyan">
              {maxCombo}
            </div>
          </div>
          <div className="text-center glass-card p-3">
            <div className="text-xs text-white/40 uppercase">Notes</div>
            <div className="text-2xl font-bold text-white">{total}</div>
          </div>
        </div>

        {/* Hit breakdown */}
        <div className="flex justify-center gap-6 mb-8">
          <div className="text-center">
            <div className="text-2xl font-bold text-accent-gold">
              {stats.perfect}
            </div>
            <div className="text-xs text-white/40">Perfect</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-accent-emerald">
              {stats.great}
            </div>
            <div className="text-xs text-white/40">Great</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-blue-400">
              {stats.good}
            </div>
            <div className="text-xs text-white/40">Good</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-red-400">{stats.miss}</div>
            <div className="text-xs text-white/40">Miss</div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          <button
            onClick={handlePlayAgain}
            className="flex-1 py-3 bg-accent-cyan/20 border border-accent-cyan/40 rounded-lg text-accent-cyan font-semibold hover:bg-accent-cyan/30 transition-colors"
          >
            Play Again
          </button>
          <button
            onClick={resetGame}
            className="flex-1 py-3 bg-white/5 border border-white/20 rounded-lg text-white/70 font-semibold hover:bg-white/10 transition-colors"
          >
            Back to Songs
          </button>
        </div>
      </div>
    </div>
  )
}
