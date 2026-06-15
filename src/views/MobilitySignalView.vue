<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import SignalFeed from '../components/SignalFeed.vue'
import PartnershipTracker from '../components/PartnershipTracker.vue'
import BriefGenerator from '../components/BriefGenerator.vue'
import AgentView from './AgentView.vue'
import PartnershipConfirmModal from '../components/PartnershipConfirmModal.vue'
import { usePartnershipExtract, partnershipSavedCount } from '../composables/usePartnershipExtract'
import { scanArticles } from '../services/partnershipService'
import type { Signal } from '../data/signals'

type PanelName = 'signals' | 'tracker' | 'brief' | 'agent'

const route = useRoute()
const router = useRouter()

const panelFromRoute = computed(() => {
  const p = route.params.panel as string | undefined
  if (p === 'signals' || p === 'tracker' || p === 'brief' || p === 'agent') return p
  return 'signals'
})

const activePanel = ref<PanelName>(panelFromRoute.value)
watch(panelFromRoute, (v) => { activePanel.value = v }, { immediate: true })

// Dynamic counters for nav (filled by panels on load)
const signalCount = ref<number>(20)
const partnershipCount = ref<number>(34)

const { triggerExtract } = usePartnershipExtract()

function onExtractPartnership(signal: Signal) {
  triggerExtract(signal)
}

// ── Option B: auto-scan ───────────────────────────────────────────────────────

const pendingCount = ref(0)
const isScanning = ref(false)
const scanDone = ref(0) // incremented when scan finishes — PartnershipTracker watches this to reload

async function onSignalsLoaded(signals: Signal[]) {
  if (signals.length === 0) return
  isScanning.value = true
  try {
    const result = await scanArticles(
      signals.map(s => ({ title: s.title, summary: s.summary, url: s.url }))
    )
    if (result.added > 0) {
      pendingCount.value += result.added
    }
  } catch {
    // scan is best-effort, never block the UI
  } finally {
    isScanning.value = false
    scanDone.value++
  }
}

// Intro state to match demo behavior exactly
const introState = ref<'visible' | 'hiding' | 'gone'>('visible')

// Modal API info (brief uses project OpenAI key via backend)
const showModal = ref(false)

function enterDashboard() {
  if (introState.value !== 'visible') return
  introState.value = 'hiding'
  setTimeout(() => {
    introState.value = 'gone'
    router.replace({ name: 'signal', params: { panel: 'signals' } })
  }, 700)
}

function switchPanel(name: PanelName) {
  if (activePanel.value === name) return
  router.push({ name: 'signal', params: { panel: name } })
}

function openModal() {
  showModal.value = true
}

function closeModal() {
  showModal.value = false
}

// Particle canvas (from demo, PRD-01)
let resizeHandler: (() => void) | null = null
let animationFrameId: number | null = null
let keyHandler: ((e: KeyboardEvent) => void) | null = null

onMounted(() => {
  const canvas = document.getElementById('bg') as HTMLCanvasElement | null
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  interface Particle {
    x: number
    y: number
    vx: number
    vy: number
    r: number
    a: number
  }

  let particles: Particle[] = []
  let W = 0
  let H = 0

  const resizeCanvas = () => {
    W = (canvas.width = window.innerWidth)
    H = (canvas.height = window.innerHeight)
  }

  const initParticles = () => {
    particles = []
    const count = Math.floor((W * H) / 14000)
    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * W,
        y: Math.random() * H,
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.3,
        r: Math.random() * 1.5 + 0.5,
        a: Math.random() * 0.6 + 0.1,
      })
    }
  }

  const drawParticles = () => {
    ctx.clearRect(0, 0, W, H)
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i]!
      p.x += p.vx
      p.y += p.vy
      if (p.x < 0 || p.x > W) p.vx *= -1
      if (p.y < 0 || p.y > H) p.vy *= -1
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
      ctx.fillStyle = `rgba(0,200,255,${p.a})`
      ctx.fill()
      for (let j = i + 1; j < particles.length; j++) {
        const q = particles[j]!
        const dx = p.x - q.x
        const dy = p.y - q.y
        const dist = Math.sqrt(dx * dx + dy * dy)
        if (dist < 120) {
          ctx.beginPath()
          ctx.moveTo(p.x, p.y)
          ctx.lineTo(q.x, q.y)
          ctx.strokeStyle = `rgba(0,200,255,${0.08 * (1 - dist / 120)})`
          ctx.lineWidth = 0.5
          ctx.stroke()
        }
      }
    }
    animationFrameId = requestAnimationFrame(drawParticles)
  }

  resizeCanvas()
  initParticles()
  drawParticles()

  resizeHandler = () => {
    resizeCanvas()
    initParticles()
  }
  window.addEventListener('resize', resizeHandler)

  keyHandler = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      closeModal()
    }
  }
  window.addEventListener('keydown', keyHandler)

  // Initial panel / intro state from route (plus de hash)
  const p = panelFromRoute.value
  if (p !== 'signals') {
    activePanel.value = p
  }
  if (route.params.panel) {
    introState.value = 'gone'
  }
})

onBeforeUnmount(() => {
  if (resizeHandler) {
    window.removeEventListener('resize', resizeHandler)
  }
  if (animationFrameId !== null) {
    cancelAnimationFrame(animationFrameId)
  }
  if (keyHandler) {
    window.removeEventListener('keydown', keyHandler)
  }
})
</script>

<template>
  <!-- INTRO SCREEN aligned with demo -->
  <div
    v-if="introState !== 'gone'"
    id="intro"
    :class="{ hidden: introState === 'hiding' }"
  >
    <div class="intro-bg-grid"></div>
    <div class="intro-glow"></div>

    <div class="intro-logo-corner">root_</div>

    <div class="intro-content">
      <div class="intro-eyebrow">Prototype · March 2026 · Confidential</div>
      <div class="intro-title">
        MobilitySignal<br /><span>Signal</span>
      </div>
      <div class="intro-subtitle">Intelligence Dashboard · Prototype</div>
      <div class="intro-divider"></div>

      <div class="intro-context">
        <div class="ctx-block">
          <div class="ctx-number">
            72<span style="font-size: 16px; color: var(--text2)">h</span>
          </div>
          <div class="ctx-label">Build time</div>
          <div class="ctx-desc">From idea to functional, deployable prototype</div>
        </div>
        <div class="ctx-block">
          <div class="ctx-number">4</div>
          <div class="ctx-label">Active modules</div>
          <div class="ctx-desc">Signal Feed · Partnership Tracker · AI Brief Generator · Intelligence Agent</div>
        </div>
        <div class="ctx-block">
          <div class="ctx-number" style="color: var(--coral)">0</div>
          <div class="ctx-label">Templates used</div>
          <div class="ctx-desc">
            Built from scratch, tailored to MobilitySignal Intelligence's sector
          </div>
        </div>
      </div>

      <p class="intro-pitch">
        This prototype demonstrates what ROOT can build for
        <strong>MobilitySignal Intelligence's clients</strong> — custom tools, delivered fast, where the client keeps
        <strong>100% ownership of the code</strong>. No generic SaaS. No 6‑month wait. A real product, in production.
      </p>

      <div class="intro-cta">
        <button
          class="cta-btn"
          type="button"
          @click="enterDashboard"
        >
          View the demo →
        </button>
        <span class="cta-hint">Signal Feed · Partnership Tracker · AI Brief Generator · Intelligence Agent</span>
      </div>
    </div>
  </div>

  <!-- SHELL NAV + PANELS aligned with demo -->
  <div v-show="introState === 'gone'">
    <nav>
      <div class="nav-logo">
        <div class="pulse-dot"></div>
        <div>
          <div class="logo-text">MOBILITYSIGNAL SIGNAL</div>
          <div class="logo-sub">INTELLIGENCE DASHBOARD · LIVE</div>
        </div>
      </div>
      <div class="nav-tabs">
        <button
          class="nav-tab"
          :class="{ active: activePanel === 'signals' }"
          type="button"
          @click="switchPanel('signals')"
          aria-label="Signal Feed"
        >
          <span class="nav-tab-label-full">Signal Feed</span>
          <span class="nav-tab-label-short">Signal</span>
          <span class="nav-count">{{ signalCount }}</span>
        </button>
        <button
          class="nav-tab"
          :class="{ active: activePanel === 'tracker' }"
          type="button"
          @click="switchPanel('tracker')"
          aria-label="Partnership Tracker"
        >
          <span class="nav-tab-label-full">Partnership Tracker</span>
          <span class="nav-tab-label-short">Tracker</span>
          <span class="nav-count">{{ partnershipCount }}</span>
        </button>
        <button
          class="nav-tab"
          :class="{ active: activePanel === 'brief' }"
          type="button"
          @click="switchPanel('brief')"
          aria-label="AI Brief Generator"
        >
          <span class="nav-tab-icon nav-tab-icon--brief" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <path d="M14 2v6h6" />
              <path d="M16 13H8" />
              <path d="M16 17H8" />
              <path d="M10 9H8" />
            </svg>
          </span>
          <span class="nav-tab-label-full">AI Brief Generator</span>
          <span class="nav-tab-label-short">Brief</span>
        </button>
        <button
          class="nav-tab"
          :class="{ active: activePanel === 'agent' }"
          type="button"
          @click="switchPanel('agent')"
          aria-label="Intelligence Agent"
        >
          <span class="nav-tab-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="2.5" />
              <path d="M12 5v2M12 17v2M5 12h2M17 12h2" />
              <path d="M7.05 7.05l1.42 1.42M15.54 15.54l1.42 1.42M7.05 16.95l1.42-1.42M15.54 8.46l1.42-1.42" />
            </svg>
          </span>
          <span class="nav-tab-label-full">Intelligence Agent</span>
          <span class="nav-tab-label-short">Agent</span>
        </button>
      </div>
      <div class="nav-right">
        <div class="root-badge">BUILT BY root_</div>
        <button
          class="btn-settings"
          type="button"
          aria-label="API Settings"
          @click="openModal"
        >
          ⚙
        </button>
      </div>
    </nav>

    <div
      id="panel-signals"
      class="panel"
      :class="{ active: activePanel === 'signals' }"
    >
      <SignalFeed
        @loaded-count="signalCount = $event"
        @loaded-signals="onSignalsLoaded"
        @extract-partnership="onExtractPartnership"
      />
    </div>
    <div
      id="panel-tracker"
      class="panel"
      :class="{ active: activePanel === 'tracker' }"
    >
      <PartnershipTracker
        :pending-count="pendingCount"
        :is-scanning="isScanning"
        :scan-done="scanDone"
        :partnership-saved-count="partnershipSavedCount"
        @loaded-count="partnershipCount = $event"
        @pending-count="pendingCount = $event"
      />
    </div>
    <div
      id="panel-brief"
      class="panel"
      :class="{ active: activePanel === 'brief' }"
    >
      <BriefGenerator />
    </div>
    <div
      id="panel-agent"
      class="panel"
      :class="{ active: activePanel === 'agent' }"
    >
      <AgentView />
    </div>
  </div>

  <!-- MODAL: API & Brief panel — information only -->
  <div
    class="modal-bg"
    :class="{ open: showModal }"
  >
    <div class="modal modal--info">
      <div class="modal-title">API & Brief panel</div>
      <div class="modal-info-block">
        <h4 class="modal-info-heading">What this panel does</h4>
        <p>
          The <strong>AI Brief</strong> panel turns selected market signals into a CEO-ready intelligence brief. You filter and select signals, then generate a structured brief (Executive Summary, Top 3 Signals, Risks & Opportunities, Strategic Recommendation) powered by OpenAI.
        </p>

        <h4 class="modal-info-heading">Flow</h4>
        <ol class="modal-info-list">
          <li><strong>Step 1 — Filter:</strong> Narrow by category (Opportunity / Risk / Watch) and impact (High / Medium / Low).</li>
          <li><strong>Step 2 — Select signals:</strong> Choose which signals to include in the brief (use “Select all” or pick individually).</li>
          <li><strong>Step 3 — Generate:</strong> Click <strong>Generate brief</strong> to create the brief using the project's OpenAI integration.</li>
        </ol>

        <p>
          The brief is generated using the project OpenAI key (configured on the server). No need to enter a key in the panel. </p>

      </div>
      <div class="modal-actions">
        <button
          class="btn-primary"
          type="button"
          @click="closeModal"
        >
          Got it
        </button>
      </div>
    </div>
  </div>

  <!-- Partnership extraction modal (Option A) -->
  <PartnershipConfirmModal />
</template>

<style scoped>
/* All design comes from style.css to stay 1:1 with the demo. */
.btn-pres {
  font-family: var(--font-m);
  font-size: 10px;
  letter-spacing: 1px;
  text-transform: uppercase;
  color: var(--text2);
  background: transparent;
  border: 1px solid transparent;
  border-radius: 4px;
  padding: 6px 10px;
  cursor: pointer;
  transition: color 0.2s, border-color 0.2s;
}
.btn-pres:hover {
  color: var(--cyan2);
  border-color: rgba(0, 229, 255, 0.25);
}
</style>

