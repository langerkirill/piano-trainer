import { SplendidGrandPiano } from 'smplr'

const SAMPLES_BASE_URL = '/samples/piano'

export class AudioEngine {
  private ctx: AudioContext | null = null
  private piano: SplendidGrandPiano | null = null
  private volume = 100

  private ensurePiano(): void {
    if (this.piano) return

    this.ctx = new AudioContext()
    this.piano = new SplendidGrandPiano(this.ctx, {
      baseUrl: SAMPLES_BASE_URL,
      volume: this.volume,
    })
  }

  noteOn(midi: number, velocity: number = 80): void {
    this.ensurePiano()
    if (!this.piano) return

    if (this.ctx?.state === 'suspended') {
      this.ctx.resume()
    }

    this.piano.stop(midi)
    this.piano.start({ note: midi, velocity, stopId: midi })
  }

  noteOff(midi: number): void {
    if (!this.piano) return
    this.piano.stop(midi)
  }

  stopAll(): void {
    if (!this.piano) return
    this.piano.stop()
  }

  setVolume(volume: number): void {
    const clamped = Math.max(0, Math.min(1, volume))
    this.volume = Math.round(clamped * 127)
    if (this.piano) {
      this.piano.output.setVolume(this.volume)
    }
  }

  resume(): void {
    if (this.ctx?.state === 'suspended') {
      this.ctx.resume()
    }
  }
}

export const audioEngine = new AudioEngine()
