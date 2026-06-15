<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '../composables/useAuth'

const router = useRouter()
const { login } = useAuth()

const password = ref('')
const loading = ref(false)
const error = ref('')
const wrapSuccess = ref(false)

async function handleSubmit() {
  if (loading.value) return
  error.value = ''
  wrapSuccess.value = false

  if (password.value !== 'mobility2026') {
    error.value = 'Código incorrecto'
    return
  }

  loading.value = true
  wrapSuccess.value = true
  login()

  const redirect = (router.currentRoute.value.query.redirect as string | undefined) ?? '/'
  await router.replace(redirect)

  loading.value = false
}
</script>

<template>
  <div class="portal-page">
    <div class="portal-noise"></div>
    <div class="portal-scanline"></div>

    <div class="scene">
      <div class="hero-bg"></div>
      <div class="grid-3d"></div>
      <div class="orb orb-1"></div>
      <div class="orb orb-2"></div>
      <div class="orb orb-3"></div>
    </div>

    <div class="vignette"></div>

    <nav>
      <div class="nav-logo">root<span>_</span></div>
      <div class="nav-badge">Acceso restringido</div>
    </nav>

    <div class="portal-wrap" :class="{ success: wrapSuccess }">
      <div class="portal-card">
        <div class="portal-logo">root<span>_</span> × <span class="mobility-brand">mobility signal</span></div>
        <div class="portal-label">Introduce el código de acceso</div>
        <form
          autocomplete="off"
          @submit.prevent="handleSubmit"
        >
          <div class="code-input-wrap">
            <input
              v-model="password"
              type="password"
              class="code-input"
              placeholder="••••"
              maxlength="20"
              autocomplete="off"
              aria-label="Código de acceso"
            />
          </div>
          <button
            type="submit"
            class="portal-btn"
          >
            {{ loading ? 'Accessing…' : 'Access presentation' }}
          </button>
          <div
            class="portal-error"
            :class="{ visible: !!error }"
            aria-live="polite"
          >
            {{ error }}
          </div>
        </form>
        <div class="portal-badge">Confidencial · Uso exclusivo cliente Mobility Signal Intelligence</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.portal-page {
  --black: #050508;
  --dark: #0a0a0f;
  --panel: #0f0f18;
  --border: rgba(255, 255, 255, 0.07);
  --border2: rgba(255, 255, 255, 0.12);
  --text: #e8e8f0;
  --muted: rgba(232, 232, 240, 0.45);
  --dim: rgba(232, 232, 240, 0.2);
  --coral: #ff6b6b;
  --blue: #4fc3f7;
  --purple: #9b59b6;
  --green: #00e5a0;
  --white: #ffffff;
}

.portal-page {
  position: fixed;
  inset: 0;
  z-index: 9998;
  min-height: 100%;
  min-height: 100dvh;
  font-family: 'Space Grotesk', sans-serif;
  background: var(--black);
  color: var(--text);
  overflow-x: hidden;
  overflow-y: auto;
  -webkit-tap-highlight-color: transparent;
}

.portal-page .portal-noise::before {
  content: '';
  position: fixed;
  inset: 0;
  background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.035'/%3E%3C/svg%3E");
  pointer-events: none;
  z-index: 2;
  opacity: 0.5;
}

.portal-page .portal-scanline {
  position: fixed;
  left: 0;
  right: 0;
  height: 3px;
  background: linear-gradient(90deg, transparent, rgba(75, 195, 247, 0.2), transparent);
  pointer-events: none;
  z-index: 3;
  animation: portal-scan 6s linear infinite;
  opacity: 0.6;
  box-shadow: 0 0 20px rgba(75, 195, 247, 0.3);
}
@keyframes portal-scan {
  0% { transform: translateY(-100%); }
  100% { transform: translateY(100vh); }
}

.portal-page .scene {
  position: fixed;
  inset: 0;
  perspective: 1200px;
  perspective-origin: 50% 50%;
  z-index: 0;
}

.portal-page .hero-bg {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(ellipse 100% 80% at 50% 20%, rgba(75, 195, 247, 0.08) 0%, transparent 50%),
    radial-gradient(ellipse 80% 100% at 80% 80%, rgba(255, 107, 107, 0.06) 0%, transparent 45%),
    radial-gradient(ellipse 60% 60% at 20% 50%, rgba(155, 89, 182, 0.05) 0%, transparent 50%),
    var(--black);
}

.portal-page .grid-3d {
  position: absolute;
  bottom: 0;
  left: 50%;
  width: 200vmax;
  height: 200vmax;
  margin-left: -100vmax;
  transform: rotateX(75deg) translateY(30%);
  transform-origin: center bottom;
  background-image:
    linear-gradient(rgba(75, 195, 247, 0.12) 1px, transparent 1px),
    linear-gradient(90deg, rgba(75, 195, 247, 0.12) 1px, transparent 1px);
  background-size: 4vmax 4vmax;
  mask-image: linear-gradient(to bottom, transparent 0%, rgba(0, 0, 0, 0.3) 20%, rgba(0, 0, 0, 0.8) 60%, black 100%);
  animation: portal-grid 20s linear infinite;
}
@keyframes portal-grid {
  0% { transform: rotateX(75deg) translateY(30%) translateZ(0); }
  100% { transform: rotateX(75deg) translateY(30%) translateZ(-80px); }
}

.portal-page .orb {
  position: absolute;
  border-radius: 50%;
  filter: blur(100px);
  pointer-events: none;
  animation: portal-orb 8s ease-in-out infinite alternate;
}
.portal-page .orb-1 {
  width: 70vmin;
  height: 70vmin;
  background: radial-gradient(circle, rgba(75, 195, 247, 0.15), transparent 70%);
  top: -20%;
  right: -10%;
}
.portal-page .orb-2 {
  width: 50vmin;
  height: 50vmin;
  background: radial-gradient(circle, rgba(255, 107, 107, 0.12), transparent 70%);
  bottom: -10%;
  left: -15%;
  animation-delay: -4s;
}
.portal-page .orb-3 {
  width: 40vmin;
  height: 40vmin;
  background: radial-gradient(circle, rgba(155, 89, 182, 0.1), transparent 70%);
  top: 40%;
  left: 50%;
  transform: translate(-50%, -50%);
  animation-delay: -2s;
}
@keyframes portal-orb {
  from { opacity: 0.5; transform: scale(1); }
  to { opacity: 1; transform: scale(1.2); }
}
.portal-page .orb-3 {
  transform: translate(-50%, -50%);
}

.portal-page .vignette {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 5;
  background: radial-gradient(ellipse 80% 70% at 50% 50%, transparent 40%, rgba(0, 0, 0, 0.5) 100%);
}

.portal-page nav {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 100;
  padding: 20px 48px;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  background: linear-gradient(to bottom, rgba(5, 5, 8, 0.8), transparent);
  backdrop-filter: blur(8px);
}
.portal-page .nav-logo {
  order: 1;
  font-family: 'Montserrat', sans-serif;
  font-weight: 800;
  font-size: 20px;
  color: var(--white);
}
.portal-page .nav-logo span {
  color: var(--coral);
}
.portal-page .nav-badge {
  order: 2;
  font-family: 'JetBrains Mono', monospace;
  font-size: 10px;
  color: var(--coral);
  border: 1px solid rgba(255, 107, 107, 0.3);
  border-radius: 3px;
  padding: 5px 12px;
  letter-spacing: 1px;
  text-transform: uppercase;
}

.portal-page .portal-wrap {
  position: fixed;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10;
  padding: 24px;
}

.portal-page .portal-card {
  width: 100%;
  max-width: 420px;
  background: rgba(15, 15, 24, 0.85);
  border: 1px solid var(--border2);
  border-radius: 24px;
  padding: 48px 40px;
  backdrop-filter: blur(24px);
  position: relative;
  overflow: hidden;
  animation: portal-card-in 1.2s cubic-bezier(0.16, 1, 0.3, 1) forwards;
  opacity: 0;
  transform: scale(0.9) translateY(20px);
  box-shadow:
    0 0 0 1px rgba(75, 195, 247, 0.1),
    0 25px 80px rgba(0, 0, 0, 0.6),
    0 0 60px rgba(75, 195, 247, 0.05);
}
.portal-page .portal-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(75, 195, 247, 0.6), transparent);
  opacity: 0.8;
}
.portal-page .portal-card::after {
  content: '';
  position: absolute;
  inset: -1px;
  border-radius: 25px;
  padding: 1px;
  background: linear-gradient(135deg, rgba(75, 195, 247, 0.15), transparent 40%, transparent 60%, rgba(255, 107, 107, 0.1));
  -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
  mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
  -webkit-mask-composite: xor;
  mask-composite: exclude;
  pointer-events: none;
}
@keyframes portal-card-in {
  to { opacity: 1; transform: scale(1) translateY(0); }
}

.portal-page .mobility-brand {
  font-family: 'Nunito', sans-serif;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--text);
}

.portal-page .portal-logo {
  font-family: 'Montserrat', sans-serif;
  font-weight: 800;
  font-size: clamp(22px, 5.5vw, 28px);
  color: var(--white);
  letter-spacing: -0.5px;
  text-align: center;
  margin-bottom: 8px;
}
.portal-page .portal-logo span {
  color: var(--coral);
}

.portal-page .portal-label {
  font-family: 'JetBrains Mono', monospace;
  font-size: clamp(9px, 2.2vw, 10px);
  letter-spacing: 2px;
  text-transform: uppercase;
  color: var(--muted);
  text-align: center;
  margin-bottom: clamp(20px, 4vw, 32px);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
}
.portal-page .portal-label::before,
.portal-page .portal-label::after {
  content: '';
  display: block;
  width: min(24px, 6vw);
  height: 1px;
  background: var(--border2);
}

.portal-page .code-input-wrap {
  position: relative;
  margin-bottom: 24px;
}
.portal-page .code-input {
  width: 100%;
  font-family: 'JetBrains Mono', monospace;
  font-size: clamp(20px, 5vw, 28px);
  font-weight: 700;
  letter-spacing: clamp(6px, 2.5vw, 12px);
  text-align: center;
  padding: clamp(14px, 3.5vw, 20px) clamp(16px, 4vw, 24px);
  min-height: 52px;
  background: rgba(0, 0, 0, 0.4);
  border: 1px solid var(--border2);
  border-radius: 12px;
  color: var(--white);
  outline: none;
  transition: border-color 0.3s, box-shadow 0.3s;
  -webkit-appearance: none;
  appearance: none;
}
.portal-page .code-input::placeholder {
  color: var(--dim);
  letter-spacing: clamp(4px, 1.5vw, 8px);
}
.portal-page .code-input:focus {
  border-color: rgba(75, 195, 247, 0.5);
  box-shadow: 0 0 0 3px rgba(75, 195, 247, 0.1);
}

.portal-page .portal-btn {
  width: 100%;
  font-family: 'Montserrat', sans-serif;
  font-size: clamp(13px, 3vw, 14px);
  font-weight: 700;
  letter-spacing: 1px;
  text-transform: uppercase;
  padding: clamp(16px, 4vw, 18px) 24px;
  min-height: 52px;
  background: linear-gradient(135deg, rgba(75, 195, 247, 0.2), rgba(75, 195, 247, 0.08));
  border: 1px solid rgba(75, 195, 247, 0.35);
  border-radius: 12px;
  color: var(--blue);
  cursor: pointer;
  transition: all 0.3s;
  -webkit-tap-highlight-color: transparent;
}
.portal-page .portal-btn:hover {
  background: linear-gradient(135deg, rgba(75, 195, 247, 0.3), rgba(75, 195, 247, 0.15));
  border-color: rgba(75, 195, 247, 0.5);
  box-shadow: 0 0 30px rgba(75, 195, 247, 0.15);
}

.portal-page .portal-error {
  font-family: 'JetBrains Mono', monospace;
  font-size: 11px;
  color: var(--coral);
  text-align: center;
  margin-top: 16px;
  min-height: 20px;
  opacity: 0;
  transition: opacity 0.3s;
}
.portal-page .portal-error.visible {
  opacity: 1;
  animation: portal-shake 0.5s ease;
}
@keyframes portal-shake {
  0%, 100% { transform: translateX(0); }
  20% { transform: translateX(-8px); }
  40% { transform: translateX(8px); }
  60% { transform: translateX(-4px); }
  80% { transform: translateX(4px); }
}

.portal-page .portal-badge {
  margin-top: 28px;
  text-align: center;
  font-family: 'JetBrains Mono', monospace;
  font-size: 9px;
  letter-spacing: 2px;
  text-transform: uppercase;
  color: var(--muted);
}

.portal-page .portal-wrap.success .portal-card {
  animation: portal-success 0.6s ease forwards;
}
@keyframes portal-success {
  0% { box-shadow: 0 0 0 0 rgba(0, 229, 160, 0.4); }
  70% { box-shadow: 0 0 0 20px rgba(0, 229, 160, 0); }
  100% { box-shadow: 0 0 0 1px rgba(75, 195, 247, 0.1), 0 25px 80px rgba(0, 0, 0, 0.6), 0 0 60px rgba(0, 229, 160, 0.2); }
}

@media (max-width: 1023px) {
  .portal-page .portal-wrap {
    padding: 16px;
  }
  .portal-page .portal-card {
    max-width: 100%;
    padding: clamp(28px, 6vw, 40px) clamp(20px, 5vw, 32px);
    border-radius: 20px;
  }
  .portal-page .portal-card::after {
    border-radius: 21px;
  }
  .portal-page nav {
    padding: 14px 20px;
    flex-direction: row;
  }
  .portal-page .nav-logo {
    order: 1;
    font-size: 18px;
  }
  .portal-page .nav-badge {
    order: 2;
    font-size: 9px;
    padding: 4px 10px;
  }
  .portal-page .grid-3d {
    background-size: 6vmax 6vmax;
  }
  .portal-page .orb-1 {
    width: 50vmin;
    height: 50vmin;
  }
  .portal-page .orb-2 {
    width: 35vmin;
    height: 35vmin;
  }
  .portal-page .orb-3 {
    width: 28vmin;
    height: 28vmin;
  }
}

@media (max-width: 480px) {
  .portal-page .portal-wrap {
    padding: 16px;
  }
  .portal-page .portal-card {
    padding: 28px 20px;
    border-radius: 20px;
  }
  .portal-page .portal-card::after {
    border-radius: 21px;
  }
  .portal-page .portal-label::before,
  .portal-page .portal-label::after {
    width: 16px;
  }
  .portal-page .code-input-wrap {
    margin-bottom: 18px;
  }
  .portal-page .code-input {
    min-height: 48px;
    font-size: 22px;
  }
  .portal-page .portal-btn {
    min-height: 48px;
    padding: 14px 20px;
  }
  .portal-page .portal-error {
    font-size: 10px;
    margin-top: 12px;
  }
  .portal-page .portal-badge {
    margin-top: 20px;
    font-size: 8px;
    letter-spacing: 1px;
  }
  .portal-page nav {
    padding: 12px 16px;
    flex-direction: row;
  }
  .portal-page .nav-logo {
    order: 1;
  }
  .portal-page .nav-badge {
    order: 2;
  }
}

@media (max-width: 360px) {
  .portal-page .portal-logo {
    font-size: 20px;
  }
  .portal-page .code-input {
    font-size: 18px;
    letter-spacing: 4px;
  }
  .portal-page .portal-btn {
    font-size: 12px;
    padding: 14px 20px;
    min-height: 48px;
  }
}
</style>
