import { actionErrorMessage } from './realtime'
import { useState } from 'react'
import { useSessionStore } from '../store/session.store'
import { useUiStore } from '../store/ui.store'
import { MY_COLOR } from '../data/menu.data'
import { hubIncrementCartItem } from './hub'
import { sig } from './sig'
import type { Dish, ModifierGroup } from '../types'

// Notas para la cocina ocultas por ahora; cambiar a true para volver a mostrarlas.
export const SHOW_KITCHEN_NOTES = false

export function useDishForm(dish: Dish | undefined, onDone: () => void) {
  const myName = useSessionStore((s) => s.myName)
  const tableId = useSessionStore((s) => s.tableId) || '12'
  const showToast = useUiStore((s) => s.showToast)
  const initRadios: Record<string, number> = {}
  dish?.mods?.filter((m) => m.type === 'radio' && m.required).forEach((m) => { initRadios[m.id] = 0 })

  const [radios, setRadios] = useState<Record<string, number>>(initRadios)
  const [checks, setChecks] = useState<Record<string, Set<number>>>({})
  const [removed, setRemoved] = useState<string[]>([])
  const [notes, setNotes] = useState('')
  const [qty, setQty] = useState(1)

  const toggleCheck = (gid: string, i: number) => {
    setChecks((prev) => {
      const cur = new Set(prev[gid] ?? [])
      cur.has(i) ? cur.delete(i) : cur.add(i)
      return { ...prev, [gid]: cur }
    })
  }
  const toggleRemove = (name: string) =>
    setRemoved((prev) => prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name])

  const mods = dish?.mods ?? []
  const missing = mods.some((m) => m.type === 'radio' && m.required && radios[m.id] === undefined)

  let unitPrice = dish?.price ?? 0
  ;mods.forEach((m: ModifierGroup) => {
    if (m.type === 'radio' && radios[m.id] !== undefined) unitPrice += m.options[radios[m.id]].price
    if (m.type === 'check') (checks[m.id] ?? new Set()).forEach((i) => { unitPrice += m.options[i].price })
  })
  const total = unitPrice * qty

  const buildSummary = () => {
    const parts: string[] = []
    ;mods.forEach((m: ModifierGroup) => {
      if (m.type === 'radio' && radios[m.id] !== undefined) {
        const o = m.options[radios[m.id]]
        if (!['Individual', 'Normal', 'Natural'].includes(o.label) || o.price > 0) parts.push(o.label)
      }
      if (m.type === 'check') (checks[m.id] ?? new Set()).forEach((i) => parts.push('+ ' + m.options[i].label))
    })
    return parts
  }

  const selectedModifierIds = () => {
    const ids: string[] = []
    ;mods.forEach((m: ModifierGroup) => {
      if (m.type === 'radio' && radios[m.id] !== undefined) {
        const id = m.options[radios[m.id]]?.id
        if (id) ids.push(id)
      }
      if (m.type === 'check') (checks[m.id] ?? new Set()).forEach((i) => {
        const id = m.options[i]?.id
        if (id) ids.push(id)
      })
    })
    return ids
  }

  async function submit() {
    if (!dish) return
    const payload = {
      dishId: dish.id, name: dish.name, tone: dish.tone,
      qty, unitPrice, lineTotal: total,
      options: buildSummary(),
      removals: removed,
      notes: notes.trim(),
      who: myName, whoColor: MY_COLOR, isMe: true,
      modifierIds: selectedModifierIds(),
    }
    const key = sig(payload)
    try {
      await hubIncrementCartItem(tableId, { ...payload, key }, payload.qty)
      showToast(`${dish.name} agregado`)
      onDone()
    } catch (err) {
      console.warn('[Mesa] acción falló —', err)
      showToast(actionErrorMessage(err, 'No se pudo guardar el platillo. Revisa tu conexión.'))
    }
  }

  return { radios, setRadios, checks, removed, notes, setNotes, qty, setQty, missing, unitPrice, total, toggleCheck, toggleRemove, submit }
}
