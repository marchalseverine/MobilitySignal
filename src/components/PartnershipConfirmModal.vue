<script setup lang="ts">
import { reactive, watch } from 'vue'
import type { Partnership, PartnershipType, PartnershipRegion, PartnershipStatus } from '../data/partnerships'
import { usePartnershipExtract } from '../composables/usePartnershipExtract'

const TYPES: PartnershipType[] = ['Voice AI', 'AI Platform', 'ADAS', 'AI Chip', 'GenAI', 'Autonomous', 'AI Manufacturing']
const REGIONS: PartnershipRegion[] = ['Europe', 'North America', 'Asia', 'Global', 'China', 'China / Europe', 'China / Global']
const STATUSES: PartnershipStatus[] = ['Active', 'Pilot', 'Watch', 'Announced', 'Expanded']

const { state, pending, errorMsg, countdown, sourceArticle, confirm, dismiss } = usePartnershipExtract()

const form = reactive<Partial<Partnership>>({})

watch(
  pending,
  (p) => {
    if (!p) return
    Object.assign(form, {
      oem: p.oem ?? '',
      techPartner: p.techPartner ?? '',
      type: p.type ?? 'GenAI',
      region: p.region ?? 'Global',
      year: p.year ?? new Date().getFullYear(),
      status: p.status ?? 'Active',
      description: p.description ?? '',
      signal: p.signal ?? '',
      source: p.source ?? '',
    })
  },
  { immediate: true },
)

function onConfirm() {
  confirm({ ...form })
}
</script>

<template>
  <Transition name="pce-modal">
    <div
      v-if="state !== 'idle'"
      class="pce-bg"
      @click.self="dismiss"
    >
      <!-- Extracting spinner -->
      <div v-if="state === 'extracting'" class="pce-modal pce-loading">
        <div class="pce-spinner" />
        <p class="pce-loading-text">Analyzing article…</p>
      </div>

      <!-- Review form -->
      <div v-else-if="state === 'review' || state === 'saving'" class="pce-modal">
        <header class="pce-header">
          <span class="pce-title">+ New partnership detected</span>
          <span class="pce-countdown">{{ countdown }}s</span>
        </header>

        <div class="pce-source" v-if="sourceArticle?.title">
          <span class="pce-source-label">From:</span>
          <span class="pce-source-text">{{ sourceArticle.title }}</span>
        </div>

        <div class="pce-fields">
          <div class="pce-row">
            <label class="pce-label">OEM</label>
            <input v-model="form.oem" class="pce-input" placeholder="e.g. Volkswagen" />
          </div>
          <div class="pce-row">
            <label class="pce-label">Tech Partner</label>
            <input v-model="form.techPartner" class="pce-input" placeholder="e.g. OpenAI" />
          </div>
          <div class="pce-row pce-row-half">
            <div class="pce-col">
              <label class="pce-label">Type</label>
              <select v-model="form.type" class="pce-select">
                <option v-for="t in TYPES" :key="t" :value="t">{{ t }}</option>
              </select>
            </div>
            <div class="pce-col">
              <label class="pce-label">Status</label>
              <select v-model="form.status" class="pce-select">
                <option v-for="s in STATUSES" :key="s" :value="s">{{ s }}</option>
              </select>
            </div>
          </div>
          <div class="pce-row pce-row-half">
            <div class="pce-col">
              <label class="pce-label">Region</label>
              <select v-model="form.region" class="pce-select">
                <option v-for="r in REGIONS" :key="r" :value="r">{{ r }}</option>
              </select>
            </div>
            <div class="pce-col">
              <label class="pce-label">Year</label>
              <input v-model.number="form.year" type="number" class="pce-input" min="2020" max="2030" />
            </div>
          </div>
          <div class="pce-row">
            <label class="pce-label">Description</label>
            <textarea v-model="form.description" class="pce-textarea" rows="2" />
          </div>
          <div class="pce-row">
            <label class="pce-label">Mobility Signal Intelligence</label>
            <textarea v-model="form.signal" class="pce-textarea" rows="2" />
          </div>
        </div>

        <footer class="pce-footer">
          <button type="button" class="pce-btn pce-btn-dismiss" :disabled="state === 'saving'" @click="dismiss">
            Dismiss
          </button>
          <button type="button" class="pce-btn pce-btn-confirm" :disabled="state === 'saving'" @click="onConfirm">
            <span v-if="state === 'saving'">Saving…</span>
            <span v-else>✓ Add to Tracker</span>
          </button>
        </footer>
      </div>

      <!-- Success -->
      <div v-else-if="state === 'success'" class="pce-modal pce-success">
        <span class="pce-success-icon">✓</span>
        <p class="pce-success-text">Added to Partnership Tracker</p>
      </div>

      <!-- Error -->
      <div v-else-if="state === 'error'" class="pce-modal pce-error-modal">
        <p class="pce-error-text">{{ errorMsg ?? 'Extraction failed' }}</p>
        <button type="button" class="pce-btn pce-btn-dismiss" @click="dismiss">Close</button>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.pce-bg {
  position: fixed;
  inset: 0;
  z-index: 200;
  background: rgba(2, 11, 24, 0.65);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
}

.pce-modal {
  width: min(520px, 92vw);
  background: var(--surface);
  border: 1px solid var(--border-hi);
  border-radius: 8px;
  padding: 20px 22px 18px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.7);
}

/* Header */
.pce-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--border);
  padding-bottom: 10px;
}

.pce-title {
  font-family: var(--font-m);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 1.5px;
  text-transform: uppercase;
  color: var(--cyan2, #0ac);
}

.pce-countdown {
  font-family: var(--font-m);
  font-size: 11px;
  color: var(--text2);
  letter-spacing: 1px;
}

/* Source line */
.pce-source {
  display: flex;
  gap: 6px;
  font-size: 11px;
}

.pce-source-label {
  font-family: var(--font-m);
  color: var(--text2);
  flex-shrink: 0;
}

.pce-source-text {
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Fields */
.pce-fields {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.pce-row {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.pce-row-half {
  flex-direction: row;
  gap: 10px;
}

.pce-col {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.pce-label {
  font-family: var(--font-m);
  font-size: 9px;
  letter-spacing: 1.5px;
  text-transform: uppercase;
  color: var(--text2);
}

.pce-input,
.pce-select,
.pce-textarea {
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid var(--border);
  border-radius: 4px;
  color: var(--text);
  font-size: 12px;
  font-family: var(--font-m);
  padding: 6px 8px;
  transition: border-color 0.15s;
  width: 100%;
  box-sizing: border-box;
}

.pce-input:focus,
.pce-select:focus,
.pce-textarea:focus {
  outline: none;
  border-color: var(--cyan2, #0ac);
}

.pce-textarea {
  resize: vertical;
  min-height: 48px;
}

.pce-select option {
  background: var(--bg, #05050c);
}

/* Footer */
.pce-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 4px;
  border-top: 1px solid var(--border);
}

.pce-btn {
  font-family: var(--font-m);
  font-size: 10px;
  letter-spacing: 1.2px;
  text-transform: uppercase;
  padding: 7px 14px;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.15s;
}

.pce-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.pce-btn-dismiss {
  background: transparent;
  border: 1px solid var(--border);
  color: var(--text2);
}

.pce-btn-dismiss:hover:not(:disabled) {
  border-color: var(--border-hi);
  color: var(--text);
}

.pce-btn-confirm {
  background: rgba(0, 200, 255, 0.12);
  border: 1px solid var(--cyan2, #0ac);
  color: var(--cyan2, #0ac);
}

.pce-btn-confirm:hover:not(:disabled) {
  background: rgba(0, 200, 255, 0.22);
}

/* Loading state */
.pce-loading {
  align-items: center;
  padding: 40px;
  gap: 16px;
}

.pce-spinner {
  width: 28px;
  height: 28px;
  border: 2px solid var(--border);
  border-top-color: var(--cyan2, #0ac);
  border-radius: 50%;
  animation: pce-spin 0.7s linear infinite;
}

@keyframes pce-spin {
  to { transform: rotate(360deg); }
}

.pce-loading-text {
  font-family: var(--font-m);
  font-size: 11px;
  letter-spacing: 1.2px;
  color: var(--text2);
}

/* Success state */
.pce-success {
  align-items: center;
  padding: 40px;
  gap: 12px;
}

.pce-success-icon {
  font-size: 28px;
  color: var(--green2, #0f6);
}

.pce-success-text {
  font-family: var(--font-m);
  font-size: 11px;
  letter-spacing: 1.2px;
  color: var(--text2);
}

/* Error state */
.pce-error-modal {
  align-items: center;
  gap: 16px;
  padding: 32px;
}

.pce-error-text {
  font-size: 12px;
  color: var(--red2, #f55);
  text-align: center;
}

/* Transition */
.pce-modal-enter-active,
.pce-modal-leave-active {
  transition: opacity 0.2s ease;
}

.pce-modal-enter-active .pce-modal,
.pce-modal-leave-active .pce-modal {
  transition: transform 0.2s cubic-bezier(0.32, 0.72, 0, 1);
}

.pce-modal-enter-from,
.pce-modal-leave-to {
  opacity: 0;
}

.pce-modal-enter-from .pce-modal,
.pce-modal-leave-to .pce-modal {
  transform: translateY(10px);
}

/* Mobile: bottom sheet */
@media (max-width: 767px) {
  .pce-bg {
    align-items: flex-end;
  }

  .pce-modal {
    width: 100%;
    border-radius: 12px 12px 0 0;
    padding: 20px 16px 32px;
  }

  .pce-modal-enter-from .pce-modal,
  .pce-modal-leave-to .pce-modal {
    transform: translateY(100%);
  }
}
</style>
