## PRD‑02 — Panel 1 : Signal Feed

> Versión 2.0 · Actualizado: Marzo 2026
> Alcance: arquitectura técnica, flujo de datos, comportamiento funcional

---

## 1. Vista funcional

### ¿Qué es el Signal Feed?

El Signal Feed es el **panel de vigilancia de mercado** de Mobility Signal Intelligence. Agrega automáticamente artículos de noticias provenientes de 3 fuentes de API externas (NewsData.io, GNews, NewsAPI), los normaliza, clasifica y muestra en forma de tarjetas interactivas.

### Lo que ve el usuario

- Hasta **25 artículos recientes** sobre temas de automoción + IA, ordenados del más reciente al más antiguo.
- Cada tarjeta muestra: fuente, fecha relativa, clasificación (OPPORTUNITY / THREAT / WATCH), resumen, etiquetas temáticas, nivel de impacto, enlace al artículo original.
- Una **barra de filtros** permite restringir la vista por clasificación o por etiqueta.
- Un **contador en tiempo real** (stats row) refleja la distribución de la selección activa.
- Al hacer clic en una tarjeta se abre una **modal de detalle** con toda la información y el enlace fuente.
- Un botón **i** abre una modal informativa sobre las fuentes de datos y los enlaces de debug.

### Ciclo de vida de los datos

1. Al cargar la página, el front llama a la API del backend.
2. Si el backend está disponible y devuelve datos → visualización en vivo.
3. Si el backend no está disponible o devuelve 0 resultados → fallback a un conjunto estático de 20 señales incluido en el front.
4. El backend cachea los resultados durante 6h para preservar las cuotas de API (especialmente NewsData.io plan free: 200 créditos/día compartidos con el agente de enriquecimiento).

---

## 2. Arquitectura técnica

### 2.1 Diagrama general

```
┌─────────────────────────────────────────────────────────────────────┐
│                         FRONTEND (Vue 3 SPA)                        │
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │ SignalFeed.vue (componente principal)                        │   │
│  │                                                             │   │
│  │  onMounted()                                                │   │
│  │    └─► signalService.ts ──── fetch(`/api/signals`) ─────────┼───┼──────────┐
│  │                                                             │   │          │
│  │  allSignals (ref<Signal[]>)                                 │   │          │
│  │    └─► filteredSignals (computed)                           │   │          │
│  │          └─► filtra por clasificación o etiqueta            │   │          │
│  │                                                             │   │          │
│  │  currentFilter (ref) ◄── botones filter bar                 │   │          │
│  │  selectedSignal (ref) ◄── clic en tarjeta → modal detalle   │   │          │
│  │  showInfoModal (ref) ◄── botón i → modal info               │   │          │
│  └─────────────────────────────────────────────────────────────┘   │          │
│                                                                     │          │
│  Fallback estático: src/data/signals.fallback.ts                    │          │
│  (20 señales hardcodeadas, usadas si API inaccesible)               │          │
└─────────────────────────────────────────────────────────────────────┘          │
                                                                                 │
                          HTTP GET /api/signals                                  │
                                                                                 ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                         BACKEND (Express.js)                                    │
│                                                                                 │
│  routes/signals.js — GET /api/signals                                           │
│                                                                                 │
│  ┌─────────────┐                                                                │
│  │ ¿Cache hit? │──── SÍ ──► res.json(cached)  (TTL 6h, node-cache)            │
│  └──────┬──────┘                                                                │
│         │ NO                                                                    │
│         ▼                                                                       │
│  ┌──────────────────────────────────────────────────┐                          │
│  │  getQueries()                                    │                          │
│  │  ¿Watchlist activa? → queries de watchlist       │                          │
│  │  Si no → DEFAULT_QUERIES (8 consultas fijas)     │                          │
│  └──────────────────────────┬───────────────────────┘                          │
│                             │                                                   │
│         Promise.all([...]) — fetch en paralelo                                  │
│                             │                                                   │
│         ┌───────────────────┼──────────────────────┐                           │
│         ▼                   ▼                      ▼                           │
│  ┌─────────────┐    ┌─────────────┐    ┌──────────────┐                       │
│  │ newsdata.js │    │  gnews.js   │    │ newsapi.js   │                       │
│  │ NewsData.io │    │  GNews.io   │    │ NewsAPI.org  │                       │
│  │ /api/1/latest│   │ /api/v4/search│  │ /v2/everything│                      │
│  │ size=10/q   │    │ max=15/q    │    │ pageSize=10/q │                      │
│  │ Promise.all │    │ slice(0,10) │    │ slice(0,10)  │                       │
│  │ todas las q │    │ máx 10 q    │    │ máx 10 q     │                       │
│  └──────┬──────┘    └──────┬──────┘    └──────┬───────┘                       │
│         │                  │                  │                                │
│         └──────────────────┼──────────────────┘                               │
│                            │                                                   │
│                     Merge de artículos                                          │
│                     [...newsdata, ...gnews, ...newsapi]                        │
│                     campo provider etiquetado en cada artículo                 │
│                            │                                                   │
│                     Si 0 artículos → res.json(fallback estático)               │
│                            │                                                   │
│              ┌─────────────▼──────────────┐                                   │
│              │  Deduplicación por URL      │                                   │
│              │  (a.link ?? a.url ?? a.article_id) │                            │
│              └─────────────┬──────────────┘                                   │
│                            │                                                   │
│              ┌─────────────▼──────────────┐                                   │
│              │  Ordenación por pubDate desc│                                   │
│              │  (artículos más recientes   │                                   │
│              │   primero)                  │                                   │
│              └─────────────┬──────────────┘                                   │
│                            │                                                   │
│              ┌─────────────▼──────────────┐                                   │
│              │  slice(0, 25)               │                                   │
│              │  normalizeArticle() ×25     │                                   │
│              │  → classify, tag, impact    │                                   │
│              └─────────────┬──────────────┘                                   │
│                            │                                                   │
│              ┌─────────────▼──────────────┐                                   │
│              │  guaranteeDistribution()    │                                   │
│              │  mín 2 OPPORTUNITY + THREAT │                                   │
│              └─────────────┬──────────────┘                                   │
│                            │                                                   │
│                    cache.set('signals', final, 21600)                          │
│                    res.json(final)                                              │
└────────────────────────────────────────────────────────────────────────────────┘
                            │
                            ▼
               ┌────────────────────────┐
               │  NewsData.io API       │  NEWSDATA_API_KEY requerido
               │  GNews API             │  GNEWS_API_KEY (opcional)
               │  NewsAPI.org           │  NEWSAPI_KEY (opcional)
               └────────────────────────┘
```

---

### 2.2 Detalle de las etapas del backend

#### Etapa 1 — Verificación de caché
`node-cache` con TTL de 6h. Si existe un resultado en caché, se devuelve inmediatamente sin ninguna llamada a la API. El header de respuesta `X-Signals-Pipeline` expone el resumen del pipeline para depuración.

#### Etapa 2 — getQueries()
Determina las consultas a ejecutar:
- Si hay una **watchlist activa** definida (`data/watchlistStore.js`), se usan sus queries.
- Si no, se usan las **8 DEFAULT_QUERIES** fijas que cubren los temas: automotive OEM + GenAI, CarPlay, EV, dealership IA, ADAS, Tesla, batería/carga, connected car.

#### Etapa 3 — Fetch en paralelo (Promise.all)
Las 3 fuentes se llaman simultáneamente mediante `Promise.allSettled`:

| Fuente | Servicio | Consultas | Máx artículos/query | Clave env |
|--------|---------|----------|---------------------|-----------|
| NewsData.io | `newsdata.js` | todas (sin límite) | 10 | `NEWSDATA_API_KEY` (obligatorio) |
| GNews | `gnews.js` | primeras 10 | 15 | `GNEWS_API_KEY` (opcional) |
| NewsAPI.org | `newsapi.js` | primeras 10 | 10 | `NEWSAPI_KEY` (opcional) |

- Si falta una clave, la fuente se **ignora silenciosamente** (resultado `[]`).
- `Promise.allSettled` garantiza que un error en una fuente no bloquee las otras.
- Cada servicio normaliza su respuesta al formato interno común antes de devolverla.
- El campo `provider` (`'newsdata'` | `'gnews'` | `'newsapi'`) se etiqueta en cada artículo al hacer el merge.

#### Etapa 4 — Fallback estático
Si las 3 fuentes devuelven 0 artículos (todas con error o cuotas agotadas), el backend sirve `data/signals.fallback.json` — un archivo JSON estático embebido.

#### Etapa 5 — Deduplicación
Por URL: `a.link ?? a.url ?? a.article_id`. Los duplicados entre fuentes (mismo artículo indexado por NewsData y GNews) se eliminan conservando la primera ocurrencia.

#### Etapa 6 — Ordenación por fecha
`deduped.slice().sort()` por `pubDate` descendente. Los artículos sin fecha se envían al final (timestamp 0). Garantiza que el `slice(0, 25)` siguiente conserve los 25 artículos más recientes.

#### Etapa 7 — Normalización (`normalizer.js`)
Cada artículo pasa por `normalizeArticle()` que produce el objeto `Signal` estándar:

```
Artículo bruto (formato variable según fuente)
         │
         ▼
┌────────────────────────────────────────────┐
│ normalizeArticle(article, id)              │
│                                            │
│  title    ← article.title (máx 120 chars)  │
│  source   ← article.source_name            │
│  time     ← toRelativeTime(pubDate)        │
│  url      ← article.link ?? article.url    │
│  summary  ← article.description (máx 200) │
│  provider ← article.provider              │
│  id       ← índice (1..25)                 │
│                                            │
│  classification ← classifyArticle(text)   │
│    THREAT si keyword threat/risk/decline…  │
│    OPPORTUNITY si growth/launch/partner…   │
│    WATCH si ningún match (por defecto)     │
│                                            │
│  tags ← extractTags(text, keywords)        │
│    OEM / GenAI / EV / Dealership / ADAS    │
│    Fallback: ['OEM'] si ningún match       │
│                                            │
│  impact ← scoreImpact(text)               │
│    HIGH si entidad clave (Apple, Tesla…)   │
│    MEDIUM si OEM principal                 │
│    LOW en caso contrario                   │
└────────────────────────────────────────────┘
```

#### Etapa 8 — guaranteeDistribution()
Fuerza un mínimo de **2 OPPORTUNITY** y **2 THREAT** en los resultados. Si alguna de estas clases tiene menos de 2 artículos, se reclasifican artículos WATCH. Evita un feed monocromático cuando las APIs devuelven muchos artículos neutros.

---

### 2.3 Detalle del frontend

#### signalService.ts
Servicio de abstracción entre el componente y la API:
- `fetchSignals()`: llama a `GET /api/signals`, devuelve los datos en vivo o el fallback estático en caso de error.
- `getLastSignalsSource()`: devuelve `'live'` o `'fallback'` — usado para mostrar la etiqueta `#Live API` en las tarjetas.

#### SignalFeed.vue — estado reactivo

| Ref | Tipo | Función |
|-----|------|-----------|
| `allSignals` | `Signal[]` | Datos brutos de la API |
| `currentFilter` | `FilterValue` | Filtro activo (ALL / clasificación / etiqueta) |
| `loading` | `boolean` | Estado de carga |
| `selectedSignal` | `Signal \| null` | Señal abierta en la modal de detalle |
| `showInfoModal` | `boolean` | Modal "fuentes de datos" abierta |
| `isLiveSource` | `boolean` | Fuente en vivo o fallback |

#### filteredSignals (computed)
```
allSignals
    │
    ├── filter === 'ALL' → devuelve todo
    ├── filter === 'OPPORTUNITY'|'THREAT'|'WATCH' → filtra por clasificación
    └── filter === 'OEM'|'GenAI'|'EV'|'Dealership' → filtra por tags.includes()
```

#### classificationCounts (computed)
Cuenta OPPORTUNITY / THREAT / WATCH **sobre el conjunto filtrado** (no sobre allSignals). El stats row refleja siempre la selección activa.

---

### 2.4 Rutas de debug del backend

Cada fuente puede consultarse por separado, sin caché, para diagnosticar problemas de API:

| Ruta | Fuente | Caché |
|------|--------|-------|
| `GET /api/signals` | Todas las fuentes | Sí (6h) |
| `GET /api/signals/newsdata` | Solo NewsData.io | No |
| `GET /api/signals/gnews` | Solo GNews | No |
| `GET /api/signals/newsapi` | Solo NewsAPI | No |

Las rutas de debug devuelven un objeto `{ meta, signals }` con el detalle por query (status, count, error si aplica).

---

## 3. Modelo de datos — Signal

```typescript
interface Signal {
  id: number                              // índice 1..25
  title: string                           // máx 120 chars
  source: string                          // nombre de la publicación
  time: string                            // "2h ago" | "3d ago" | "1w ago"…
  classification: 'OPPORTUNITY' | 'THREAT' | 'WATCH'
  tags: string[]                          // ['OEM', 'GenAI', 'EV', 'Dealership', 'ADAS']
  summary: string                         // máx 200 chars
  impact: 'HIGH' | 'MEDIUM' | 'LOW'
  url?: string | null                     // enlace al artículo original
  provider?: 'newsdata' | 'gnews' | 'newsapi' | null  // fuente API (ausente = fallback estático)
}
```

---

## 4. Reglas de clasificación

### Clasificación (THREAT > OPPORTUNITY > WATCH)

| Clase | Keywords que la activan |
|-------|------------------------|
| THREAT | threat, risk, challenge, decline, drop, surpass, overtake, disrupts, bypass, replaces |
| OPPORTUNITY | growth, opportunity, increase, launch, deploy, expand, partner, invest, accelerate, breakthrough |
| WATCH | *(por defecto si ningún match)* |

> **Nota**: THREAT se verifica primero. Un artículo con "launch" y "challenge" será clasificado THREAT.

### Impacto

| Nivel | Condición |
|-------|-----------|
| HIGH | Menciona: Apple, Google, Nvidia, BYD, OpenAI, CarPlay, ChatGPT, Tesla, Microsoft, Amazon, Qualcomm |
| MEDIUM | Menciona un OEM principal (Volkswagen, Stellantis, GM, Toyota, BMW, Mercedes, Ford, Hyundai, Renault, Kia) |
| LOW | Ninguno de los criterios anteriores |

### Etiquetas (Tags)

| Etiqueta | Keywords que la activan |
|----------|------------------------|
| OEM | oem, automaker, volkswagen, stellantis, gm, toyota, bmw, mercedes, ford, hyundai, renault, kia |
| GenAI | genai, generative ai, gpt, claude, llm, chatgpt, openai, mistral, gemini, large language model |
| EV | ev, electric vehicle, bev, battery electric, charging, ultium, meb |
| Dealership | dealer, dealership, sales agent, lead conversion |
| ADAS | adas, autonomous, self-driving, waymo, mobileye |

> Fallback: si ninguna etiqueta coincide, se asigna `['OEM']` por defecto.

---

## 5. Limitaciones y restricciones conocidas

| Restricción | Detalle |
|-------------|---------|
| Cuota NewsData.io | 200 créditos/día (plan free), compartidos con el agente de enriquecimiento. Caché de 6h = máx 4 refresco/día. |
| GNews + NewsAPI | Opcionales. Si faltan las claves, se ignoran silenciosamente. |
| Clasificación basada en keywords | Sin LLM — clasificación por coincidencia de palabras clave. Riesgo de falsos positivos/negativos. |
| MAX_SIGNALS = 25 | Límite fijo. Más allá de 25 artículos deduplicados y ordenados, el resto se ignora. |
| Caché compartida | La caché es global (no por watchlist). Cambiar de watchlist no fuerza un refresco inmediato si la caché sigue válida. |

---

## 6. Variables de entorno requeridas

| Variable | Obligatorio | Uso |
|----------|-------------|-----|
| `NEWSDATA_API_KEY` | Sí | Acceso a NewsData.io |
| `GNEWS_API_KEY` | No | Acceso a GNews (fuente complementaria) |
| `NEWSAPI_KEY` | No | Acceso a NewsAPI.org (fuente complementaria) |
| `VITE_API_BASE_URL` | No (dev) | URL del backend Express (front → back) |
