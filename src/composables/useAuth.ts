import { computed, ref } from 'vue'

const AUTH_STORAGE_KEY = 'mobility_auth'
const AUTH_EXPIRY_MS = 7 * 24 * 60 * 60 * 1000 // 7 jours

function getStoredAuth(): boolean {
  if (typeof localStorage === 'undefined') return false
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY)
    if (!raw) return false
    const data = JSON.parse(raw) as { expiresAt?: number }
    if (data.expiresAt && Date.now() > data.expiresAt) {
      localStorage.removeItem(AUTH_STORAGE_KEY)
      return false
    }
    return true
  } catch {
    return false
  }
}

const isAuthenticatedRef = ref(getStoredAuth())

export function useAuth() {
  const isAuthenticated = computed(() => isAuthenticatedRef.value)

  function login() {
    isAuthenticatedRef.value = true
    const payload = { expiresAt: Date.now() + AUTH_EXPIRY_MS }
    try {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(payload))
    } catch {
      // localStorage indisponible (navigation privée, etc.)
    }
  }

  function logout() {
    isAuthenticatedRef.value = false
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY)
    } catch {
      // ignore
    }
  }

  return {
    isAuthenticated,
    login,
    logout,
  }
}
