import { ref } from 'vue'

export type ToastKind = 'success' | 'error'

export function useToast(defaultDuration = 2600) {
  const toast = ref<{ kind: ToastKind; message: string } | null>(null)
  let timer: ReturnType<typeof setTimeout> | null = null

  function show(kind: ToastKind, message: string, ms = defaultDuration) {
    toast.value = { kind, message }
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
      toast.value = null
      timer = null
    }, ms)
  }

  function clear() {
    if (timer) clearTimeout(timer)
    toast.value = null
    timer = null
  }

  return { toast, show, clear }
}
