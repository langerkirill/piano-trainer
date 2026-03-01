function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12)
}

const HARMONIC_AMPLITUDES = [1.0, 0.6, 0.25, 0.15, 0.08, 0.04, 0.02] as const
const HARMONIC_DETUNE = [0, 0.5, -0.3, 0.7, -0.5, 0.4, -0.6] as const

interface ActiveNote {
  readonly harmonics: readonly OscillatorNode[]
  readonly harmonicGains: readonly GainNode[]
  readonly noiseSource: AudioBufferSourceNode
  readonly noiseGain: GainNode
  readonly noteFilter: BiquadFilterNode
  readonly noteGain: GainNode
}

function clampFreq(freq: number): number {
  return Math.min(freq, 20000)
}

export class AudioEngine {
  private ctx: AudioContext | null = null
  private activeNotes: Map<number, ActiveNote> = new Map()
  private masterGain: GainNode | null = null
  private compressor: DynamicsCompressorNode | null = null
  private noiseBuffer: AudioBuffer | null = null

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext()

      this.compressor = this.ctx.createDynamicsCompressor()
      this.compressor.threshold.value = -18
      this.compressor.knee.value = 12
      this.compressor.ratio.value = 4
      this.compressor.attack.value = 0.003
      this.compressor.release.value = 0.15
      this.compressor.connect(this.ctx.destination)

      this.masterGain = this.ctx.createGain()
      this.masterGain.gain.value = 0.3
      this.masterGain.connect(this.compressor)
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume()
    }
    return this.ctx
  }

  private createNoiseBuffer(ctx: AudioContext, duration: number): AudioBuffer {
    const sampleRate = ctx.sampleRate
    const length = Math.floor(sampleRate * duration)
    const buffer = ctx.createBuffer(1, length, sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1
    }
    return buffer
  }

  private getHarmonicCount(midi: number): number {
    if (midi >= 84) return 3
    if (midi >= 72) return 4
    if (midi >= 60) return 5
    if (midi >= 48) return 6
    return 7
  }

  noteOn(midi: number, velocity: number = 80): void {
    const ctx = this.ensureContext()
    if (!this.masterGain) return

    this.noteOff(midi)

    const freq = midiToFreq(midi)
    const vel = velocity / 127
    const vol = vel * 0.35
    const now = ctx.currentTime

    const harmonicCount = this.getHarmonicCount(midi)

    const noteGain = ctx.createGain()
    noteGain.gain.setValueAtTime(0, now)
    noteGain.gain.linearRampToValueAtTime(vol, now + 0.008)
    noteGain.gain.exponentialRampToValueAtTime(
      Math.max(vol * 0.5, 0.001),
      now + 0.1
    )
    noteGain.gain.exponentialRampToValueAtTime(
      Math.max(vol * 0.01, 0.0001),
      now + 5
    )

    const filterCutoff = 800 + vel * 7200
    const noteFilter = ctx.createBiquadFilter()
    noteFilter.type = 'lowpass'
    noteFilter.frequency.setValueAtTime(clampFreq(filterCutoff), now)
    noteFilter.frequency.exponentialRampToValueAtTime(
      clampFreq(Math.max(filterCutoff * 0.3, 200)),
      now + 2
    )
    noteFilter.Q.value = 0.7

    noteFilter.connect(noteGain)
    noteGain.connect(this.masterGain)

    const harmonics: OscillatorNode[] = []
    const harmonicGains: GainNode[] = []

    for (let i = 0; i < harmonicCount; i++) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()

      osc.type = 'sine'
      const harmonicFreq = freq * (i + 1) + HARMONIC_DETUNE[i]
      osc.frequency.value = clampFreq(harmonicFreq)

      const amp = HARMONIC_AMPLITUDES[i] * vol
      gain.gain.setValueAtTime(amp, now)
      gain.gain.exponentialRampToValueAtTime(
        Math.max(amp * 0.4, 0.0001),
        now + 0.15
      )
      gain.gain.exponentialRampToValueAtTime(
        Math.max(amp * 0.005, 0.00001),
        now + 4
      )

      osc.connect(gain)
      gain.connect(noteFilter)
      osc.start(now)

      harmonics.push(osc)
      harmonicGains.push(gain)
    }

    if (!this.noiseBuffer) {
      this.noiseBuffer = this.createNoiseBuffer(ctx, 0.05)
    }
    const noiseSource = ctx.createBufferSource()
    noiseSource.buffer = this.noiseBuffer

    const noiseBandpass = ctx.createBiquadFilter()
    noiseBandpass.type = 'bandpass'
    noiseBandpass.frequency.value = clampFreq(Math.min(freq * 3, 8000))
    noiseBandpass.Q.value = 1.5

    const noiseGain = ctx.createGain()
    const noiseVol = vel * 0.12
    noiseGain.gain.setValueAtTime(noiseVol, now)
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.03)

    noiseSource.connect(noiseBandpass)
    noiseBandpass.connect(noiseGain)
    noiseGain.connect(noteFilter)
    noiseSource.start(now)
    noiseSource.stop(now + 0.05)

    this.activeNotes.set(midi, {
      harmonics,
      harmonicGains,
      noiseSource,
      noiseGain,
      noteFilter,
      noteGain,
    })
  }

  noteOff(midi: number): void {
    const note = this.activeNotes.get(midi)
    if (!note || !this.ctx) return

    const now = this.ctx.currentTime
    const releaseTime = 0.4

    note.noteGain.gain.cancelScheduledValues(now)
    note.noteGain.gain.setValueAtTime(note.noteGain.gain.value, now)
    note.noteGain.gain.linearRampToValueAtTime(0, now + releaseTime)

    for (let i = 0; i < note.harmonics.length; i++) {
      note.harmonicGains[i].gain.cancelScheduledValues(now)
      note.harmonicGains[i].gain.setValueAtTime(
        note.harmonicGains[i].gain.value,
        now
      )
      note.harmonicGains[i].gain.linearRampToValueAtTime(
        0,
        now + releaseTime
      )
      note.harmonics[i].stop(now + releaseTime + 0.01)
    }

    this.activeNotes.delete(midi)
  }

  stopAll(): void {
    const keys = [...this.activeNotes.keys()]
    for (const midi of keys) {
      this.noteOff(midi)
    }
  }

  setVolume(volume: number): void {
    if (this.masterGain) {
      this.masterGain.gain.value = Math.max(0, Math.min(1, volume))
    }
  }

  resume(): void {
    if (this.ctx?.state === 'suspended') {
      this.ctx.resume()
    }
  }
}

export const audioEngine = new AudioEngine()
