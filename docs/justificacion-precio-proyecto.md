# Justificación de Precio — Mobility Signal Intelligence Dashboard

> **Documento confidencial** · Preparado por root_ · Marzo 2026
> Versión 1.0 · Uso interno: defensa de propuesta comercial

---

## Resumen ejecutivo

**Mobility Signal Intelligence** es un producto de inteligencia de mercado construido con tecnología de vanguardia, integración de IA generativa y un diseño de nivel profesional. Este documento justifica el precio del proyecto funcionalidad por funcionalidad, comparando con tarifas de mercado estándar y contextualizando el valor diferencial de un equipo AI-native.

### Rango de precio defendido

| Fase | Descripción | Precio |
|---|---|---|
| **Prototipo funcional** | Dashboard completo + datos reales + agente básico | **12 000 – 18 000 €** |
| **V1 producción** | Plataforma completa + agente autónomo + despliegue | **35 000 – 50 000 €** |
| **Retainer mensual** | Evoluciones + monitoreo + nuevas funcionalidades | **3 500 – 6 000 €/mes** |

---

## Metodología de valoración

### Por qué no usamos el TJM como base

Un equipo AI-native entrega en **2–5 días lo que una agencia estándar tarda 6–8 semanas**. Calcular el precio en base a días trabajados penalizaría la eficiencia tecnológica y distorsionaría el valor real entregado.

**Nuestra valoración se basa en:**

1. **Valor del entregable** — ¿Qué costaría este producto en el mercado?
2. **Complejidad técnica** — Medida por número de integraciones, capas de arquitectura y nivel de ingeniería requerido
3. **Impacto estratégico** — ¿Qué decisiones de negocio habilita este producto?
4. **Velocidad de entrega** — Prima por ejecución en semanas, no trimestres

### Escala de complejidad utilizada

| Nivel | Descripción | Multiplicador de mercado |
|---|---|---|
| ⬜ Básico | UI estática, sin lógica de negocio | ×1.0 |
| 🟦 Estándar | Componentes interactivos, estado local | ×1.5 |
| 🟧 Avanzado | Integraciones externas, estado global | ×2.5 |
| 🔴 Expert | IA generativa, agentes autónomos, arquitectura distribuida | ×4.0 |

---

## Desglose por módulo y funcionalidad

---

### MÓDULO 0 — Fundaciones y sistema visual

**Descripción:** Arquitectura base de la aplicación, sistema de diseño completo, capa visual cinématica.

#### 0.1 Sistema de diseño custom

| Elemento | Complejidad | Precio de mercado estimado | Justificación |
|---|---|---|---|
| Paleta de colores + variables CSS globales | 🟦 Estándar | 800 € | 20+ variables semánticas, theming completo |
| Sistema tipográfico (3 fuentes, jerarquía clara) | 🟦 Estándar | 600 € | Rajdhani / Space Mono / DM Sans con mapping semántico |
| Grid y layout responsivo | 🟦 Estándar | 1 200 € | CSS Grid + Flexbox + breakpoints |
| Componentes base reutilizables | 🟧 Avanzado | 2 500 € | Badge, card, button, modal, filtros |
| **Subtotal sistema de diseño** | | **5 100 €** | |

#### 0.2 Efectos visuales y animaciones

| Elemento | Complejidad | Precio de mercado estimado | Justificación |
|---|---|---|---|
| Canvas de partículas animadas (WebGL/Canvas API) | 🔴 Expert | 3 500 € | Física de partículas, conexiones dinámicas, densidad adaptativa por viewport, requestAnimationFrame optimizado |
| Overlay de scanlines + noise (estética terminal) | 🟧 Avanzado | 1 200 € | Gradientes repetidos + SVG feTurbulence, sin impacto en legibilidad |
| Animaciones staggered (fade-up en cascada) | 🟧 Avanzado | 1 500 € | Sistema de delays CSS, consistente en todos los módulos |
| Transición intro → app (cubic-bezier personalizado) | 🟧 Avanzado | 800 € | Secuencia de entrada en 8 pasos, timing preciso |
| Efecto 3D tilt en cards (hover) | 🔴 Expert | 2 200 € | perspective() + rotateX/Y basado en posición cursor, sin librería externa |
| **Subtotal animaciones** | | **9 200 €** | |

#### 0.3 Shell de aplicación

| Elemento | Complejidad | Precio de mercado estimado | Justificación |
|---|---|---|---|
| Pantalla intro (portal de acceso) | 🟧 Avanzado | 2 000 € | Identidad de marca, 8 elementos animados, CTA de entrada |
| Navegación (3 paneles, estado activo) | 🟦 Estándar | 1 200 € | Tabs reactivos, switching suave, badge ROOT |
| Modal de configuración (API key) | 🟧 Avanzado | 1 500 € | Sincronización bidireccional panel↔modal, sin persistencia, Escape handling |
| Gestión de estado global (Vue Composition API) | 🟧 Avanzado | 2 000 € | signals[], partnerships[], apiKey, filtros — sin librería externa |
| **Subtotal shell** | | **6 700 €** | |

**TOTAL MÓDULO 0: 21 000 €**

---

### MÓDULO 1 — Panel Signal Feed (Panel 1)

**Descripción:** Feed de señales de mercado curadas, en tiempo real, con filtros y visualización interactiva.

#### 1.1 Modelo de datos y arquitectura

| Elemento | Complejidad | Precio de mercado estimado | Justificación |
|---|---|---|---|
| Diseño del schema de señales (7 campos tipados) | 🟦 Estándar | 800 € | Modelo semántico: id, title, source, time, classification, tags, impact |
| Colección de 20 señales editorializadas | 🟧 Avanzado | 2 500 € | Investigación de mercado real (OEM + GenAI), 3 clasificaciones, 4 tags, balanceo editorial |
| **Subtotal datos** | | **3 300 €** | |

#### 1.2 UI y componentes

| Elemento | Complejidad | Precio de mercado estimado | Justificación |
|---|---|---|---|
| Grid responsivo de cards (auto-fill, minmax) | 🟦 Estándar | 1 200 € | CSS Grid adaptativo, sin media queries manuales |
| Card de señal (6 zonas de información) | 🟧 Avanzado | 3 500 € | Header + badge de clasificación + título + resumen + tags + indicador de impacto, left-border semántico |
| Barra de estadísticas reactiva | 🟦 Estándar | 1 000 € | Contadores dinámicos por clasificación, actualizados con filtro activo |
| Barra de filtros (8 botones: ALL + 3 clasificaciones + 4 tags) | 🟧 Avanzado | 2 000 € | Estado activo visual, lógica de filtrado mixta (clasificación vs. tags), reaanimación al cambiar |
| Interacción 3D tilt (mousemove en cada card) | 🔴 Expert | 2 500 € | ya contabilizado en módulo 0, aquí: integración por instancia de card |
| Animación staggered en filtrado | 🟧 Avanzado | 1 000 € | Replay de animación al cambiar filtro sin glitch |
| Estados vacíos y de error | 🟦 Estándar | 600 € | Placeholder "No signals match", sin errores JS |
| **Subtotal UI** | | **11 800 €** | |

#### 1.3 Integración con Panel 3

| Elemento | Complejidad | Precio de mercado estimado | Justificación |
|---|---|---|---|
| Exposición de signals[] como fuente de verdad compartida | 🟧 Avanzado | 1 200 € | Sin mutación, reactividad cruzada entre Panel 1 y Panel 3 |

**TOTAL MÓDULO 1: 16 300 €**

---

### MÓDULO 2 — Panel Partnership Tracker (Panel 2)

**Descripción:** Tabla interactiva de 34 partnerships OEM×IA con panel de detalle deslizante y análisis estratégico automatizado.

#### 2.1 Modelo de datos

| Elemento | Complejidad | Precio de mercado estimado | Justificación |
|---|---|---|---|
| Schema de partnerships (7 campos tipados) | 🟦 Estándar | 700 € | oem, tech, type, region, year, status, desc |
| 34 partnerships curados y verificados | 🔴 Expert | 5 500 € | Investigación profunda: partnerships reales (Volkswagen×OpenAI, Toyota×NVIDIA, etc.), validación de fechas y estados, cobertura multicontinental |
| **Subtotal datos** | | **6 200 €** | |

#### 2.2 UI y componentes

| Elemento | Complejidad | Precio de mercado estimado | Justificación |
|---|---|---|---|
| Barra de stats (4 KPIs calculados dinámicamente) | 🟦 Estándar | 900 € | Total, OEMs distintos, tech partners distintos, regiones — reactivos al dataset |
| Tabla con 6 columnas y scroll interno | 🟧 Avanzado | 2 500 € | Columnas tipadas, sorting implícito, hover states, separadores visuales |
| Badges de status (Active/Pilot/Watch) con color semántico | 🟦 Estándar | 700 € | 3 variantes de color con legibilidad garantizada sobre fondo oscuro |
| Sistema de filtros (7 botones: ALL + 3 tipos + 3 regiones) | 🟧 Avanzado | 2 200 € | Lógica de región incluye "Global", limpia selección al cambiar, un solo filtro activo |
| **Subtotal tabla** | | **6 300 €** | |

#### 2.3 Panel de detalle deslizante

| Elemento | Complejidad | Precio de mercado estimado | Justificación |
|---|---|---|---|
| Animación de apertura/cierre (width 0→320px, 0.3s) | 🟧 Avanzado | 1 500 € | Transición CSS precisa, sin layout shift, integrada con selección de fila |
| Layout interno del panel (header + meta grid + desc + assessment) | 🟧 Avanzado | 2 000 € | 4 zonas, 2×2 meta grid, scroll interno si contenido largo |
| Función getAssessment() — análisis estratégico por tipo | 🟧 Avanzado | 2 500 € | 4 evaluaciones estratégicas redactadas, orientadas al CEO, específicas por tecnología (Voice AI, AI Platform, ADAS, AI Chip) |
| Comportamiento de cierre (×, Escape, cambio de filtro) | 🟦 Estándar | 800 € | 3 triggers de cierre, limpieza de estado, sin estados residuales |
| Accesibilidad teclado (foco, Escape, roles ARIA) | 🟦 Estándar | 600 € | |
| **Subtotal panel detalle** | | **7 400 €** | |

**TOTAL MÓDULO 2: 19 900 €**

---

### MÓDULO 3 — AI Brief Generator + Integración Claude API (Panel 3)

**Descripción:** Motor de generación de briefs ejecutivos con LLM, selección de señales, prompt engineering y renderizado markdown. Es el módulo de mayor valor diferencial del producto.

#### 3.1 Layout y estructura

| Elemento | Complejidad | Precio de mercado estimado | Justificación |
|---|---|---|---|
| Layout two-column (selector 340px + output flex:1) | 🟧 Avanzado | 1 500 € | Columnas independientes con scroll propio, estable en 1440×900 y 1920×1080 |
| Header de output con metadata dinámica | 🟦 Estándar | 700 € | Número de señales seleccionadas, fecha de generación, status dot |
| Status dot animado (idle vs. generando) | 🟧 Avanzado | 900 € | Pulsación CSS durante llamada API, reset guaranteed en success y error |
| **Subtotal layout** | | **3 100 €** | |

#### 3.2 Selector de señales

| Elemento | Complejidad | Precio de mercado estimado | Justificación |
|---|---|---|---|
| Lista de 20 checkboxes con info de señal | 🟧 Avanzado | 2 000 € | Badge de clasificación + título + source/time por cada checkbox, estilizado en dark mode |
| Pre-selección automática de señales HIGH impact | 🟧 Avanzado | 800 € | Lógica de inicialización basada en campo impact, consistente tras cambios de filtro en Panel 1 |
| Toggle "Select all / Deselect all" inteligente | 🟦 Estándar | 600 € | Estado condicional: si al menos uno desmarcado → selecciona todos, si todos → desmarca todos |
| **Subtotal selector** | | **3 400 €** | |

#### 3.3 Gestión de API key

| Elemento | Complejidad | Precio de mercado estimado | Justificación |
|---|---|---|---|
| Input tipo password (sin persistencia en storage) | 🟦 Estándar | 500 € | Seguridad: nunca en localStorage ni sessionStorage |
| Indicador de estado (⚪ Not set / 🟢 Set) | 🟦 Estándar | 400 € | |
| Sincronización bidireccional Panel 3 ↔ Modal (gear icon) | 🟧 Avanzado | 1 500 € | Actualización en cualquier punto propaga al otro, sin desincronización |
| **Subtotal API key** | | **2 400 €** | |

#### 3.4 Integración Claude API (Anthropic)

| Elemento | Complejidad | Precio de mercado estimado | Justificación |
|---|---|---|---|
| Llamada POST directa desde navegador (browser-side) | 🔴 Expert | 3 000 € | Header `anthropic-dangerous-direct-browser-access`, gestión de CORS, sin backend intermediario |
| Construcción dinámica del prompt (persona + contexto + señales) | 🔴 Expert | 4 500 € | Prompt engineering: persona de analista senior, contexto Mobility Signal Intelligence, serialización estructurada de N señales seleccionadas con todos sus campos, instrucciones de formato markdown estrictas |
| Validación de precondiciones (0 señales → alert, 0 API key → modal) | 🟧 Avanzado | 800 € | UX sin fricciones, sin llamadas API innecesarias |
| Estado de carga (botón disabled + shimmer skeleton) | 🟧 Avanzado | 1 000 € | Loading state completo: botón, texto, animación de skeleton |
| Timeout de 30 segundos + manejo de error | 🟧 Avanzado | 1 200 € | Nunca deja la UI en estado "stuck", reset garantizado |
| **Subtotal integración IA** | | **10 500 €** | |

#### 3.5 Renderizado markdown y presentación del brief

| Elemento | Complejidad | Precio de mercado estimado | Justificación |
|---|---|---|---|
| Parser markdown custom (headings, listas, bold) | 🟧 Avanzado | 2 500 € | Implementación sin librería externa, control total del output HTML |
| Detección automática de sección "Strategic Recommendation" | 🟧 Avanzado | 1 500 € | Regex sobre output de IA, extracción de contenido, renderizado en bloque destacado |
| Bloque `rec-box` "⚡ RECOMMENDED ACTION" | 🟧 Avanzado | 1 000 € | Estilos diferenciadores, label automático, contraste máximo en dark mode |
| Sanitización HTML (DOMPurify) | 🟧 Avanzado | 800 € | Protección contra XSS en output de LLM |
| **Subtotal renderizado** | | **5 800 €** | |

**TOTAL MÓDULO 3: 25 200 €**

---

### MÓDULO 4 — Capa de integración de datos (Backend + APIs)

**Descripción:** Backend Node.js + Express como proxy de APIs externas, sistema de cache, normalización de datos, fallbacks.

#### 4.1 Backend Express

| Elemento | Complejidad | Precio de mercado estimado | Justificación |
|---|---|---|---|
| Servidor Express (puerto 3001, CORS configurado) | 🟦 Estándar | 1 000 € | Setup base, middleware básico |
| Proxy `/api/signals` → NewsData.io | 🟧 Avanzado | 2 500 € | Oculta API key del cliente, construye queries con keywords automotive+AI, normaliza respuesta al schema interno |
| Proxy `/api/partnerships` → JSON estático / Google Sheets | 🟧 Avanzado | 1 500 € | Parsing CSV, normalización al schema, preparado para migración a Sheets |
| Sistema de cache in-memory (node-cache) | 🟧 Avanzado | 1 800 € | TTL 1h para signals, 24h para partnerships, endpoint DELETE para invalidación manual |
| Endpoint de health check (`/api/health`) | ⬜ Básico | 300 € | |
| **Subtotal backend** | | **7 100 €** | |

#### 4.2 Integración NewsData.io

| Elemento | Complejidad | Precio de mercado estimado | Justificación |
|---|---|---|---|
| Integración NewsData.io (API primaria, 200 créditos/día) | 🟧 Avanzado | 2 000 € | Keywords optimizadas, gestión de presupuesto de créditos (~120/día = 40% margen), parseo de respuesta |
| Fallback GNews (API secundaria, 100 req/día) | 🟧 Avanzado | 1 500 € | Lógica de fallback automático, normalización al mismo schema |
| Normalización de artículos → schema de señales | 🔴 Expert | 3 000 € | Mapeo de campos, clasificación automática (OPPORTUNITY/THREAT/WATCH), asignación de tags, cálculo de impact — sin datos estáticos |
| **Subtotal NewsData** | | **6 500 €** | |

#### 4.3 Proxy Vite + configuración de entornos

| Elemento | Complejidad | Precio de mercado estimado | Justificación |
|---|---|---|---|
| Proxy Vite dev (`/api/*` → localhost:3001) | 🟦 Estándar | 600 € | |
| Variables de entorno (`.env`, `VITE_API_BASE_URL`) | 🟦 Estándar | 500 € | Separación dev/prod |
| **Subtotal configuración** | | **1 100 €** | |

**TOTAL MÓDULO 4: 14 700 €**

---

### MÓDULO 5 — Agente autónomo de inteligencia (PRD-06 + PRD-07)

**Descripción:** Sistema agente que monitorea fuentes de información de forma autónoma, genera briefs diarios y los distribuye por email y Slack. Es el módulo de mayor sofisticación técnica.

#### 5.1 Motor del agente

| Elemento | Complejidad | Precio de mercado estimado | Justificación |
|---|---|---|---|
| Arquitectura del agente (watchlist + ciclo de ejecución) | 🔴 Expert | 5 000 € | Estado de watchlist configurable, bucle de monitoreo, tracking de ejecuciones previas |
| Scheduler (10:30 AM hora Madrid, zona horaria correcta) | 🟧 Avanzado | 1 500 € | cron job con gestión de DST, configurable por entorno |
| Fetching paralelo multi-fuente (NewsData.io + GNews simultáneos) | 🔴 Expert | 3 500 € | Promise.all, deduplicación de artículos, merge normalizado |
| Validación y scoring de señales (sistema de impacto) | 🔴 Expert | 4 000 € | Algoritmo de puntuación: keywords por tema, recencia, diversidad de fuentes, umbral configurable |
| **Subtotal motor** | | **14 000 €** | |

#### 5.2 Generación automática de briefs

| Elemento | Complejidad | Precio de mercado estimado | Justificación |
|---|---|---|---|
| Llamada autónoma a Claude API (sin intervención humana) | 🔴 Expert | 3 000 € | Gestión de API key en backend seguro, prompt construction automática, retry logic |
| Prompt dinámico para briefs diarios (diferente al Panel 3) | 🔴 Expert | 2 500 € | Prompt orientado a resumen de 24h, comparación con día anterior, highlights automáticos |
| **Subtotal generación** | | **5 500 €** | |

#### 5.3 Canales de distribución

| Elemento | Complejidad | Precio de mercado estimado | Justificación |
|---|---|---|---|
| Integración Resend API (email HTML) | 🟧 Avanzado | 2 000 € | Template HTML del brief, configuración SMTP, manejo de errores de envío |
| Integración Slack Webhook | 🟧 Avanzado | 1 500 € | Formateo markdown para Slack (diferente de HTML), límites de caracteres, bloques estructurados |
| **Subtotal distribución** | | **3 500 €** | |

#### 5.4 Historial y auditoría (PRD-07)

| Elemento | Complejidad | Precio de mercado estimado | Justificación |
|---|---|---|---|
| Almacenamiento de run history (SQLite → PostgreSQL) | 🟧 Avanzado | 2 500 € | Schema de ejecuciones, señales procesadas, briefs generados, errores |
| API de trigger manual (`POST /api/agent/run`) | 🟧 Avanzado | 1 000 € | Endpoint de control con autenticación básica |
| Dashboard de auditoría del agente | 🟧 Avanzado | 3 000 € | Vista de historial de ejecuciones, métricas, estado del agente |
| **Subtotal auditoría** | | **6 500 €** | |

**TOTAL MÓDULO 5: 29 500 €**

---

### MÓDULO 6 — Despliegue y arquitectura de producción

**Descripción:** Configuración completa de entornos cloud, CI/CD, seguridad y monitoreo.

| Elemento | Complejidad | Precio de mercado estimado | Justificación |
|---|---|---|---|
| Frontend en Netlify/Vercel (build Vite, HTTPS, CDN global) | 🟦 Estándar | 1 200 € | Build pipeline, redirects SPA, variables de entorno |
| Backend en Railway (Node.js, entorno managed) | 🟧 Avanzado | 2 000 € | Configuración Railway, healthcheck, restart policy, logs |
| Gestión de secrets y variables de entorno (prod) | 🟧 Avanzado | 1 000 € | API keys seguras, separación por entorno, sin exposición en frontend |
| Rate limiting en backend (protección APIs externas) | 🟧 Avanzado | 1 500 € | Throttling por IP, respeto de cuotas NewsData.io/GNews |
| Migración SQLite → PostgreSQL (fase 2) | 🟧 Avanzado | 2 000 € | Managed PostgreSQL en Railway, migraciones de schema |
| Documentación de despliegue | 🟦 Estándar | 800 € | Guía paso a paso para re-despliegue independiente |
| **TOTAL MÓDULO 6** | | **8 500 €** | |

---

## Resumen de valoración por módulo

| Módulo | Descripción | Valoración de mercado |
|---|---|---|
| 0 — Fundaciones y sistema visual | Canvas, animaciones, shell, design system | **21 000 €** |
| 1 — Signal Feed | Feed en tiempo real, filtros, cards 3D | **16 300 €** |
| 2 — Partnership Tracker | Tabla + detalle deslizante + análisis estratégico | **19 900 €** |
| 3 — AI Brief Generator | LLM integration, prompt engineering, markdown rendering | **25 200 €** |
| 4 — Capa de datos | Backend, proxy, APIs externas, cache | **14 700 €** |
| 5 — Agente autónomo | Monitoreo, generación y distribución autónoma de briefs | **29 500 €** |
| 6 — Despliegue producción | Cloud, CI/CD, seguridad, documentación | **8 500 €** |
| **TOTAL MERCADO** | | **135 100 €** |

---

## Nuestra propuesta vs. precio de mercado

### Comparativa por tipo de proveedor

| Proveedor | Precio estimado | Plazo | Riesgo |
|---|---|---|---|
| Agencia de transformación digital (grande) | 100 000 – 150 000 € | 4–6 meses | Alto (overhead, rotación de equipo) |
| Agencia mid-market | 60 000 – 90 000 € | 2–4 meses | Medio |
| Consultora tecnológica (ESN) | 80 000 – 130 000 € | 3–5 meses | Medio-alto |
| **root_ (equipo AI-native)** | **35 000 – 50 000 €** | **3–6 semanas** | Bajo (equipo reducido, comunicación directa) |

### ¿Por qué somos más baratos que el mercado sin ser inferiores?

| Factor | Agencia estándar | root_ |
|---|---|---|
| Overhead estructural | 40–60% del precio va a gestión, ventas, overhead | 0% — somos los que ejecutamos |
| Velocidad de ejecución | 8–12 semanas (reuniones, aprobaciones, recursos) | 2–5 semanas (AI-native, iteraciones rápidas) |
| Tecnología utilizada | Stack convencional + integraciones manuales | AI generativa para aceleración de todo el ciclo |
| Interlocutores | 3–5 personas (PM, dev, QA, design, account) | 2 personas (developer + product ops) — sin pérdida de información |
| Deuda técnica | Frecuente (presión de plazos sin herramientas AI) | Baja (código limpio desde el primer ciclo) |

---

## El factor AI-native: prima por velocidad

Un prototipo funcional como **Mobility Signal Intelligence fue construido en 72 horas**. Esto no es un truco de magia: es el resultado de dominar herramientas de IA generativa para cada fase del ciclo de desarrollo.

### Cómo se traduce esto en valor para el cliente

| Lo que tardaría un equipo estándar | Lo que tarda root_ | Ahorro de tiempo |
|---|---|---|
| Design system custom: 2 semanas | 1–2 días | ~90% |
| Integración de API externa: 3–5 días | 4–8 horas | ~80% |
| Prompt engineering + integración LLM: 1 semana | 4–6 horas | ~85% |
| Dashboard completo V1: 6–8 semanas | 1–2 semanas | ~75% |

**El cliente paga por el resultado, no por las horas.** Root cobra menos que una agencia y entrega antes.

---

## Impacto estratégico para Mobility Signal Intelligence: retorno de inversión

### ¿Qué habilita este producto?

| Capacidad habilitada | Valor estimado de mercado / coste alternativo |
|---|---|
| Inteligencia de mercado automática diaria (antes: analista humano o sin cobertura) | 50 000–80 000 €/año en recursos humanos |
| Monitoreo de partnerships OEM×IA competidores | Herramienta SaaS equivalente: 15 000–30 000 €/año |
| Generación de briefs ejecutivos en segundos (antes: 2–4 horas/analista) | 100–200 horas/año recuperadas |
| Prototipo de producto para demostrar capacidades a clientes finales | Valor comercial directo (upsell, retención de clientes) |

**La inversión en Mobility Signal Intelligence se amortiza en menos de 6 meses solo por ahorro en recursos de inteligencia.**

---

## Recomendación de estructura comercial

### Opción A — Proyecto cerrado (recomendada para primer engagement)

```
Fase 1: Prototipo validado                    12 000 €
  └─ Dashboard funcional + datos reales
  └─ Panel 3 con Claude API
  └─ Despliegue en producción básico
  └─ Entregado en 1–2 semanas

Fase 2: V1 producción completa (condicional)  28 000 €
  └─ Agente autónomo (PRD-06 + PRD-07)
  └─ Email + Slack delivery
  └─ PostgreSQL + autenticación
  └─ Despliegue Railway + Netlify definitivo
  └─ Entregado en 3–4 semanas adicionales

TOTAL PROYECTO COMPLETO                       40 000 €
```

### Opción B — Retainer mensual (para continuidad post-lanzamiento)

```
Retainer base:                                3 500 €/mes
  └─ Mantenimiento + monitoreo
  └─ Actualización de datos de partnerships
  └─ Ajustes de prompt y modelos IA
  └─ 8h de evoluciones incluidas

Retainer ampliado:                            5 500 €/mes
  └─ Todo lo anterior
  └─ Nuevas fuentes de datos
  └─ Nuevos paneles o módulos
  └─ Informes de auditoría mensuales
  └─ 20h de evoluciones incluidas
```

### Opción C — Bundle proyecto + 3 meses retainer

```
Fase 1 + Fase 2 + 3 meses retainer base      49 500 €
  └─ Precio cerrado, sin sorpresas
  └─ 3 meses de acompañamiento incluidos
  └─ Garantía de continuidad del producto
```

---

## Condiciones de pago recomendadas

| Hito | % | Importe (sobre 40 000 €) |
|---|---|---|
| Firma del contrato + inicio | 30% | 12 000 € |
| Entrega del prototipo validado (Fase 1) | 30% | 12 000 € |
| Entrega V1 producción completa (Fase 2) | 30% | 12 000 € |
| Mes 1 post-lanzamiento (estabilización) | 10% | 4 000 € |

---

## Garantías incluidas

- **Código fuente completo** entregado al cliente al finalizar el proyecto
- **Documentación de despliegue** paso a paso para independencia operativa
- **1 mes de soporte** post-entrega incluido (bugs críticos, ajustes menores)
- **Transparencia total** sobre costes de APIs externas (estimados y reales)
- **Propiedad intelectual** transferida al cliente en su totalidad al cierre del pago

---

## Resumen ejecutivo para la negociación

> **En una frase:** Root entrega un producto de 135 000 € de valor de mercado por 40 000 €, en 5–6 semanas en lugar de 4–6 meses, gracias a una ejecución AI-native que elimina el overhead de las agencias tradicionales sin sacrificar calidad ni profundidad técnica.

### Los tres argumentos clave

1. **Velocidad verificable** — El prototipo fue construido en 72 horas. Eso no es una promesa: ya existe y puede verse.

2. **Valor documentado** — Este documento detalla 135 000 € de valor técnico justificable funcionalidad por funcionalidad. La propuesta de 40 000 € representa un descuento del 70% sobre el precio de mercado.

3. **Riesgo mínimo** — Estructura de pago por hitos, código propio, sin lock-in. Si el prototipo no convence, la exposición es de 12 000 €, no de 40 000 €.

---

*Documento preparado por root_ · Confidencial · No distribuir sin autorización*
