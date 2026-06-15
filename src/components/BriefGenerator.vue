<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import type { Signal, SignalClassification, SignalImpact } from '../data/signals'
import { generateBriefViaBackend } from '../services/briefService'
import { fetchSignals } from '../services/signalService'
import { renderMarkdownSafe } from '../utils/markdown'
import { useToast } from '../composables/useToast'
import AppToast from './AppToast.vue'


// ─── Step 1: Filter ─────────────────────────────────────────────────────
type FilterCategory = 'ALL' | SignalClassification
const categoryFilter = ref<FilterCategory>('ALL')
const searchQuery = ref('')
const impactFilter = ref<'ALL' | SignalImpact>('ALL')

const allSignals = ref<Signal[]>([])
const loadingSignals = ref(true)

const CATEGORIES: { value: FilterCategory; label: string; shortLabel: string }[] = [
  { value: 'ALL', label: 'All', shortLabel: 'ALL' },
  { value: 'OPPORTUNITY', label: 'Opportunity', shortLabel: 'OPP.' },
  { value: 'THREAT', label: 'Risk', shortLabel: 'RISK' },
  { value: 'WATCH', label: 'Watch', shortLabel: 'WATCH' },
]

const IMPACTS: { value: 'ALL' | SignalImpact; label: string; shortLabel: string }[] = [
  { value: 'ALL', label: 'All', shortLabel: 'ALL' },
  { value: 'HIGH', label: 'High', shortLabel: 'HIGH' },
  { value: 'MEDIUM', label: 'Medium', shortLabel: 'MED' },
  { value: 'LOW', label: 'Low', shortLabel: 'LOW' },
]

function setCategoryFilter(value: FilterCategory) {
  categoryFilter.value = value
}

function setImpactFilter(value: 'ALL' | SignalImpact) {
  impactFilter.value = value
}

/** Active CSS class for the Category pill (selected button only) */
function categoryPillActiveClass(value: FilterCategory): string {
  if (value === 'ALL') return 'active-all'
  if (value === 'OPPORTUNITY') return 'active-opp'
  if (value === 'THREAT') return 'active-threat'
  if (value === 'WATCH') return 'active-watch'
  return 'active-all'
}

/** Active CSS class for the Impact pill (selected button only) */
function impactPillActiveClass(value: 'ALL' | SignalImpact): string {
  if (value === 'ALL') return 'active-all'
  if (value === 'HIGH') return 'active-high'
  if (value === 'MEDIUM') return 'active-medium'
  if (value === 'LOW') return 'active-low'
  return 'active-all'
}

// Signals filtered by category + impact only (no search) — rule: selection = full scope
const filteredByCategoryAndImpact = computed(() => {
  let list = allSignals.value
  if (categoryFilter.value !== 'ALL') {
    list = list.filter((s) => s.classification === categoryFilter.value)
  }
  if (impactFilter.value !== 'ALL') {
    list = list.filter((s) => s.impact === impactFilter.value)
  }
  return list
})

const ORDER = { HIGH: 0, MEDIUM: 1, LOW: 2 } as const

// Filtered + sorted list for display (Step 1 pipeline, sort by impact)
const filteredSignals = computed(() => {
  let list = filteredByCategoryAndImpact.value
  const q = searchQuery.value.trim().toLowerCase()
  if (q) {
    list = list.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q) ||
        s.source.toLowerCase().includes(q) ||
        s.tags.some((t) => t.toLowerCase().includes(q)),
    )
  }
  return [...list].sort((a, b) => ORDER[a.impact] - ORDER[b.impact])
})

// Selection state (must be declared before the watcher that updates it)
const selectedIds = ref<number[]>([])

// Business rule: filter (category + impact) = scope; without search select full scope; with search clear selection
watch(
  [categoryFilter, impactFilter, searchQuery],
  () => {
    if (loadingSignals.value || !allSignals.value.length) return
    const hasSearch = searchQuery.value.trim() !== ''
    if (hasSearch) {
      selectedIds.value = []
    } else {
      selectedIds.value = filteredByCategoryAndImpact.value.map((s) => s.id)
    }
  },
  { immediate: true },
)

onMounted(async () => {
  allSignals.value = await fetchSignals()
  loadingSignals.value = false
  selectedIds.value = filteredByCategoryAndImpact.value.map((s) => s.id)
})

// Counts per category for pills
const countByCategory = computed(() => ({
  OPPORTUNITY: allSignals.value.filter((s) => s.classification === 'OPPORTUNITY').length,
  THREAT: allSignals.value.filter((s) => s.classification === 'THREAT').length,
  WATCH: allSignals.value.filter((s) => s.classification === 'WATCH').length,
}))

// Grouped signals for "All" view (from filtered list)
const signalsByCategory = computed(() => {
  const order: SignalClassification[] = ['OPPORTUNITY', 'THREAT', 'WATCH']
  const groups: { classification: SignalClassification; signals: Signal[] }[] = []
  for (const cls of order) {
    const list = filteredSignals.value.filter((s) => s.classification === cls)
    if (list.length) groups.push({ classification: cls, signals: list })
  }
  return groups
})

// Selection summary for Step 2 header
const selectedSummary = computed(() => ({
  total: selectedIds.value.length,
  totalAvailable: allSignals.value.length,
  opp: selectedCountInCategory('OPPORTUNITY'),
  threat: selectedCountInCategory('THREAT'),
  watch: selectedCountInCategory('WATCH'),
}))

const allSelected = computed(() => selectedIds.value.length === allSignals.value.length)

function isSelected(id: number) {
  return selectedIds.value.includes(id)
}

function toggleSignal(id: number) {
  if (isSelected(id)) {
    selectedIds.value = selectedIds.value.filter((x) => x !== id)
  } else {
    selectedIds.value = [...selectedIds.value, id]
  }
}

function toggleSelectAll() {
  if (allSelected.value) {
    selectedIds.value = []
  } else {
    selectedIds.value = allSignals.value.map((s) => s.id)
  }
}

function clearSelection() {
  selectedIds.value = []
}

function selectedCountInCategory(cls: SignalClassification) {
  return allSignals.value.filter(
    (s) => s.classification === cls && selectedIds.value.includes(s.id),
  ).length
}

// Output / request state
const isLoading = ref(false)
const errorMessage = ref<string | null>(null)
const briefHtml = ref<string | null>(null)
const briefMarkdown = ref<string | null>(null)
const analyzedSignalsCount = ref(0)
const { toast, show: showCopyToast } = useToast(2000)

async function copyBriefToClipboard() {
  if (!briefMarkdown.value) return
  try {
    await navigator.clipboard.writeText(briefMarkdown.value)
    showCopyToast('success', 'Copied to clipboard')
  } catch {
    showCopyToast('error', 'Could not copy to clipboard')
  }
}

function downloadBriefAsMarkdown() {
  if (!briefMarkdown.value) return
  const blob = new Blob([briefMarkdown.value], { type: 'text/markdown' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `mobility-brief-${new Date().toISOString().slice(0, 10)}.md`
  a.click()
  URL.revokeObjectURL(url)
}

const selectAllLabel = computed(() =>
  allSelected.value ? 'Deselect all' : 'Select all',
)

// Brief overlay: visible while loading or when brief is displayed
const briefViewVisible = ref(false)

function showBriefView() {
  briefViewVisible.value = true
}

function backToSelection() {
  briefViewVisible.value = false
}

// Step indicators (redesign)
const step2Active = computed(() => !briefViewVisible.value)
const step2Done = computed(() => briefViewVisible.value && (!!briefHtml.value || !!errorMessage.value))
const step3Active = computed(() => briefViewVisible.value)

const briefDate = ref<Date | null>(null)
const briefDateFormatted = computed(() =>
  briefDate.value
    ? briefDate.value.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      }).toUpperCase()
    : '',
)

function categoryPillLabel(cat: (typeof CATEGORIES)[number]) {
  if (cat.value === 'ALL') return `All (${allSignals.value.length})`
  return `${cat.label} (${countByCategory.value[cat.value]})`
}

async function generateBrief() {
  errorMessage.value = null
  briefHtml.value = null
  briefMarkdown.value = null

  const selected = allSignals.value.filter((s) => selectedIds.value.includes(s.id))

  if (selected.length === 0) {
    errorMessage.value = 'Please select at least one signal before generating.'
    showBriefView()
    return
  }

  analyzedSignalsCount.value = selected.length
  briefDate.value = new Date()
  showBriefView()
  isLoading.value = true

  const signalContext = selected
    .map(
      (s) =>
        `Signal ${s.id}:\n- Classification: ${s.classification}\n- Title: ${
          s.title
        }\n- Source: ${s.source}\n- Time: ${
          s.time
        }\n- Summary: ${s.summary}\n- Tags: ${s.tags.join(
          ', ',
        )}\n- Impact: ${s.impact}`,
    )
    .join('\n\n')

  const prompt = `You are a senior analyst at Mobility Signal Intelligence. You write concise executive briefs for the Chief of Intelligence and the Group CEO.

Project context:
- Mobility Signal Intelligence is a prototype market intelligence dashboard for the automotive sector.
- It was built by ROOT in ~72 hours as a demo for Mobility Signal Intelligence.
- Focus: automotive market, AI and data intelligence, OEM × AI partnerships, dealer AI adoption.

Here are the selected signals:

${signalContext}

Please respond in English using markdown with exactly these sections and headings:

### Executive Summary
### Top 3 Signals for Mobility Signal Intelligence
### Risks & Opportunities
### Strategic Recommendation

Tone:
- Direct and analytical.
- Written for a Chief of Intelligence and CEO audience.
- Avoid marketing fluff; focus on implications, risks and concrete recommendations.

If fewer than 3 signals are selected, still produce a meaningful "Top 3" section by expanding on the most important signals.`

  try {
    const text = await generateBriefViaBackend({
      prompt,
      maxTokens: 1000,
    })

    if (!text || !text.trim()) {
      throw new Error('OpenAI returned an empty response')
    }

    briefMarkdown.value = text
    briefHtml.value = renderMarkdownSafe(text)
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Unexpected error calling OpenAI'
    // eslint-disable-next-line no-console
    console.error('OpenAI API error', err)
    errorMessage.value = message
  } finally {
    isLoading.value = false
  }
}
</script>

<template>
  <div class="p3-panel">
    <!-- Header (redesign) -->
    <div class="p3-header">
      <div class="p3-header-inner">
        <div>
          <div class="p3-title">AI <span>BRIEF</span><span class="p3-title-suffix"> GENERATOR</span></div>
          <div class="p3-subtitle">From live signals to CEO-ready brief in 3 steps.</div>
        </div>
      </div>
      <div class="step-bar">
        <div class="step-item step-1" :class="{ done: true }">
          <div class="step-num">1</div>
          <span class="step-label-d">STEP 1 · FILTER</span>
          <span class="step-label-m">Filter</span>
        </div>
        <div class="step-item step-2" :class="{ active: step2Active, done: step2Done }">
          <div class="step-num">{{ step2Done ? '✓' : '2' }}</div>
          <span class="step-label-d">STEP 2 · SELECT SIGNALS</span>
          <span class="step-label-m">Select</span>
        </div>
        <div class="step-item step-3" :class="{ active: step3Active }">
          <div class="step-num">3</div>
          <span class="step-label-d">STEP 3 · GENERATE</span>
          <span class="step-label-m">Generate</span>
        </div>
      </div>
    </div>

    <!-- Body -->
    <div class="p3-body">
      <!-- Filter bar: sections Filters → Selection → API -->
      <div class="filter-bar">
        <!-- Section: Filtres (search, category, impact) -->
        <div class="filter-section filter-section--filters">
          <div class="filter-search-wrap">
            <label class="filter-label filter-label--search" for="brief-search">SEARCH</label>
            <input
              id="brief-search"
              v-model="searchQuery"
              type="text"
              class="search-input"
              placeholder="Search signals..."
              aria-label="Search signals"
            />
          </div>
          <div class="filter-divider filter-divider--v" aria-hidden="true" />
          <div class="filter-group filter-group--category">
            <span class="filter-label">CATEGORY</span>
            <div class="filter-pills">
              <button
                v-for="cat in CATEGORIES"
                :key="cat.value"
                type="button"
                class="pill"
                :class="categoryFilter === cat.value ? categoryPillActiveClass(cat.value) : ''"
                @click="setCategoryFilter(cat.value)"
              >
                <span class="pill-label-d">{{ categoryPillLabel(cat) }}</span>
                <span class="pill-label-m">{{ cat.shortLabel }}</span>
              </button>
            </div>
          </div>
          <div class="filter-divider filter-divider--v" aria-hidden="true" />
          <div class="filter-group filter-group--impact">
            <span class="filter-label">IMPACT</span>
            <div class="filter-pills">
              <button
                v-for="imp in IMPACTS"
                :key="imp.value"
                type="button"
                class="pill"
                :class="impactFilter === imp.value ? impactPillActiveClass(imp.value) : ''"
                @click="setImpactFilter(imp.value)"
              >
                <span class="pill-label-d">{{ imp.label }}</span>
                <span class="pill-label-m">{{ imp.shortLabel }}</span>
              </button>
            </div>
          </div>
        </div>

        <!-- Sections Sélection + API (côte à côte sur desktop, empilées sur mobile + tablette) -->
        <div class="filter-section-row">
          <div class="filter-section filter-section--selection">
            <span class="filter-label">SELECTION</span>
            <!-- Desktop: count + chips -->
            <div v-if="selectedSummary.total > 0" class="selection-summary selection-summary-d">
              <span class="sel-count">{{ selectedSummary.total }}</span>
              <span>selected</span>
              <span class="sel-chip opp">{{ selectedSummary.opp }} Opp</span>
              <span class="sel-chip threat">{{ selectedSummary.threat }} Risk</span>
              <span class="sel-chip watch">{{ selectedSummary.watch }} Watch</span>
            </div>
            <!-- Mobile: X / Y selected + SELECT ALL | CLEAR on one line -->
            <div v-if="selectedSummary.total > 0" class="selection-line-m">
              <span class="sel-ratio">{{ selectedSummary.total }} / {{ selectedSummary.totalAvailable }} selected</span>
              <span class="sel-actions-m">
                <button type="button" class="btn-link" @click="toggleSelectAll">{{ selectAllLabel }}</button>
                <span class="sel-sep-m">·</span>
                <button type="button" class="btn-link btn-link--danger" @click="clearSelection">CLEAR</button>
              </span>
            </div>
            <p v-else class="selection-empty">No signals selected</p>
          </div>
        </div>
      </div>

      <!-- Signal grid -->
      <div class="signal-grid-wrap">
        <template v-for="group in signalsByCategory" :key="group.classification">
          <div class="signal-section-label">
            {{ group.classification === 'THREAT' ? 'RISK' : group.classification }} ({{ group.signals.length }})
          </div>
          <div class="signal-grid">
            <div
              v-for="(s, i) in group.signals"
              :key="s.id"
              class="sig-card"
              :class="[
                s.classification.toLowerCase(),
                { selected: isSelected(s.id) },
              ]"
              :style="{ animationDelay: `${i * 40}ms` }"
              role="button"
              tabindex="0"
              @click="toggleSignal(s.id)"
              @keydown.space.enter.prevent="toggleSignal(s.id)"
            >
              <div class="sig-checkbox">
                <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                  <path d="M1 4L3.5 6.5L9 1" stroke="#020B18" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </div>
              <div class="sig-content">
                <div class="sig-meta">
                  <span class="sig-badge" :class="s.classification.toLowerCase()">
                    {{ s.classification }}
                  </span>
                  <span class="sig-source">{{ s.source }}</span>
                  <span class="sig-time">· {{ s.time }}</span>
                  <div class="sig-impact">
                    <div class="impact-dot" :class="s.impact.toLowerCase()" />
                    <span>{{ s.impact }}</span>
                  </div>
                </div>
                <div class="sig-title">{{ s.title }}</div>
                <div class="sig-summary">{{ s.summary }}</div>
                <div class="sig-tags">
                  <span v-for="tag in s.tags" :key="tag" class="sig-tag">{{ tag }}</span>
                </div>
              </div>
            </div>
          </div>
        </template>
      </div>

      <!-- Floating generate tray — desktop: count, breakdown, sep, actions, generate | mobile + tablette: [count+chips] | [GENERATE →] then SELECT ALL CLEAR -->
      <div class="generate-tray" :class="{ visible: selectedSummary.total > 0 }">
        <div class="tray-row-1">
          <div class="tray-summary">
            <span class="tray-count-num">{{ selectedSummary.total }}</span>
            <span class="tray-count-label">signals selected</span>
            <span class="tray-count-label-m">signals</span>
          </div>
          <button
            type="button"
            class="btn-generate"
            :disabled="isLoading || selectedSummary.total === 0"
            @click="generateBrief"
          >
            <svg class="btn-generate-icon btn-generate-icon-star" width="12" height="12" viewBox="0 0 12 12" fill="none">
              <path d="M6 0L7.5 4.5H12L8.5 7L10 11.5L6 9L2 11.5L3.5 7L0 4.5H4.5L6 0Z" fill="currentColor" />
            </svg>
            <span class="btn-generate-text-d">GENERATE BRIEF</span>
            <span class="btn-generate-text-m">Generate brief</span>
            <svg class="btn-generate-icon btn-generate-icon-arrow" width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M3 7h8M9 4l3 3-3 3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>
        </div>
        <div class="tray-row-2">
          <div class="tray-breakdown" role="group" aria-label="Breakdown by category">
            <div class="tray-chip opp">{{ selectedSummary.opp }} Opp</div>
            <div class="tray-chip threat">{{ selectedSummary.threat }} Risk</div>
            <div class="tray-chip watch">{{ selectedSummary.watch }} Watch</div>
          </div>
          <span class="tray-sep" aria-hidden="true">|</span>
          <div class="tray-actions" role="group" aria-label="Selection actions">
            <button type="button" class="btn-select-all" @click="toggleSelectAll">
              {{ selectAllLabel }}
            </button>
            <button type="button" class="btn-clear" @click="clearSelection">Clear</button>
          </div>
        </div>
      </div>

      <!-- Brief view overlay -->
      <div class="brief-view" :class="{ visible: briefViewVisible }">
        <div class="brief-topbar">
          <button type="button" class="btn-back" @click="backToSelection">
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
              <path d="M6 1L2 5L6 9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
            </svg>
            BACK TO SIGNALS
          </button>
          <div class="brief-meta">
            <span>INTELLIGENCE BRIEF</span>
            <span class="dot">·</span>
            <span>{{ briefDateFormatted }}</span>
            <span class="dot">·</span>
            <span>{{ analyzedSignalsCount }} SIGNALS ANALYZED</span>
          </div>
          <div class="brief-topbar-actions">
            <button type="button" class="btn-copy" @click="copyBriefToClipboard">
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none"><rect x="3" y="3" width="6" height="6" rx="1" stroke="currentColor" stroke-width="1.2" /><path d="M1 7V1H7" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" /></svg>
              COPY
            </button>
            <button type="button" class="btn-md" @click="downloadBriefAsMarkdown">↓ MARKDOWN</button>
          </div>
        </div>

        <div class="brief-content-wrap">
          <div v-if="isLoading" class="brief-loading">
            <div class="brief-loading-root">
              <span class="brief-loading-spinner" aria-hidden="true" />
              <span class="brief-loading-label">GENERATING BRIEF...</span>
              <p class="brief-loading-hint">Analyzing signals with OPENAI</p>
            </div>
            <div class="brief-loading-skeleton" aria-hidden="true">
              <div class="shimmer-line title" />
              <div class="shimmer-line w100" />
              <div class="shimmer-line w100" />
              <div class="shimmer-line w80" />
              <div class="shimmer-line w60" />
            </div>
          </div>

          <div v-else-if="errorMessage" class="brief-error">
            <p class="error-main">We couldn't generate the brief.</p>
            <p class="error-detail">{{ errorMessage }}</p>
            <button type="button" class="retry-btn" @click="generateBrief">Retry</button>
          </div>

          <div v-else-if="briefHtml" class="brief-rendered">
            <div class="brief-kicker">INTELLIGENCE BRIEF</div>
            <div class="brief-main-title">AUTOMOTIVE AI<br>SIGNAL BRIEF</div>
            <div class="brief-dateline">
              MOBILITY SIGNAL INTELLIGENCE <span>·</span> <span>{{ briefDateFormatted }}</span> <span>·</span> <span>{{ analyzedSignalsCount }} SIGNALS ANALYZED</span>
              <span class="brief-dateline-powered">Powered by OPENAI via root_</span>
            </div>
            <div class="brief-body" v-html="briefHtml" />
            <div class="powered-by">POWERED BY <span>OPENAI</span> · VIA root_</div>
          </div>
        </div>
      </div>
    </div>

    <AppToast :toast="toast" />
  </div>
</template>

<style scoped>
.filter-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.filter-label {
  font-family: var(--font-m);
  font-size: 9px;
  letter-spacing: 1.2px;
  color: var(--muted);
  text-transform: uppercase;
}

.search-input {
  flex: 1;
  min-width: 0;
  padding: 7px 10px;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: var(--surface);
  font-family: var(--font-m);
  font-size: 11px;
  color: var(--text);
  outline: none;
  transition: border-color 0.2s;
}

.search-input::placeholder {
  color: var(--muted);
}

.search-input:focus {
  border-color: var(--border-hi);
}

.provider-select {
  padding: 7px 10px;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: var(--surface);
  font-family: var(--font-m);
  font-size: 10px;
  color: var(--text2);
  cursor: pointer;
  min-width: 140px;
}

.selection-summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  font-family: var(--font-m);
  font-size: 10px;
  color: var(--text2);
}

.retry-btn {
  margin-top: 12px;
  padding: 8px 16px;
  border: 1px solid var(--border-hi);
  border-radius: 4px;
  background: rgba(0, 200, 255, 0.1);
  color: var(--cyan);
  font-family: var(--font-m);
  font-size: 11px;
  cursor: pointer;
  transition: background 0.2s;
}

.retry-btn:hover {
  background: rgba(0, 200, 255, 0.18);
}


</style>

