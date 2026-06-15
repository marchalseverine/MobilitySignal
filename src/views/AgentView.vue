<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import {
  fetchAgentConfig,
  saveAgentConfig,
  setAgentActive,
  triggerAgentRun,
  fetchAgentStatus,
  fetchHistory,
  fetchRun,
  fetchRunBrief,
  type AgentWatchlist,
  type HistoryRun,
} from '../services/agentService'
import { useToast } from '../composables/useToast'
import AppToast from '../components/AppToast.vue'
import BaseModal from '../components/BaseModal.vue'
import { renderMarkdownSafe } from '../utils/markdown'

const SCHEDULE_PRESETS = [
  { id: 'daily', label: 'Daily', time: 'Mon–Fri · 07:00', cron: '0 7 * * 1-5' },
  { id: 'twice', label: '2× Daily', time: 'Mon–Fri · 07:00 + 15:00', cron: '0 7,15 * * 1-5' },
  { id: 'weekly', label: 'Weekly', time: 'Monday · 08:00', cron: '0 8 * * 1' },
  { id: 'custom', label: 'Custom', time: 'cron expression', cron: '' },
] as const

const QUERY_PRESETS = [
  { id: 'oem-genai', label: 'OEM & generative AI', query: 'automotive OEM generative AI 2026' },
  { id: 'carplay-ai', label: 'CarPlay & infotainment AI', query: 'CarPlay infotainment AI assistant' },
  { id: 'ev-ai', label: 'EV & artificial intelligence', query: 'EV electric vehicle artificial intelligence' },
  { id: 'dealership-agent', label: 'Dealership AI agent', query: 'automotive dealership AI agent' },
  { id: 'adas-partnership', label: 'ADAS & autonomous driving', query: 'ADAS autonomous driving partnership' },
  { id: 'tesla-autopilot', label: 'Tesla / Autopilot', query: 'Tesla Autopilot FSD robotaxi' },
  { id: 'ev-battery', label: 'EV battery & charging', query: 'electric vehicle battery charging infrastructure' },
  { id: 'connected-car', label: 'Connected car & software', query: 'connected car software OTA' },
]

// Config state (left column)
const watchlist = ref<AgentWatchlist | null>(null)
const schedulePreset = ref<string>('daily')
/** Human-friendly custom schedule (used when preset is "custom"). */
const customDays = ref<'weekdays' | 'weekend' | 'everyday'>('weekdays')
const customTime = ref('09:00')
const customSecondRun = ref(false)
const customTime2 = ref('15:00')
const customScheduleModalOpen = ref(false)

function selectSchedule(preset: (typeof SCHEDULE_PRESETS)[number]) {
  schedulePreset.value = preset.id
  if (preset.id === 'custom') {
    customScheduleModalOpen.value = true
  } else {
    customScheduleModalOpen.value = false
  }
}

function closeCustomScheduleModal() {
  customScheduleModalOpen.value = false
}

/** Human-readable summary for the Custom button when selected (e.g. "Mon–Fri · 09:00 + 15:00"). */
const customScheduleSummary = computed(() => {
  const days = customDays.value === 'weekdays' ? 'Mon–Fri' : customDays.value === 'weekend' ? 'Sat–Sun' : 'Every day'
  const t1 = customTime.value || '09:00'
  if (customSecondRun.value && customTime2.value) {
    return `${days} · ${t1} + ${customTime2.value}`
  }
  return `${days} · ${t1}`
})

/** Build cron expression from custom schedule choices. */
function cronFromCustom(): string {
  const dow = customDays.value === 'weekdays' ? '1-5' : customDays.value === 'weekend' ? '0,6' : '*'
  const [h1, m1] = customTime.value.split(':').map(Number)
  const min1 = m1 || 0
  if (!customSecondRun.value || !customTime2.value.trim()) {
    return `${min1} ${h1} * * ${dow}`
  }
  const [h2, m2] = customTime2.value.split(':').map(Number)
  const min2 = m2 ?? 0
  if (min1 === min2) {
    return `${min1} ${h1},${h2} * * ${dow}`
  }
  return `${min1} ${h1} * * ${dow}`
}

/** Parse saved cron into custom fields (for loadConfig). Handles common patterns. */
function customFromCron(cron: string) {
  const parts = cron.trim().split(/\s+/)
  if (parts.length < 5) return
  const [minStr, hourStr, , , dow] = parts
  const min = parseInt(minStr || '0', 10)
  const hours = (hourStr || '').split(',').map((h) => parseInt(h, 10)).filter((n) => !Number.isNaN(n))
  if (hours.length === 0) return
  customTime.value = `${String(hours[0]).padStart(2, '0')}:${String(min).padStart(2, '0')}`
  customSecondRun.value = hours.length >= 2
  customTime2.value = hours.length >= 2 ? `${String(hours[1]).padStart(2, '0')}:${String(min).padStart(2, '0')}` : '15:00'
  if (dow === '*') customDays.value = 'everyday'
  else if (dow === '0,6' || dow === '6,0') customDays.value = 'weekend'
  else customDays.value = 'weekdays'
}
const queries = ref<string[]>([])
const selectedQueryPreset = ref<string>('')
const classifications = ref<Record<string, boolean>>({ OPP: true, RISK: true, WATCH: false })
const minImpact = ref<string>('HIGH')
const minSignals = ref(3)
const emailEnabled = ref(true)
const emailRecipients = ref('intelligence@mobilitysignal.example.com')
const slackEnabled = ref(false)
const slackWebhook = ref('')
const webhookEnabled = ref(false)
const webhookUrl = ref('')
const claudeApiKey = ref('')
const saving = ref(false)
const { toast, show: showToast, clear: clearToast } = useToast()

// Agent toggle & status
const agentActive = ref(false)
/** Next run date from backend (used when preset is 'custom' or for fallback) */
const nextRunFromApi = ref<string | null>(null)

/**
 * Compute next run time from the currently selected schedule preset (local time).
 * So "Next run" updates as soon as the user changes the schedule, without saving.
 */
function getNextRunForPreset(presetId: string): Date | null {
  const now = new Date()
  const weekday = now.getDay() // 0 = Sun, 1 = Mon, ..., 6 = Sat
  const monFri = weekday >= 1 && weekday <= 5

  if (presetId === 'daily') {
    const next = new Date(now)
    next.setHours(7, 0, 0, 0)
    if (next <= now || !monFri) {
      next.setDate(next.getDate() + 1)
      while (next.getDay() === 0 || next.getDay() === 6) next.setDate(next.getDate() + 1)
    }
    return next
  }
  if (presetId === 'twice') {
    const at7 = new Date(now)
    at7.setHours(7, 0, 0, 0)
    const at15 = new Date(now)
    at15.setHours(15, 0, 0, 0)
    if (!monFri) {
      at7.setDate(at7.getDate() + 1)
      while (at7.getDay() === 0 || at7.getDay() === 6) at7.setDate(at7.getDate() + 1)
      at15.setTime(at7.getTime())
      at15.setHours(15, 0, 0, 0)
      return at7.getTime() < at15.getTime() ? at7 : at15
    }
    if (now < at7) return at7
    if (now < at15) return at15
    const next = new Date(now)
    next.setDate(next.getDate() + 1)
    next.setHours(7, 0, 0, 0)
    while (next.getDay() === 0 || next.getDay() === 6) next.setDate(next.getDate() + 1)
    return next
  }
  if (presetId === 'weekly') {
    const next = new Date(now)
    next.setHours(8, 0, 0, 0)
    let daysUntilMon = 0
    if (weekday === 0) daysUntilMon = 1 // Sun -> next day (Mon)
    else if (weekday === 1) daysUntilMon = now >= next ? 7 : 0 // Mon: if past 08:00, next Mon
    else daysUntilMon = 8 - weekday // Tue=6, Wed=5, Thu=4, Fri=3, Sat=2
    next.setDate(next.getDate() + daysUntilMon)
    return next
  }
  return null // custom or unknown
}

const scheduleLabel = computed(() => {
  const p = SCHEDULE_PRESETS.find((x) => x.id === schedulePreset.value)
  if (!p || p.id === 'custom') return 'scheduled'
  if (p.id === 'twice') return '2× daily'
  if (p.id === 'weekly') return 'weekly'
  return 'daily'
})

/** Affichage heure de planification (mobile + tablette, ex. "Mon–Fri · 07:00") */
const scheduleTimeDisplay = computed(() => {
  if (schedulePreset.value === 'custom') return customScheduleSummary.value
  const p = SCHEDULE_PRESETS.find((x) => x.id === schedulePreset.value)
  return p ? p.time : '—'
})
const statusText = computed(() =>
  agentActive.value ? `● Running ${scheduleLabel.value}` : '○ Paused',
)
/** "Next run" from selected preset (updates as user changes schedule); fallback to API for custom. */
const nextRunText = computed(() => {
  const next = getNextRunForPreset(schedulePreset.value)
  if (next) return next.toLocaleString()
  if (nextRunFromApi.value) return new Date(nextRunFromApi.value).toLocaleString()
  return '—'
})
const lastRunStatus = ref<{ status: string; text: string } | null>(null)

// Run now
const running = ref(false)
const runProgressStep = ref(0)
const runProgressLabel = ref('')
const RUN_STEPS = [
  'Fetching signals from NewsData.io...',
  'Normalizing & classifying signals...',
  'Scoring against watchlist filters...',
  'Generating brief with OpenAI...',
  'Delivering to channels...',
]

// History
const historyRuns = ref<HistoryRun[]>([])
const selectedRunId = ref<string | null>(null)
const briefPreviewOpen = ref(false)
const briefContent = ref('')
const briefMeta = ref<{ runId: string; date: string; signals: string }>({
  runId: '',
  date: '',
  signals: '',
})
let statusPollInterval: ReturnType<typeof setInterval> | null = null

const CLASSIFICATIONS = [
  { key: 'OPP', label: 'OPP' },
  { key: 'RISK', label: 'RISK' },
  { key: 'WATCH', label: 'WATCH' },
] as const

const kpiSuccessRate = computed(() => {
  if (!historyRuns.value.length) return '0'
  const successCount = historyRuns.value.filter((r) => r.status === 'SUCCESS').length
  return Math.round((successCount / historyRuns.value.length) * 100).toString()
})

const kpiAvgSignals = computed(() => {
  if (!historyRuns.value.length) return '—'
  const total = historyRuns.value.reduce((a, r) => a + r.signalsSelected, 0)
  return (total / historyRuns.value.length).toFixed(1)
})

const kpiAvgDuration = computed(() => {
  if (!historyRuns.value.length) return '—'
  const total = historyRuns.value.reduce((a, r) => a + r.durationMs, 0)
  return formatDuration(Math.round(total / historyRuns.value.length))
})

// Mobile tab state (PRD Tab 4: Mobility Signal Intelligence)
const isMobile = ref(false)
const activeMobilePanel = ref<'config' | 'history'>('config')

function switchMobilePanel(panel: 'config' | 'history') {
  activeMobilePanel.value = panel
}

const impactOptions = [
  { id: 'HIGH', label: 'HIGH' },
  { id: 'HIGH+MED', label: 'HIGH+MED' },
  { id: 'ALL', label: 'ALL' },
]

async function loadConfig() {
  try {
    const r = await fetchAgentConfig()
    watchlist.value = r.watchlist
    if (r.watchlist) {
      schedulePreset.value = r.watchlist.schedulePreset || 'daily'
      if (r.watchlist.schedulePreset === 'custom' && r.watchlist.schedule) {
        customFromCron(r.watchlist.schedule)
      }
      queries.value = [...(r.watchlist.queries || [])]
      const f = r.watchlist.filters || {}
      classifications.value = {
        OPP: (f.classifications || []).includes('OPPORTUNITY'),
        RISK: (f.classifications || []).includes('THREAT'),
        WATCH: (f.classifications || []).includes('WATCH'),
      }
      minImpact.value = f.minImpact || 'HIGH'
      minSignals.value = f.minSignals ?? 3
      const d = r.watchlist.delivery || {}
      emailEnabled.value = d.email?.enabled ?? true
      emailRecipients.value = Array.isArray(d.email?.recipients) ? d.email.recipients.join(', ') : (d.email?.recipients as string | undefined) ?? ''
      slackEnabled.value = d.slack?.enabled ?? false
      slackWebhook.value = d.slack?.webhookUrl || ''
      webhookEnabled.value = d.webhook?.enabled ?? false
      webhookUrl.value = d.webhook?.url || ''
    } else {
      queries.value = [
        'automotive OEM generative AI 2026',
        'CarPlay infotainment AI assistant',
        'EV electric vehicle AI forecast',
      ]
    }
  } catch {
    /* silent */
  }
}

async function loadStatus() {
  try {
    const s = await fetchAgentStatus()
    agentActive.value = s.active
    nextRunFromApi.value = s.nextRun ?? null
    if (s.lastRun) {
      lastRunStatus.value = {
        status: s.lastRun.status,
        text: s.lastRun.status === 'SUCCESS'
          ? `Last run successful · ${s.lastRun.signalsSelected} signals`
          : s.lastRun.status === 'SKIPPED'
            ? 'Last run skipped'
            : 'Last run failed',
      }
    } else {
      lastRunStatus.value = null
    }
  } catch {
    /* silent */
  }
}

async function loadHistory() {
  try {
    historyRuns.value = await fetchHistory(30)
  } catch {
    /* silent */
  }
}

function buildPayload() {
  const preset = SCHEDULE_PRESETS.find((p) => p.id === schedulePreset.value)
  const cron =
    preset?.cron ||
    (schedulePreset.value === 'custom' ? cronFromCustom() : watchlist.value?.schedule || '0 7 * * 1-5')
  const cls: string[] = []
  if (classifications.value.OPP) cls.push('OPPORTUNITY')
  if (classifications.value.RISK) cls.push('THREAT')
  if (classifications.value.WATCH) cls.push('WATCH')
  const recipients = emailRecipients.value.split(',').map((s) => s.trim()).filter(Boolean)
  return {
    name: watchlist.value?.name || 'Mobility Signal Intelligence — Default',
    active: agentActive.value,
    schedule: cron,
    schedulePreset: schedulePreset.value,
    queries: queries.value.filter(Boolean),
    filters: {
      minImpact: minImpact.value,
      classifications: cls.length ? cls : ['OPPORTUNITY', 'THREAT'],
      minSignals: minSignals.value,
      maxSignals: 10,
    },
    delivery: {
      email: { enabled: emailEnabled.value, recipients, subject: 'Mobility Signal Intelligence Brief — {{date}}' },
      slack: { enabled: slackEnabled.value, webhookUrl: slackWebhook.value || 'SLACK_WEBHOOK_URL', channel: '#mobility-signal' },
      webhook: { enabled: webhookEnabled.value, url: webhookUrl.value },
    },
    ...(claudeApiKey.value ? { claudeApiKey: claudeApiKey.value } : {}),
  }
}

async function saveConfig() {
  saving.value = true
  try {
    const payload = buildPayload()
    await saveAgentConfig(payload)
    loadStatus()
    loadConfig()
    showToast('success', 'Config saved')
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Save failed'
    showToast('error', `Save failed · ${msg}`)
  } finally {
    saving.value = false
  }
}

async function toggleActive() {
  agentActive.value = !agentActive.value
  try {
    await setAgentActive(agentActive.value)
    loadStatus()
  } catch (e) {
    agentActive.value = !agentActive.value
    const msg = e instanceof Error ? e.message : 'Activation failed'
    showToast('error', msg === 'No watchlist configured' ? 'Enregistre la config d’abord (SAVE CONFIG)' : msg)
  }
}

function addQuery() {
  queries.value.push('')
}

function addPresetQuery() {
  const preset = QUERY_PRESETS.find((p) => p.id === selectedQueryPreset.value)
  if (preset) {
    queries.value.push(preset.query)
    selectedQueryPreset.value = ''
  }
}

function removeQuery(i: number) {
  queries.value.splice(i, 1)
}

const POLL_INTERVAL_MS = 2000
const POLL_TIMEOUT_MS = 120000

async function runNow() {
  if (running.value || !agentActive.value || !watchlist.value) return
  running.value = true
  runProgressStep.value = 0
  runProgressLabel.value = RUN_STEPS[0] ?? ''
  try {
    const { runId } = await triggerAgentRun()
    let step = 0
    const advance = () => {
      step++
      if (step <= RUN_STEPS.length) {
        runProgressStep.value = step
        runProgressLabel.value = RUN_STEPS[step - 1] ?? ''
      }
      if (step < RUN_STEPS.length) {
        setTimeout(advance, step === 4 ? 2500 : 800)
      }
    }
    setTimeout(advance, 600)

    // Wait for run to finish (SUCCESS / SKIPPED / ERROR) by polling the API
    const deadline = Date.now() + POLL_TIMEOUT_MS
    const poll = async (): Promise<void> => {
      if (Date.now() > deadline) {
        running.value = false
        if (isMobile.value) activeMobilePanel.value = 'history'
        loadStatus()
        loadHistory()
        return
      }
      const run = await fetchRun(runId).catch(() => null)
      if (run && run.status !== 'RUNNING') {
        running.value = false
        if (isMobile.value) activeMobilePanel.value = 'history'
        loadStatus()
        loadHistory()
        return
      }
      setTimeout(poll, POLL_INTERVAL_MS)
    }
    setTimeout(poll, POLL_INTERVAL_MS)
  } catch {
    running.value = false
    if (isMobile.value) activeMobilePanel.value = 'history'
  }
}

function openBrief(r: HistoryRun) {
  selectedRunId.value = r.runId
  briefMeta.value = {
    runId: r.runId,
    date: r.startTime ? new Date(r.startTime).toLocaleString() : '',
    signals: r.minSignalsTarget != null
      ? `${r.signalsSelected}/${r.minSignalsTarget}`
      : `${r.signalsSelected}`,
  }
  briefPreviewOpen.value = true
  briefContent.value = r.briefPreview || ''
  fetchRunBrief(r.runId)
    .then((text) => {
      briefContent.value = (text && text.trim()) ? text : (r.briefPreview || '')
    })
    .catch(() => {
      briefContent.value = r.briefPreview || ''
    })
}

async function copyBriefContent() {
  if (!briefContent.value) return
  try {
    await navigator.clipboard.writeText(briefContent.value)
    showToast('success', 'Brief copied to clipboard')
  } catch {
    showToast('error', 'Could not copy to clipboard')
  }
}

function closeBrief() {
  briefPreviewOpen.value = false
  selectedRunId.value = null
}

function formatDuration(ms: number) {
  if (ms < 1000) return `${ms}ms`
  return `${Math.round(ms / 1000)}s`
}

function formatRunTime(iso: string) {
  if (!iso) return '—'
  const d = new Date(iso)
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) + ' · ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

/** Nom d’affichage pour une run (mobile + tablette history card) */
function runDisplayName(r: HistoryRun, index: number) {
  const name = r.watchlistName || 'Mobility Signal Intelligence'
  const num = (historyRuns.value.length - index) || 1
  return `${name} · #${num}`
}

/** Statut affiché pour une run (mobile + tablette) */
function runStatusLabel(r: HistoryRun) {
  if (r.status === 'SUCCESS') return 'Completed'
  if (r.status === 'RUNNING') return 'Running'
  if (r.status === 'SKIPPED') return 'Skipped'
  return 'Error'
}

let mq: MediaQueryList
let mqHandler: (e: MediaQueryListEvent) => void

onMounted(() => {
  loadConfig()
  loadStatus()
  loadHistory()
  statusPollInterval = setInterval(loadStatus, 15000)
  mq = window.matchMedia('(max-width: 1023px)')
  isMobile.value = mq.matches
  mqHandler = (e: MediaQueryListEvent) => {
    isMobile.value = e.matches
  }
  mq.addEventListener('change', mqHandler)
})

onBeforeUnmount(() => {
  if (statusPollInterval) clearInterval(statusPollInterval)
  if (mq && mqHandler) mq.removeEventListener('change', mqHandler)
  clearToast()
})
</script>

<template>
  <div class="agent-p4">
    <AppToast :toast="toast" />
    <!-- Popup avancement run (mobile + tablette) -->
    <div v-if="running && isMobile" class="run-progress-popup" aria-live="polite" aria-busy="true">
      <div class="run-progress-popup-inner">
        <div class="progress-label">
          <span class="spinner" />
          <span>{{ runProgressLabel }}</span>
        </div>
        <div class="progress-steps">
          <div v-for="i in 5" :key="i" class="ps" :class="{ done: runProgressStep >= i, active: runProgressStep === i, pending: runProgressStep < i }" />
        </div>
        <div class="ps-labels">
          <span v-for="(step, i) in ['FETCH', 'NORMALIZE', 'SCORE', 'GENERATE', 'DELIVER']" :key="step" class="psl" :class="{ done: runProgressStep > i, active: runProgressStep === i }">{{ step }}</span>
        </div>
      </div>
    </div>
    <!-- Header mobile + tablette unifié (titre + toggle + KPI) -->
    <div class="agent-panel-header-mobile">
      <div class="panel-title-row">
        <h1 class="panel-title">Intelligence <span>Agent</span></h1>
        <div class="agent-toggle">
          <span class="toggle-label">Active</span>
          <button type="button" class="toggle-track" :class="{ on: agentActive }" @click="toggleActive" aria-label="Toggle agent">
            <span class="toggle-thumb" />
          </button>
        </div>
      </div>
      <!-- KPI 2x2 (onglet Config) -->
      <div v-show="activeMobilePanel === 'config'" class="kpi-grid-mobile">
        <div class="kpi-card-mobile"><div class="kpi-val green">{{ historyRuns.length }}</div><div class="kpi-lbl">Total runs</div></div>
        <div class="kpi-card-mobile"><div class="kpi-val cyan">{{ kpiSuccessRate }}%</div><div class="kpi-lbl">Success rate</div></div>
        <div class="kpi-card-mobile"><div class="kpi-val">{{ kpiAvgSignals }}</div><div class="kpi-lbl">Avg signals</div></div>
        <div class="kpi-card-mobile"><div class="kpi-val">{{ kpiAvgDuration }}</div><div class="kpi-lbl">Avg duration</div></div>
      </div>
      <!-- KPI 4 colonnes (onglet History) -->
      <div v-show="activeMobilePanel === 'history'" class="kpi-row-horiz">
        <div class="kpi-h-card"><div class="kpi-h-val green">{{ historyRuns.length }}</div><div class="kpi-h-lbl">Runs</div></div>
        <div class="kpi-h-card"><div class="kpi-h-val cyan">{{ kpiSuccessRate }}%</div><div class="kpi-h-lbl">Success</div></div>
        <div class="kpi-h-card"><div class="kpi-h-val">{{ kpiAvgSignals }}</div><div class="kpi-h-lbl">Avg sig.</div></div>
        <div class="kpi-h-card"><div class="kpi-h-val">{{ kpiAvgDuration }}</div><div class="kpi-h-lbl">Avg dur.</div></div>
      </div>
    </div>
    <!-- Tabs internes mobile + tablette (Config / History) -->
    <div class="agent-mobile-tabs">
      <button
        type="button"
        class="agent-mobile-tab"
        :class="{ active: activeMobilePanel === 'config' }"
        @click="switchMobilePanel('config')"
      >
        <svg class="agent-tab-icon" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <circle cx="10" cy="10" r="2.5" stroke="currentColor" stroke-width="1.3"/>
          <path d="M10 3v2M10 15v2M17 10h-2M5 10H3M15.07 4.93l-1.42 1.42M6.35 13.65l-1.42 1.42M15.07 15.07l-1.42-1.42M6.35 6.35L4.93 4.93" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
        </svg>
        Config
      </button>
      <button
        type="button"
        class="agent-mobile-tab"
        :class="{ active: activeMobilePanel === 'history' }"
        @click="switchMobilePanel('history')"
      >
        <svg class="agent-tab-icon" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <path d="M6 4H5a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1h-1" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M6 4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v1H6V4Z" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M7 9h6M7 12h4" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
        </svg>
        History
      </button>
    </div>
    <div class="agent-body">
      <!-- LEFT: CONFIG -->
      <div
        class="agent-left-col agent-config-panel"
        :data-tab="activeMobilePanel"
        v-show="activeMobilePanel === 'config' || !isMobile"
      >
      <div class="agent-hero agent-header agent-hero-desktop">
        <div class="agent-hero-top">
          <div>
            <h1 class="agent-title">INTELLIGENCE<br /><span>AGENT</span></h1>
            <p class="agent-sub">Autonomous briefing. Configure once, receive every morning.</p>
          </div>
          <button type="button" class="master-toggle" :class="{ on: agentActive }" @click="toggleActive">
            <div class="toggle-track"><div class="toggle-thumb" /></div>
            <span class="toggle-label">{{ agentActive ? 'AGENT ACTIVE' : 'AGENT PAUSED' }}</span>
          </button>
        </div>
        <div class="status-strip">
          <div class="status-block">
            <span class="hl" :class="{ green: agentActive }">{{ statusText }}</span>
          </div>
          <div class="status-block">
            <span class="status-label">Next run</span>
            <span class="hl">{{ nextRunText }}</span>
          </div>
          <div class="status-block">
            <span class="status-label">Last run</span>
            <span class="hl">{{ lastRunStatus?.text ?? '—' }}</span>
          </div>
        </div>
      </div>

      <div class="config-scroll">
        <section class="cfg-section">
          <div class="cfg-label">Schedule</div>
          <div class="schedule-grid schedule-presets">
            <button
              v-for="preset in SCHEDULE_PRESETS"
              :key="preset.id"
              type="button"
              class="sched-opt preset-btn sched-btn"
              :class="{ active: schedulePreset === preset.id }"
              @click="selectSchedule(preset)"
            >
              <span class="s-freq">{{ preset.label }}</span>
              <span class="s-time">{{ preset.id === 'custom' ? 'Edit schedule' : preset.time }}</span>
            </button>
          </div>
          <div class="sched-time"><span>{{ scheduleTimeDisplay }}</span></div>
          <button
            v-if="schedulePreset === 'custom'"
            type="button"
            class="custom-edit-btn"
            @click="customScheduleModalOpen = true"
          >
            Edit schedule
          </button>
        </section>

        <BaseModal
          v-if="customScheduleModalOpen"
          title="Custom schedule"
          @close="closeCustomScheduleModal"
        >
          <div class="custom-schedule">
            <p class="custom-schedule-hint">Choose when the brief should run.</p>
            <div class="custom-schedule-row">
              <label class="custom-schedule-label">Days</label>
              <select v-model="customDays" class="custom-schedule-select" aria-label="Days of the week">
                <option value="weekdays">Weekdays (Mon–Fri)</option>
                <option value="weekend">Weekend (Sat–Sun)</option>
                <option value="everyday">Every day</option>
              </select>
            </div>
            <div class="custom-schedule-row">
              <label class="custom-schedule-label">Time</label>
              <input
                v-model="customTime"
                type="time"
                class="custom-schedule-time"
                aria-label="Run time"
              />
            </div>
            <div class="custom-schedule-row">
              <label class="custom-schedule-check">
                <input v-model="customSecondRun" type="checkbox" />
                <span>Run twice per day</span>
              </label>
              <input
                v-if="customSecondRun"
                v-model="customTime2"
                type="time"
                class="custom-schedule-time"
                aria-label="Second run time"
              />
            </div>
          </div>
          <div class="custom-modal-footer">
            <button type="button" class="btn-custom-done" @click="closeCustomScheduleModal">
              Done
            </button>
          </div>
        </BaseModal>

        <section class="cfg-section">
          <div class="cfg-label">Watchlist — Queries</div>
          <div class="query-preset-row query-presets">
            <select
              v-model="selectedQueryPreset"
              class="query-preset-select"
              aria-label="Preset query"
              @change="addPresetQuery"
            >
              <option value="">Add a preset query…</option>
              <option v-for="p in QUERY_PRESETS" :key="p.id" :value="p.id">
                {{ p.label }}
              </option>
            </select>
          </div>
          <div class="query-list">
            <div v-for="(_q, i) in queries" :key="i" class="query-item">
              <span class="query-num">{{ String(i + 1).padStart(2, '0') }}</span>
              <input v-model="queries[i]" type="text" class="query-input" placeholder="Query keyword..." />
              <button type="button" class="query-del" aria-label="Remove" @click="removeQuery(i)">×</button>
            </div>
          </div>
          <button type="button" class="query-add" @click="addQuery">+ Add query</button>
        </section>

        <section class="cfg-section">
          <div class="cfg-label">Signal Filters</div>
          <div class="filter-row">
            <span class="filter-row-label">Classification</span>
            <div class="filter-pills-sm">
              <button
                v-for="c in CLASSIFICATIONS"
                :key="c.key"
                type="button"
                class="fp"
                :class="classifications[c.key] ? (c.key === 'OPP' ? 'on-opp' : c.key === 'RISK' ? 'on-threat' : 'on-watch') : ''"
                @click="classifications[c.key] = !classifications[c.key]"
              >
                {{ c.label }}
              </button>
            </div>
          </div>
          <div class="filter-row">
            <span class="filter-row-label">Min. impact</span>
            <div class="filter-pills-sm">
              <button
                v-for="opt in impactOptions"
                :key="opt.id"
                type="button"
                class="fp"
                :class="{ 'on-cyan': minImpact === opt.id }"
                @click="minImpact = opt.id"
              >
                {{ opt.label }}
              </button>
            </div>
          </div>
          <div class="filter-row" style="margin-bottom: 0">
            <span class="filter-row-label">Min. signals to trigger</span>
            <span class="slider-label">{{ minSignals }}</span>
          </div>
          <div class="slider-row slider-row-stable">
            <input v-model.number="minSignals" type="range" min="1" max="10" class="min-slider" />
            <span class="slider-val">{{ minSignals }}</span>
          </div>
        </section>

        <section class="cfg-section">
          <div class="cfg-label">Delivery Channels</div>
          <div class="delivery-item">
            <div class="d-channel-icon email-icon">✉</div>
            <div class="d-content">
              <div class="d-row">
                <span class="d-title">Email</span>
                <button
                  type="button"
                  class="d-toggle"
                  :class="{ on: false }"
                  disabled
                />
              </div>
              <p class="d-desc">Daily brief delivered to inbox</p>
              <input
                v-model="emailRecipients"
                type="text"
                class="d-input"
                placeholder="intelligence@mobilitysignal.example.com, ceo@mobilitysignal.example.com"
                readonly
              />
            </div>
          </div>
          <div class="delivery-item">
            <div class="d-channel-icon slack-icon">#</div>
            <div class="d-content">
              <div class="d-row">
                <span class="d-title">Slack</span>
                <button type="button" class="d-toggle" :class="{ on: slackEnabled }" @click="slackEnabled = !slackEnabled" />
              </div>
              <p class="d-desc">Post to #mobility-signal (webhook in .env)</p>
              <input v-model="slackWebhook" type="text" class="d-input" placeholder="URL from env SLACK_WEBHOOK_URL" />
            </div>
          </div>
          <div class="delivery-item">
            <div class="d-channel-icon webhook-icon">⚡</div>
            <div class="d-content">
              <div class="d-row">
                <span class="d-title">Webhook</span>
                <button
                  type="button"
                  class="d-toggle"
                  :class="{ on: webhookEnabled }"
                  disabled
                />
              </div>
              <p class="d-desc">POST JSON payload to custom endpoint</p>
              <input
                v-model="webhookUrl"
                type="text"
                class="d-input"
                placeholder="https://..."
                readonly
              />
            </div>
          </div>
        </section>

        <!-- Clé API configurée en interne pour le moment
        <section class="cfg-section">
          <div class="cfg-label">Agent API Key</div>
          <p class="cfg-hint">Clé séparée du Panel 3. Stockée sur le backend — jamais exposée au navigateur.</p>
          <div class="key-row">
            <input v-model="claudeApiKey" type="password" class="d-input key-input" placeholder="sk-ant-api03-…" />
            <span v-if="watchlist?.claudeApiKeySet && !claudeApiKey" class="key-set-badge">● SET</span>
          </div>
        </section>
        -->
      </div>

      <div class="left-footer">
        <button type="button" class="btn-save" :disabled="saving" @click="saveConfig">
          {{ saving ? 'Saving...' : 'Save config' }}
        </button>
        <button
          type="button"
          class="btn-run"
          :disabled="running || !agentActive || !watchlist"
          @click="runNow"
        >
          <template v-if="running">
            <span class="spinner" /> Running...
          </template>
          <template v-else>
            <span class="btn-run-icon">▶</span>
            Run now
          </template>
        </button>
      </div>
    </div>

      <!-- RIGHT: MONITOR / HISTORY -->
      <div
        class="agent-right-col agent-history-panel"
        :data-tab="activeMobilePanel"
        v-show="activeMobilePanel === 'history' || !isMobile"
      >
      <div class="monitor-header history-header">
        <h2 class="monitor-title">RUN HISTORY</h2>
        <div class="run-now-area">
          <button
            type="button"
            class="btn-run btn-run-now run-now-in-header"
            :disabled="running || !agentActive || !watchlist"
            @click="runNow"
          >
            <template v-if="running">
              <span class="spinner" /> RUNNING...
            </template>
            <template v-else>
              <svg width="11" height="11" viewBox="0 0 11 11" fill="none"><path d="M2 1.5L9 5.5L2 9.5V1.5Z" fill="currentColor"/></svg>
              RUN NOW
            </template>
          </button>
          <div
            class="run-status-pill"
            :class="{
              success: lastRunStatus?.status === 'SUCCESS',
              running: running,
            }"
          >
            <span v-if="running" class="spinner" />
            {{ running ? 'Running now...' : lastRunStatus?.status === 'SUCCESS' ? '● Last run successful' : lastRunStatus?.text ?? '—' }}
          </div>
        </div>
      </div>

      <div class="kpi-row">
        <div class="kpi-card">
          <div class="kpi-val green">{{ historyRuns.length }}</div>
          <div class="kpi-label">RUNS (loaded)</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-val cyan">{{ kpiSuccessRate }}%</div>
          <div class="kpi-label">SUCCESS RATE</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-val">{{ kpiAvgSignals }}</div>
          <div class="kpi-label">AVG SIGNALS / BRIEF</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-val">{{ kpiAvgDuration }}</div>
          <div class="kpi-label">AVG DURATION</div>
        </div>
      </div>

      <div v-if="running" class="run-progress visible">
        <div class="progress-label">
          <span class="spinner" />
          <span>{{ runProgressLabel }}</span>
        </div>
        <div class="progress-steps">
          <div v-for="i in 5" :key="i" class="ps" :class="{ done: runProgressStep >= i, active: runProgressStep === i, pending: runProgressStep < i }" />
        </div>
        <div class="ps-labels">
          <span v-for="(step, i) in ['FETCH', 'NORMALIZE', 'SCORE', 'GENERATE', 'DELIVER']" :key="step" class="psl" :class="{ done: runProgressStep > i, active: runProgressStep === i }">{{ step }}</span>
        </div>
      </div>

      <div class="history-table-head">
        <span>DATE & TIME</span>
        <span>WATCHLIST</span>
        <span>STATUS</span>
        <span>SIGNALS</span>
        <span>CHANNELS</span>
        <span>DURATION</span>
      </div>
      <div class="history-area history-list">
        <button
          v-for="(r, idx) in historyRuns"
          :key="r.runId"
          type="button"
          class="run-row run-card"
          :class="{ 'selected-row': selectedRunId === r.runId, 'run-card-sched': r.status === 'RUNNING' }"
          @click="openBrief(r)"
        >
          <!-- Desktop: grille -->
          <div class="run-time-cell run-card-date run-cell-dt">
            <span class="run-time">{{ formatRunTime(r.startTime) }}</span>
            <span class="btn-view-brief">VIEW BRIEF →</span>
          </div>
          <span class="run-watchlist run-cell-dt">{{ r.watchlistName }}</span>
          <span class="run-cell-dt">
            <span class="run-badge" :class="r.status">{{ r.status }}</span>
            <span v-if="r.error" class="run-note">{{ r.error }}</span>
          </span>
          <span class="run-signals run-card-signals run-cell-dt">{{ r.status === 'ERROR' ? '—' : (r.minSignalsTarget != null ? `${r.signalsSelected}/${r.minSignalsTarget}` : `${r.signalsSelected}/${r.signalsEvaluated}`) }}</span>
          <div class="run-channels run-card-meta run-cell-dt">
            <span class="ch-dot email" :class="{ off: !r.deliveryResults?.some((d) => d.channel === 'email' && d.success) }" />
            <span class="ch-dot slack" :class="{ off: !r.deliveryResults?.some((d) => d.channel === 'slack' && d.success) }" />
          </div>
          <span class="run-dur run-cell-dt">{{ formatDuration(r.durationMs) }}</span>
          <!-- Mobile: carte -->
          <div class="run-card-mobile">
            <div class="run-card-top">
              <div class="run-name">{{ runDisplayName(r, idx) }}</div>
              <span class="run-status" :class="{ done: r.status === 'SUCCESS', sched: r.status === 'RUNNING' }">{{ runStatusLabel(r) }}</span>
            </div>
            <div class="run-meta">{{ formatRunTime(r.startTime) }} · {{ r.status === 'ERROR' ? '—' : r.signalsSelected + ' signals' }} · {{ formatDuration(r.durationMs) }}</div>
            <div class="run-preview">{{ r.briefPreview || '—' }}</div>
            <div class="run-footer">
              <span class="run-signals-txt">{{ r.signalsSelected }} signals · Open AI</span>
              <span class="run-link">View brief →</span>
            </div>
          </div>
        </button>
        <p v-if="!historyRuns.length && !running" class="history-empty">No runs yet. Save config and use RUN NOW.</p>
      </div>

      <!-- Brief preview panel (run detail); full-screen overlay on mobile + tablette -->
      <div class="brief-preview run-detail-aside detail-overlay" :class="{ open: briefPreviewOpen }">
        <div class="detail-topbar bp-header run-detail-header">
          <button type="button" class="btn-back run-detail-back-btn" aria-label="Retour" @click="closeBrief">
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
              <path d="M6 1L2 5L6 9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
            </svg>
            Retour
          </button>
          <span class="detail-run-id">Intelligence Brief · {{ briefMeta.date }}</span>
          <button type="button" class="btn-export" @click="copyBriefContent">
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
              <path d="M5 1v5M3 4l2 2 2-2" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            Export
          </button>
          <button type="button" class="bp-close bp-close-dt" aria-label="Fermer" @click="closeBrief">×</button>
        </div>
        <div class="detail-scroll bp-body run-detail-content">
          <div class="brief-section">
            <div class="brief-section-label">Brief</div>
            <div class="bp-rendered run-brief-content brief-text" v-html="renderMarkdownSafe(briefContent)" />
          </div>
          <div class="brief-footer">
            {{ briefMeta.runId ? 'Generated by Open AI · ' + briefMeta.signals + ' signals · ' + briefMeta.date : '' }}
          </div>
        </div>
        <div class="bp-footer bp-footer-dt">
          <button type="button" class="btn-sm btn-copy-brief" @click="copyBriefContent">
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
              <rect x="3" y="3" width="6" height="6" rx="1" stroke="currentColor" stroke-width="1.2" />
              <path d="M1 7V1H7" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" />
            </svg>
            Copier
          </button>
        </div>
      </div>
    </div>
    </div>
  </div>
</template>

<style scoped>
.agent-p4 {
  display: flex;
  flex-direction: column;
  height: calc(100vh - 58px);
  overflow: hidden;
}

/* Tabs internes (mobile + tablette) */
.agent-mobile-tabs {
  display: none;
}

.agent-body {
  display: flex;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.agent-left-col {
  width: 380px;
  flex-shrink: 0;
  border-right: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--bg);
}
.agent-hero {
  padding: 28px 28px 24px;
  border-bottom: 1px solid var(--border);
  background: linear-gradient(160deg, rgba(0, 229, 160, 0.04) 0%, transparent 60%);
  flex-shrink: 0;
}
.agent-hero-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 16px;
}
.agent-title {
  font-family: var(--font-d);
  font-size: 22px;
  font-weight: 700;
  letter-spacing: 0.06em;
  line-height: 1.1;
  color: var(--text);
}
.agent-title span { color: var(--opp); }
.agent-sub { font-size: 12px; color: var(--text2); margin-top: 4px; line-height: 1.5; }
.master-toggle {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: var(--surface);
  cursor: pointer;
  transition: all 0.25s;
  user-select: none;
}
.master-toggle.on { border-color: rgba(0, 229, 160, 0.5); background: rgba(0, 229, 160, 0.06); }
.toggle-track {
  width: 36px; height: 20px; border-radius: 10px;
  background: var(--muted); position: relative; transition: background 0.25s; flex-shrink: 0;
}
.master-toggle.on .toggle-track { background: var(--opp); }
.toggle-thumb {
  width: 14px; height: 14px; border-radius: 50%; background: white;
  position: absolute; top: 3px; left: 3px; transition: transform 0.25s;
}
.master-toggle.on .toggle-thumb { transform: translateX(16px); }
.toggle-label { font-family: var(--font-m); font-size: 10px; letter-spacing: 0.1em; color: var(--text2); }
.master-toggle.on .toggle-label { color: var(--opp); }
.status-strip {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 14px;
  font-family: var(--font-m); font-size: 10px; color: var(--muted);
}
.status-block {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.status-block .status-label {
  color: var(--muted);
}
.status-strip .hl { color: var(--text2); }
.status-strip .hl.green { color: var(--opp); }
.config-scroll {
  flex: 1;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  padding: 0 0 20px;
}
.config-scroll::-webkit-scrollbar { width: 3px; }
.config-scroll::-webkit-scrollbar-thumb { background: var(--muted); border-radius: 2px; }
.cfg-section {
  border-bottom: 1px solid var(--border);
  padding: 20px 28px;
}
.cfg-section:last-child { border-bottom: none; }
.cfg-label {
  font-family: var(--font-m); font-size: 9px; letter-spacing: 0.18em;
  color: var(--muted); margin-bottom: 14px;
  display: flex; align-items: center; gap: 8px;
}
.cfg-label::after { content: ''; flex: 1; height: 1px; background: var(--border); }
.cfg-hint { font-size: 11px; color: var(--text2); margin-bottom: 10px; line-height: 1.5; }
.schedule-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.sched-opt {
  padding: 12px 14px; border-radius: 6px;
  border: 1px solid var(--border); background: var(--surface);
  cursor: pointer; transition: border-color 0.15s, background 0.15s, color 0.15s;
  display: flex; flex-direction: column; gap: 4px;
  font: inherit; color: inherit; text-align: left;
}
.sched-opt:hover { border-color: var(--border-hi); background: var(--surface2); }
.sched-opt.active {
  border-color: var(--cyan);
  background: rgba(0, 200, 255, 0.08);
  box-shadow: 0 0 0 1px rgba(0, 200, 255, 0.15);
}
.s-freq { font-family: var(--font-d); font-size: 13px; font-weight: 600; color: var(--text); }
.sched-opt.active .s-freq { color: var(--cyan2); }
.s-time { font-family: var(--font-m); font-size: 10px; color: var(--muted); }
.sched-opt.active .s-time { color: rgba(0, 229, 255, 0.8); }
.custom-edit-btn {
  margin-top: 10px; font-family: var(--font-m); font-size: 11px; color: var(--cyan);
  background: none; border: none; cursor: pointer; padding: 0;
}
.custom-edit-btn:hover { color: var(--cyan2); text-decoration: underline; }
.custom-schedule { margin-top: 0; padding-top: 0; border-top: none; }
.custom-schedule-hint { font-size: 12px; color: var(--text2); margin-bottom: 12px; }
.custom-schedule-row { display: flex; flex-direction: column; gap: 6px; margin-bottom: 12px; }
.custom-schedule-row:last-of-type { margin-bottom: 0; }
.custom-schedule-label { font-size: 11px; font-weight: 600; color: var(--text2); text-transform: uppercase; letter-spacing: 0.05em; }
.custom-schedule-select {
  font-family: var(--font-m); font-size: 13px; padding: 8px 10px;
  background: var(--surface); border: 1px solid var(--border); border-radius: 4px;
  color: var(--text); outline: none; max-width: 240px;
}
.custom-schedule-select:focus { border-color: var(--border-hi); }
.custom-schedule-time {
  font-family: var(--font-m); font-size: 13px; padding: 8px 10px;
  background: var(--surface); border: 1px solid var(--border); border-radius: 4px;
  color: var(--text); outline: none; max-width: 120px;
}
.custom-schedule-time:focus { border-color: var(--border-hi); }
.custom-schedule-check { display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--text2); cursor: pointer; }
.custom-schedule-check input { accent-color: var(--cyan); }
.custom-modal-footer { margin-top: 16px; padding-top: 12px; border-top: 1px solid var(--border); display: flex; justify-content: flex-end; }
.btn-custom-done {
  font-family: var(--font-d); font-size: 13px; font-weight: 600;
  padding: 8px 20px; border-radius: 4px; border: none;
  background: var(--cyan); color: #020b18; cursor: pointer;
}
.btn-custom-done:hover { background: var(--cyan2); }
.query-preset-row {
  display: flex; align-items: center; gap: 8px; margin-bottom: 12px;
}
.query-preset-select {
  flex: 1;
  background: var(--surface); border: 1px solid var(--border);
  color: var(--text); font-size: 12px; font-family: var(--font-b);
  padding: 8px 10px; border-radius: 4px; outline: none;
}
.query-preset-select:focus { border-color: var(--border-hi); }
.query-list { display: flex; flex-direction: column; gap: 6px; }
.query-item {
  display: flex; align-items: center; gap: 8px;
  background: var(--surface); border: 1px solid var(--border);
  border-radius: 4px; padding: 8px 10px;
}
.query-num { font-family: var(--font-m); font-size: 9px; color: var(--muted); flex-shrink: 0; }
.query-input {
  flex: 1; background: transparent; border: none; color: var(--text);
  font-size: 12px; font-family: var(--font-b); outline: none;
}
.query-input::placeholder { color: var(--muted); }
.query-del {
  width: 18px; height: 18px; border-radius: 3px; border: none; background: transparent;
  color: var(--muted); cursor: pointer; font-size: 14px; flex-shrink: 0;
}
.query-del:hover { color: var(--threat); background: rgba(255, 77, 106, 0.1); }
.query-add {
  font-family: var(--font-m); font-size: 10px; letter-spacing: 0.06em;
  color: var(--cyan); cursor: pointer; padding: 6px 0; background: none; border: none;
}
.query-add:hover { color: var(--cyan2); }
.filter-row { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; }
.filter-row-label { font-size: 12px; color: var(--text2); }
.filter-pills-sm { display: flex; gap: 4px; }
.fp {
  font-family: var(--font-m); font-size: 9px; letter-spacing: 0.06em;
  padding: 4px 8px; border-radius: 3px;
  border: 1px solid var(--border); background: transparent; color: var(--text2);
  cursor: pointer; transition: all 0.15s;
}
.fp:hover { border-color: var(--border-hi); color: var(--text); }
.fp.on-cyan { border-color: var(--cyan); background: rgba(0, 200, 255, 0.1); color: var(--cyan2); }
.fp.on-opp  { border-color: var(--opp);  background: rgba(0, 229, 160, 0.1); color: var(--opp); }
.fp.on-threat { border-color: var(--threat); background: rgba(255, 77, 106, 0.1); color: var(--threat); }
.fp.on-watch  { border-color: var(--watch);  background: rgba(255, 184, 48, 0.1); color: var(--watch); }
.slider-row { display: flex; align-items: center; gap: 12px; margin-top: 10px; }
.slider-row-stable {
  overflow: hidden;
  min-width: 0;
  touch-action: pan-y;
}
.slider-label { font-family: var(--font-m); font-size: 10px; color: var(--text2); min-width: 1.2em; text-align: right; }
.min-slider {
  flex: 1; min-width: 0; height: 3px; background: var(--muted); border-radius: 2px;
  -webkit-appearance: none; appearance: none; outline: none;
  touch-action: pan-y;
}
.min-slider::-webkit-slider-thumb {
  -webkit-appearance: none; width: 14px; height: 14px;
  border-radius: 50%; background: var(--cyan); cursor: pointer;
  box-shadow: 0 0 8px rgba(0, 200, 255, 0.5);
}
.min-slider::-webkit-slider-runnable-track {
  width: 100%;
}
.slider-val { font-family: var(--font-m); font-size: 12px; color: var(--cyan2); min-width: 20px; width: 20px; text-align: right; flex-shrink: 0; }
.delivery-item {
  display: flex; align-items: flex-start; gap: 12px;
  padding: 12px 0; border-bottom: 1px solid var(--border);
}
.delivery-item:last-child { border-bottom: none; }
.d-toggle {
  width: 40px;
  height: 22px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: rgba(7, 21, 37, 0.9);
  position: relative;
  cursor: pointer;
  flex-shrink: 0;
  padding: 0;
  appearance: none;
  outline: none;
  transition:
    background 0.18s ease,
    border-color 0.18s ease;
}
.d-toggle::before {
  content: '';
  position: absolute;
  top: 3px;
  left: 3px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--muted);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.6);
  transition:
    transform 0.18s ease,
    background 0.18s ease;
}
.d-toggle.on {
  background: rgba(0, 229, 160, 0.18);
  border-color: rgba(0, 229, 160, 0.8);
}
.d-toggle.on::before {
  transform: translateX(18px);
  background: #ffffff;
}
.d-toggle:focus-visible {
  outline: 2px solid var(--cyan);
  outline-offset: 2px;
}
.d-channel-icon {
  width: 30px; height: 30px; border-radius: 6px;
  display: flex; align-items: center; justify-content: center;
  font-size: 14px; flex-shrink: 0;
}
.email-icon { background: rgba(0, 200, 255, 0.08); color: var(--cyan); }
.slack-icon { background: rgba(123, 45, 139, 0.15); color: #9b5ce5; }
.webhook-icon { background: rgba(58, 90, 122, 0.15); color: var(--text2); }
.d-content { flex: 1; min-width: 0; }
.d-row { display: flex; align-items: center; gap: 8px; }
.d-title { font-family: var(--font-d); font-size: 13px; font-weight: 600; color: var(--text); }
.d-desc { font-size: 11px; color: var(--muted); margin-top: 2px; }
.d-input {
  margin-top: 8px; width: 100%;
  background: var(--surface2); border: 1px solid var(--border);
  color: var(--text); font-family: var(--font-b); font-size: 11px;
  padding: 7px 10px; border-radius: 4px; outline: none;
}
.d-input:focus { border-color: var(--border-hi); }
.d-input::placeholder { color: var(--muted); }
.left-footer {
  padding: 16px 28px; border-top: 1px solid var(--border);
  background: rgba(7, 21, 37, 0.8); flex-shrink: 0;
  display: flex; gap: 12px;
}
.left-footer .btn-save,
.left-footer .btn-run {
  flex: 1 1 0;
  min-width: 0;
}
.btn-save {
  font-family: var(--font-d); font-size: 14px; font-weight: 700; letter-spacing: 0.1em;
  padding: 11px 16px; border-radius: 4px; border: none;
  background: transparent; border: 1px solid var(--cyan);
  color: var(--cyan2); cursor: pointer; transition: all 0.2s;
}
.btn-save:hover:not(:disabled) { background: rgba(0, 200, 255, 0.1); }
.btn-save:disabled { opacity: 0.6; cursor: not-allowed; }
.btn-run {
  font-family: var(--font-d); font-size: 14px; font-weight: 700; letter-spacing: 0.1em;
  padding: 11px 16px; border-radius: 4px; border: none;
  background: var(--opp); color: #020b18;
  cursor: pointer; transition: all 0.2s;
  display: flex; align-items: center; justify-content: center; gap: 8px; white-space: nowrap;
}
.btn-run:hover:not(:disabled) { background: #00ffa8; box-shadow: 0 4px 20px rgba(0, 229, 160, 0.35); }
.btn-run:disabled {
  background: var(--surface2);
  color: var(--muted);
  border: 1px solid var(--border);
  cursor: not-allowed;
  opacity: 1;
}

.agent-right-col {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  position: relative;
}
.monitor-header {
  padding: 24px 32px 20px; border-bottom: 1px solid var(--border);
  display: flex; align-items: center; justify-content: space-between; flex-shrink: 0;
}
.monitor-title { font-family: var(--font-d); font-size: 16px; font-weight: 700; letter-spacing: 0.08em; color: var(--text2); }
.run-now-area { display: flex; align-items: center; gap: 12px; }
.run-now-in-header { display: none; }
.run-status-pill {
  font-family: var(--font-m); font-size: 10px; letter-spacing: 0.08em;
  padding: 5px 12px; border-radius: 20px;
  border: 1px solid var(--border); color: var(--text2);
  display: flex; align-items: center; gap: 6px;
}
.run-status-pill.running { border-color: var(--watch); color: var(--watch); }
.run-status-pill.success { border-color: var(--opp); color: var(--opp); }
.kpi-row {
  padding: 20px 32px; border-bottom: 1px solid var(--border);
  display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; flex-shrink: 0;
}
.kpi-card {
  background: var(--surface); border: 1px solid var(--border);
  border-radius: 6px; padding: 14px 16px;
}
.kpi-val { font-family: var(--font-d); font-size: 28px; font-weight: 700; color: var(--text); line-height: 1; }
.kpi-val.green { color: var(--opp); }
.kpi-val.cyan { color: var(--cyan2); }
.kpi-label { font-family: var(--font-m); font-size: 9px; color: var(--muted); letter-spacing: 0.1em; margin-top: 6px; }
.run-progress {
  padding: 16px 32px; border-bottom: 1px solid var(--border); flex-shrink: 0;
}
.progress-label { font-family: var(--font-m); font-size: 9px; letter-spacing: 0.12em; color: var(--watch); margin-bottom: 10px; display: flex; align-items: center; gap: 8px; }
.progress-steps { display: flex; gap: 2px; }
.ps {
  flex: 1;
  height: 3px;
  background: var(--surface3);
  border-radius: 2px;
  transition: background 0.45s ease-out, box-shadow 0.35s ease-out;
}
.ps.done { background: var(--opp); }
.ps.active {
  background: var(--watch);
  box-shadow: 0 0 8px rgba(255, 187, 0, 0.35);
}
.ps.pending { background: var(--surface3); }
.ps-labels { display: flex; gap: 0; margin-top: 6px; }
.psl {
  flex: 1;
  font-family: var(--font-m);
  font-size: 8px;
  color: var(--muted);
  transition: color 0.4s ease-out;
}
.psl.done { color: var(--opp); }
.psl.active { color: var(--watch); }

/* Popup avancement run (mobile + tablette) */
.run-progress-popup {
  display: none;
}
@media (max-width: 1023px) {
  .run-progress-popup {
    display: flex;
    position: fixed;
    inset: 0;
    z-index: 300;
    background: rgba(2, 11, 24, 0.92);
    backdrop-filter: blur(10px);
    align-items: center;
    justify-content: center;
    padding: 24px;
  }
  .run-progress-popup-inner {
    background: var(--surface);
    border: 1px solid var(--border-hi);
    border-radius: 12px;
    padding: 20px 24px;
    min-width: 280px;
    box-shadow: 0 24px 48px rgba(0, 0, 0, 0.4);
  }
  .run-progress-popup-inner .progress-label {
    font-size: 10px;
    margin-bottom: 12px;
  }
  .run-progress-popup-inner .progress-steps {
    margin-bottom: 2px;
  }
  .run-progress-popup-inner .ps-labels .psl {
    font-size: 7px;
  }
}
.history-table-head {
  position: sticky; top: 0; z-index: 2;
  display: grid; grid-template-columns: 160px 1fr 90px 80px 80px 70px;
  padding: 10px 32px; background: rgba(2, 11, 24, 0.95); backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--border);
  font-family: var(--font-m); font-size: 9px; letter-spacing: 0.12em; color: var(--muted);
  gap: 12px;
}
.history-area {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}
.history-area::-webkit-scrollbar { width: 3px; }
.history-area::-webkit-scrollbar-thumb { background: var(--muted); border-radius: 2px; }
.run-row {
  display: grid; grid-template-columns: 160px 1fr 90px 80px 80px 70px;
  padding: 13px 32px; gap: 12px;
  border-bottom: 1px solid rgba(0, 200, 255, 0.05);
  cursor: pointer; transition: background 0.15s; align-items: center;
  background: none; border: none; font: inherit; color: inherit; text-align: left; width: 100%;
}
.run-row:hover { background: rgba(0, 200, 255, 0.03); }
.run-row.selected-row { background: rgba(0, 200, 255, 0.05); border-left: 2px solid var(--cyan); padding-left: 30px; }
.run-time-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.run-time { font-family: var(--font-m); font-size: 10px; color: var(--text2); }
.btn-view-brief {
  font-family: var(--font-m);
  font-size: 8px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--cyan2);
  cursor: pointer;
}
.run-watchlist { font-size: 12px; color: var(--text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.run-badge {
  font-family: var(--font-m); font-size: 9px; letter-spacing: 0.07em;
  padding: 3px 8px; border-radius: 3px; text-align: center;
}
.run-badge.success { background: rgba(0, 229, 160, 0.12); color: var(--opp); border: 1px solid rgba(0, 229, 160, 0.25); }
.run-badge.skipped { background: rgba(255, 184, 48, 0.1); color: var(--watch); border: 1px solid rgba(255, 184, 48, 0.2); }
.run-badge.error { background: rgba(255, 77, 106, 0.1); color: var(--threat); border: 1px solid rgba(255, 77, 106, 0.2); }
.run-badge.running { background: rgba(255, 184, 48, 0.1); color: var(--watch); }
.run-note { display: block; font-size: 8px; color: var(--muted); margin-top: 2px; }
.run-signals { font-family: var(--font-m); font-size: 10px; color: var(--text2); }
.run-channels { display: flex; gap: 4px; }
.ch-dot { width: 6px; height: 6px; border-radius: 50%; }
.ch-dot.email { background: var(--cyan); }
.ch-dot.slack { background: #7b2d8b; }
.ch-dot.off { background: var(--muted); }
.run-dur { font-family: var(--font-m); font-size: 9px; color: var(--muted); }
.history-empty { padding: 24px 32px; color: var(--muted); font-size: 12px; }
.run-card-mobile { display: none; }

.brief-preview {
  position: absolute; right: 0; top: 0; bottom: 0;
  width: 480px; max-width: 90vw; background: var(--surface);
  border-left: 1px solid var(--border-hi);
  display: flex; flex-direction: column;
  transform: translateX(100%); transition: transform 0.35s cubic-bezier(0.4, 0, 0.2, 1);
  z-index: 50;
}
.brief-preview.open { transform: translateX(0); }
.bp-header {
  padding: 16px 20px; border-bottom: 1px solid var(--border);
  display: flex; align-items: center; gap: 12px; flex-shrink: 0;
}
/* Boutons du panneau Brief — thème sombre cohérent */
.brief-preview .btn-back,
.brief-preview .run-detail-back-btn {
  font-family: var(--font-m);
  font-size: 10px;
  letter-spacing: 0.08em;
  padding: 8px 12px;
  border-radius: 4px;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text2);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  transition: border-color 0.15s, color 0.15s;
}
.brief-preview .btn-back:hover,
.brief-preview .run-detail-back-btn:hover {
  border-color: var(--border-hi);
  color: var(--text);
}
.brief-preview .btn-export {
  font-family: var(--font-m);
  font-size: 10px;
  letter-spacing: 0.08em;
  padding: 8px 12px;
  border-radius: 4px;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text2);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  transition: border-color 0.15s, color 0.15s;
}
.brief-preview .btn-export:hover {
  border-color: var(--border-hi);
  color: var(--text);
}
.bp-close {
  width: 28px; height: 28px; border-radius: 4px;
  border: 1px solid var(--border); background: var(--surface);
  color: var(--text2); cursor: pointer; font-size: 16px; flex-shrink: 0;
  transition: border-color 0.15s, color 0.15s;
}
.bp-close:hover { border-color: var(--border-hi); color: var(--text); }
.bp-run-meta { flex: 1; }
.bp-run-id { font-family: var(--font-m); font-size: 9px; color: var(--muted); letter-spacing: 0.1em; }
.bp-run-date { font-family: var(--font-m); font-size: 11px; color: var(--text2); margin-top: 1px; }
.brief-preview .detail-run-id {
  font-family: var(--font-m);
  font-size: 11px;
  color: var(--text2);
  letter-spacing: 0.04em;
}
.bp-body { flex: 1; overflow-y: auto; padding: 20px; }
.bp-body::-webkit-scrollbar { width: 3px; }
.bp-body::-webkit-scrollbar-thumb { background: var(--muted); border-radius: 2px; }
.bp-rendered {
  font-size: 12px; color: var(--text2); line-height: 1.7; font-family: var(--font-b);
}
.bp-rendered :deep(h1), .bp-rendered :deep(h2), .bp-rendered :deep(h3) {
  margin-top: 1em; margin-bottom: 0.5em; color: var(--text);
}
.bp-rendered :deep(pre) { white-space: pre-wrap; }
.bp-footer { padding: 12px 20px; border-top: 1px solid var(--border); flex-shrink: 0; }
.brief-footer {
  font-family: var(--font-b);
  font-size: 12px;
  color: var(--text2);
  line-height: 1.5;
  padding: 12px 0 0;
  border-top: 1px solid var(--border);
  margin-top: 0;
}
.btn-sm {
  font-family: var(--font-m); font-size: 9px; letter-spacing: 0.08em;
  padding: 7px 12px; border-radius: 3px;
  border: 1px solid var(--border); background: transparent; color: var(--text2);
  cursor: pointer;
}
.btn-sm:hover { border-color: var(--border-hi); color: var(--text); }
.brief-preview .btn-sm,
.brief-preview .btn-copy-brief {
  background: var(--surface);
  border: 1px solid var(--border);
  color: var(--text2);
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.brief-preview .btn-sm:hover,
.brief-preview .btn-copy-brief:hover {
  border-color: var(--border-hi);
  color: var(--text);
}
.spinner {
  width: 10px; height: 10px; border: 1.5px solid rgba(255, 184, 48, 0.3);
  border-top-color: var(--watch); border-radius: 50%;
  animation: spin 0.8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }
.key-set-badge { font-family: var(--font-m); font-size: 8px; letter-spacing: 1px; color: var(--opp); background: rgba(0,255,163,0.1); border: 1px solid rgba(0,255,163,0.3); border-radius: 3px; padding: 2px 6px; flex-shrink: 0; }
.key-row { display: flex; align-items: center; gap: 6px; }
.key-row .key-input { flex: 1; }
.sched-time { font-family: var(--font-m); font-size: 9px; color: var(--text2); margin-top: 6px; }
.sched-time span { color: var(--cyan2); }

@media (max-width: 900px) {
  .agent-right-col .kpi-row { grid-template-columns: 1fr 1fr; }
  .history-table-head,
  .run-row { grid-template-columns: 120px 1fr 70px 60px; }
  .run-watchlist { display: none; }
  .run-dur { display: none; }
}

/* ═══ PRD Tab 4: Mobility Signal Intelligence — Mobile + tablette (< 1024px) ═══ */
/* Header mobile unifié (titre + toggle + KPI) — visible sur mobile et tablette */
.agent-panel-header-mobile {
  display: none;
  flex-direction: column;
  padding: 12px 14px 0;
  flex-shrink: 0;
  border-bottom: 1px solid var(--border);
  background: var(--bg);
}

@media (max-width: 1023px) {
  .agent-panel-header-mobile {
    display: flex;
  }

  .agent-panel-header-mobile .panel-title-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 10px;
  }

  .agent-panel-header-mobile .panel-title {
    font-family: var(--font-d);
    font-size: 17px;
    font-weight: 700;
    letter-spacing: 1px;
    text-transform: uppercase;
    color: var(--text);
  }

  .agent-panel-header-mobile .panel-title span {
    color: var(--cyan);
  }

  .agent-panel-header-mobile .agent-toggle {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .agent-panel-header-mobile .toggle-label {
    font-family: var(--font-m);
    font-size: 8px;
    letter-spacing: 1px;
    text-transform: uppercase;
    color: var(--opp);
  }

  .agent-panel-header-mobile .toggle-track {
    width: 30px;
    height: 16px;
    border-radius: 8px;
    background: rgba(0,255,163,0.3);
    border: 1px solid var(--opp);
    position: relative;
    cursor: pointer;
    padding: 0;
    flex-shrink: 0;
  }

  .agent-panel-header-mobile .toggle-track.on {
    background: rgba(0,255,163,0.4);
  }

  .agent-panel-header-mobile .toggle-thumb {
    position: absolute;
    top: 2px;
    left: 2px;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--text2);
    transition: transform 0.2s;
  }

  .agent-panel-header-mobile .toggle-track.on .toggle-thumb {
    transform: translateX(14px);
    background: var(--opp);
  }

  .kpi-grid-mobile {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
    margin-bottom: 10px;
  }

  .kpi-card-mobile {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 8px 10px;
  }

  .kpi-card-mobile .kpi-val {
    font-family: var(--font-d);
    font-size: 20px;
    font-weight: 700;
    line-height: 1;
    color: var(--text);
  }

  .kpi-card-mobile .kpi-val.green { color: var(--opp); }
  .kpi-card-mobile .kpi-val.cyan { color: var(--cyan); }
  .kpi-card-mobile .kpi-lbl {
    font-family: var(--font-m);
    font-size: 7px;
    letter-spacing: 1px;
    text-transform: uppercase;
    color: var(--text2);
    margin-top: 2px;
  }

  .kpi-row-horiz {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 0;
    border-bottom: 1px solid var(--border);
    border-top: 1px solid var(--border);
    flex-shrink: 0;
    margin-bottom: 0;
  }

  .kpi-h-card {
    padding: 8px 10px;
    border-right: 1px solid var(--border);
    text-align: center;
  }

  .kpi-h-card:last-child { border-right: none; }
  .kpi-h-val {
    font-family: var(--font-d);
    font-size: 18px;
    font-weight: 700;
    color: var(--text);
    line-height: 1;
  }
  .kpi-h-val.green { color: var(--opp); }
  .kpi-h-val.cyan { color: var(--cyan); }
  .kpi-h-lbl {
    font-family: var(--font-m);
    font-size: 6.5px;
    letter-spacing: 0.5px;
    text-transform: uppercase;
    color: var(--text2);
    margin-top: 2px;
  }

  .agent-mobile-tabs {
    display: flex;
    border-bottom: 1px solid var(--border);
    background: var(--bg);
    flex-shrink: 0;
  }

  .agent-mobile-tab {
    flex: 1;
    height: 38px;
    font-family: var(--font-m);
    font-size: 9px;
    letter-spacing: 1px;
    text-transform: uppercase;
    color: var(--text2);
    background: transparent;
    border: none;
    border-bottom: 2px solid transparent;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
  }

  .agent-mobile-tab.active {
    color: var(--cyan);
    border-bottom-color: var(--cyan);
  }

  .agent-tab-icon {
    width: 14px;
    height: 14px;
    flex-shrink: 0;
    color: inherit;
  }

  .agent-body {
    flex-direction: column;
  }

  .agent-left-col.agent-config-panel {
    width: 100%;
    flex: 1;
    min-height: 0;
    border-right: none;
    padding: 0;
    position: relative;
  }

  .agent-right-col.agent-history-panel {
    width: 100%;
    flex: 1;
    min-height: 0;
    padding: 0;
  }

  /* Masquer le hero desktop sur mobile + tablette */
  .agent-hero.agent-header.agent-hero-desktop {
    display: none;
  }

  /* Masquer header + KPI du panneau History (déjà dans panel-header-mobile) */
  .agent-right-col .monitor-header.history-header,
  .agent-right-col .kpi-row {
    display: none;
  }

  .agent-title {
    font-size: 22px;
    letter-spacing: 2px;
    flex: 1;
  }

  .status-strip {
    width: 100%;
  }

  .config-scroll {
    padding: 0 16px 20px;
  }

  .cfg-section {
    padding: 20px 0;
  }

  /* Schedule presets: scroll horizontal */
  .schedule-grid.schedule-presets {
    display: flex;
    flex-wrap: nowrap;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;
    gap: 6px;
    padding-bottom: 4px;
  }

  .schedule-grid.schedule-presets::-webkit-scrollbar {
    display: none;
  }

  .sched-opt.preset-btn {
    flex-shrink: 0;
    min-width: 120px;
    min-height: 44px;
    padding: 10px 12px;
  }
  .sched-opt.preset-btn .s-freq { font-size: 12px; }
  .sched-opt.preset-btn .s-time { font-size: 9px; }

  /* Query preset select: full width on mobile + tablette */
  .query-preset-row .query-preset-select {
    width: 100%;
    font-size: 16px;
    min-height: 44px;
  }

  /* Query list (watchlist-style on mobile + tablette) */
  .query-item {
    padding: 10px 12px;
    gap: 10px;
  }

  .query-input {
    font-size: 16px;
    min-width: 0;
  }

  .query-del {
    width: 32px;
    height: 32px;
    min-width: 32px;
    min-height: 32px;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  /* History header sticky + Run Now */
  .monitor-header.history-header {
    position: sticky;
    top: 0;
    background: var(--bg);
    padding: 12px 16px;
    z-index: 10;
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }

  .run-now-in-header {
    display: flex;
  }

  .btn-run-now {
    font-size: 12px;
    padding: 10px 18px;
    min-height: 40px;
  }

  /* History: table head hidden on small screens, run cards */
  .history-table-head {
    display: none;
  }

  .history-area.history-list {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 12px 16px 80px;
  }

  .run-row.run-card {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    padding: 10px 12px;
    border-radius: 6px;
    gap: 0;
    text-align: left;
  }

  .run-row.run-card .run-cell-dt {
    display: none;
  }

  .run-card-mobile {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .run-card-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 4px;
  }

  .run-name {
    font-family: var(--font-m);
    font-size: 9px;
    letter-spacing: 0.5px;
    color: var(--text);
  }

  .run-status {
    font-family: var(--font-m);
    font-size: 7px;
    letter-spacing: 1px;
    text-transform: uppercase;
    padding: 2px 6px;
    border-radius: 2px;
  }

  .run-status.done {
    background: rgba(0,255,163,0.1);
    color: var(--opp);
    border: 1px solid rgba(0,255,163,0.3);
  }

  .run-status.sched {
    background: rgba(0,229,255,0.1);
    color: var(--cyan);
    border: 1px solid rgba(0,229,255,0.3);
  }

  .run-meta {
    font-family: var(--font-m);
    font-size: 8px;
    color: var(--text2);
    margin-bottom: 5px;
  }

  .run-preview {
    font-family: var(--font-b);
    font-size: 11px;
    color: var(--text2);
    line-height: 1.4;
    margin-bottom: 6px;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .run-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .run-signals-txt {
    font-family: var(--font-m);
    font-size: 8px;
    color: var(--text2);
  }

  .run-link {
    font-family: var(--font-m);
    font-size: 8px;
    letter-spacing: 0.5px;
    color: var(--cyan2);
    cursor: pointer;
  }

  .run-time.run-card-date,
  .run-card-meta,
  .run-card-signals,
  .run-watchlist,
  .run-row.run-card .run-channels,
  .run-dur {
    display: none;
  }

  /* KPI row mobile + tablette: 2x2 grid */
  .kpi-row {
    grid-template-columns: 1fr 1fr;
    padding: 12px 16px;
    gap: 8px;
  }

  .kpi-val {
    font-size: 20px;
  }

  /* Run detail (brief preview) → overlay plein écran */
  .brief-preview.run-detail-aside {
    position: fixed;
    inset: 0;
    z-index: 200;
    background: var(--bg);
    overflow-y: auto;
    width: 100%;
    max-width: 100%;
    transform: translateX(100%);
    transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    padding: 0;
    border-left: none;
  }

  .brief-preview.run-detail-aside.open {
    transform: translateX(0);
  }

  .bp-header.run-detail-header {
    position: sticky;
    top: 0;
    background: rgba(2, 11, 24, 0.95);
    backdrop-filter: blur(10px);
    padding: 12px 16px;
    border-bottom: 1px solid var(--border);
    display: flex;
    align-items: center;
    gap: 12px;
    z-index: 1;
  }

  .run-detail-back-btn {
    font-family: var(--font-m);
    font-size: 10px;
    letter-spacing: 1px;
    color: var(--cyan2);
    background: transparent;
    border: none;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 8px 0;
    min-height: 44px;
  }

  .bp-body.run-detail-content {
    padding: 16px;
  }

  .bp-rendered.run-brief-content {
    font-size: 13px;
    line-height: 1.7;
  }

  .bp-close {
    margin-left: auto;
  }

  /* Left footer (Config) — fixe en bas de l’écran, la config scroll derrière */
  .left-footer {
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
    padding: 10px 14px 16px;
    padding-bottom: calc(16px + env(safe-area-inset-bottom, 0px));
    background: linear-gradient(to bottom, transparent, var(--bg) 40%);
    display: flex;
    gap: 8px;
    z-index: 50;
  }

  .agent-left-col .config-scroll {
    padding-bottom: 100px;
  }

  .left-footer .btn-save,
  .left-footer .btn-run {
    flex: 1 1 0;
    min-width: 0;
    min-height: 44px;
    font-family: var(--font-d);
    font-size: 13px;
    font-weight: 700;
    letter-spacing: 0.08em;
    padding: 12px 16px;
    border-radius: 6px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .left-footer .btn-save {
    background: var(--surface);
    border: 1px solid var(--cyan);
    color: var(--cyan2);
  }
  .left-footer .btn-save:hover:not(:disabled) {
    background: rgba(0, 200, 255, 0.1);
    border-color: var(--cyan2);
  }
  .left-footer .btn-run {
    background: var(--opp);
    color: #020b18;
  }
  .btn-run .btn-run-icon { margin-right: 6px; }

  /* Detail overlay (brief) — topbar + sections */
  .detail-overlay .detail-topbar {
    display: flex;
    align-items: center;
    padding: 10px 12px;
    border-bottom: 1px solid var(--border);
    flex-shrink: 0;
    gap: 8px;
  }

  .detail-overlay .btn-back,
  .detail-overlay .run-detail-back-btn {
    font-family: var(--font-m);
    font-size: 10px;
    letter-spacing: 0.05em;
    color: var(--text2);
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 4px;
    padding: 8px 12px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
  }
  .detail-overlay .btn-back:hover,
  .detail-overlay .run-detail-back-btn:hover {
    border-color: var(--border-hi);
    color: var(--text);
  }

  .detail-run-id {
    font-family: var(--font-m);
    font-size: 10px;
    color: var(--text2);
    flex: 1;
    text-align: center;
  }

  .detail-overlay .btn-export {
    font-family: var(--font-m);
    font-size: 10px;
    letter-spacing: 0.05em;
    color: var(--text2);
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 4px;
    padding: 8px 12px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
  }
  .detail-overlay .btn-export:hover {
    border-color: var(--border-hi);
    color: var(--text);
  }

  .detail-overlay .bp-close-dt { margin-left: auto; }
  .detail-overlay .bp-close-dt { display: none; }

  .detail-scroll {
    flex: 1;
    overflow-y: auto;
    padding: 14px 14px 20px;
  }

  .brief-section-label {
    font-family: var(--font-m);
    font-size: 8px;
    letter-spacing: 1.5px;
    text-transform: uppercase;
    color: var(--cyan2);
    margin-bottom: 6px;
  }

  .brief-text { font-size: 12px; color: var(--text2); line-height: 1.7; }
  .brief-footer {
    font-family: var(--font-b);
    font-size: 12px;
    color: var(--text2);
    line-height: 1.5;
    padding: 12px 0 0;
    border-top: 1px solid var(--border);
  }

  /* Status strip → ligne horizontale compacte sur mobile + tablette */
  .status-strip {
    flex-direction: row;
    flex-wrap: wrap;
    gap: 6px 16px;
    margin-top: 8px;
  }

  .status-block {
    flex-direction: row;
    align-items: center;
    gap: 4px;
  }

  .status-block .status-label {
    font-size: 8px;
    letter-spacing: 0.5px;
    white-space: nowrap;
  }

  .status-block .status-val {
    font-size: 9px;
  }

  /* Delivery channels — inputs 16px pour éviter le zoom iOS */
  .d-input {
    font-size: 16px;
    min-height: 40px;
    padding: 0 10px;
  }

  /* Descriptions delivery moins verbeux sur mobile + tablette */
  .d-desc {
    font-size: 10px;
    margin-bottom: 4px;
  }

  /* Query preset select — déjà 16px mais renforcement */
  .query-preset-row .query-preset-select {
    font-size: 16px;
  }

  /* API key input */
  .cfg-section .d-input[type="password"] {
    font-size: 16px;
    min-height: 44px;
    letter-spacing: 2px;
  }
}

</style>
