import { useEffect, useRef, useCallback } from 'react'
import { useGameStore } from '../store/gameStore'
import { checkHit, hasNotePassed, isWithinHitWindow } from '../engine/scoring'
import { audioEngine } from '../engine/audioEngine'
import type { SongNote } from '../types'

export function useGameLoop() {
  const animFrameRef = useRef<number>(0)
  const lastTimeRef = useRef<number>(0)
  const scheduledAccompaniment = useRef<Set<number>>(new Set())

  const store = useGameStore

  const getNextPendingNote = useCallback((): SongNote | null => {
    const { songData, noteStates } = store.getState()
    if (!songData) return null

    for (const note of songData.melody) {
      const state = noteStates.get(note.id)
      if (state === 'pending') return note
    }
    return null
  }, [])

  const scheduleAccompaniment = useCallback(
    (gameTime: number, lookAhead: number) => {
      const { songData } = store.getState()
      if (!songData) return

      for (const note of songData.accompaniment) {
        if (scheduledAccompaniment.current.has(note.id)) continue

        if (note.time >= gameTime && note.time < gameTime + lookAhead) {
          scheduledAccompaniment.current.add(note.id)

          const { speed } = store.getState()
          const delay = ((note.time - gameTime) / speed) * 1000
          setTimeout(() => {
            const { phase, isWaiting, speed: currentSpeed, accompVolume } = store.getState()
            if (phase === 'playing' && !isWaiting) {
              const velocity = Math.round(80 * accompVolume)
              if (velocity > 0) {
                audioEngine.noteOn(note.midi, velocity)
                setTimeout(() => audioEngine.noteOff(note.midi), (note.duration / currentSpeed) * 1000)
              }
            }
          }, delay)
        }
      }
    },
    []
  )

  const processInput = useCallback((gameTime: number) => {
    const { activeKeys, consumedKeys, noteStates, songData, displayMode } = store.getState()
    if (!songData || activeKeys.size === 0) return

    const matchedKeys = new Set<number>()

    for (const note of songData.melody) {
      const state = noteStates.get(note.id)
      if (state !== 'pending') continue

      if (isWithinHitWindow(note.time, gameTime) && activeKeys.has(note.midi) && !consumedKeys.has(note.midi)) {
        const grade = checkHit(note.time, gameTime)
        store.getState().consumeKey(note.midi)
        store.getState().processHit(note.id, grade)
        matchedKeys.add(note.midi)
        break
      }

      if (isWithinHitWindow(note.time, gameTime)) {
        matchedKeys.add(note.midi)
      }
    }

    if (displayMode === 'sheet') return

    for (const key of activeKeys) {
      if (consumedKeys.has(key)) continue
      if (!matchedKeys.has(key)) {
        store.getState().consumeKey(key)
        store.getState().processWrongNote()
      }
    }
  }, [])

  const tick = useCallback(
    (timestamp: number) => {
      const state = store.getState()
      if (state.phase !== 'playing') return

      if (lastTimeRef.current === 0) {
        lastTimeRef.current = timestamp
        animFrameRef.current = requestAnimationFrame(tick)
        return
      }

      const rawDelta = (timestamp - lastTimeRef.current) / 1000
      const deltaTime = rawDelta * state.speed
      lastTimeRef.current = timestamp

      processInput(state.gameTime)

      const nextNote = getNextPendingNote()

      let newGameTime = state.gameTime
      let waiting = false

      if (nextNote) {
        const keyReady = state.activeKeys.has(nextNote.midi) && !state.consumedKeys.has(nextNote.midi)
        if (state.gameTime >= nextNote.time && !keyReady) {
          waiting = true
          newGameTime = state.gameTime
        } else {
          waiting = false
          newGameTime = state.gameTime + deltaTime
        }
      } else {
        const { songData } = state
        if (songData) {
          const lastNote = songData.melody[songData.melody.length - 1]
          if (lastNote && state.gameTime > lastNote.time + lastNote.duration + 1) {
            state.finishSong()
            return
          }
        }
        newGameTime = state.gameTime + deltaTime
      }

      // Mark passed notes as missed (highway mode only)
      if (!waiting && state.displayMode !== 'sheet') {
        const { noteStates, songData: sd } = store.getState()
        if (sd) {
          for (const note of sd.melody) {
            const ns = noteStates.get(note.id)
            if (ns === 'pending' && hasNotePassed(note.time, newGameTime)) {
              store.getState().processMiss(note.id)
            }
          }
        }
      }

      store.getState().setGameTime(newGameTime)
      store.getState().setIsWaiting(waiting)

      if (!waiting) {
        scheduleAccompaniment(newGameTime, 0.5)
      }

      animFrameRef.current = requestAnimationFrame(tick)
    },
    [getNextPendingNote, processInput, scheduleAccompaniment]
  )

  const startLoop = useCallback(() => {
    lastTimeRef.current = 0
    scheduledAccompaniment.current = new Set()
    animFrameRef.current = requestAnimationFrame(tick)
  }, [tick])

  const stopLoop = useCallback(() => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current)
      animFrameRef.current = 0
    }
    audioEngine.stopAll()
  }, [])

  useEffect(() => {
    return () => {
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current)
      }
    }
  }, [])

  return { startLoop, stopLoop }
}
