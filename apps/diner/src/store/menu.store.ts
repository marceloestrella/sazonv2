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
  fetch: () => Promise<void>
}

export const useMenuStore = create<MenuState>((set) => ({
  dishes: [],
  categories: [],
  featured: [],
  popularDrinks: [],
  status: 'idle',
  error: null,
  fetch: async () => {
    set({ status: 'loading', error: null })
    const data = await fetchMenu()
    set({ dishes: data.dishes, categories: data.categories, featured: data.featured, popularDrinks: data.popularDrinks, status: 'idle' })
  },
}))
