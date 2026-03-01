import { useRef, useEffect, useCallback } from 'react'
import { useGameStore } from '../store/gameStore'
import type { NoteState } from '../types'
import {
  getStaffY,
  getLedgerLines,
  getNoteDuration,
  shouldStemUp,
  needsAccidental,
  getKeySigPositions,
  selectClef,
  getKeyName,
  type Clef,
  type NoteDuration,
} from '../engine/staffNotation'

const HIT_LINE_X_RATIO = 0.15
const PIXELS_PER_SECOND = 200
const LINE_SPACE = 14
const HALF_LINE_SPACE = LINE_SPACE / 2
const STAFF_TOP_MARGIN = 50
const NOTEHEAD_RX = 6
const NOTEHEAD_RY = 4.5
const STEM_LENGTH = 30
const CLEF_AREA_WIDTH = 45

function drawStaffLines(
  ctx: CanvasRenderingContext2D,
  x: number,
  width: number,
  bottomY: number,
  halfSpace: number
) {
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'
  ctx.lineWidth = 1
  for (let i = 0; i < 5; i++) {
    const y = bottomY - i * 2 * halfSpace
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(width, y)
    ctx.stroke()
  }
}

function drawClef(
  ctx: CanvasRenderingContext2D,
  clef: Clef,
  x: number,
  staffBottomY: number,
  halfSpace: number
) {
  ctx.save()
  ctx.fillStyle = 'rgba(255,255,255,0.5)'
  if (clef === 'treble') {
    ctx.font = `${halfSpace * 16}px serif`
    ctx.textBaseline = 'middle'
    const middleY = staffBottomY - 4 * halfSpace
    ctx.fillText('\u{1D11E}', x, middleY + halfSpace * 1.5)
  } else {
    ctx.font = `${halfSpace * 8}px serif`
    ctx.textBaseline = 'middle'
    const line4Y = staffBottomY - 6 * halfSpace
    ctx.fillText('\u{1D122}', x, line4Y + halfSpace * 1.5)
  }
  ctx.restore()
}

function drawKeySig(
  ctx: CanvasRenderingContext2D,
  keySig: number,
  clef: Clef,
  startX: number,
  staffBottomY: number,
  halfSpace: number
) {
  if (keySig === 0) return
  const positions = getKeySigPositions(keySig, clef, staffBottomY, halfSpace)
  ctx.save()
  ctx.fillStyle = 'rgba(255,255,255,0.4)'
  ctx.font = `${halfSpace * 3}px serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const pos of positions) {
    ctx.fillText(pos.symbol, startX + pos.x, pos.y)
  }
  ctx.restore()
}

function drawNotehead(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  duration: NoteDuration,
  color: string,
  glow: boolean
) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(-0.26)

  if (glow) {
    ctx.shadowBlur = 14
    ctx.shadowColor = color
  }

  const filled = duration !== 'whole' && duration !== 'half'

  ctx.beginPath()
  ctx.ellipse(0, 0, NOTEHEAD_RX, NOTEHEAD_RY, 0, 0, Math.PI * 2)

  if (filled) {
    ctx.fillStyle = color
    ctx.fill()
  } else {
    ctx.strokeStyle = color
    ctx.lineWidth = 1.8
    ctx.stroke()
  }

  ctx.shadowBlur = 0
  ctx.restore()
}

function drawStem(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  stemUp: boolean,
  color: string
) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = 1.5
  const stemX = stemUp ? x + NOTEHEAD_RX - 1 : x - NOTEHEAD_RX + 1
  const stemEndY = stemUp ? y - STEM_LENGTH : y + STEM_LENGTH
  ctx.beginPath()
  ctx.moveTo(stemX, y)
  ctx.lineTo(stemX, stemEndY)
  ctx.stroke()
  ctx.restore()
}

function drawFlags(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  stemUp: boolean,
  flagCount: number,
  color: string
) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = 1.5
  const stemX = stemUp ? x + NOTEHEAD_RX - 1 : x - NOTEHEAD_RX + 1
  const stemEndY = stemUp ? y - STEM_LENGTH : y + STEM_LENGTH
  const dir = stemUp ? 1 : -1

  for (let i = 0; i < flagCount; i++) {
    const flagY = stemEndY + i * 6 * dir
    ctx.beginPath()
    ctx.moveTo(stemX, flagY)
    ctx.quadraticCurveTo(
      stemX + 10,
      flagY + 8 * dir,
      stemX + 6,
      flagY + 16 * dir
    )
    ctx.stroke()
  }
  ctx.restore()
}

function drawLedgerLines(
  ctx: CanvasRenderingContext2D,
  x: number,
  lineYs: number[],
  color: string
) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = 1
  const halfWidth = NOTEHEAD_RX + 4
  for (const ly of lineYs) {
    ctx.beginPath()
    ctx.moveTo(x - halfWidth, ly)
    ctx.lineTo(x + halfWidth, ly)
    ctx.stroke()
  }
  ctx.restore()
}

function drawAccidental(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  type: 'sharp' | 'flat' | 'natural',
  color: string
) {
  ctx.save()
  ctx.fillStyle = color
  ctx.font = '13px serif'
  ctx.textAlign = 'right'
  ctx.textBaseline = 'middle'
  const symbol =
    type === 'sharp' ? '\u266F' : type === 'flat' ? '\u266D' : '\u266E'
  ctx.fillText(symbol, x - NOTEHEAD_RX - 3, y)
  ctx.restore()
}

function drawFullNote(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  midi: number,
  duration: NoteDuration,
  clef: Clef,
  color: string,
  glow: boolean,
  keySig: number,
  staffBottomY: number,
  halfSpace: number
) {
  const ledgerYs = getLedgerLines(midi, clef, staffBottomY, halfSpace)
  if (ledgerYs.length > 0) {
    drawLedgerLines(ctx, x, ledgerYs, 'rgba(255,255,255,0.25)')
  }

  const acc = needsAccidental(midi, keySig)
  if (acc.show) {
    drawAccidental(ctx, x, y, acc.type, color)
  }

  drawNotehead(ctx, x, y, duration, color, glow)

  if (duration !== 'whole') {
    const stemUp = shouldStemUp(midi, clef)
    drawStem(ctx, x, y, stemUp, color)

    const flagCount =
      duration === 'eighth' ? 1 : duration === 'sixteenth' ? 2 : 0
    if (flagCount > 0) {
      drawFlags(ctx, x, y, stemUp, flagCount, color)
    }
  }
}

function drawHitZone(
  ctx: CanvasRenderingContext2D,
  hitLineX: number,
  height: number,
  isWaiting: boolean
) {
  const zoneWidth = 24
  const gradient = ctx.createLinearGradient(
    hitLineX - zoneWidth / 2,
    0,
    hitLineX + zoneWidth / 2,
    0
  )

  if (isWaiting) {
    gradient.addColorStop(0, 'rgba(255,136,68,0)')
    gradient.addColorStop(0.3, 'rgba(255,136,68,0.08)')
    gradient.addColorStop(0.5, 'rgba(255,136,68,0.15)')
    gradient.addColorStop(0.7, 'rgba(255,136,68,0.08)')
    gradient.addColorStop(1, 'rgba(255,136,68,0)')
  } else {
    gradient.addColorStop(0, 'rgba(0,255,255,0)')
    gradient.addColorStop(0.3, 'rgba(0,255,255,0.06)')
    gradient.addColorStop(0.5, 'rgba(0,255,255,0.12)')
    gradient.addColorStop(0.7, 'rgba(0,255,255,0.06)')
    gradient.addColorStop(1, 'rgba(0,255,255,0)')
  }

  ctx.fillStyle = gradient
  ctx.fillRect(hitLineX - zoneWidth / 2, 0, zoneWidth, height)

  ctx.save()
  ctx.strokeStyle = isWaiting
    ? 'rgba(255,136,68,0.5)'
    : 'rgba(0,255,255,0.4)'
  ctx.lineWidth = 1.5
  ctx.shadowBlur = isWaiting ? 15 : 10
  ctx.shadowColor = isWaiting ? '#ff8844' : '#00ffff'
  ctx.beginPath()
  ctx.moveTo(hitLineX, 0)
  ctx.lineTo(hitLineX, height)
  ctx.stroke()
  ctx.restore()
}

function drawBeatLines(
  ctx: CanvasRenderingContext2D,
  bpm: number,
  gameTime: number,
  hitLineX: number,
  width: number,
  height: number,
  beatsPerBar: number
) {
  const beatInterval = 60 / bpm
  const firstBeat = Math.floor(gameTime / beatInterval) * beatInterval

  ctx.save()
  for (let beat = firstBeat; beat < gameTime + 10; beat += beatInterval) {
    const x = hitLineX + (beat - gameTime) * PIXELS_PER_SECOND
    if (x <= CLEF_AREA_WIDTH || x > width) continue

    const barBeat = Math.round(beat / beatInterval)
    const isBar = barBeat % beatsPerBar === 0

    ctx.strokeStyle = isBar
      ? 'rgba(255,255,255,0.08)'
      : 'rgba(255,255,255,0.03)'
    ctx.lineWidth = isBar ? 1 : 0.5
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, height)
    ctx.stroke()
  }
  ctx.restore()
}

export function NoteHighway() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animRef = useRef<number>(0)

  const draw = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const { songData, gameTime, noteStates, isWaiting, activeKeys, selectedSong, handSelection } =
      useGameStore.getState()
    if (!songData) return

    const dpr = window.devicePixelRatio || 1
    const rect = canvas.getBoundingClientRect()
    canvas.width = rect.width * dpr
    canvas.height = rect.height * dpr
    ctx.scale(dpr, dpr)

    const width = rect.width
    const height = rect.height

    const bpm = selectedSong?.bpm ?? 100
    const keySig = songData.keySig ?? 0
    const timeSig = songData.timeSig ?? { numerator: 4, denominator: 4 }

    // Layout: treble top 45%, bass bottom 45%, 10% gap
    const trebleZoneHeight = height * 0.42
    const bassZoneHeight = height * 0.42
    const gapHeight = height * 0.16

    const trebleBottomY = STAFF_TOP_MARGIN + trebleZoneHeight
    const bassTopY = trebleBottomY + gapHeight
    // Center staves vertically within their zones
    const trebleStaffBottomY =
      STAFF_TOP_MARGIN + trebleZoneHeight / 2 + 4 * HALF_LINE_SPACE
    const bassStaffBottomY =
      bassTopY + bassZoneHeight / 2 + 4 * HALF_LINE_SPACE - STAFF_TOP_MARGIN / 2

    // Background
    ctx.fillStyle = '#0a0a1e'
    ctx.fillRect(0, 0, width, height)

    // Subtle gradient overlay
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height)
    bgGrad.addColorStop(0, 'rgba(15,15,40,0.5)')
    bgGrad.addColorStop(0.5, 'rgba(5,5,20,0)')
    bgGrad.addColorStop(1, 'rgba(15,15,40,0.5)')
    ctx.fillStyle = bgGrad
    ctx.fillRect(0, 0, width, height)

    const hitLineX = width * HIT_LINE_X_RATIO

    // Beat lines
    drawBeatLines(ctx, bpm, gameTime, hitLineX, width, height, timeSig.numerator)

    // Staff lines
    drawStaffLines(ctx, CLEF_AREA_WIDTH - 5, width, trebleStaffBottomY, HALF_LINE_SPACE)
    drawStaffLines(ctx, CLEF_AREA_WIDTH - 5, width, bassStaffBottomY, HALF_LINE_SPACE)

    // Brace/bracket between staves (left edge)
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
    drawKeySig(ctx, keySig, 'treble', keySigStartX, trebleStaffBottomY, HALF_LINE_SPACE)
    drawKeySig(ctx, keySig, 'bass', keySigStartX, bassStaffBottomY, HALF_LINE_SPACE)

    // Time signature (after clef + key sig area)
    const keySigSlots = keySig === 0 ? 0 : Math.min(Math.abs(keySig), 7)
    const timeSigX = keySigStartX + keySigSlots * 10 + 16

    ctx.save()
    ctx.fillStyle = 'rgba(255,255,255,0.45)'
    ctx.font = `bold ${HALF_LINE_SPACE * 4}px serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    const trebleUpperY = trebleStaffBottomY - 6 * HALF_LINE_SPACE
    const trebleLowerY = trebleStaffBottomY - 2 * HALF_LINE_SPACE
    ctx.fillText(String(timeSig.numerator), timeSigX, trebleUpperY)
    ctx.fillText(String(timeSig.denominator), timeSigX, trebleLowerY)

    const bassUpperY = bassStaffBottomY - 6 * HALF_LINE_SPACE
    const bassLowerY = bassStaffBottomY - 2 * HALF_LINE_SPACE
    ctx.fillText(String(timeSig.numerator), timeSigX, bassUpperY)
    ctx.fillText(String(timeSig.denominator), timeSigX, bassLowerY)
    ctx.restore()

    // Key name label
    ctx.save()
    ctx.fillStyle = 'rgba(255,255,255,0.3)'
    ctx.font = '11px Inter, system-ui, sans-serif'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.fillText(getKeyName(keySig), CLEF_AREA_WIDTH + 2, 6)
    ctx.restore()

    // Hit zone
    drawHitZone(ctx, hitLineX, height, isWaiting)

    // --- Draw accompaniment notes (dimmer, only in "both" mode) ---
    if (handSelection === 'both') {
      for (const note of songData.accompaniment) {
        const x = hitLineX + (note.time - gameTime) * PIXELS_PER_SECOND
        if (x < -30 || x > width + 50) continue

        const clef: Clef = selectClef(note.midi)
        const staffBottom = clef === 'treble' ? trebleStaffBottomY : bassStaffBottomY
        const y = getStaffY(note.midi, clef, staffBottom, HALF_LINE_SPACE)

        const durationBeats = note.duration * (bpm / 60)
        const dur = getNoteDuration(durationBeats)

        ctx.globalAlpha = 0.2
        drawFullNote(
          ctx, x, y, note.midi, dur, clef,
          'rgba(120,150,200,0.8)', false, keySig,
          staffBottom, HALF_LINE_SPACE
        )
        ctx.globalAlpha = 1
      }
    }

    // --- Draw melody notes (treble staff primarily) ---
    for (const note of songData.melody) {
      const x = hitLineX + (note.time - gameTime) * PIXELS_PER_SECOND
      if (x < -30 || x > width + 50) continue

      const state: NoteState = noteStates.get(note.id) ?? 'pending'
      const clef: Clef = selectClef(note.midi)
      const staffBottom = clef === 'treble' ? trebleStaffBottomY : bassStaffBottomY
      const y = getStaffY(note.midi, clef, staffBottom, HALF_LINE_SPACE)

      const durationBeats = note.duration * (bpm / 60)
      const dur = getNoteDuration(durationBeats)

      if (state === 'hit') {
        ctx.globalAlpha = 0.3
        drawFullNote(
          ctx, x, y, note.midi, dur, clef,
          'rgba(200,200,200,0.5)', false, keySig,
          staffBottom, HALF_LINE_SPACE
        )
        ctx.globalAlpha = 1
      } else if (state === 'missed') {
        ctx.globalAlpha = 0.35
        drawFullNote(
          ctx, x, y, note.midi, dur, clef,
          '#ff4444', false, keySig,
          staffBottom, HALF_LINE_SPACE
        )
        ctx.globalAlpha = 1
      } else {
        drawFullNote(
          ctx, x, y, note.midi, dur, clef,
          '#ffffff', true, keySig,
          staffBottom, HALF_LINE_SPACE
        )
      }
    }

    // --- Active key indicators on the hit line ---
    for (const midi of activeKeys) {
      const clef: Clef = selectClef(midi)
      const staffBottom = clef === 'treble' ? trebleStaffBottomY : bassStaffBottomY
      const y = getStaffY(midi, clef, staffBottom, HALF_LINE_SPACE)

      ctx.save()
      ctx.beginPath()
      ctx.arc(hitLineX, y, 5, 0, Math.PI * 2)
      ctx.fillStyle = '#00ffff'
      ctx.shadowBlur = 16
      ctx.shadowColor = '#00ffff'
      ctx.fill()
      ctx.restore()
    }

    // Waiting indicator
    if (isWaiting) {
      ctx.save()
      ctx.fillStyle = 'rgba(255, 136, 68, 0.85)'
      ctx.font = '13px Inter, system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText('Waiting...', hitLineX, 20)
      ctx.restore()
    }

    animRef.current = requestAnimationFrame(draw)
  }, [])

  useEffect(() => {
    animRef.current = requestAnimationFrame(draw)
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current)
    }
  }, [draw])

  return (
    <canvas
      ref={canvasRef}
      className="w-full flex-1"
      style={{ imageRendering: 'auto' }}
    />
  )
}
