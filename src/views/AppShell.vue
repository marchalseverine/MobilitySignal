<script setup lang="ts">
import { RouterLink, RouterView, useRoute } from 'vue-router'

const route = useRoute()

const hideShellNav = () => route.name === 'signal'
</script>

<template>
  <div class="app-shell" :class="{ 'app-shell--no-nav': hideShellNav() }">
    <nav v-if="!hideShellNav()" class="shell-nav">
      <div class="shell-nav-left">
        <div class="shell-logo">
          <span class="shell-logo-mark">root_</span>
          <span class="shell-logo-text">Mobility Signal Intelligence</span>
        </div>
        <div class="shell-nav-links">
          <RouterLink
            to="/signal"
            class="shell-nav-link"
            active-class="shell-nav-link-active"
          >
            Mobility Signal Intelligence (demo)
          </RouterLink>
        </div>
      </div>
      <div class="shell-nav-right">
        <span class="shell-badge">Prototype</span>
      </div>
    </nav>

    <main class="shell-main">
      <RouterView />
    </main>
  </div>
</template>

<style scoped>
.app-shell {
  position: relative;
  z-index: 3;
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}

.shell-nav {
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 32px;
  background: linear-gradient(to bottom, rgba(5, 5, 12, 0.96), rgba(5, 5, 12, 0.8), transparent);
  backdrop-filter: blur(16px);
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}

.shell-nav-left {
  display: flex;
  align-items: center;
  gap: 20px;
}

.shell-logo {
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-family: var(--font-b);
}

.shell-logo-mark {
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New',
    monospace;
  font-size: 11px;
  letter-spacing: 3px;
  text-transform: uppercase;
  color: var(--coral);
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid rgba(255, 107, 107, 0.4);
}

.shell-logo-text {
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 1px;
  color: var(--text);
}

.shell-nav-links {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: 8px;
}

.shell-nav-link {
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New',
    monospace;
  font-size: 11px;
  letter-spacing: 1.5px;
  text-transform: uppercase;
  padding: 6px 14px;
  border-radius: 999px;
  border: 1px solid transparent;
  color: rgba(232, 232, 240, 0.6);
  text-decoration: none;
  transition: all 0.2s ease;
}

.shell-nav-link:hover {
  color: var(--text);
  border-color: rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.03);
}

.shell-nav-link-active {
  color: var(--cyan2);
  border-color: rgba(0, 200, 255, 0.4);
  background: rgba(0, 200, 255, 0.1);
}

.shell-nav-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.shell-badge {
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New',
    monospace;
  font-size: 10px;
  letter-spacing: 2px;
  text-transform: uppercase;
  color: var(--cyan2);
  padding: 5px 12px;
  border-radius: 999px;
  border: 1px solid rgba(0, 200, 255, 0.4);
  background: rgba(0, 200, 255, 0.08);
}

.shell-logout {
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New',
    monospace;
  font-size: 10px;
  letter-spacing: 1.5px;
  text-transform: uppercase;
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: transparent;
  color: rgba(232, 232, 240, 0.7);
  cursor: pointer;
  transition: all 0.2s ease;
}

.shell-logout:hover {
  border-color: rgba(255, 107, 107, 0.7);
  background: rgba(255, 107, 107, 0.12);
  color: var(--coral);
}

.shell-main {
  min-height: calc(100vh - 58px);
}

.app-shell--no-nav .shell-main {
  min-height: 100vh;
}

@media (max-width: 1023px) {
  .shell-nav {
    padding-inline: 16px;
  }

  .shell-logo-text {
    display: none;
  }

  .shell-nav-links {
    gap: 4px;
  }

  .shell-nav-link {
    padding-inline: 10px;
  }
}
</style>

