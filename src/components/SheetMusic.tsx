import { useRef, useEffect, useCallback } from 'react'
import { useGameStore } from '../store/gameStore'
import type { NoteState, SongNote } from '../types'
import {
  getStaffY,
  getNoteDuration,
  selectClefForHand,
  getKeyName,
  type Clef,
} from '../engine/staffNotation'
import {
  LINE_SPACE,
  HALF_LINE_SPACE,
  CLEF_AREA_WIDTH,
  STEM_LENGTH,
  drawStaffLines,
  drawClef,
  drawKeySig,
  drawFullNote,
} from '../engine/staffRenderer'

interface NoteLayout {
  readonly noteIndex: number
  readonly x: number
  readonly systemIndex: number
}

interface SystemInfo {
  readonly startIndex: number
  readonly endIndex: number
  readonly y: number
  readonly startTime: number
  readonly endTime: number
}

interface LayoutResult {
  readonly melodyLayouts: readonly NoteLayout[]
  readonly accompLayouts: readonly NoteLayout[]
  readonly systems: readonly SystemInfo[]
}

const LEFT_MARGIN = CLEF_AREA_WIDTH + 20
const RIGHT_MARGIN = 30
const TOP_MARGIN = 20
const TREBLE_STAFF_HEIGHT = LINE_SPACE * 4
const BASS_STAFF_HEIGHT = LINE_SPACE * 4
const STAFF_GAP = LINE_SPACE * 4
const INTER_SYSTEM_MARGIN = STEM_LENGTH + LINE_SPACE * 4
const SYSTEM_HEIGHT =
  TREBLE_STAFF_HEIGHT + STAFF_GAP + BASS_STAFF_HEIGHT + INTER_SYSTEM_MARGIN
const MIN_NOTE_SPACING = 30
const MAX_NOTE_SPACING = 120
const SPACING_FACTOR = 80
const CURSOR_LINE_WIDTH = 2

// --- Layout computation ---

function computeMelodyLayout(
  melody: readonly SongNote[],
  notesAreaWidth: number
): { layouts: NoteLayout[]; systemStartIndices: number[] } {
  if (melody.length === 0) {
    return { layouts: [], systemStartIndices: [] }
  }

  const layouts: NoteLayout[] = []
  const systemStartIndices: number[] = [0]
  let currentX = 0
  let systemIndex = 0

  for (let i = 0; i < melody.length; i++) {
    if (i === 0) {
      currentX = 0
      layouts.push({ noteIndex: i, x: currentX, systemIndex })
      continue
    }

    const timeDelta = melody[i].time - melody[i - 1].time

    // Chord: same timestamp, stack at same x position
    if (timeDelta === 0) {
      layouts.push({ noteIndex: i, x: currentX, systemIndex })
      continue
    }

    const spacing = Math.max(
      MIN_NOTE_SPACING,
      Math.min(MAX_NOTE_SPACING, timeDelta * SPACING_FACTOR)
    )

    const nextX = currentX + spacing

    if (nextX > notesAreaWidth) {
      systemIndex++
      systemStartIndices.push(i)
      currentX = 0
    } else {
      currentX = nextX
    }

    layouts.push({ noteIndex: i, x: currentX, systemIndex })
  }

  return { layouts, systemStartIndices }
}

function buildSystems(
  melody: readonly SongNote[],
  systemStartIndices: number[]
): SystemInfo[] {
  return systemStartIndices.map((startIdx, sIdx) => {
    const endIdx =
      sIdx < systemStartIndices.length - 1
        ? systemStartIndices[sIdx + 1] - 1
        : melody.length - 1

    return {
      startIndex: startIdx,
      endIndex: endIdx,
      y: TOP_MARGIN + sIdx * SYSTEM_HEIGHT,
      startTime: melody[startIdx].time,
      endTime: melody[endIdx].time,
    }
  })
}

// Maps an arbitrary time to an (x, systemIndex) by interpolating
// between melody note positions within the layout.
function timeToPosition(
  time: number,
  melody: readonly SongNote[],
  layouts: readonly NoteLayout[],
  systems: readonly SystemInfo[]
): { x: number; systemIndex: number } | null {
  if (melody.length === 0 || layouts.length === 0 || systems.length === 0) {
    return null
  }

  // Before first note
  if (time <= melody[0].time) {
    return { x: layouts[0].x, systemIndex: 0 }
  }

  // After last note
  const lastIdx = melody.length - 1
  if (time >= melody[lastIdx].time) {
    return { x: layouts[lastIdx].x, systemIndex: layouts[lastIdx].systemIndex }
  }

  // Find the last melody note with time <= target
  let prevIdx = 0
  for (let i = lastIdx; i >= 0; i--) {
    if (melody[i].time <= time) {
      prevIdx = i
      break
    }
  }

  // Find the next note with a strictly later time (skip chords)
  let nextIdx = prevIdx + 1
  while (nextIdx < melody.length && melody[nextIdx].time <= melody[prevIdx].time) {
    nextIdx++
  }

  if (nextIdx >= melody.length) {
    return { x: layouts[prevIdx].x, systemIndex: layouts[prevIdx].systemIndex }
  }

  const prevSystem = layouts[prevIdx].systemIndex
  const nextSystem = layouts[nextIdx].systemIndex

  // Same system: linearly interpolate x
  if (prevSystem === nextSystem) {
    const timeFraction =
      (time - melody[prevIdx].time) /
      (melody[nextIdx].time - melody[prevIdx].time)
    const x =
      layouts[prevIdx].x +
      timeFraction * (layouts[nextIdx].x - layouts[prevIdx].x)
    return { x, systemIndex: prevSystem }
  }

  // Cross-system: stay at end of current system until next system starts
  return { x: layouts[prevIdx].x, systemIndex: prevSystem }
}

function computeAccompLayout(
  accompaniment: readonly SongNote[],
  melody: readonly SongNote[],
  melodyLayouts: readonly NoteLayout[],
  systems: readonly SystemInfo[]
): NoteLayout[] {
  if (accompaniment.length === 0 || systems.length === 0) return []

  const result: NoteLayout[] = []
  for (let ai = 0; ai < accompaniment.length; ai++) {
    const pos = timeToPosition(
      accompaniment[ai].time,
      melody,
      melodyLayouts,
      systems
    )
    if (pos) {
      result.push({ noteIndex: ai, x: pos.x, systemIndex: pos.systemIndex })
    }
  }
  return result
}

function computeFullLayout(
  melody: readonly SongNote[],
  accompaniment: readonly SongNote[],
  notesAreaWidth: number
): LayoutResult {
  const { layouts: melodyLayouts, systemStartIndices } = computeMelodyLayout(
    melody,
    notesAreaWidth
  )

  if (melodyLayouts.length === 0) {
    return { melodyLayouts: [], accompLayouts: [], systems: [] }
  }

  const systems = buildSystems(melody, systemStartIndices)
  const accompLayouts = computeAccompLayout(
    accompaniment,
    melody,
    melodyLayouts,
    systems
  )

  return { melodyLayouts, accompLayouts, systems }
}

// --- Component ---

export function SheetMusic() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const animRef = useRef<number>(0)
  const prevSystemRef = useRef<number>(-1)

  const layoutCacheRef = useRef<{
    melody: readonly SongNote[]
    accompaniment: readonly SongNote[]
    width: number
    result: LayoutResult
  } | null>(null)

  const getLayout = useCallback(
    (
      melody: readonly SongNote[],
      accompaniment: readonly SongNote[],
      notesAreaWidth: number
    ) => {
      const cache = layoutCacheRef.current
      if (
        cache &&
        cache.melody === melody &&
        cache.accompaniment === accompaniment &&
        cache.width === notesAreaWidth
      ) {
        return cache.result
      }
      const result = computeFullLayout(melody, accompaniment, notesAreaWidth)
      layoutCacheRef.current = {
        melody,
        accompaniment,
        width: notesAreaWidth,
        result,
      }
      return result
    },
    []
  )

  const draw = useCallback(() => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const { songData: sd, noteStates, selectedSong: song, gameTime, handSelection } =
      useGameStore.getState()
    if (!sd) return

    const dpr = window.devicePixelRatio || 1
    const rect = container.getBoundingClientRect()

    const bpm = song?.bpm ?? 100
    const keySig = sd.keySig ?? 0
    const melody = sd.melody
    const accompaniment = sd.accompaniment

    const notesAreaWidth = rect.width - LEFT_MARGIN - RIGHT_MARGIN
    const { melodyLayouts, accompLayouts, systems } = getLayout(
      melody,
      accompaniment,
      notesAreaWidth
    )

    if (systems.length === 0) return

    const totalHeight =
      TOP_MARGIN + systems.length * SYSTEM_HEIGHT + TOP_MARGIN
    canvas.width = rect.width * dpr
    canvas.height = totalHeight * dpr
    canvas.style.height = `${totalHeight}px`
    ctx.scale(dpr, dpr)

    // Background
    ctx.fillStyle = '#0a0a1e'
    ctx.fillRect(0, 0, rect.width, totalHeight)

    const bgGrad = ctx.createLinearGradient(0, 0, 0, totalHeight)
    bgGrad.addColorStop(0, 'rgba(15,15,40,0.5)')
    bgGrad.addColorStop(0.5, 'rgba(5,5,20,0)')
    bgGrad.addColorStop(1, 'rgba(15,15,40,0.5)')
    ctx.fillStyle = bgGrad
    ctx.fillRect(0, 0, rect.width, totalHeight)

    // Compute smooth cursor position from gameTime
    const cursorPos = timeToPosition(
      gameTime,
      melody,
      melodyLayouts,
      systems
    )
    // Auto-scroll when cursor moves to a new system.
    // Position the previous system at the top so the new active
    // system is visible below it — the cursor "drops" into view.
    if (
      cursorPos &&
      cursorPos.systemIndex !== prevSystemRef.current &&
      cursorPos.systemIndex < systems.length
    ) {
      const prevSystem = prevSystemRef.current
      prevSystemRef.current = cursorPos.systemIndex

      const activeIdx = cursorPos.systemIndex
      if (activeIdx > 0) {
        // Scroll so the system above the active one is near the top
        const targetY = systems[activeIdx - 1].y - 10
        container.scrollTo({ top: targetY, behavior: 'smooth' })
      } else if (prevSystem === -1) {
        // First system on song start — scroll to top
        container.scrollTo({ top: 0, behavior: 'smooth' })
      }
    }

    // Draw each system
    for (let sIdx = 0; sIdx < systems.length; sIdx++) {
      const system = systems[sIdx]
      const systemTop = system.y

      const trebleStaffBottomY = systemTop + STEM_LENGTH + TREBLE_STAFF_HEIGHT
      const bassStaffBottomY =
        trebleStaffBottomY + STAFF_GAP + BASS_STAFF_HEIGHT

      const staffLeft = CLEF_AREA_WIDTH - 5
      const staffRight = rect.width - RIGHT_MARGIN

      // Staff lines
      drawStaffLines(
        ctx,
        staffLeft,
        staffRight,
        trebleStaffBottomY,
        HALF_LINE_SPACE
      )
      drawStaffLines(
        ctx,
        staffLeft,
        staffRight,
        bassStaffBottomY,
        HALF_LINE_SPACE
      )

      // Brace
      ctx.save()
      ctx.strokeStyle = 'rgba(255,255,255,0.15)'
      ctx.lineWidth = 2
      const braceX = CLEF_AREA_WIDTH - 10
      const braceTop = trebleStaffBottomY - 8 * HALF_LINE_SPACE
      const braceBottom = bassStaffBottomY
      ctx.beginPath()
      ctx.moveTo(braceX, braceTop)
      ctx.lineTo(braceX, braceBottom)
      ctx.stroke()
      ctx.restore()

      // Clefs
      drawClef(ctx, 'treble', 8, trebleStaffBottomY, HALF_LINE_SPACE)
      drawClef(ctx, 'bass', 8, bassStaffBottomY, HALF_LINE_SPACE)

      // Key signatures
      const keySigStartX = CLEF_AREA_WIDTH + 2
      drawKeySig(
        ctx,
        keySig,
        'treble',
        keySigStartX,
        trebleStaffBottomY,
        HALF_LINE_SPACE
      )
      drawKeySig(
        ctx,
        keySig,
        'bass',
        keySigStartX,
        bassStaffBottomY,
        HALF_LINE_SPACE
      )

      // Key name on first system
      if (sIdx === 0) {
        ctx.save()
        ctx.fillStyle = 'rgba(255,255,255,0.3)'
        ctx.font = '11px Inter, system-ui, sans-serif'
        ctx.textAlign = 'left'
        ctx.textBaseline = 'top'
        ctx.fillText(getKeyName(keySig), CLEF_AREA_WIDTH + 2, systemTop + 2)
        ctx.restore()
      }

      // --- Draw smooth cursor line ---
      if (cursorPos && cursorPos.systemIndex === sIdx) {
        const cursorX = LEFT_MARGIN + cursorPos.x

        // Glow behind cursor
        ctx.save()
        const glowGrad = ctx.createLinearGradient(
          cursorX - 12,
          0,
          cursorX + 12,
          0
        )
        glowGrad.addColorStop(0, 'rgba(0,255,255,0)')
        glowGrad.addColorStop(0.3, 'rgba(0,255,255,0.06)')
        glowGrad.addColorStop(0.5, 'rgba(0,255,255,0.12)')
        glowGrad.addColorStop(0.7, 'rgba(0,255,255,0.06)')
        glowGrad.addColorStop(1, 'rgba(0,255,255,0)')
        ctx.fillStyle = glowGrad
        ctx.fillRect(cursorX - 12, braceTop, 24, braceBottom - braceTop)

        // Cursor line
        ctx.strokeStyle = 'rgba(0,255,255,0.6)'
        ctx.lineWidth = CURSOR_LINE_WIDTH
        ctx.shadowBlur = 12
        ctx.shadowColor = '#00ffff'
        ctx.beginPath()
        ctx.moveTo(cursorX, braceTop)
        ctx.lineTo(cursorX, braceBottom)
        ctx.stroke()
        ctx.restore()
      }

      // --- Draw accompaniment notes (dim blue) ---
      for (let ai = 0; ai < accompLayouts.length; ai++) {
        const layout = accompLayouts[ai]
        if (layout.systemIndex !== sIdx) continue

        const note = accompaniment[layout.noteIndex]
        const noteX = LEFT_MARGIN + layout.x

        const clef: Clef = selectClefForHand(note.midi, handSelection, 'accompaniment')
        const staffBottom =
          clef === 'treble' ? trebleStaffBottomY : bassStaffBottomY
        const noteY = getStaffY(note.midi, clef, staffBottom, HALF_LINE_SPACE)

        const durationBeats = note.duration * (bpm / 60)
        const dur = getNoteDuration(durationBeats)

        ctx.globalAlpha = 0.25
        drawFullNote(
          ctx,
          noteX,
          noteY,
          note.midi,
          dur,
          clef,
          'rgba(120,150,255,0.8)',
          false,
          keySig,
          staffBottom,
          HALF_LINE_SPACE
        )
        ctx.globalAlpha = 1
      }

      // --- Draw melody notes ---
      for (let i = system.startIndex; i <= system.endIndex; i++) {
        const layout = melodyLayouts[i]
        const note = melody[i]
        const noteX = LEFT_MARGIN + layout.x
        const state: NoteState = noteStates.get(note.id) ?? 'pending'

        const clef: Clef = selectClefForHand(note.midi, handSelection, 'melody')
        const staffBottom =
          clef === 'treble' ? trebleStaffBottomY : bassStaffBottomY
        const noteY = getStaffY(note.midi, clef, staffBottom, HALF_LINE_SPACE)

        const durationBeats = note.duration * (bpm / 60)
        const dur = getNoteDuration(durationBeats)

        if (state === 'hit') {
          ctx.globalAlpha = 0.3
          drawFullNote(
            ctx,
            noteX,
            noteY,
            note.midi,
            dur,
            clef,
            'rgba(200,200,200,0.5)',
            false,
            keySig,
            staffBottom,
            HALF_LINE_SPACE
          )
          ctx.globalAlpha = 1
        } else if (state === 'missed') {
          ctx.globalAlpha = 0.35
          drawFullNote(
            ctx,
            noteX,
            noteY,
            note.midi,
            dur,
            clef,
            '#ff4444',
            false,
            keySig,
            staffBottom,
            HALF_LINE_SPACE
          )
          ctx.globalAlpha = 1
        } else {
          // Pending notes: white, no glow
          drawFullNote(
            ctx,
            noteX,
            noteY,
            note.midi,
            dur,
            clef,
            '#ffffff',
            false,
            keySig,
            staffBottom,
            HALF_LINE_SPACE
          )
        }
      }
    }

    animRef.current = requestAnimationFrame(draw)
  }, [getLayout])

  useEffect(() => {
    animRef.current = requestAnimationFrame(draw)
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current)
    }
  }, [draw])

  return (
    <div
      ref={containerRef}
      className="w-full flex-1 overflow-y-auto"
      style={{ scrollBehavior: 'smooth' }}
    >
      <canvas
        ref={canvasRef}
        className="w-full"
        style={{ imageRendering: 'auto', display: 'block' }}
      />
    </div>
  )
}
