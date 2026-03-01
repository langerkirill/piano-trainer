import type { SongNote, NoteState } from '../types'
import { isWithinHitWindow, hasNotePassed } from './scoring'

export interface WaitModeState {
  readonly isWaiting: boolean
  readonly waitingForNoteId: number | null
  readonly gameTime: number
}

export function getNextPendingNote(
  melody: readonly SongNote[],
  noteStates: ReadonlyMap<number, NoteState>
): SongNote | null {
  for (const note of melody) {
    const state = noteStates.get(note.id)
    if (!state || state === 'pending') {
      return note
    }
  }
  return null
}

export function shouldWait(
  nextNote: SongNote | null,
  gameTime: number
): boolean {
  if (!nextNote) return false
  return gameTime >= nextNote.time && !hasNotePassed(nextNote.time, gameTime)
}

export function updateWaitMode(
  melody: readonly SongNote[],
  noteStates: ReadonlyMap<number, NoteState>,
  gameTime: number,
  deltaTime: number,
  activeKeys: ReadonlySet<number>
): WaitModeState {
  const nextNote = getNextPendingNote(melody, noteStates)

  if (!nextNote) {
    return {
      isWaiting: false,
      waitingForNoteId: null,
      gameTime: gameTime + deltaTime,
    }
  }

  if (gameTime < nextNote.time) {
    return {
      isWaiting: false,
      waitingForNoteId: null,
      gameTime: gameTime + deltaTime,
    }
  }

  if (isWithinHitWindow(nextNote.time, gameTime) || gameTime > nextNote.time) {
    if (activeKeys.has(nextNote.midi)) {
      return {
        isWaiting: false,
        waitingForNoteId: null,
        gameTime: gameTime + deltaTime,
      }
    }

    return {
      isWaiting: true,
      waitingForNoteId: nextNote.id,
      gameTime,
    }
  }

  return {
    isWaiting: false,
    waitingForNoteId: null,
    gameTime: gameTime + deltaTime,
  }
}
