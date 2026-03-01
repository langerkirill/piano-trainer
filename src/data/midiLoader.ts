import { Midi } from '@tonejs/midi'
import type { SongData, SongNote, HandSelection, TimeSig } from '../types'

interface RawNote {
  readonly midi: number
  readonly time: number
  readonly duration: number
}

function mapNotes(notes: readonly RawNote[], startId: number): SongNote[] {
  return notes.map((n, i) => ({
    id: startId + i,
    midi: n.midi,
    time: n.time,
    duration: n.duration,
  }))
}

function extractTimeSig(midi: Midi): TimeSig {
  const ts = midi.header.timeSignatures[0]
  if (ts) {
    return {
      numerator: ts.timeSignature[0],
      denominator: ts.timeSignature[1],
    }
  }
  return { numerator: 4, denominator: 4 }
}

function extractKeySig(midi: Midi): number {
  const ks = midi.header.keySignatures[0]
  if (ks) {
    const keyName = ks.key
    const scale = ks.scale

    const majorMap: Record<string, number> = {
      'C': 0, 'G': 1, 'D': 2, 'A': 3, 'E': 4, 'B': 5, 'F#': 6, 'C#': 7,
      'F': -1, 'Bb': -2, 'Eb': -3, 'Ab': -4, 'Db': -5, 'Gb': -6, 'Cb': -7,
    }
    const minorMap: Record<string, number> = {
      'A': 0, 'E': 1, 'B': 2, 'F#': 3, 'C#': 4,
      'D': -1, 'G': -2, 'C': -3, 'F': -4, 'Bb': -5, 'Eb': -6, 'Ab': -7,
    }

    const map = scale === 'minor' ? minorMap : majorMap
    return map[keyName] ?? 0
  }
  return 0
}

export async function loadSong(filePath: string, hand: HandSelection = 'both'): Promise<SongData> {
  const response = await fetch(filePath)
  if (!response.ok) {
    throw new Error(`Failed to load MIDI file: ${filePath}`)
  }

  const arrayBuffer = await response.arrayBuffer()
  const midi = new Midi(arrayBuffer)

  const timeSig = extractTimeSig(midi)
  const keySig = extractKeySig(midi)

  const track0Notes = midi.tracks[0]?.notes ?? []
  const track1Notes = midi.tracks.length > 1 ? midi.tracks[1].notes : []

  switch (hand) {
    case 'right':
      return {
        melody: mapNotes(track0Notes, 0),
        accompaniment: mapNotes(track1Notes, track0Notes.length),
        timeSig,
        keySig,
      }
    case 'left':
      return {
        melody: mapNotes(track1Notes, 0),
        accompaniment: mapNotes(track0Notes, track1Notes.length),
        timeSig,
        keySig,
      }
    case 'both': {
      const all = [...track0Notes, ...track1Notes].sort((a, b) => a.time - b.time)
      return {
        melody: mapNotes(all, 0),
        accompaniment: [],
        timeSig,
        keySig,
      }
    }
  }
}
