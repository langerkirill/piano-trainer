import type { HitGrade, HitStats, Rank } from '../types'

const HIT_WINDOW_PERFECT = 0.05
const HIT_WINDOW_GREAT = 0.1
const HIT_WINDOW_GOOD = 0.2

const POINTS_PERFECT = 100
const POINTS_GREAT = 75
const POINTS_GOOD = 50

export function checkHit(noteTime: number, inputTime: number): HitGrade {
  const diff = Math.abs(noteTime - inputTime)

  if (diff <= HIT_WINDOW_PERFECT) return 'perfect'
  if (diff <= HIT_WINDOW_GREAT) return 'great'
  if (diff <= HIT_WINDOW_GOOD) return 'good'
  return 'miss'
}

export function isWithinHitWindow(noteTime: number, currentTime: number): boolean {
  return Math.abs(noteTime - currentTime) <= HIT_WINDOW_GOOD
}

export function hasNotePassed(noteTime: number, currentTime: number): boolean {
  return currentTime - noteTime > HIT_WINDOW_GOOD
}

export function getComboMultiplier(combo: number): number {
  if (combo >= 50) return 8
  if (combo >= 25) return 4
  if (combo >= 10) return 2
  return 1
}

export function getHitPoints(grade: HitGrade, combo: number): number {
  const multiplier = getComboMultiplier(combo)

  switch (grade) {
    case 'perfect': return POINTS_PERFECT * multiplier
    case 'great': return POINTS_GREAT * multiplier
    case 'good': return POINTS_GOOD * multiplier
    case 'miss': return 0
  }
}

export function calculateAccuracy(stats: HitStats): number {
  const total = stats.perfect + stats.great + stats.good + stats.miss
  if (total === 0) return 0

  const hits = stats.perfect + stats.great + stats.good
  return (hits / total) * 100
}

export function calculateRank(stats: HitStats): Rank {
  const total = stats.perfect + stats.great + stats.good + stats.miss
  if (total === 0) return 'F'

  const accuracy = calculateAccuracy(stats)
  const perfectRatio = stats.perfect / total

  if (accuracy >= 95 && perfectRatio >= 0.8) return 'S'
  if (accuracy >= 90) return 'A'
  if (accuracy >= 80) return 'B'
  if (accuracy >= 70) return 'C'
  if (accuracy >= 60) return 'D'
  return 'F'
}

export function getRankColor(rank: Rank): string {
  switch (rank) {
    case 'S': return '#ffd700'
    case 'A': return '#00ff88'
    case 'B': return '#4488ff'
    case 'C': return '#ffcc44'
    case 'D': return '#ff8844'
    case 'F': return '#ff4444'
  }
}

export function getGradeColor(grade: HitGrade): string {
  switch (grade) {
    case 'perfect': return '#ffd700'
    case 'great': return '#00ff88'
    case 'good': return '#4488ff'
    case 'miss': return '#ff4444'
  }
}
