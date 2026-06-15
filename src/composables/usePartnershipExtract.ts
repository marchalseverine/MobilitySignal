import { ref } from 'vue'
import type { Signal } from '../data/signals'
import type { Partnership } from '../data/partnerships'
import { extractPartnership as apiExtract, importPartnerships } from '../services/partnershipService'

export type ExtractState = 'idle' | 'extracting' | 'review' | 'saving' | 'success' | 'error'

const state = ref<ExtractState>('idle')
const pending = ref<Partial<Partnership> | null>(null)
const errorMsg = ref<string | null>(null)
const countdown = ref(15)
const sourceArticle = ref<Pick<Signal, 'title' | 'url'> | null>(null)
export const partnershipSavedCount = ref(0) // incremented on each successful save

let countdownTimer: ReturnType<typeof setInterval> | null = null

function clearTimer() {
  if (countdownTimer !== null) {
    clearInterval(countdownTimer)
    countdownTimer = null
  }
}

export function usePartnershipExtract() {
  function reset() {
    clearTimer()
    state.value = 'idle'
    pending.value = null
    errorMsg.value = null
    countdown.value = 15
    sourceArticle.value = null
  }

  function dismiss() {
    clearTimer()
    reset()
  }

  function startCountdown() {
    countdown.value = 15
    clearTimer()
    countdownTimer = setInterval(() => {
      countdown.value--
      if (countdown.value <= 0) {
        clearTimer()
        dismiss()
      }
    }, 1000)
  }

  async function triggerExtract(signal: Signal) {
    if (state.value === 'extracting' || state.value === 'saving') return
    state.value = 'extracting'
    errorMsg.value = null
    sourceArticle.value = { title: signal.title, url: signal.url ?? null }

    try {
      const result = await apiExtract({
        title: signal.title,
        description: signal.summary,
        url: signal.url,
      })
      pending.value = result.partnership
      state.value = 'review'
      startCountdown()
    } catch (err) {
      errorMsg.value = err instanceof Error ? err.message : String(err)
      state.value = 'error'
    }
  }

  async function confirm(edited: Partial<Partnership>) {
    clearTimer()
    state.value = 'saving'
    try {
      await importPartnerships([edited as Partnership], 'merge')
      state.value = 'success'
      partnershipSavedCount.value++
      setTimeout(reset, 2000)
    } catch (err) {
      errorMsg.value = err instanceof Error ? err.message : String(err)
      state.value = 'error'
    }
  }

  return {
    state,
    pending,
    errorMsg,
    countdown,
    sourceArticle,
    triggerExtract,
    confirm,
    dismiss,
  }
}
