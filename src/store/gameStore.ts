import { create } from 'zustand'
import type {
  GamePhase,
  SongMeta,
  SongData,
  HitGrade,
  HitStats,
  Rank,
  NoteState,
  SongResult,
  HandSelection,
  InProgressSongs,
  DisplayMode,
} from '../types'
import { getHitPoints, calculateAccuracy, calculateRank } from '../engine/scoring'

interface BestScores {
  readonly [songId: string]: SongResult
}

interface GameState {
  phase: GamePhase
  selectedSong: SongMeta | null
  songData: SongData | null
  gameTime: number
  isWaiting: boolean
  handSelection: HandSelection
  displayMode: DisplayMode
  speed: number
  accompVolume: number

  score: number
  combo: number
  maxCombo: number
  stats: HitStats

  noteStates: Map<number, NoteState>
  activeKeys: Set<number>
  consumedKeys: Set<number>
  lastGrade: HitGrade | null
  lastGradeTime: number

  midiConnected: boolean
  midiDeviceName: string | null

  bestScores: BestScores
  inProgressSongs: InProgressSongs

  setPhase: (phase: GamePhase) => void
  selectSong: (song: SongMeta) => void
  setSongData: (data: SongData) => void
  setGameTime: (time: number) => void
  setIsWaiting: (waiting: boolean) => void
  addActiveKey: (key: number) => void
  removeActiveKey: (key: number) => void
  consumeKey: (key: number) => void
  processHit: (noteId: number, grade: HitGrade) => void
  processMiss: (noteId: number) => void
  setMidiConnected: (connected: boolean, deviceName?: string) => void
  setHandSelection: (hand: HandSelection) => void
  setDisplayMode: (mode: DisplayMode) => void
  setSpeed: (speed: number) => void
  setAccompVolume: (volume: number) => void
  processWrongNote: () => void
  toggleInProgress: (songId: string) => void
  finishSong: () => void
  resetGame: () => void
}

function loadBestScores(): BestScores {
  try {
    const stored = localStorage.getItem('piano-trainer-best-scores')
    return stored ? JSON.parse(stored) : {}
  } catch {
    return {}
  }
}

function saveBestScores(scores: BestScores): void {
  try {
    localStorage.setItem('piano-trainer-best-scores', JSON.stringify(scores))
  } catch {
    // localStorage unavailable
  }
}

function loadDisplayMode(): DisplayMode {
  try {
    const stored = localStorage.getItem('piano-trainer-display-mode')
    return stored === 'sheet' ? 'sheet' : 'highway'
  } catch {
    return 'highway'
  }
}

function saveDisplayMode(mode: DisplayMode): void {
  try {
    localStorage.setItem('piano-trainer-display-mode', mode)
  } catch {
    // localStorage unavailable
  }
}

function loadAccompVolume(): number {
  try {
    const stored = localStorage.getItem('piano-trainer-accomp-volume')
    if (stored !== null) {
      const val = parseFloat(stored)
      if (!isNaN(val)) return Math.max(0, Math.min(1, val))
    }
    return 0.35
  } catch {
    return 0.35
  }
}

function saveAccompVolume(volume: number): void {
  try {
    localStorage.setItem('piano-trainer-accomp-volume', String(volume))
  } catch {
    // localStorage unavailable
  }
}

function loadInProgressSongs(): InProgressSongs {
  try {
    const stored = localStorage.getItem('piano-trainer-in-progress')
    return stored ? JSON.parse(stored) : {}
  } catch {
    return {}
  }
}

function saveInProgressSongs(songs: InProgressSongs): void {
  try {
    localStorage.setItem('piano-trainer-in-progress', JSON.stringify(songs))
  } catch {
    // localStorage unavailable
  }
}

const initialStats: HitStats = { perfect: 0, great: 0, good: 0, miss: 0 }

export const useGameStore = create<GameState>((set, get) => ({
  phase: 'menu',
  selectedSong: null,
  songData: null,
  gameTime: 0,
  isWaiting: false,
  handSelection: 'both',
  displayMode: loadDisplayMode(),
  speed: 1,
  accompVolume: loadAccompVolume(),

  score: 0,
  combo: 0,
  maxCombo: 0,
  stats: { ...initialStats },

  noteStates: new Map(),
  activeKeys: new Set(),
  consumedKeys: new Set(),
  lastGrade: null,
  lastGradeTime: 0,

  midiConnected: false,
  midiDeviceName: null,

  bestScores: loadBestScores(),
  inProgressSongs: loadInProgressSongs(),

  setPhase: (phase) => set({ phase }),

  selectSong: (song) => set({ selectedSong: song }),

  setSongData: (data) => {
    const noteStates = new Map<number, NoteState>()
    for (const note of data.melody) {
      noteStates.set(note.id, 'pending')
    }
    set({ songData: data, noteStates })
  },

  setGameTime: (time) => set({ gameTime: time }),

  setIsWaiting: (waiting) => set({ isWaiting: waiting }),

  addActiveKey: (key) => {
    const keys = new Set(get().activeKeys)
    keys.add(key)
    set({ activeKeys: keys })
  },

  removeActiveKey: (key) => {
    const keys = new Set(get().activeKeys)
    keys.delete(key)
    const consumed = new Set(get().consumedKeys)
    consumed.delete(key)
    set({ activeKeys: keys, consumedKeys: consumed })
  },

  consumeKey: (key) => {
    const consumed = new Set(get().consumedKeys)
    consumed.add(key)
    set({ consumedKeys: consumed })
  },

  processHit: (noteId, grade) => {
    const state = get()
    const noteStates = new Map(state.noteStates)
    noteStates.set(noteId, 'hit')

    if (state.displayMode === 'sheet') {
      set({ noteStates })
      return
    }

    const newCombo = grade === 'miss' ? 0 : state.combo + 1
    const points = getHitPoints(grade, state.combo)

    set({
      noteStates,
      score: state.score + points,
      combo: newCombo,
      maxCombo: Math.max(state.maxCombo, newCombo),
      stats: {
        ...state.stats,
        [grade]: state.stats[grade] + 1,
      },
      lastGrade: grade,
      lastGradeTime: performance.now(),
    })
  },

  processMiss: (noteId) => {
    const state = get()
    const noteStates = new Map(state.noteStates)
    noteStates.set(noteId, 'missed')

    if (state.displayMode === 'sheet') {
      set({ noteStates })
      return
    }

    set({
      noteStates,
      combo: 0,
      stats: {
        ...state.stats,
        miss: state.stats.miss + 1,
      },
      lastGrade: 'miss',
      lastGradeTime: performance.now(),
    })
  },

  setMidiConnected: (connected, deviceName) =>
    set({ midiConnected: connected, midiDeviceName: deviceName ?? null }),

  setHandSelection: (hand) => set({ handSelection: hand }),

  setDisplayMode: (mode) => {
    saveDisplayMode(mode)
    set({ displayMode: mode })
  },

  setSpeed: (speed) => set({ speed: Math.max(0.25, Math.min(2, speed)) }),

  setAccompVolume: (volume) => {
    const clamped = Math.max(0, Math.min(1, volume))
    saveAccompVolume(clamped)
    set({ accompVolume: clamped })
  },

  processWrongNote: () => {
    const state = get()
    if (state.displayMode === 'sheet') return

    const penalty = 50
    set({
      score: Math.max(0, state.score - penalty),
      combo: 0,
      lastGrade: 'miss',
      lastGradeTime: performance.now(),
    })
  },

  toggleInProgress: (songId) => {
    const current = get().inProgressSongs
    const { [songId]: existing, ...rest } = current
    const updated: InProgressSongs = existing ? rest : { ...current, [songId]: true }
    saveInProgressSongs(updated)
    set({ inProgressSongs: updated })
  },

  finishSong: () => {
    const state = get()
    if (!state.selectedSong) return

    if (state.displayMode === 'sheet') {
      set({ phase: 'menu', selectedSong: null, songData: null, gameTime: 0 })
      return
    }

    const accuracy = calculateAccuracy(state.stats)
    const rank: Rank = calculateRank(state.stats)

    const result: SongResult = {
      songId: state.selectedSong.id,
      score: state.score,
      rank,
      accuracy,
      maxCombo: state.maxCombo,
      stats: { ...state.stats },
      timestamp: Date.now(),
    }

    const songId = state.selectedSong.id

    const currentBest = state.bestScores[songId]
    const isNewBest = !currentBest || state.score > currentBest.score

    const newBestScores: BestScores = isNewBest
      ? { ...state.bestScores, [songId]: result }
      : state.bestScores

    if (isNewBest) {
      saveBestScores(newBestScores)
    }

    set({ phase: 'results', bestScores: newBestScores })
  },

  resetGame: () =>
    set({
      phase: 'menu',
      selectedSong: null,
      songData: null,
      gameTime: 0,
      isWaiting: false,
      speed: 1,
      score: 0,
      combo: 0,
      maxCombo: 0,
      stats: { ...initialStats },
      noteStates: new Map(),
      activeKeys: new Set(),
      consumedKeys: new Set(),
      lastGrade: null,
      lastGradeTime: 0,
    }),
}))
