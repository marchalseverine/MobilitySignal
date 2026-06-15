<script setup lang="ts">
defineProps<{ title: string }>()
const emit = defineEmits<{ close: [] }>()
</script>

<template>
  <div class="modal-bg" @click.self="emit('close')">
    <div class="modal-panel">
      <header class="modal-header">
        <h2 class="modal-title">{{ title }}</h2>
        <button
          type="button"
          class="modal-close"
          aria-label="Close"
          @click="emit('close')"
        >
          ×
        </button>
      </header>
      <div class="modal-body">
        <slot />
      </div>
    </div>
  </div>
</template>

<style scoped>
.modal-bg {
  position: fixed;
  inset: 0;
  z-index: 150;
  background: rgba(2, 11, 24, 0.85);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
}

.modal-panel {
  width: min(560px, 90vw);
  max-height: 80vh;
  background: var(--surface);
  border-radius: 6px;
  border: 1px solid var(--border-hi);
  padding: 20px 22px 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.6);
}

.modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  border-bottom: 1px solid var(--border);
  padding-bottom: 8px;
}

.modal-title {
  font-family: var(--font-d);
  font-size: 18px;
  font-weight: 600;
  letter-spacing: 1px;
  color: var(--text);
}

.modal-close {
  width: 26px;
  height: 26px;
  border-radius: 3px;
  border: 1px solid var(--border);
  background: transparent;
  color: var(--text2);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  transition: all 0.15s;
}

.modal-close:hover {
  border-color: var(--border-hi);
  color: var(--text);
}

.modal-body {
  padding-top: 8px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  overflow-y: auto;
}

/* PRD Tab 4: bottom sheet sur mobile + tablette */
@media (max-width: 1023px) {
  .modal-bg {
    align-items: flex-end;
  }

  .modal-panel {
    width: 100%;
    max-width: 100%;
    max-height: 90vh;
    border-radius: 16px 16px 0 0;
    margin: 0;
    padding: 20px 16px 40px;
  }

  .modal-panel::before {
    content: '';
    display: block;
    width: 36px;
    height: 4px;
    background: var(--border-hi);
    border-radius: 2px;
    margin: 0 auto 16px;
  }
}
</style>
