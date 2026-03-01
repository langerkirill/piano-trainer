import { useGameStore } from '../store/gameStore'

export function MidiStatus() {
  const connected = useGameStore((s) => s.midiConnected)
  const deviceName = useGameStore((s) => s.midiDeviceName)

  return (
    <div className="flex items-center gap-2 px-3 py-1.5 glass-card">
      <div
        className={`w-2.5 h-2.5 rounded-full ${
          connected
            ? 'bg-accent-emerald shadow-[0_0_8px_rgba(0,255,136,0.6)]'
            : 'bg-red-500 shadow-[0_0_8px_rgba(255,68,68,0.6)]'
        }`}
      />
      <span className="text-sm text-white/70">
        {connected ? deviceName ?? 'MIDI Connected' : 'No MIDI Device'}
      </span>
    </div>
  )
}
