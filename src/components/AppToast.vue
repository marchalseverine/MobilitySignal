<script setup lang="ts">
import type { ToastKind } from '../composables/useToast'

defineProps<{
  toast: { kind: ToastKind; message: string } | null
}>()
</script>

<template>
  <Transition name="toast-fade">
    <div
      v-if="toast"
      class="app-toast"
      :class="toast.kind"
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      <span class="app-toast-dot" aria-hidden="true" />
      <span class="app-toast-msg">{{ toast.message }}</span>
    </div>
  </Transition>
</template>

<style scoped>
.app-toast {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 9999;
  display: inline-flex;
  align-items: center;
  gap: 14px;
  padding: 16px 20px;
  border-radius: 10px;
  border: 1px solid var(--border-hi);
  background: rgba(7, 21, 37, 0.95);
  backdrop-filter: blur(12px);
  color: var(--text2);
  box-shadow: 0 20px 56px rgba(0, 0, 0, 0.5);
  max-width: min(480px, calc(100vw - 48px));
  pointer-events: none;
}
.app-toast-dot {
  width: 12px;
  height: 12px;
  border-radius: 999px;
  background: var(--cyan);
  box-shadow: 0 0 0 4px rgba(0, 200, 255, 0.14);
  flex-shrink: 0;
}
.app-toast-msg {
  font-family: var(--font-b);
  font-size: 14px;
  line-height: 1.4;
}
.app-toast.success .app-toast-dot {
  background: var(--opp);
  box-shadow: 0 0 0 4px rgba(0, 229, 160, 0.14);
}
.app-toast.error .app-toast-dot {
  background: var(--threat);
  box-shadow: 0 0 0 4px rgba(255, 77, 106, 0.14);
}

.toast-fade-enter-active,
.toast-fade-leave-active {
  transition: opacity 160ms ease, transform 160ms ease;
}
.toast-fade-enter-from,
.toast-fade-leave-to {
  opacity: 0;
  transform: translateX(12px);
}
</style>
