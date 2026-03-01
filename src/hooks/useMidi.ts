import { useEffect, useCallback, useRef } from 'react'
import { useGameStore } from '../store/gameStore'
import { audioEngine } from '../engine/audioEngine'

export function useMidi() {
  const midiAccessRef = useRef<MIDIAccess | null>(null)
  const { addActiveKey, removeActiveKey, setMidiConnected } = useGameStore()

  const handleMidiMessage = useCallback(
    (event: MIDIMessageEvent) => {
      const [status, note, velocity] = event.data ?? []
      if (status === undefined || note === undefined) return

      const command = status & 0xf0

      if (command === 0x90 && velocity && velocity > 0) {
        addActiveKey(note)
        audioEngine.noteOn(note, velocity)
      } else if (command === 0x80 || (command === 0x90 && velocity === 0)) {
        removeActiveKey(note)
        audioEngine.noteOff(note)
      }
    },
    [addActiveKey, removeActiveKey]
  )

  const connectToDevice = useCallback(
    (input: MIDIInput) => {
      input.onmidimessage = handleMidiMessage
      setMidiConnected(true, input.name ?? 'MIDI Device')
    },
    [handleMidiMessage, setMidiConnected]
  )

  const requestMidiAccess = useCallback(async () => {
    if (!navigator.requestMIDIAccess) {
      return
    }

    try {
      const access = await navigator.requestMIDIAccess()
      midiAccessRef.current = access

      const inputs = Array.from(access.inputs.values())
      if (inputs.length > 0) {
        connectToDevice(inputs[0])
      }

      access.onstatechange = () => {
        const currentInputs = Array.from(access.inputs.values())
        const connected = currentInputs.find(
          (i) => i.state === 'connected'
        )

        if (connected) {
          connectToDevice(connected)
        } else {
          setMidiConnected(false)
        }
      }
    } catch {
      setMidiConnected(false)
    }
  }, [connectToDevice, setMidiConnected])

  useEffect(() => {
    requestMidiAccess()

    return () => {
      if (midiAccessRef.current) {
        for (const input of midiAccessRef.current.inputs.values()) {
          input.onmidimessage = null
        }
      }
    }
  }, [requestMidiAccess])

  return { requestMidiAccess }
}
