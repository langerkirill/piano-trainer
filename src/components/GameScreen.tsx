import { useState, useEffect, useCallback, useRef } from 'react'
import { useGameStore } from '../store/gameStore'
import { useGameLoop } from '../hooks/useGameLoop'
import { NoteHighway } from './NoteHighway'
import { SheetMusic } from './SheetMusic'
import { PianoKeyboard } from './PianoKeyboard'
import { getComboMultiplier, getGradeColor } from '../engine/scoring'

export function GameScreen() {
  const phase = useGameStore((s) => s.phase)
  const selectedSong = useGameStore((s) => s.selectedSong)
  const songData = useGameStore((s) => s.songData)
  const score = useGameStore((s) => s.score)
  const combo = useGameStore((s) => s.combo)
  const stats = useGameStore((s) => s.stats)
  const gameTime = useGameStore((s) => s.gameTime)
  const isWaiting = useGameStore((s) => s.isWaiting)
  const lastGrade = useGameStore((s) => s.lastGrade)
  const lastGradeTime = useGameStore((s) => s.lastGradeTime)
  const speed = useGameStore((s) => s.speed)
  const displayMode = useGameStore((s) => s.displayMode)
  const handSelection = useGameStore((s) => s.handSelection)
  const accompVolume = useGameStore((s) => s.accompVolume)
  const { setPhase, resetGame, setSpeed, setAccompVolume } = useGameStore()

  const [countdown, setCountdown] = useState(3)
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const { startLoop, stopLoop } = useGameLoop()

  const songDuration =
    songData && songData.melody.length > 0
      ? songData.melody[songData.melody.length - 1].time +
        songData.melody[songData.melody.length - 1].duration
      : 0

  const progress = songDuration > 0 ? Math.min(gameTime / songDuration, 1) : 0

  useEffect(() => {
    if (phase === 'countdown') {
      setCountdown(3)
      countdownRef.current = setInterval(() => {
        setCountdown((c) => {
          if (c <= 1) {
            if (countdownRef.current) clearInterval(countdownRef.current)
            setPhase('playing')
            return 0
          }
          return c - 1
        })
      }, 1000)
    }

    return () => {
      if (countdownRef.current) clearInterval(countdownRef.current)
    }
  }, [phase, setPhase])

  useEffect(() => {
    if (phase === 'playing') {
      startLoop()
    }
    return () => stopLoop()
  }, [phase, startLoop, stopLoop])

  const handlePause = useCallback(() => {
    stopLoop()
    setPhase('paused')
  }, [stopLoop, setPhase])

  const handleResume = useCallback(() => {
    setPhase('playing')
  }, [setPhase])

  const handleQuit = useCallback(() => {
    stopLoop()
    resetGame()
  }, [stopLoop, resetGame])

  const multiplier = getComboMultiplier(combo)
  const gradeAge = performance.now() - lastGradeTime
  const showGrade = lastGrade && gradeAge < 600

  return (
    <div className="h-full flex flex-col bg-bg-primary relative">
      {/* Top bar */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-white/10 bg-bg-secondary/50">
        <div className="flex items-center gap-4">
          <button
            onClick={handleQuit}
            className="text-white/40 hover:text-white text-sm transition-colors"
          >
            Quit
          </button>
          <div>
            <span className="text-white/70 text-sm font-medium">
              {selectedSong?.title}
            </span>
            <span className="text-white/30 text-sm ml-2">
              {selectedSong?.composer}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-6">
          {displayMode === 'highway' && (
            <>
              {/* Score */}
              <div className="text-right">
                <div className="text-xs text-white/40 uppercase tracking-wider">
                  Score
                </div>
                <div className="text-xl font-bold text-accent-gold text-glow-gold">
                  {score.toLocaleString()}
                </div>
              </div>

              {/* Combo */}
              <div className="text-right">
                <div className="text-xs text-white/40 uppercase tracking-wider">
                  Combo
                </div>
                <div className="text-xl font-bold text-accent-cyan">
                  {combo}
                  {multiplier > 1 && (
                    <span className="text-sm text-accent-emerald ml-1">
                      x{multiplier}
                    </span>
                  )}
                </div>
              </div>

              {/* Stats */}
              <div className="flex gap-3 text-xs">
                <span className="text-accent-gold">{stats.perfect}P</span>
                <span className="text-accent-emerald">{stats.great}Gr</span>
                <span className="text-blue-400">{stats.good}Go</span>
                <span className="text-red-400">{stats.miss}M</span>
              </div>
            </>
          )}

          {displayMode === 'sheet' && (
            <div className="text-xs text-white/30 uppercase tracking-wider">
              Practice Mode
            </div>
          )}

          {/* Speed */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-white/40">Speed</span>
            <input
              type="range"
              min="0.25"
              max="2"
              step="0.25"
              value={speed}
              onChange={(e) => setSpeed(parseFloat(e.target.value))}
              className="w-20 h-1 accent-accent-cyan cursor-pointer"
            />
            <span className="text-xs text-white/60 w-8">{speed}x</span>
          </div>

          {/* Accompaniment volume (single-hand modes only) */}
          {handSelection !== 'both' && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-white/40">
                {handSelection === 'right' ? 'LH' : 'RH'}
              </span>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={accompVolume}
                onChange={(e) => setAccompVolume(parseFloat(e.target.value))}
                className="w-16 h-1 accent-purple-400 cursor-pointer"
              />
              <span className="text-xs text-white/60 w-8">
                {Math.round(accompVolume * 100)}%
              </span>
            </div>
          )}

          {phase === 'playing' && (
            <button
              onClick={handlePause}
              className="px-3 py-1 text-sm glass-card hover:bg-white/10 transition-colors"
            >
              Pause
            </button>
          )}
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-1 bg-white/5">
        <div
          className="h-full bg-accent-cyan/60 transition-all duration-100"
          style={{ width: `${progress * 100}%` }}
        />
      </div>

      {/* Note display */}
      <div className="flex-1 relative">
        {displayMode === 'highway' ? <NoteHighway /> : <SheetMusic />}

        {/* Grade popup (highway only) */}
        {displayMode === 'highway' && showGrade && lastGrade && (
          <div
            className="absolute top-1/2 left-[15%] -translate-x-1/2 -translate-y-1/2 text-3xl font-black uppercase pointer-events-none animate-pulse"
            style={{ color: getGradeColor(lastGrade) }}
          >
            {lastGrade}
          </div>
        )}

        {/* Waiting indicator */}
        {isWaiting && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 px-4 py-2 glass-card text-orange-400 text-sm font-medium animate-pulse">
            Play the highlighted note to continue
          </div>
        )}
      </div>

      {/* Piano keyboard */}
      <PianoKeyboard />

      {/* Countdown overlay */}
      {phase === 'countdown' && (
        <div className="absolute inset-0 bg-black/70 flex items-center justify-center z-20">
          <div className="text-8xl font-black text-accent-cyan text-glow-cyan animate-pulse">
            {countdown}
          </div>
        </div>
      )}

      {/* Pause overlay */}
      {phase === 'paused' && (
        <div className="absolute inset-0 bg-black/70 flex items-center justify-center z-20">
          <div className="glass-card p-8 text-center">
            <h2 className="text-3xl font-bold mb-6">Paused</h2>
            <div className="flex gap-4">
              <button
                onClick={handleResume}
                className="px-6 py-3 bg-accent-cyan/20 border border-accent-cyan/40 rounded-lg text-accent-cyan font-semibold hover:bg-accent-cyan/30 transition-colors"
              >
                Resume
              </button>
              <button
                onClick={handleQuit}
                className="px-6 py-3 bg-white/5 border border-white/20 rounded-lg text-white/70 font-semibold hover:bg-white/10 transition-colors"
              >
                Quit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
