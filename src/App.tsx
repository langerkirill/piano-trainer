import { useGameStore } from './store/gameStore'
import { useMidi } from './hooks/useMidi'
import { SongSelect } from './components/SongSelect'
import { GameScreen } from './components/GameScreen'
import { ResultsScreen } from './components/ResultsScreen'

export function App() {
  useMidi()

  const phase = useGameStore((s) => s.phase)

  switch (phase) {
    case 'menu':
      return <SongSelect />
    case 'loading':
    case 'countdown':
    case 'playing':
    case 'paused':
      return <GameScreen />
    case 'results':
      return <ResultsScreen />
    default:
      return <SongSelect />
  }
}
