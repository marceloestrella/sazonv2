import { create } from 'zustand'
import type { Round } from '../types'

interface RoundsState {
  rounds: Round[]
  addRound: (round: Round) => void
  seedRounds: (rounds: Round[]) => void
  clearRounds: () => void
}

export const useRoundsStore = create<RoundsState>()(
  (set) => ({
      rounds: [],
      addRound: (round) => set((s) => ({ rounds: [...s.rounds, round] })),
      seedRounds: (rounds) => set({ rounds }),
      clearRounds: () => set({ rounds: [] }),
  })
)
