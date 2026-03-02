import { useRef, useEffect, useCallback } from 'react'
import { useGameStore } from '../store/gameStore'
import type { NoteState } from '../types'
import {
  getStaffY,
  getNoteDuration,
  selectClef,
  selectClefForHand,
  getKeyName,
  type Clef,
} from '../engine/staffNotation'
import {
  HALF_LINE_SPACE,
  CLEF_AREA_WIDTH,
  drawStaffLines,
  drawClef,
  drawKeySig,
  drawFullNote,
} from '../engine/staffRenderer'

const HIT_LINE_X_RATIO = 0.15
const PIXELS_PER_SECOND = 200
const STAFF_TOP_MARGIN = 50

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
  beatsPerBar: number,
  pps: number
) {
  const beatInterval = 60 / bpm
  const firstBeat = Math.floor(gameTime / beatInterval) * beatInterval

  ctx.save()
  for (let beat = firstBeat; beat < gameTime + 10; beat += beatInterval) {
    const x = hitLineX + (beat - gameTime) * pps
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

    const { songData, gameTime, noteStates, isWaiting, activeKeys, selectedSong, handSelection, speed } =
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
    const pps = PIXELS_PER_SECOND * speed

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
    drawBeatLines(ctx, bpm, gameTime, hitLineX, width, height, timeSig.numerator, pps)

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
    const noteCullLeft = timeSigX + HALF_LINE_SPACE * 3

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

    // --- Draw accompaniment notes (dimmer) ---
    if (songData.accompaniment.length > 0) {
      for (const note of songData.accompaniment) {
        const x = hitLineX + (note.time - gameTime) * pps
        if (x < noteCullLeft || x > width + 50) continue

        const clef: Clef = selectClefForHand(note.midi, handSelection, 'accompaniment')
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

    // --- Draw melody notes ---
    for (const note of songData.melody) {
      const x = hitLineX + (note.time - gameTime) * pps
      if (x < noteCullLeft || x > width + 50) continue

      const state: NoteState = noteStates.get(note.id) ?? 'pending'
      const clef: Clef = selectClefForHand(note.midi, handSelection, 'melody')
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
