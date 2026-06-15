<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { Signal, SignalClassification } from '../data/signals'
import { fetchSignals, getLastSignalsSource } from '../services/signalService'
import { useCardTilt } from '../composables/useCardTilt'
import BaseModal from './BaseModal.vue'

type ClassificationFilter = 'ALL' | SignalClassification
type TagFilter = 'OEM' | 'GenAI' | 'EV' | 'Dealership'
type FilterValue = ClassificationFilter | TagFilter

const CLASSIFICATION_FILTERS: { value: FilterValue; label: string; class?: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'OPPORTUNITY', label: 'Opportunity', class: 'f-opp' },
  { value: 'THREAT', label: 'Threat', class: 'f-thr' },
  { value: 'WATCH', label: 'Watch', class: 'f-wat' },
]

const TAG_FILTERS: { value: FilterValue; label: string }[] = [
  { value: 'OEM', label: 'OEM' },
  { value: 'GenAI', label: 'GenAI' },
  { value: 'EV', label: 'EV' },
  { value: 'Dealership', label: 'Dealership' },
]

const CARD_CLASS: Record<SignalClassification, string> = {
  OPPORTUNITY: 'opp',
  THREAT: 'threat',
  WATCH: 'watch',
}

const emit = defineEmits<{
  'loaded-count': [number]
  'loaded-signals': [Signal[]]
  'extract-partnership': [Signal]
}>()

const currentFilter = ref<FilterValue>('ALL')
const allSignals = ref<Signal[]>([])
const loading = ref(true)
const isLiveSource = ref(false)
const selectedSignal = ref<Signal | null>(null)
const showInfoModal = ref(false)

const { onMouseMove: onCardMouseMove, onMouseLeave: onCardMouseLeave } = useCardTilt()

const filteredSignals = computed<Signal[]>(() => {
  const filter = currentFilter.value
  const source = allSignals.value

  if (filter === 'ALL') return source

  if (filter === 'OPPORTUNITY' || filter === 'THREAT' || filter === 'WATCH') {
    return source.filter((s) => s.classification === filter)
  }

  return source.filter((s) => s.tags.includes(filter))
})

const totalDisplayed = computed(() => filteredSignals.value.length)

const classificationCounts = computed(() => {
  return filteredSignals.value.reduce(
    (acc, s) => {
      if (s.classification === 'OPPORTUNITY') acc.opp++
      else if (s.classification === 'THREAT') acc.threat++
      else if (s.classification === 'WATCH') acc.watch++
      return acc
    },
    { opp: 0, threat: 0, watch: 0 },
  )
})

function setFilter(filter: FilterValue, e?: Event) {
  currentFilter.value = filter
  if (e?.currentTarget instanceof HTMLElement) {
    e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' })
  }
}

function impactClass(impact: Signal['impact']) {
  return `impact-${impact}`
}

function openSignalModal(signal: Signal) {
  selectedSignal.value = signal
}

function closeSignalModal() {
  selectedSignal.value = null
}

onMounted(async () => {
  allSignals.value = await fetchSignals()
  isLiveSource.value = getLastSignalsSource() === 'live'
  loading.value = false
  emit('loaded-count', allSignals.value.length)
  emit('loaded-signals', allSignals.value)
})
</script>

<template>
  <header class="p1-header">
    <div class="p1-title-row">
      <h1 class="panel-title">
        Signal <span>Feed</span>
      </h1>
      <button
        type="button"
        class="info-btn"
        aria-label="Where does this data come from?"
        title="Data sources"
        @click="showInfoModal = true"
      >
        i
      </button>
      <span class="panel-sub">
        Curated automotive + AI market signals ·
        <span style="color: var(--cyan2)"> {{ totalDisplayed }} displayed</span>
      </span>
    </div>
    <div class="stats-row">
      <div class="stat-chip">
        <div class="val">
          {{ totalDisplayed }}
        </div>
        <div class="lbl">Signals</div>
      </div>
      <div class="stat-chip opp">
        <div class="val">
          {{ classificationCounts.opp }}
        </div>
        <div class="lbl">Opportunity</div>
      </div>
      <div class="stat-chip thr">
        <div class="val">
          {{ classificationCounts.threat }}
        </div>
        <div class="lbl">Threat</div>
      </div>
      <div class="stat-chip wat">
        <div class="val">
          {{ classificationCounts.watch }}
        </div>
        <div class="lbl">Watch</div>
      </div>
    </div>
    <div class="filters" role="tablist" aria-label="Signal filters">
      <button
        v-for="f in CLASSIFICATION_FILTERS"
        :key="f.value"
        type="button"
        class="filter-btn"
        :class="[f.class, { active: currentFilter === f.value }]"
        @click="setFilter(f.value, $event)"
      >
        {{ f.label }}
      </button>
      <div class="filter-separator" />
      <button
        v-for="f in TAG_FILTERS"
        :key="f.value"
        type="button"
        class="filter-btn"
        :class="{ active: currentFilter === f.value }"
        @click="setFilter(f.value, $event)"
      >
        {{ f.label }}
      </button>
    </div>
  </header>

  <main class="signal-grid" aria-live="polite">
    <p v-if="loading" class="no-signals">
      Loading live signals…
    </p>
    <p v-else-if="filteredSignals.length === 0" class="no-signals">
      No signals match this filter.
    </p>

    <article
      v-for="(s, index) in filteredSignals"
      v-else
      :key="s.id"
      class="sig-card"
      :class="CARD_CLASS[s.classification]"
      :style="{ animationDelay: `${index * 0.04}s` }"
      role="button"
      tabindex="0"
      @click="openSignalModal(s)"
      @mousemove="onCardMouseMove"
      @mouseleave="onCardMouseLeave"
    >
      <div class="card-top">
        <span class="card-source">
          {{ s.source }} · {{ s.time }}
          <span v-if="s.provider" class="card-source-api" :title="s.provider === 'newsdata' ? 'From NewsData.io' : s.provider === 'gnews' ? 'From GNews' : 'From NewsAPI'">
            · {{ s.provider === 'newsdata' ? 'NewsData' : s.provider === 'gnews' ? 'GNews' : 'NewsAPI' }}
          </span>
        </span>
        <span
          class="card-badge"
          :class="{
            'badge-opp': s.classification === 'OPPORTUNITY',
            'badge-threat': s.classification === 'THREAT',
            'badge-watch': s.classification === 'WATCH',
          }"
        >
          {{ s.classification }}
        </span>
      </div>
      <h2 class="card-title">
        {{ s.title }}
      </h2>
      <p class="card-summary">
        {{ s.summary }}
      </p>
      <footer class="card-footer">
        <a
          v-if="s.url"
          class="card-article-link"
          :href="s.url"
          target="_blank"
          rel="noreferrer"
          @click.stop
        >
          Read article →
        </a>
        <span
          v-if="s.provider"
          class="card-tag card-tag-provider"
          :title="s.provider === 'newsdata' ? 'From NewsData.io' : s.provider === 'gnews' ? 'From GNews' : 'From NewsAPI'"
        >
          {{ s.provider === 'newsdata' ? 'NewsData' : s.provider === 'gnews' ? 'GNews' : 'NewsAPI' }}
        </span>
        <span
          v-else-if="isLiveSource"
          class="card-tag card-tag-origin"
        >
          #Live API
        </span>
        <span
          v-for="tag in s.tags"
          :key="`${s.id}-${tag}`"
          class="card-tag"
        >
          #{{ tag }}
        </span>
        <span class="card-impact" :class="impactClass(s.impact)">
          <span class="impact-dot" aria-hidden="true"></span>
          <span class="card-impact-label">
            {{ s.impact }}
          </span>
        </span>
        <button
          type="button"
          class="card-add-partnership"
          title="Extract and add to Partnership Tracker"
          @click.stop="emit('extract-partnership', s)"
        >
          + Partnership
        </button>
      </footer>
    </article>
  </main>

  <!-- Info modal: data sources -->
  <BaseModal
    v-if="showInfoModal"
    title="Where does this data come from?"
    @close="showInfoModal = false"
  >
    <p class="signal-modal-summary">
      The Signal Feed shows <strong>curated automotive and AI market signals</strong>.
      Items are aggregated from news and industry sources, then normalized and classified (Opportunity, Threat, Watch) with tags (OEM, GenAI, EV, Dealership, etc.).
    </p>
    <div class="signal-modal-section">
      <span class="signal-modal-section-label">Data sources</span>
      <ul class="info-modal-list">
        <li><strong>Live API</strong> — When the backend is available, signals are fetched from news APIs (e.g. NewsData.io, GNews) using queries on automotive, OEM, generative AI, EV, and dealership topics. Results are deduplicated, limited, and cached for about one hour.</li>
        <li><strong>Fallback</strong> — If the API is unavailable or returns no results, the panel uses a static set of sample signals so you can still explore the interface.</li>
      </ul>
    </div>
    <p class="signal-modal-summary info-modal-note">
      Each card shows source name, time, classification, summary, and a link to the original article when available.
    </p>
  </BaseModal>

  <Transition name="signal-modal">
    <div
      v-if="selectedSignal"
      class="signal-modal-bg"
      @click.self="closeSignalModal"
    >
      <div class="signal-modal">
      <header class="signal-modal-header">
        <div class="signal-modal-header-main">
          <h2 class="signal-modal-title">
            {{ selectedSignal.title }}
          </h2>
          <p class="signal-modal-meta">
            {{ selectedSignal.source }} · {{ selectedSignal.time }}
            <span v-if="selectedSignal.id" class="signal-modal-id"> · #{{ selectedSignal.id }}</span>
            <span v-if="selectedSignal.provider" class="signal-modal-provider"> · via {{ selectedSignal.provider === 'newsdata' ? 'NewsData.io' : selectedSignal.provider === 'gnews' ? 'GNews' : 'NewsAPI' }}</span>
          </p>
          <div class="signal-modal-badges">
            <span
              class="signal-modal-badge"
              :class="{
                'badge-opp': selectedSignal.classification === 'OPPORTUNITY',
                'badge-threat': selectedSignal.classification === 'THREAT',
                'badge-watch': selectedSignal.classification === 'WATCH',
              }"
            >
              {{ selectedSignal.classification }}
            </span>
            <span class="signal-modal-impact" :class="impactClass(selectedSignal.impact)">
              <span class="impact-dot" aria-hidden="true"></span>
              <span>{{ selectedSignal.impact }} impact</span>
            </span>
          </div>
        </div>
        <button
          type="button"
          class="signal-modal-close"
          @click="closeSignalModal"
        >
          ×
        </button>
      </header>
      <div class="signal-modal-body">
        <p class="signal-modal-summary">
          {{ selectedSignal.summary }}
        </p>
        <div v-if="selectedSignal.tags.length" class="signal-modal-section">
          <span class="signal-modal-section-label">Tags</span>
          <div class="signal-modal-tags">
            <span
              v-for="tag in selectedSignal.tags"
              :key="`${selectedSignal.id}-detail-${tag}`"
              class="card-tag"
            >
              #{{ tag }}
            </span>
          </div>
        </div>
        <a
          v-if="selectedSignal.url"
          class="signal-modal-link"
          :href="selectedSignal.url"
          target="_blank"
          rel="noreferrer"
        >
          Read source article →
        </a>
      </div>
      <footer class="signal-modal-footer">
        <button
          type="button"
          class="signal-modal-add-partnership"
          @click="emit('extract-partnership', selectedSignal); closeSignalModal()"
        >
          + Add to Partnership Tracker
        </button>
      </footer>
    </div>
    </div>
  </Transition>
</template>

<style scoped>
.info-btn {
  flex-shrink: 0;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 1px solid var(--border-hi, rgba(255, 255, 255, 0.25));
  background: rgba(0, 200, 255, 0.12);
  color: var(--cyan2, #0ac);
  font-family: var(--font-m);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: background 0.15s, border-color 0.15s;
}

.info-btn:hover {
  background: rgba(0, 200, 255, 0.22);
  border-color: var(--cyan2, #0ac);
}

.filter-separator {
  width: 1px;
  min-width: 1px;
  height: 20px;
  background: var(--border);
  margin: 0 4px;
}

.info-modal-list {
  margin: 0;
  padding-left: 1.2em;
  font-size: 12px;
  color: var(--text2);
  line-height: 1.6;
}

.info-modal-list li {
  margin-bottom: 0.6em;
}

.info-modal-list li:last-child {
  margin-bottom: 0;
}

.info-modal-note {
  font-size: 12px;
  margin-bottom: 0;
}

.card-add-partnership {
  margin-left: auto;
  flex-shrink: 0;
  font-family: var(--font-m);
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 1.2px;
  text-transform: uppercase;
  padding: 4px 8px;
  border-radius: 3px;
  border: 1px solid rgba(0, 200, 255, 0.3);
  background: rgba(0, 200, 255, 0.06);
  color: var(--cyan2, #0ac);
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.15s, background 0.15s, border-color 0.15s;
}

.sig-card:hover .card-add-partnership {
  opacity: 1;
}

.card-add-partnership:hover {
  background: rgba(0, 200, 255, 0.16);
  border-color: var(--cyan2, #0ac);
}

.no-signals {
  font-family: var(--font-m);
  font-size: 11px;
  color: var(--text2);
}

.signal-modal-bg {
  position: fixed;
  inset: 0;
  z-index: 150;
  background: rgba(2, 11, 24, 0.55);
  backdrop-filter: blur(3px);
  display: flex;
  align-items: center;
  justify-content: center;
}

.signal-modal {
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

/* Transition ouverture/fermeture modal */
.signal-modal-enter-active,
.signal-modal-leave-active {
  transition: opacity 0.25s ease;
}

.signal-modal-enter-active .signal-modal,
.signal-modal-leave-active .signal-modal {
  transition: transform 0.25s cubic-bezier(0.32, 0.72, 0, 1);
}

.signal-modal-enter-from,
.signal-modal-leave-to {
  opacity: 0;
}

.signal-modal-enter-from .signal-modal,
.signal-modal-leave-to .signal-modal {
  transform: translateY(12px);
}

.signal-modal-enter-to .signal-modal,
.signal-modal-leave-from .signal-modal {
  transform: translateY(0);
}

.signal-modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  border-bottom: 1px solid var(--border);
  padding-bottom: 8px;
}

.signal-modal-header-main {
  flex: 1;
  min-width: 0;
}

.signal-modal-title {
  font-family: var(--font-d);
  font-size: 18px;
  font-weight: 600;
  letter-spacing: 1px;
  color: var(--text);
}

.signal-modal-meta {
  margin-top: 4px;
  font-family: var(--font-m);
  font-size: 10px;
  color: var(--text2);
  letter-spacing: 1px;
}

.signal-modal-id {
  color: var(--text3, var(--text2));
}

.signal-modal-badges {
  margin-top: 8px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.signal-modal-badge {
  font-family: var(--font-m);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 1.2px;
  padding: 4px 8px;
  border-radius: 3px;
}

.signal-modal-badge.badge-opp {
  background: rgba(0, 255, 136, 0.12);
  color: var(--green2, #0f6);
}

.signal-modal-badge.badge-threat {
  background: rgba(255, 80, 80, 0.12);
  color: var(--red2, #f55);
}

.signal-modal-badge.badge-watch {
  background: rgba(255, 200, 80, 0.12);
  color: var(--amber2, #fc8);
}

.signal-modal-impact {
  font-family: var(--font-m);
  font-size: 10px;
  letter-spacing: 1px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.signal-modal-impact .impact-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.signal-modal-impact.impact-HIGH .impact-dot {
  background: var(--red2, #f55);
}

.signal-modal-impact.impact-MEDIUM .impact-dot {
  background: var(--amber2, #fc8);
}

.signal-modal-impact.impact-LOW .impact-dot {
  background: var(--text2);
}

.signal-modal-section {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.signal-modal-section-label {
  font-family: var(--font-m);
  font-size: 9px;
  letter-spacing: 1.5px;
  text-transform: uppercase;
  color: var(--text2);
}

.signal-modal-close {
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

.signal-modal-close:hover {
  border-color: var(--border-hi);
  color: var(--text);
}

.signal-modal-body {
  padding-top: 8px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  overflow-y: auto;
}

.signal-modal-summary {
  font-size: 13px;
  color: var(--text2);
  line-height: 1.7;
}

.signal-modal-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.signal-modal-link {
  margin-top: 4px;
  align-self: flex-start;
  font-family: var(--font-m);
  font-size: 10px;
  letter-spacing: 1.5px;
  text-transform: uppercase;
  color: var(--cyan2);
  padding: 6px 10px;
  border-radius: 3px;
  border: 1px solid var(--border-hi);
  background: rgba(0, 200, 255, 0.08);
}

.signal-modal-footer {
  padding-top: 10px;
  border-top: 1px solid var(--border);
  display: flex;
  justify-content: flex-end;
}

.signal-modal-add-partnership {
  font-family: var(--font-m);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 1.2px;
  text-transform: uppercase;
  padding: 7px 14px;
  border-radius: 4px;
  border: 1px solid var(--cyan2, #0ac);
  background: rgba(0, 200, 255, 0.08);
  color: var(--cyan2, #0ac);
  cursor: pointer;
  transition: background 0.15s;
}

.signal-modal-add-partnership:hover {
  background: rgba(0, 200, 255, 0.18);
}

/* Modal — bottom sheet sur mobile + tablette */
@media (max-width: 1023px) {
  .signal-modal-bg {
    align-items: flex-end;
  }

  .signal-modal {
    width: 100%;
    max-height: 85vh;
    border-radius: 12px 12px 0 0;
    padding: 20px 16px 32px;
  }

  .signal-modal-enter-from .signal-modal,
  .signal-modal-leave-to .signal-modal {
    transform: translateY(100%);
  }

  .signal-modal::before {
    content: '';
    display: block;
    width: 36px;
    height: 4px;
    background: var(--border-hi);
    border-radius: 2px;
    margin: 0 auto 16px;
  }

  .signal-modal-title {
    font-size: 16px;
  }

  .signal-modal-close {
    width: 44px;
    height: 44px;
    min-width: 44px;
    min-height: 44px;
  }
}
</style>

