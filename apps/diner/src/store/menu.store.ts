import { create } from 'zustand'
import type { Dish } from '../types'
import { fetchMenu, type Category } from '../lib/api'

interface MenuState {
  dishes: Dish[]
  categories: Category[]
  featured: string[]
  popularDrinks: string[]
  status: 'idle' | 'loading' | 'error'
  error: string | null
  loadedFor: string | null
  fetch: (qrToken: string) => Promise<void>
}

export const useMenuStore = create<MenuState>((set) => ({
  dishes: [],
  categories: [],
  featured: [],
  popularDrinks: [],
  status: 'idle',
  error: null,
  loadedFor: null,
  // The menu belongs to the table's branch, so it is loaded per QR token.
  fetch: async (qrToken) => {
    set({ status: 'loading', error: null })
    const data = await fetchMenu(qrToken)
    set({ dishes: data.dishes, categories: data.categories, featured: data.featured, popularDrinks: data.popularDrinks, status: 'idle', loadedFor: qrToken })
  },
}))
