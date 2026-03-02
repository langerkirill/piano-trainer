import {
  getLedgerLines,
  shouldStemUp,
  needsAccidental,
  getKeySigPositions,
  type Clef,
  type NoteDuration,
} from './staffNotation'

export const LINE_SPACE = 14
export const HALF_LINE_SPACE = LINE_SPACE / 2
export const NOTEHEAD_RX = 6
export const NOTEHEAD_RY = 4.5
export const STEM_LENGTH = 30
export const CLEF_AREA_WIDTH = 45

export function drawStaffLines(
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

export function drawClef(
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

export function drawKeySig(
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

export function drawNotehead(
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

export function drawStem(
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

export function drawFlags(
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

export function drawLedgerLines(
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

export function drawAccidental(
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

export function drawFullNote(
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
