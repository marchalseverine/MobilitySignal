<script setup lang="ts">
import { RouterLink } from 'vue-router'
// For now we embed the existing HTML presentation via an iframe.
</script>

<template>
  <div class="presentation-root">
    <div class="presentation-frame-wrap">
      <iframe
        src="/presentation.html"
        title="root_ × Mobility Signal Intelligence presentation"
        class="presentation-iframe"
      />
    </div>
    <RouterLink to="/signal" class="presentation-demo-cta">
      Mobility Signal Intelligence (Demo)
    </RouterLink>
  </div>
</template>

<style scoped>
.presentation-root {
  position: relative;
  z-index: 3;
  min-height: 100vh;
  padding: 0;
  overflow: hidden; /* évite double scroll, le scroll est dans l’iframe */
  width: 100%;
  max-width: 100vw;
}

.presentation-frame-wrap {
  position: relative;
  width: 100%;
  max-width: 100%;
  height: 100vh;
  min-height: 100vh;
  overflow: hidden;
}

.presentation-iframe {
  position: absolute;
  inset: 0;
  border: none;
  width: 100%;
  height: 100%;
  max-width: 100%;
  /* permet le scroll tactile dans l’iframe sur mobile + tablette */
  touch-action: pan-y;
}

.presentation-demo-cta {
  position: fixed;
  bottom: 24px;
  right: 24px;
  z-index: 100;
  font-family: var(--font-m, 'JetBrains Mono', ui-monospace, monospace);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 1.5px;
  text-transform: uppercase;
  color: var(--text, #e8e8f0);
  text-decoration: none;
  padding: 12px 20px;
  border-radius: 999px;
  border: 1px solid rgba(0, 200, 255, 0.4);
  background: rgba(0, 200, 255, 0.1);
  backdrop-filter: blur(8px);
  transition: all 0.2s ease;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
}

.presentation-demo-cta:hover {
  color: #fff;
  border-color: rgba(0, 200, 255, 0.6);
  background: rgba(0, 200, 255, 0.18);
  transform: translateY(-1px);
}
</style>

