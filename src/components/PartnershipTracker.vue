<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  ASSESSMENT_BY_TYPE,
  getPartnershipDesc,
  getPartnershipTech,
  type Partnership,
  type PartnershipRegion,
  type PartnershipStatus,
  type PartnershipType,
} from '../data/partnerships'
import {
  deletePartnerships,
  fetchPartnerships,
  importPartnerships,
  syncSheet,
  fetchPending,
  approvePending,
  approveAllPending,
  rejectPending,
  resetScannedUrls,
  type PendingEntry,
} from '../services/partnershipService'
import BaseModal from './BaseModal.vue'
import AppToast from './AppToast.vue'
import { useToast } from '../composables/useToast'

const props = defineProps<{ pendingCount?: number; isScanning?: boolean; scanDone?: number; partnershipSavedCount?: number }>()
const emit = defineEmits<{ 'loaded-count': [number]; 'pending-count': [number] }>()

type TypeFilter = 'ALL' | PartnershipType
type RegionFilter = 'ALL' | PartnershipRegion | string
type StatusFilter = 'ALL' | PartnershipStatus

const TYPE_FILTERS: { value: TypeFilter; label: string }[] = [
  { value: 'ALL', label: 'All types' },
  { value: 'Voice AI', label: 'Voice AI' },
  { value: 'AI Platform', label: 'AI Platform' },
  { value: 'ADAS', label: 'ADAS' },
  { value: 'AI Chip', label: 'AI Chip' },
  { value: 'GenAI', label: 'GenAI' },
  { value: 'Autonomous', label: 'Autonomous' },
  { value: 'AI Manufacturing', label: 'AI Manufacturing' },
]

const REGION_FILTERS: { value: RegionFilter; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'Europe', label: 'Europe' },
  { value: 'North America', label: 'North America' },
  { value: 'Asia', label: 'Asia' },
  { value: 'China', label: 'China' },
  { value: 'China / Europe', label: 'China / Europe' },
  { value: 'China / Global', label: 'China / Global' },
  { value: 'Global', label: 'Global' },
]

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'Active', label: 'Active' },
  { value: 'Announced', label: 'Announced' },
  { value: 'Pilot', label: 'Pilot' },
  { value: 'Expanded', label: 'Expanded' },
  { value: 'Watch', label: 'Watch' },
]

// ── Core state ────────────────────────────────────────────────────────────────

const typeFilter = ref<TypeFilter>('ALL')
const regionFilter = ref<RegionFilter>('ALL')
const statusFilter = ref<StatusFilter>('ALL')
const selected = ref<Partnership | null>(null)
const allPartnerships = ref<Partnership[]>([])
const loading = ref(true)
const showInfoModal = ref(false)
const sidebarOpen = ref(true)
const sheetDataSourceOpen = ref(false)
const dataSourceSub = ref<'json' | 'gdocs'>('json')
const isMobile = ref(false)

// ── Manual import state ───────────────────────────────────────────────────────

const jsonPaste = ref('')
const gdocsUrl = ref('')
const importLoading = ref(false)
const importResult = ref<{ added: number; skipped: number; total: number } | null>(null)
const importError = ref<string | null>(null)
const sheetSyncLoading = ref(false)
const sheetSyncResult = ref<{ total: number } | null>(null)
const sheetSyncError = ref<string | null>(null)

// ── Selection + delete state ───────────────────────────────────────────────────

const selectedIds = ref<Set<string>>(new Set())
const deleteLoading = ref(false)
const deleteError = ref<string | null>(null)

// ── Import mode ─────────────────────────────────────────────────────────────────

const importMode = ref<'merge' | 'replace'>('merge')

// ── Suggestions (Option B) ────────────────────────────────────────────────────

type TrackerView = 'registry' | 'suggestions'
const activeView = ref<TrackerView>('registry')
const pendingItems = ref<PendingEntry[]>([])
const pendingLoading = ref(false)
const pendingActionLoading = ref<string | null>(null) // id of item being acted on
const approveAllLoading = ref(false)
const resetScanLoading = ref(false)
const { toast, show: showToast } = useToast(3000)

const confTooltipVisible = ref(false)
const confTooltipPos = ref({ left: 0, top: 0 })
function showConfTooltip(el: HTMLElement) {
  const r = el.getBoundingClientRect()
  confTooltipPos.value = { left: r.left + r.width / 2, top: r.top }
  confTooltipVisible.value = true
}
function hideConfTooltip() {
  confTooltipVisible.value = false
}

async function loadPendingItems() {
  pendingLoading.value = true
  try {
    pendingItems.value = await fetchPending()
    emit('pending-count', pendingItems.value.length)
  } finally {
    pendingLoading.value = false
  }
}

// Auto-reload suggestions when a scan completes
watch(() => props.scanDone, (val) => {
  if (val && val > 0) loadPendingItems()
})

// Auto-reload partnerships when one is saved via Option A (Signal Feed → confirm modal)
watch(() => props.partnershipSavedCount, async (val) => {
  if (val && val > 0) {
    allPartnerships.value = await fetchPartnerships()
    emit('loaded-count', allPartnerships.value.length)
  }
})

async function onApprove(entry: PendingEntry) {
  pendingActionLoading.value = entry.id
  try {
    await approvePending(entry.id)
    pendingItems.value = pendingItems.value.filter(e => e.id !== entry.id)
    emit('pending-count', pendingItems.value.length)
    allPartnerships.value = await fetchPartnerships()
    emit('loaded-count', allPartnerships.value.length)
  } finally {
    pendingActionLoading.value = null
  }
}

async function onReject(entry: PendingEntry) {
  pendingActionLoading.value = entry.id
  try {
    await rejectPending(entry.id)
    pendingItems.value = pendingItems.value.filter(e => e.id !== entry.id)
    emit('pending-count', pendingItems.value.length)
  } finally {
    pendingActionLoading.value = null
  }
}

async function onApproveAll() {
  approveAllLoading.value = true
  try {
    await approveAllPending()
    pendingItems.value = []
    emit('pending-count', 0)
    allPartnerships.value = await fetchPartnerships()
    emit('loaded-count', allPartnerships.value.length)
    activeView.value = 'registry'
  } finally {
    approveAllLoading.value = false
  }
}

async function onResetScan() {
  resetScanLoading.value = true
  try {
    await resetScannedUrls()
    showToast('success', 'Scanner reset — reload the Signal Feed to get new suggestions')
  } catch {
    showToast('error', 'Failed to reset scanner')
  } finally {
    resetScanLoading.value = false
  }
}

// ── Mobile helpers ─────────────────────────────────────────────────────────────

function updateMobile() {
  isMobile.value = window.matchMedia('(max-width: 1023px)').matches
}

function onSourceBadgeClick() {
  if (isMobile.value) {
    openDataSourceSheet()
  } else {
    toggleSidebar()
  }
}

// ── Computed (partnerships) ───────────────────────────────────────────────────

const totalPartnerships = computed(() => allPartnerships.value.length)

const distinctOEMs = computed(() => {
  return new Set(allPartnerships.value.map((p) => p.oem)).size
})

const distinctTechPartners = computed(() => {
  return new Set(allPartnerships.value.map((p) => getPartnershipTech(p))).size
})

const deals2026 = computed(() => {
  return allPartnerships.value.filter((p) => p.year === 2026).length
})

const typeCounts = computed(() => {
  const counts: Record<string, number> = { ALL: allPartnerships.value.length }
  TYPE_FILTERS.forEach((f) => {
    if (f.value === 'ALL') return
    counts[f.value] = allPartnerships.value.filter((p) => p.type === f.value).length
  })
  return counts
})

const filteredPartnerships = computed<Partnership[]>(() => {
  return allPartnerships.value.filter((p) => {
    const matchType = typeFilter.value === 'ALL' || p.type === typeFilter.value
    const matchRegion =
      regionFilter.value === 'ALL' ||
      p.region === regionFilter.value ||
      p.region === 'Global'
    const matchStatus = statusFilter.value === 'ALL' || p.status === statusFilter.value
    return matchType && matchRegion && matchStatus
  })
})

// ── Selection helpers ──────────────────────────────────────────────────────────

function getItemId(p: Partnership): string {
  return p.id ?? `${p.oem}-${getPartnershipTech(p)}-${p.year}`
}

const allFilteredChecked = computed(() => {
  const filtered = filteredPartnerships.value
  if (filtered.length === 0) return false
  return filtered.every(p => selectedIds.value.has(getItemId(p)))
})

const someChecked = computed(() => selectedIds.value.size > 0)

function isChecked(p: Partnership): boolean {
  return selectedIds.value.has(getItemId(p))
}

function toggleSelect(p: Partnership) {
  const id = getItemId(p)
  const next = new Set(selectedIds.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  selectedIds.value = next
}

function toggleSelectAll() {
  if (allFilteredChecked.value) {
    const next = new Set(selectedIds.value)
    filteredPartnerships.value.forEach(p => next.delete(getItemId(p)))
    selectedIds.value = next
  } else {
    const next = new Set(selectedIds.value)
    filteredPartnerships.value.forEach(p => next.add(getItemId(p)))
    selectedIds.value = next
  }
}

function clearSelection() {
  selectedIds.value = new Set()
}

async function deleteSelected() {
  if (selectedIds.value.size === 0) return
  deleteError.value = null
  deleteLoading.value = true
  try {
    const ids = [...selectedIds.value]
    await deletePartnerships(ids)
    if (selected.value?.id && selectedIds.value.has(selected.value.id)) {
      closeDetail()
    }
    clearSelection()
    allPartnerships.value = await fetchPartnerships()
    emit('loaded-count', allPartnerships.value.length)
  } catch (err) {
    deleteError.value = err instanceof Error ? err.message : 'Delete failed'
  } finally {
    deleteLoading.value = false
  }
}

// ── Filter helpers ────────────────────────────────────────────────────────────

function setTypeFilter(value: TypeFilter) {
  typeFilter.value = value
  closeDetail()
}

function setRegionFilter(value: RegionFilter) {
  regionFilter.value = value
  closeDetail()
}

function setStatusFilter(value: StatusFilter) {
  statusFilter.value = value
  closeDetail()
}

function toggleSidebar() {
  sidebarOpen.value = !sidebarOpen.value
}

function openDataSourceSheet() {
  sheetDataSourceOpen.value = true
}

function closeDataSourceSheet() {
  sheetDataSourceOpen.value = false
}

function isSelected(p: Partnership) {
  const s = selected.value
  if (!s) return false
  if (p.id && s.id) return p.id === s.id
  return s.oem === p.oem && getPartnershipTech(s) === getPartnershipTech(p) && s.year === p.year
}

function selectPartnership(p: Partnership) {
  selected.value = p
}

function handleRowKeydown(e: KeyboardEvent, p: Partnership) {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    selectPartnership(p)
  }
}

function closeDetail() {
  selected.value = null
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    closeDetail()
  }
}

// ── Manual import — JSON paste ────────────────────────────────────────────────

async function importJson() {
  if (!jsonPaste.value.trim()) return
  importError.value = null
  importResult.value = null
  importLoading.value = true
  try {
    let data: unknown
    try {
      data = JSON.parse(jsonPaste.value)
    } catch {
      throw new Error('Invalid JSON — check the syntax')
    }
    if (!Array.isArray(data)) throw new Error('JSON must be an array of partnership objects')
    const result = await importPartnerships(data as Partnership[], importMode.value)
    importResult.value = result
    allPartnerships.value = await fetchPartnerships()
    emit('loaded-count', allPartnerships.value.length)
  } catch (err) {
    importError.value = err instanceof Error ? err.message : 'Import failed'
  } finally {
    importLoading.value = false
  }
}

// ── Manual import — Google Sheets ─────────────────────────────────────────────

async function syncGoogleSheet() {
  if (!gdocsUrl.value.trim()) return
  sheetSyncError.value = null
  sheetSyncResult.value = null
  sheetSyncLoading.value = true
  try {
    const result = await syncSheet(gdocsUrl.value.trim())
    sheetSyncResult.value = { total: result.total }
    allPartnerships.value = await fetchPartnerships()
    emit('loaded-count', allPartnerships.value.length)
  } catch (err) {
    sheetSyncError.value = err instanceof Error ? err.message : 'Sync failed'
  } finally {
    sheetSyncLoading.value = false
  }
}

// ── Lifecycle ─────────────────────────────────────────────────────────────────

onMounted(async () => {
  window.addEventListener('keydown', onKeydown)
  updateMobile()
  window.addEventListener('resize', updateMobile)
  allPartnerships.value = await fetchPartnerships()
  loading.value = false
  emit('loaded-count', allPartnerships.value.length)
  await loadPendingItems()
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('resize', updateMobile)
})
</script>

<template>
  <section
    id="panel-tracker-inner"
    class="panel-tracker-root"
  >
    <BaseModal
      v-if="showInfoModal"
      title="Where does this data come from?"
      @close="showInfoModal = false"
    >
      <p class="info-modal-summary">
        The Partnership Tracker centralises <strong>OEM × AI partnerships</strong> across regions and technologies. Partnerships can be added manually, extracted from Signal Feed articles, or suggested automatically by AI.
      </p>
      <div class="info-modal-section">
        <span class="info-modal-section-label">How partnerships are added</span>
        <ul class="info-modal-list">
          <li><strong>Manual import</strong> — Paste a JSON array or connect a Google Sheet via the Data Source panel. The sheet must use columns: <code>oem, techPartner, type, region, year, status, description, signal</code>.</li>
          <li><strong>Signal Feed extraction (Option A)</strong> — Hover a Signal card and click <strong>+ Partnership</strong>. GPT extracts the structured fields; you review and confirm before it's saved.</li>
          <li><strong>AI auto-scan (Option B)</strong> — Each time the Signal Feed loads, articles are automatically scanned by GPT. Matches above the confidence threshold appear in the <strong>Suggestions</strong> tab for you to approve or reject. Use <em>↺ Reset scanner</em> to re-process already-seen articles.</li>
        </ul>
      </div>
      <div class="info-modal-section">
        <span class="info-modal-section-label">Data source</span>
        <ul class="info-modal-list">
          <li><strong>JSON file</strong> — Partnerships are stored in <code>partnerships.json</code> on the Railway volume. No external setup required.</li>
          <li><strong>Google Sheet (optional)</strong> — Set <code>PARTNERSHIPS_SHEET_URL</code> in Railway env vars to fetch from a CSV export instead. Cached for 24h.</li>
        </ul>
      </div>
      <p class="info-modal-note">
        Filter by type and region, combine filters, or search by name. Click a row to see the full partnership overview and Mobility Signal Intelligence assessment.
      </p>
    </BaseModal>

    <header class="p2-header">
      <div class="p2-title-row">
        <h1 class="panel-title">
          Partnership <span>Tracker</span>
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
        <span class="panel-sub">OEM × AI partnerships — 2024–2026</span>
      </div>

      <!-- Source badge + Data Source button (mobile) -->
      <div class="p2-header-row2">
        <button
          type="button"
          class="source-badge"
          :class="dataSourceSub === 'gdocs' ? 'manual-gdocs' : 'manual-json'"
          :aria-pressed="sidebarOpen || sheetDataSourceOpen"
          @click="onSourceBadgeClick()"
        >
          <span class="source-badge-dot" />
          {{ dataSourceSub === 'gdocs' ? 'MANUAL · GDOCS' : 'MANUAL · JSON' }}
        </button>
        <button
          type="button"
          class="btn-datasource p2-datasource-mobile"
          aria-label="Data Source configuration"
          @click="openDataSourceSheet()"
        >
          ⚙ Data Source
        </button>
      </div>

      <div class="p2-stats">
        <div class="p2-stat">
          <span class="n">{{ totalPartnerships }}</span>
          <span class="l">Partnerships</span>
        </div>
        <div class="p2-stat">
          <span class="n">{{ distinctOEMs }}</span>
          <span class="l">OEMs</span>
        </div>
        <div class="p2-stat">
          <span class="n">{{ distinctTechPartners }}</span>
          <span class="l">Tech partners</span>
        </div>
        <div class="p2-stat">
          <span class="n">{{ deals2026 }}</span>
          <span class="l">2026 deals</span>
        </div>
      </div>

      <!-- View switcher: Registry / Suggestions -->
      <div class="p2-view-switcher">
        <button
          type="button"
          class="view-tab"
          :class="{ active: activeView === 'registry' }"
          @click="activeView = 'registry'"
        >
          Registry
        </button>
        <button
          type="button"
          class="view-tab"
          :class="{ active: activeView === 'suggestions' }"
          @click="activeView = 'suggestions'; loadPendingItems()"
        >
          Suggestions
          <span v-if="props.isScanning" class="view-tab-badge view-tab-badge--scanning">⟳</span>
          <span v-else-if="pendingItems.length > 0 || (props.pendingCount ?? 0) > 0" class="view-tab-badge">
            {{ pendingItems.length || props.pendingCount }}
          </span>
        </button>
      </div>

      <div
        v-if="activeView === 'registry'"
        id="p2-filters"
        class="p2-filters"
        role="tablist"
        aria-label="Partnership filters"
      >
        <div class="p2-filters-pills">
          <div class="filter-group">
            <span class="filter-group-label">REGION</span>
            <button
              v-for="f in REGION_FILTERS"
              :key="f.value"
              type="button"
              class="filter-btn"
              :class="{ active: regionFilter === f.value }"
              @click="setRegionFilter(f.value)"
            >
              {{ f.label }}
            </button>
          </div>
          <div class="filter-group">
            <span class="filter-group-label">STATUS</span>
            <button
              v-for="f in STATUS_FILTERS"
              :key="f.value"
              type="button"
              class="filter-btn"
              :class="{ active: statusFilter === f.value }"
              @click="setStatusFilter(f.value)"
            >
              {{ f.label }}
            </button>
          </div>
        </div>
      </div>
    </header>

    <main class="p2-body">

      <!-- ── Suggestions view (Option B) ──────────────────────────────────── -->
      <div v-if="activeView === 'suggestions'" class="suggestions-view">
        <div class="suggestions-header">
          <span class="suggestions-title">
            AI-detected partnership suggestions
            <span v-if="pendingItems.length" class="suggestions-count">{{ pendingItems.length }}</span>
          </span>
          <div class="suggestions-header-actions">
            <button
              type="button"
              class="btn-reset-scan"
              :disabled="resetScanLoading"
              @click="onResetScan"
              title="Reset scanned URLs — articles will be re-processed on next Signal Feed load"
            >
              {{ resetScanLoading ? 'Resetting…' : '↺ Reset scanner' }}
            </button>
            <button
              v-if="pendingItems.length > 0"
              type="button"
              class="btn-approve-all"
              :disabled="approveAllLoading"
              @click="onApproveAll"
            >
              {{ approveAllLoading ? 'Approving…' : `✓ Approve all (${pendingItems.length})` }}
            </button>
          </div>
        </div>

        <div v-if="props.isScanning" class="scanning-banner">
          ⟳ Scanning articles for partnerships… (up to 30s)
        </div>

        <div v-if="pendingLoading" class="suggestions-empty">Loading suggestions…</div>
        <div v-else-if="pendingItems.length === 0 && !props.isScanning" class="suggestions-empty">
          No suggestions yet — scan runs automatically when the Signal Feed loads.
        </div>

        <div v-if="pendingItems.length > 0" class="suggestions-list">
          <div
            v-for="entry in pendingItems"
            :key="entry.id"
            class="suggestion-card"
          >
            <div class="suggestion-card-main">
              <div class="suggestion-names">
                <span class="suggestion-oem">{{ entry.partnership.oem ?? '—' }}</span>
                <span class="suggestion-sep">×</span>
                <span class="suggestion-tech">{{ entry.partnership.techPartner ?? '—' }}</span>
              </div>
              <div class="suggestion-meta">
                <span class="suggestion-badge">{{ entry.partnership.type }}</span>
                <span class="suggestion-region">{{ entry.partnership.region }}</span>
                <span class="suggestion-year">{{ entry.partnership.year }}</span>
                <span class="suggestion-status" :class="`status-${entry.partnership.status}`">{{ entry.partnership.status }}</span>
                <span class="suggestion-confidence">
                  {{ Math.round(entry.confidence * 100) }}% conf.
                  <span
                  class="conf-info"
                  aria-label="What is confidence?"
                  @mouseenter="showConfTooltip($event.currentTarget as HTMLElement)"
                  @mouseleave="hideConfTooltip"
                >ⓘ</span>
                </span>
              </div>
              <p v-if="entry.partnership.description" class="suggestion-desc">
                {{ entry.partnership.description }}
              </p>
              <div v-if="entry.sourceArticle?.title" class="suggestion-source">
                From: <a v-if="entry.sourceArticle.url" :href="entry.sourceArticle.url" target="_blank" rel="noreferrer" class="suggestion-source-link">{{ entry.sourceArticle.title }}</a>
                <span v-else>{{ entry.sourceArticle.title }}</span>
              </div>
            </div>
            <div class="suggestion-actions">
              <button
                type="button"
                class="btn-approve"
                :disabled="pendingActionLoading === entry.id"
                @click="onApprove(entry)"
              >
                {{ pendingActionLoading === entry.id ? '…' : '✓' }}
              </button>
              <button
                type="button"
                class="btn-reject"
                :disabled="pendingActionLoading === entry.id"
                @click="onReject(entry)"
              >
                ✕
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- ── Registry view (default) ─────────────────────────────────────── -->
      <template v-if="activeView === 'registry'">

      <!-- Desktop: left sidebar (Data Source + Filter by Type) -->
      <aside
        class="p2-sidebar"
        :class="{ open: sidebarOpen }"
        aria-label="Data source and filters"
      >
        <div class="sidebar-section">
          <div class="sidebar-section-title">Data Source</div>
          <div class="sidebar-mode-content">
            <div class="sub-tabs">
              <button
                type="button"
                class="sub-tab"
                :class="{ active: dataSourceSub === 'json' }"
                @click="dataSourceSub = 'json'"
              >
                JSON
              </button>
              <button
                type="button"
                class="sub-tab"
                :class="{ active: dataSourceSub === 'gdocs' }"
                @click="dataSourceSub = 'gdocs'"
              >
                Google Docs
              </button>
            </div>
            <div v-show="dataSourceSub === 'json'">
              <div class="import-mode-row">
                <span class="form-label">Mode</span>
                <div class="import-mode-btns">
                  <button
                    type="button"
                    class="mode-btn"
                    :class="{ active: importMode === 'merge' }"
                    @click="importMode = 'merge'"
                  >
                    Merge
                  </button>
                  <button
                    type="button"
                    class="mode-btn"
                    :class="{ active: importMode === 'replace' }"
                    @click="importMode = 'replace'"
                  >
                    Replace all
                  </button>
                </div>
              </div>
              <label class="form-label">Paste JSON array</label>
              <textarea
                v-model="jsonPaste"
                class="form-textarea"
                placeholder='[{"oem":"Volkswagen","techPartner":"OpenAI",...}]'
                rows="4"
              />
              <div
                v-if="importResult"
                class="feedback-success"
              >
                ✓ +{{ importResult.added }} added, {{ importResult.skipped }} skipped — {{ importResult.total }} total
              </div>
              <div
                v-if="importError"
                class="feedback-error"
              >
                ✗ {{ importError }}
              </div>
              <button
                type="button"
                class="btn-primary"
                :disabled="importLoading || !jsonPaste.trim()"
                @click="importJson()"
              >
                {{ importLoading ? 'Importing…' : 'Import Partnerships →' }}
              </button>
            </div>
            <div
              v-show="dataSourceSub === 'gdocs'"
              class="sidebar-gdocs"
            >
              <p class="form-hint">
                Connect a Google Sheet. Columns must match the schema: <span class="form-hint-key">oem, techPartner, type, region, year, status, description, signal.</span>
              </p>
              <label class="form-label">Google Sheets CSV export URL</label>
              <input
                v-model="gdocsUrl"
                class="form-input"
                type="text"
                placeholder="https://docs.google.com/spreadsheets/d/…/export?format=csv"
              >
              <div class="schema-preview">
                <span class="key">oem:</span> <span class="val">"Volkswagen"</span><br>
                <span class="key">techPartner:</span> <span class="val">"OpenAI"</span><br>
                <span class="key">type:</span> <span class="val">"Voice AI"</span><br>
                <span class="key">region:</span> <span class="val">"Europe"</span><br>
                <span class="key">year:</span> <span class="val">2024</span><br>
                <span class="key">status:</span> <span class="val">"Active"</span>
              </div>
              <div
                v-if="sheetSyncResult"
                class="feedback-success"
              >
                ✓ Synced {{ sheetSyncResult.total }} partnerships from sheet
              </div>
              <div
                v-if="sheetSyncError"
                class="feedback-error"
              >
                ✗ {{ sheetSyncError }}
              </div>
              <button
                type="button"
                class="btn-primary"
                :disabled="sheetSyncLoading || !gdocsUrl.trim()"
                @click="syncGoogleSheet()"
              >
                {{ sheetSyncLoading ? 'Syncing…' : 'Connect &amp; Sync →' }}
              </button>
            </div>
          </div>
        </div>

        <div class="sidebar-section">
          <div class="sidebar-section-title">Filter by Type</div>
          <div class="type-filter-list">
            <button
              v-for="f in TYPE_FILTERS"
              :key="f.value"
              type="button"
              class="type-filter-row"
              :class="{ active: typeFilter === f.value }"
              @click="setTypeFilter(f.value)"
            >
              <span class="type-filter-name">{{ f.label }}</span>
              <span class="type-filter-count">{{ typeCounts[f.value] ?? 0 }}</span>
            </button>
          </div>
        </div>
      </aside>

      <!-- Overlay to close detail / data source sheet on mobile -->
      <div
        class="detail-panel-overlay sheet-overlay"
        :class="{ visible: (!!selected || sheetDataSourceOpen) && isMobile }"
        aria-hidden="true"
        @click="closeDetail(); closeDataSourceSheet()"
      />

      <div class="tracker-table">
        <!-- Selection action bar -->
        <div
          v-if="someChecked"
          class="selection-bar"
        >
          <span class="selection-count">{{ selectedIds.size }} selected</span>
          <div class="selection-actions">
            <span
              v-if="deleteError"
              class="selection-error"
            >✗ {{ deleteError }}</span>
            <button
              type="button"
              class="btn-delete-sel"
              :disabled="deleteLoading"
              @click="deleteSelected()"
            >
              {{ deleteLoading ? 'Deleting…' : `Delete ${selectedIds.size}` }}
            </button>
            <button
              type="button"
              class="btn-clear-sel"
              @click="clearSelection()"
            >
              Cancel
            </button>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th class="td-check">
                <input
                  type="checkbox"
                  :checked="allFilteredChecked"
                  @change="toggleSelectAll()"
                >
              </th>
              <th>OEM</th>
              <th>Tech Partner</th>
              <th>Type</th>
              <th>Region</th>
              <th>Year</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading">
              <td
                colspan="7"
                class="td-empty"
              >
                Loading partnerships…
              </td>
            </tr>
            <tr v-else-if="filteredPartnerships.length === 0">
              <td
                colspan="7"
                class="td-empty"
              >
                No partnerships match this filter.
              </td>
            </tr>
            <template v-else>
              <tr
                v-for="p in filteredPartnerships"
                :key="p.id ?? `${p.oem}-${getPartnershipTech(p)}-${p.year}`"
                :class="{ selected: isSelected(p), checked: isChecked(p) }"
                tabindex="0"
                role="button"
                @click="selectPartnership(p)"
                @keydown="handleRowKeydown($event, p)"
              >
                <td
                  class="td-check"
                  @click.stop
                >
                  <input
                    type="checkbox"
                    :checked="isChecked(p)"
                    @change="toggleSelect(p)"
                  >
                </td>
                <td class="td-oem">
                  {{ p.oem }}
                </td>
                <td class="td-tech">
                  {{ getPartnershipTech(p) }}
                </td>
                <td class="td-type">
                  {{ p.type }}
                </td>
                <td class="td-region">
                  <span>{{ p.region }}</span>
                </td>
                <td class="td-year">
                  {{ p.year }}
                </td>
                <td>
                  <span
                    class="status-badge"
                    :class="`status-${p.status}`"
                  >
                    {{ p.status }}
                  </span>
                </td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>

      <div class="tracker-cards-mobile">
        <template v-if="loading">
          <div class="td-empty tracker-cards-empty">
            Loading partnerships…
          </div>
        </template>
        <template v-else-if="filteredPartnerships.length === 0">
          <div class="td-empty tracker-cards-empty">
            No partnerships match this filter.
          </div>
        </template>
        <template v-else>
          <div
            v-for="p in filteredPartnerships"
            :key="p.id ?? `card-${p.oem}-${getPartnershipTech(p)}-${p.year}`"
            class="partnership-card"
            :class="{ selected: isSelected(p) }"
            @click="selectPartnership(p)"
          >
            <div class="partnership-card-header">
              <div class="partnership-card-names">
                <div class="partnership-card-oem">{{ p.oem }}</div>
                <div class="partnership-card-tech">
                  × {{ getPartnershipTech(p) }}
                </div>
              </div>
              <span
                class="status-badge"
                :class="`status-${p.status}`"
              >
                {{ p.status }}
              </span>
            </div>
            <div class="partnership-card-meta">
              <span class="partnership-type-badge">{{ p.type }}</span>
              <span class="card-meta-text">{{ p.region }} · {{ p.year }}</span>
            </div>
          </div>
        </template>
      </div>

      <aside
        id="detail-panel"
        class="detail-panel"
        :class="{ open: !!selected }"
        aria-label="Partnership detail"
      >
        <div
          v-if="selected"
          id="detail-inner"
          class="detail-inner"
        >
          <div class="detail-header">
            <button
              type="button"
              class="detail-close-btn"
              aria-label="Fermer"
              @click="closeDetail"
            >
              ×
            </button>
            <h2 class="detail-oem">
              {{ selected.oem }}
            </h2>
            <p class="detail-tech-line">
              <span
                class="detail-tech-sep"
                aria-hidden="true"
              >×</span>
              <span class="detail-tech">{{ getPartnershipTech(selected) }}</span>
            </p>
          </div>

          <div class="detail-meta-grid">
            <div class="detail-field">
              <div class="detail-label">TYPE</div>
              <div class="detail-val">
                {{ selected.type }}
              </div>
            </div>
            <div class="detail-field">
              <div class="detail-label">REGION</div>
              <div class="detail-val">
                {{ selected.region }}
              </div>
            </div>
            <div class="detail-field">
              <div class="detail-label">SINCE</div>
              <div class="detail-val">
                {{ selected.year }}
              </div>
            </div>
            <div class="detail-field">
              <div class="detail-label">STATUS</div>
              <div class="detail-val">
                <span
                  class="status-badge"
                  :class="`status-${selected.status}`"
                >
                  {{ selected.status }}
                </span>
              </div>
            </div>
          </div>

          <section class="detail-section">
            <h3 class="detail-section-title">PARTNERSHIP OVERVIEW</h3>
            <p class="detail-desc">
              {{ getPartnershipDesc(selected) }}
            </p>
            <p
              v-if="selected.source"
              class="detail-source"
            >
              <span class="detail-source-label">Source:</span> {{ selected.source }}
            </p>
          </section>

          <section class="detail-assessment-block">
            <h3 class="detail-assessment-title">MOBILITY SIGNAL INTELLIGENCE ASSESSMENT</h3>
            <p class="detail-assessment-text">
              {{ selected.signal ?? ASSESSMENT_BY_TYPE[selected.type] ?? '' }}
            </p>
            <div class="detail-assessment-actions">
              <button
                type="button"
                class="detail-action-btn detail-action-opportunity"
              >
                Opportunity
              </button>
              <button
                type="button"
                class="detail-action-btn detail-action-monitor"
              >
                Monitor
              </button>
            </div>
          </section>
        </div>
      </aside>
      </template><!-- end registry view -->
    </main>

    <!-- Data Source bottom sheet (mobile) -->
    <div
      class="bottom-sheet bottom-sheet-datasource"
      :class="{ open: sheetDataSourceOpen }"
      aria-label="Data Source configuration"
    >
      <div class="bottom-sheet-handle" />
      <div class="ds-inner">
        <div class="ds-title">
          Data Source
          <button
            type="button"
            class="ds-close"
            aria-label="Fermer"
            @click="closeDataSourceSheet()"
          >
            ×
          </button>
        </div>
        <div
          class="sidebar-mode-content"
        >
          <div class="sub-tabs">
            <button
              type="button"
              class="sub-tab"
              :class="{ active: dataSourceSub === 'json' }"
              @click="dataSourceSub = 'json'"
            >
              JSON
            </button>
            <button
              type="button"
              class="sub-tab"
              :class="{ active: dataSourceSub === 'gdocs' }"
              @click="dataSourceSub = 'gdocs'"
            >
              Google Docs
            </button>
          </div>
          <div v-show="dataSourceSub === 'json'">
            <div class="import-mode-row">
              <span class="form-label">Mode</span>
              <div class="import-mode-btns">
                <button
                  type="button"
                  class="mode-btn"
                  :class="{ active: importMode === 'merge' }"
                  @click="importMode = 'merge'"
                >
                  Merge
                </button>
                <button
                  type="button"
                  class="mode-btn"
                  :class="{ active: importMode === 'replace' }"
                  @click="importMode = 'replace'"
                >
                  Replace all
                </button>
              </div>
            </div>
            <label class="form-label">Paste JSON array</label>
            <textarea
              v-model="jsonPaste"
              class="form-textarea"
              placeholder='[{"oem":"Volkswagen","techPartner":"OpenAI",...}]'
              rows="4"
            />
            <div
              v-if="importResult"
              class="feedback-success"
            >
              ✓ +{{ importResult.added }} added, {{ importResult.skipped }} skipped — {{ importResult.total }} total
            </div>
            <div
              v-if="importError"
              class="feedback-error"
            >
              ✗ {{ importError }}
            </div>
            <button
              type="button"
              class="btn-primary"
              :disabled="importLoading || !jsonPaste.trim()"
              @click="importJson()"
            >
              {{ importLoading ? 'Importing…' : 'Import Partnerships →' }}
            </button>
          </div>
          <div v-show="dataSourceSub === 'gdocs'">
            <p class="form-hint">
              Connect a Google Sheet with columns: <span class="form-hint-key">oem, techPartner, type, region, year, status, description, signal.</span>
            </p>
            <label class="form-label">Google Sheets CSV export URL</label>
            <input
              v-model="gdocsUrl"
              class="form-input"
              type="text"
              placeholder="https://docs.google.com/spreadsheets/d/…/export?format=csv"
            >
            <div class="schema-preview">
              <span class="key">oem:</span> <span class="val">"Volkswagen"</span><br>
              <span class="key">techPartner:</span> <span class="val">"OpenAI"</span><br>
              <span class="key">type:</span> <span class="val">"Voice AI"</span><br>
              <span class="key">region:</span> <span class="val">"Europe"</span><br>
              <span class="key">year:</span> <span class="val">2024</span><br>
              <span class="key">status:</span> <span class="val">"Active"</span>
            </div>
            <div
              v-if="sheetSyncResult"
              class="feedback-success"
            >
              ✓ Synced {{ sheetSyncResult.total }} partnerships from sheet
            </div>
            <div
              v-if="sheetSyncError"
              class="feedback-error"
            >
              ✗ {{ sheetSyncError }}
            </div>
            <button
              type="button"
              class="btn-primary"
              :disabled="sheetSyncLoading || !gdocsUrl.trim()"
              @click="syncGoogleSheet()"
            >
              {{ sheetSyncLoading ? 'Syncing…' : 'Connect &amp; Sync →' }}
            </button>
          </div>
        </div>
      </div>
    </div>

  </section>

  <Teleport to="body">
    <span
      v-show="confTooltipVisible"
      class="conf-tooltip conf-tooltip--teleported"
      :style="{ left: confTooltipPos.left + 'px', top: confTooltipPos.top + 'px' }"
    >
      AI confidence that this article describes a real OEM × tech partnership. Below 60%: indirect or ambiguous mention. Above 80%: clearly announced partnership.
    </span>
  </Teleport>

  <AppToast :toast="toast" />
</template>

<style scoped>
.info-btn {
  flex-shrink: 0;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 1px solid var(--cyan2, #0ac);
  background: rgba(1, 200, 255, 0.88);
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
  background: rgba(0, 200, 255, 0.18);
  border-color: var(--cyan2, #0ac);
}

.info-modal-summary {
  font-size: 13px;
  color: var(--text2);
  line-height: 1.7;
}

.info-modal-section-label {
  font-family: var(--font-m);
  font-size: 9px;
  letter-spacing: 1.5px;
  text-transform: uppercase;
  color: var(--text2);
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

.panel-tracker-root {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.p2-filters .filter-group {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.p2-filters .filter-group + .filter-group {
  margin-left: 20px;
  padding-left: 20px;
  border-left: 1px solid var(--border-hi, rgba(255, 255, 255, 0.2));
}

.p2-filters .filter-group .filter-group-label {
  flex-shrink: 0;
  margin-right: 4px;
}

.filter-group-label {
  font-family: var(--font-m);
  font-size: 9px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--text2, rgba(255, 255, 255, 0.6));
}

.td-empty {
  padding: 16px;
  font-family: var(--font-m);
  font-size: 11px;
  color: var(--text2);
  text-align: center;
}

.detail-meta-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px 20px;
}

.detail-source {
  font-size: 12px;
  color: var(--text2, rgba(255, 255, 255, 0.6));
  margin-top: 8px;
}

.detail-source-label {
  font-family: var(--font-m);
  font-weight: 600;
  margin-right: 4px;
}

.auto-dot {
  display: inline-block;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--opp);
  margin-right: 6px;
  vertical-align: middle;
  opacity: 0.8;
}

/* ── Agent-source indicators (card view) ──────────────────────────── */

/* "⚡ agent" badge on partnership cards */
.agent-tag {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 9px;
  font-family: var(--font-m);
  letter-spacing: 0.04em;
  color: var(--opp);
  background: rgba(0, 230, 118, 0.10);
  border: 1px solid rgba(0, 230, 118, 0.25);
  border-radius: 3px;
  padding: 1px 5px;
  line-height: 1.4;
}

/* Tech partner name color shift on agent-enriched cards */
.agent-source {
  color: var(--opp);
  opacity: 0.85;
}

.btn-close-overlay {
  width: auto;
  padding: 8px 20px;
}

/* ── Import / sync feedback ─────────────────────────────────────────── */

.feedback-success {
  font-size: 11px;
  color: var(--opp, #00e676);
  padding: 6px 8px;
  background: rgba(0, 230, 118, 0.08);
  border: 1px solid rgba(0, 230, 118, 0.2);
  border-radius: 4px;
  margin-bottom: 8px;
  font-family: var(--font-m);
}

.feedback-error {
  font-size: 11px;
  color: var(--risk, #ff5252);
  padding: 6px 8px;
  background: rgba(255, 82, 82, 0.08);
  border: 1px solid rgba(255, 82, 82, 0.2);
  border-radius: 4px;
  margin-bottom: 8px;
  font-family: var(--font-m);
}

/* ── Config read-only value ─────────────────────────────────────────── */

.config-val {
  font-family: var(--font-m);
  font-size: 11px;
  color: var(--text2, rgba(255, 255, 255, 0.6));
  letter-spacing: 0.05em;
}

/* ── Run step sub-text (per-source breakdown, confidence info) ────── */

.run-step-sub {
  display: block;
  font-size: 10px;
  color: var(--text2, rgba(255, 255, 255, 0.45));
  margin-top: 2px;
  font-family: var(--font-m);
  letter-spacing: 0.03em;
}

/* ── Run step states ────────────────────────────────────────────────── */

.run-step.active .run-step-icon {
  opacity: 1;
}

.run-step.active .run-step-label {
  color: var(--cyan2, #0ac);
}

.run-step.active .run-step-result {
  color: var(--cyan2, #0ac);
}

.run-result-pending {
  color: var(--text2, rgba(255, 255, 255, 0.6));
}

.run-result-error {
  color: var(--risk, #ff5252);
}

.run-step-result-error {
  color: var(--risk, #ff5252);
}

/* ── Queries section ──────────────────────────────────────────────────────── */

.queries-section {
  margin-top: 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.queries-section-header {
  display: flex;
  align-items: center;
  gap: 8px;
}

.queries-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.query-item {
  display: flex;
  align-items: center;
  gap: 8px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid var(--border);
  border-radius: 4px;
  padding: 5px 8px;
}

.query-number {
  flex-shrink: 0;
  font-family: var(--font-m);
  font-size: 9px;
  font-weight: 600;
  color: var(--text2);
  opacity: 0.5;
  min-width: 18px;
}

.query-text {
  font-family: var(--font-m);
  font-size: 10px;
  color: var(--text2);
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.query-remove {
  flex-shrink: 0;
  background: transparent;
  border: none;
  color: var(--text2);
  font-size: 14px;
  cursor: pointer;
  padding: 0 2px;
  line-height: 1;
  transition: color 0.15s;
}

.query-remove:hover:not(:disabled) {
  color: var(--risk, #ff5252);
}

.query-remove:disabled {
  opacity: 0.4;
  cursor: default;
}

.query-add-row {
  display: flex;
  gap: 6px;
}

.query-input {
  flex: 1;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid var(--border);
  border-radius: 4px;
  color: var(--text);
  font-family: var(--font-m);
  font-size: 10px;
  padding: 5px 8px;
  outline: none;
  transition: border-color 0.15s;
}

.query-input:focus {
  border-color: var(--cyan2, #0ac);
}

.query-input::placeholder {
  color: var(--text3, var(--text2));
  opacity: 0.6;
}

.query-add-btn {
  font-family: var(--font-m);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 1px;
  padding: 5px 10px;
  border-radius: 4px;
  border: 1px solid var(--border-hi);
  background: rgba(0, 200, 255, 0.08);
  color: var(--cyan2, #0ac);
  cursor: pointer;
  transition: background 0.15s;
  white-space: nowrap;
}

.query-add-btn:hover:not(:disabled) {
  background: rgba(0, 200, 255, 0.16);
}

.query-add-btn:disabled {
  opacity: 0.4;
  cursor: default;
}

.query-actions {
  display: flex;
  gap: 6px;
}

.query-save-btn,
.query-reset-btn {
  font-family: var(--font-m);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 1px;
  padding: 5px 10px;
  border-radius: 4px;
  cursor: pointer;
  transition: background 0.15s, opacity 0.15s;
}

.query-save-btn {
  border: 1px solid var(--border-hi);
  background: rgba(0, 255, 136, 0.08);
  color: var(--green2, #0f6);
}

.query-save-btn:hover:not(:disabled) {
  background: rgba(0, 255, 136, 0.16);
}

.query-save-btn--success {
  background: rgba(0, 255, 136, 0.2) !important;
  color: var(--green2, #0f6) !important;
}

.query-save-btn--error {
  background: rgba(255, 82, 82, 0.12) !important;
  border-color: rgba(255, 82, 82, 0.4) !important;
  color: var(--risk, #ff5252) !important;
}

.query-reset-btn {
  border: 1px solid var(--border);
  background: transparent;
  color: var(--text2);
}

.query-reset-btn:hover:not(:disabled) {
  border-color: var(--border-hi);
  color: var(--text);
}

.query-save-btn:disabled,
.query-reset-btn:disabled {
  opacity: 0.4;
  cursor: default;
}

/* ── Checkbox column ──────────────────────────────────────────────────────────── */

.td-check {
  width: 32px;
  min-width: 32px;
  padding: 0 8px !important;
  text-align: center;
}

.td-check input[type='checkbox'] {
  width: 14px;
  height: 14px;
  cursor: pointer;
  accent-color: var(--cyan2, #0ac);
  flex-shrink: 0;
}

tr.checked td {
  background: rgba(0, 200, 255, 0.04);
}

/* ── Selection bar ────────────────────────────────────────────────────────────── */

.selection-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 7px 12px;
  background: rgba(0, 200, 255, 0.06);
  border-bottom: 1px solid rgba(0, 200, 255, 0.15);
}

.selection-count {
  font-family: var(--font-m);
  font-size: 11px;
  font-weight: 600;
  color: var(--cyan2, #0ac);
  flex-shrink: 0;
}

.selection-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

.selection-error {
  font-size: 11px;
  color: var(--risk, #ff5252);
  font-family: var(--font-m);
}

.btn-delete-sel {
  font-family: var(--font-m);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.05em;
  padding: 5px 12px;
  border-radius: 4px;
  border: 1px solid rgba(255, 82, 82, 0.4);
  background: rgba(255, 82, 82, 0.1);
  color: var(--risk, #ff5252);
  cursor: pointer;
  transition: background 0.15s;
}

.btn-delete-sel:hover:not(:disabled) {
  background: rgba(255, 82, 82, 0.22);
}

.btn-delete-sel:disabled {
  opacity: 0.5;
  cursor: default;
}

.btn-clear-sel {
  font-family: var(--font-m);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.05em;
  padding: 5px 10px;
  border-radius: 4px;
  border: 1px solid var(--border);
  background: transparent;
  color: var(--text2);
  cursor: pointer;
  transition: border-color 0.15s, color 0.15s;
}

.btn-clear-sel:hover {
  border-color: var(--border-hi);
  color: var(--text);
}

/* ── Import mode selector ─────────────────────────────────────────────────────── */

.import-mode-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.import-mode-btns {
  display: flex;
  gap: 4px;
}

.mode-btn {
  font-family: var(--font-m);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.05em;
  padding: 4px 10px;
  border-radius: 4px;
  border: 1px solid var(--border);
  background: transparent;
  color: var(--text2);
  cursor: pointer;
  transition: all 0.15s;
}

.mode-btn:hover {
  border-color: var(--border-hi);
  color: var(--text);
}

.mode-btn.active {
  border-color: var(--cyan2, #0ac);
  background: rgba(0, 200, 255, 0.1);
  color: var(--cyan2, #0ac);
}

/* ── View switcher (Registry / Suggestions) ───────────────────────────────── */

.p2-view-switcher {
  display: flex;
  gap: 4px;
  padding: 0 0 12px;
}

.view-tab {
  display: flex;
  align-items: center;
  gap: 6px;
  font-family: var(--font-m);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  padding: 5px 14px;
  border-radius: 4px;
  border: 1px solid var(--border);
  background: transparent;
  color: var(--text2);
  cursor: pointer;
  transition: all 0.15s;
}

.view-tab:hover {
  border-color: var(--border-hi);
  color: var(--text);
}

.view-tab.active {
  border-color: var(--cyan2, #0ac);
  background: rgba(0, 200, 255, 0.08);
  color: var(--cyan2, #0ac);
}

.view-tab-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 8px;
  background: var(--cyan2, #0ac);
  color: #000;
  font-size: 9px;
  font-weight: 700;
  line-height: 1;
}
.view-tab-badge--scanning {
  background: #ffaa00;
  animation: spin 1s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }
.suggestions-empty--scanning { color: #ffaa00; }

.scanning-banner {
  font-family: var(--font-m);
  font-size: 10px;
  letter-spacing: 0.5px;
  color: #ffaa00;
  background: rgba(255, 170, 0, 0.07);
  border: 1px solid rgba(255, 170, 0, 0.2);
  border-radius: 4px;
  padding: 7px 12px;
  margin: 0 16px 12px;
  animation: pulse-opacity 1.5s ease-in-out infinite;
}
@keyframes pulse-opacity {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}

/* ── Suggestions view ─────────────────────────────────────────────────────── */

.suggestions-view {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 0 16px 24px;
  min-height: 200px;
  overflow-y: auto;
  flex: 1;
}

.suggestions-header {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  padding-top: 4px;
}

.suggestions-header-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-left: auto;
}

.suggestions-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-family: var(--font-m);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--text2);
}

.suggestions-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: rgba(0, 200, 255, 0.15);
  color: var(--cyan2, #0ac);
  font-size: 10px;
  font-weight: 700;
}

.btn-approve-all {
  font-family: var(--font-m);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.06em;
  padding: 5px 14px;
  border-radius: 4px;
  border: 1px solid rgba(0, 230, 118, 0.4);
  background: rgba(0, 230, 118, 0.08);
  color: var(--opp, #00e676);
  cursor: pointer;
  transition: background 0.15s;
  white-space: nowrap;
}

.btn-approve-all:hover:not(:disabled) {
  background: rgba(0, 230, 118, 0.18);
}

.btn-approve-all:disabled {
  opacity: 0.5;
  cursor: default;
}

.btn-reset-scan {
  font-family: var(--font-m);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.5px;
  padding: 5px 10px;
  border-radius: 4px;
  cursor: pointer;
  border: 1px solid rgba(255, 170, 0, 0.3);
  background: rgba(255, 170, 0, 0.06);
  color: #ffaa00;
  white-space: nowrap;
}
.btn-reset-scan:hover:not(:disabled) { background: rgba(255, 170, 0, 0.14); }
.btn-reset-scan:disabled { opacity: 0.5; cursor: default; }

.suggestions-empty {
  font-family: var(--font-m);
  font-size: 11px;
  color: var(--text2);
  text-align: center;
  padding: 32px 0;
  opacity: 0.7;
}

.suggestions-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.suggestion-card {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 12px 14px;
  transition: border-color 0.15s;
}

.suggestion-card:hover {
  border-color: var(--border-hi);
}

.suggestion-card-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.suggestion-names {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.suggestion-oem {
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
}

.suggestion-sep {
  font-size: 13px;
  color: var(--text2);
  opacity: 0.5;
}

.suggestion-tech {
  font-size: 13px;
  font-weight: 600;
  color: var(--cyan2, #0ac);
}

.suggestion-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.suggestion-badge {
  font-family: var(--font-m);
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  padding: 2px 6px;
  border-radius: 3px;
  background: rgba(0, 200, 255, 0.12);
  color: var(--cyan2, #0ac);
  border: 1px solid rgba(0, 200, 255, 0.2);
}

.suggestion-region,
.suggestion-year {
  font-family: var(--font-m);
  font-size: 10px;
  color: var(--text2);
}

.suggestion-status {
  font-family: var(--font-m);
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  padding: 2px 6px;
  border-radius: 3px;
}

.suggestion-confidence {
  font-family: var(--font-m);
  font-size: 9px;
  color: var(--text2);
  opacity: 0.7;
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 3px;
}
.conf-info {
  position: relative;
  cursor: default;
  font-size: 10px;
  opacity: 0.6;
  line-height: 1;
  z-index: 9999;
}
.conf-info:hover { opacity: 1; }
.conf-tooltip--teleported {
  position: fixed;
  width: 200px;
  background: #05050c;
  border: 1px solid rgba(255,255,255,0.2);
  border-radius: 5px;
  padding: 8px 10px;
  font-size: 10px;
  color: var(--text2);
  line-height: 1.5;
  white-space: normal;
  z-index: 99999;
  pointer-events: none;
  transform: translate(-50%, calc(-100% - 8px));
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5);
}

.suggestion-desc {
  font-size: 11px;
  color: var(--text2);
  line-height: 1.5;
  margin: 0;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.suggestion-source {
  font-family: var(--font-m);
  font-size: 10px;
  color: var(--text2);
  opacity: 0.7;
}

.suggestion-source-link {
  color: var(--cyan2, #0ac);
  text-decoration: none;
  opacity: 0.85;
}

.suggestion-source-link:hover {
  text-decoration: underline;
  opacity: 1;
}

.suggestion-actions {
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex-shrink: 0;
}

.btn-approve,
.btn-reject {
  width: 30px;
  height: 30px;
  border-radius: 4px;
  border: 1px solid;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.15s;
}

.btn-approve {
  border-color: rgba(0, 230, 118, 0.4);
  background: rgba(0, 230, 118, 0.08);
  color: var(--opp, #00e676);
}

.btn-approve:hover:not(:disabled) {
  background: rgba(0, 230, 118, 0.2);
}

.btn-reject {
  border-color: rgba(255, 82, 82, 0.3);
  background: rgba(255, 82, 82, 0.06);
  color: var(--risk, #ff5252);
}

.btn-reject:hover:not(:disabled) {
  background: rgba(255, 82, 82, 0.18);
}

.btn-approve:disabled,
.btn-reject:disabled {
  opacity: 0.4;
  cursor: default;
}

</style>
