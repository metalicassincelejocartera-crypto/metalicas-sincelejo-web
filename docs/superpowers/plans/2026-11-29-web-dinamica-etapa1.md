# Web dinámica orientada a venta — Etapa 1 (web) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** La portada de la web cambia en cada visita, muestra la campaña vigente (calendario por defecto) y refuerza lo que empuja a comprar, con logo y portada animados.

**Architecture:** Un módulo nuevo `public/assets/portada.js` (lógica pura, sin DOM, mismo patrón que `comun.js`: lo cargan el navegador y `build.js` por `vm`) decide campaña, producto y cuenta regresiva. `build.js` prerenderiza la portada y la campaña por defecto (lo que ve Google y quien no tiene JavaScript); `app.js` las recalcula al cargar. Sin Firestore de campañas todavía (etapas 2 y 3).

**Tech Stack:** HTML/CSS/JS sin librerías, `build.js` (Node 22), `node:test` para las pruebas, Playwright (preinstalado) para verificar.

**Spec:** `docs/superpowers/specs/2026-11-29-web-dinamica-design.md` (aprobada por Julio el 29/11/2026)

## Global Constraints

- Sin librerías nuevas ni `package.json` con dependencias; solo `"test": "node --test tests/"`.
- Cero escasez falsa: prohibido "quedan N", "N personas cotizaron" o similares.
- Ningún "hasta X %" ni contador en campañas por defecto (`hastaPct: null`, `contador: false`).
- Sello de descuento (`dto-tag`) solo si `descuento(p) >= 10`.
- Todo movimiento nuevo se apaga con `prefers-reduced-motion` (ya existe la regla global `styles.css:34`; no añadir `animation` sin pasar por ella).
- Zona horaria de las campañas: Bogotá (UTC−5, sin horario de verano). Fin de campaña = 23:59:59 Bogotá.
- `localStorage` guarda solo `ms_ult` (`{dept,id}`) y `ms_vistos` (arreglo de slugs); toda lectura y escritura dentro de `try/catch`.
- La portada prerenderizada (producto destacado actual) debe seguir existiendo para Google y sin JavaScript.
- Se trabaja en la rama `claude/gracious-ramanujan-pdcfbl`. No se une a `main` ni se publica sin que Julio diga «publícalo».
- Textos en español de Colombia; colores de marca `--azul #2E3095`, `--rojo #E4131F`, `--wa #1FAF55`.

## Review Focus

1. Catálogo sin ofertas ≥ 10 % y sin productos destacados: la portada usa cualquier producto con foto (Task 1 `candidatosPortada`).
2. Catálogo vacío o que no carga: se queda la portada prerenderizada, sin error en consola (Task 1 `elegirProducto → null`; Task 2 verificación sin red).
3. `localStorage` bloqueado o con JSON dañado (ventana privada): la portada igual rota y nada se rompe (Task 2 verificación con almacenamiento que lanza error).
4. Visitante en otra zona horaria o en el cambio de año: la campaña se decide por hora de Bogotá (Task 1 pruebas con `-05:00` y `Z`).
5. Descuento menor a 10 %: no sale sello ni se elige para rotar con prioridad de oferta (Task 1 y Task 2).

---

## Mapa de archivos

| Archivo | Responsabilidad |
|---|---|
| `public/assets/portada.js` (nuevo) | `window.PORTADA`: calendario, campaña vigente, candidatos, elección, cuenta regresiva |
| `tests/portada.test.js` (nuevo) | Pruebas de `portada.js` (carga por `vm`, igual que `build.js`) |
| `public/index.html` | Etiqueta `<script src="/assets/portada.js">`, hueco de cinta de campaña, sección «Lo que viste» |
| `build.js` | Prerenderiza cinta/tema de la campaña vigente y la portada; sello ≥ 10 % |
| `public/assets/app.js` | `iniciarCampana`, `iniciarPortada`, `iniciarVistos`, medición con `campana` |
| `public/assets/styles.css` | Temas de campaña, movimiento de portada, logo animado |

---

### Task 1: Lógica de portada y campañas (`portada.js`)

**Files:**
- Create: `public/assets/portada.js`
- Create: `tests/portada.test.js`
- Modify: `package.json` (agregar script `test`)

**Interfaces:**
- Produces (`window.PORTADA`):
  - `UMBRAL_OFERTA: 10`
  - `TEMAS: string[]` = `['normal','black','navidad','madre','padre','amistad','prima']`
  - `campanasPorDefecto(anio: number): Campana[]`
  - `campanaVigente(ahora: Date, lista?: Campana[]): Campana`
  - `candidatosPortada(productos: Producto[]): Producto[]`
  - `elegirProducto(productos: Producto[], ultimo: {dept:string,id:string}|null, azar: () => number): Producto|null`
  - `cuentaRegresiva(fin: Date|null, ahora: Date): {dias:number,horas:number,min:number,seg:number}|null`
- `Campana`: `{ id, nombre, tema, inicio: Date, fin: Date|null, titular, subtitulo, textoCinta, hastaPct: number|null, contador: boolean, departamento: string|null, modo: 'auto'|'forzar'|'apagar', prioridad: number }`
- `Producto`: el de `catalogo.json` (`id, slug, dept, imgs[], contado, promo, credito, meses, destacado?`).

**Reglas que fija el spec (calendario por defecto del año `a`, fechas de calendario en Bogotá):**

| id | tema | prioridad | inicio → fin |
|---|---|---|---|
| `madre` | madre | 3 | 14 días antes → 2.º domingo de mayo |
| `padre` | padre | 3 | 14 días antes → 3.er domingo de junio |
| `prima-junio` | prima | 2 | 15 jun → 30 jun |
| `amistad` | amistad | 3 | 14 días antes → 3.er sábado de septiembre |
| `black` | black | 4 | 7 días antes del Black Friday → Cyber Monday (4.º jueves de nov + 4 días) |
| `navidad` | navidad | 2 | 1 dic → 24 dic |
| `prima-diciembre` | prima | 3 | 15 dic → 24 dic |

Y el respaldo `normal` (`id:'normal'`, `tema:'normal'`, `prioridad:0`, `inicio` 1 ene, `fin: null`).

**Textos por defecto (sin %, sin contador):**

| id | titular | textoCinta |
|---|---|---|
| madre | Para mamá, lo mejor del hogar | Día de la Madre · regálale algo para su casa y págalo en cuotas |
| padre | Para papá, que no le falte nada | Día del Padre · llévalo hoy y págalo en cuotas |
| prima-junio | Estrena con tu prima | Prima de junio · llévalo hoy y págalo en cuotas |
| amistad | Amor y amistad en tu hogar | Amor y Amistad · llévalo hoy y págalo en cuotas |
| black | Black Days en Metálicas | Black Days · llévalo hoy y págalo en cuotas |
| navidad | Estrena en Navidad, paga en cuotas | Navidad · llévalo hoy y págalo en cuotas |
| prima-diciembre | Tu prima rinde más con crédito directo | Prima de diciembre · llévalo hoy y págalo en cuotas |
| normal | Llévalo hoy, págalo en cuotas. | Crédito directo · entrega a domicilio en Sucre y Córdoba |

`subtitulo` de todas: `Crédito directo del almacén y domicilio en Sucre y Córdoba.`

- [ ] **Step 1: Escribir las pruebas que fallan** en `tests/portada.test.js` (cargar `portada.js` con `vm` como `build.js:22-27`). Pruebas, con fechas 2026 ya verificadas (Madre = 10 may, Padre = 21 jun, Amor y Amistad = 19 sep, Black Friday = 27 nov, Cyber Monday = 30 nov):
  - `campanasPorDefecto(2026)`: `madre.fin` es `2026-05-10T23:59:59-05:00`; `padre.fin` `2026-06-21T23:59:59-05:00`; `amistad.fin` `2026-09-19T23:59:59-05:00`; `black.inicio` `2026-11-20T00:00:00-05:00` y `black.fin` `2026-11-30T23:59:59-05:00`; todas con `hastaPct === null` y `contador === false`.
  - `campanaVigente`: `2026-11-28T12:00:00-05:00` → `black`; `2026-11-30T23:59:59-05:00` → `black`; `2026-12-01T00:00:00-05:00` → `navidad`; `2026-12-18T10:00:00-05:00` → `prima-diciembre` (gana por prioridad); `2026-06-18T10:00:00-05:00` → `padre` (gana a `prima-junio`); `2026-06-28T10:00:00-05:00` → `prima-junio`; `2026-08-10T10:00:00-05:00` → `normal`; `2026-12-25T04:00:00Z` (= 24 dic 23:00 Bogotá) → `prima-diciembre`.
  - `campanaVigente` con `lista`: una campaña del panel dentro de fechas le gana a la de por defecto; `modo:'forzar'` fuera de fechas igual se devuelve; `modo:'apagar'` se ignora; entre dos `forzar` gana la de mayor `prioridad`.
  - `candidatosPortada`: con productos `[A: oferta 15 % con foto, B: oferta 9 % con foto, C: sin oferta con foto, D: oferta 30 % sin foto]` → `[A]`; sin ofertas ≥ 10 % y con `destacado:true` en C → `[C]`; sin ninguna de las dos → `[A,B,C]` (todo con foto); catálogo vacío → `[]`.
  - `elegirProducto`: con ofertas en `Lavadoras` y `Estufas` y `ultimo={dept:'Lavadoras',id:'a'}` → devuelve uno de `Estufas` (probar con `azar` = `()=>0` y `()=>0.99`); si solo hay un departamento y `ultimo.id` es uno de varios → devuelve otro id; si hay un solo producto → ese; catálogo vacío → `null`; `ultimo = null` → no falla.
  - `cuentaRegresiva`: `fin = ahora + 2 d 3 h 4 min 5 s` → `{dias:2,horas:3,min:4,seg:5}`; `fin` pasado → `null`; `fin = null` → `null`.

- [ ] **Step 2: Ejecutar y verificar que falla**
  Run: `node --test tests/`
  Expected: FAIL (`portada.js` no existe).

- [ ] **Step 3: Implementar `public/assets/portada.js`** como IIFE que asigna `window.PORTADA` con las firmas de arriba. Calendario: calcular el n-ésimo día de la semana de un mes con `Date.UTC(anio, mes, día)` (fecha de calendario, no depende de la zona) y convertir a instante con `+05:00` UTC (00:00 Bogotá = 05:00 UTC; 23:59:59 Bogotá = 04:59:59 UTC del día siguiente). El año de `campanaVigente` es el de `ahora − 5 h` en UTC. Orden de decisión: `forzar` (mayor prioridad) → `lista` con `modo !== 'apagar'` dentro de `[inicio, fin]` (mayor prioridad) → por defecto dentro de fechas (mayor prioridad, desempate por `inicio` más reciente) → `normal`. `candidatosPortada`: nivel 1 = con foto y `descuento ≥ UMBRAL_OFERTA` (usar la misma fórmula de `MS.descuento`: `round((1 − promo/contado)·100)` con `promo < contado`); si vacío, nivel 2 = con foto y `destacado === true`; si vacío, nivel 3 = todos con foto. `elegirProducto`: filtrar candidatos; entre departamentos distintos a `ultimo.dept` escoger departamento y luego producto con `azar`; si no hay otro departamento, evitar `ultimo.id`; si tampoco, el que haya.

- [ ] **Step 4: Agregar `"test": "node --test tests/"` a `scripts` de `package.json`.** Run: `npm test` → Expected: PASS, todas las pruebas.

- [ ] **Step 5: Commit**
  ```bash
  git add public/assets/portada.js tests/portada.test.js package.json
  git commit -m "feat: lógica de portada rotativa y calendario de campañas con pruebas"
  ```

---

### Task 2: Portada rotativa y motor de venta

**Files:**
- Modify: `build.js:417-433` (bloque `destacado`/`heroVisual`/`SLIDER`)
- Modify: `public/index.html` (script `portada.js` tras `comun.js`, línea ~252)
- Modify: `public/assets/app.js` (`arrancar`, línea ~450; nueva `iniciarPortada`)
- Modify: `public/assets/styles.css` (bloque «Portada», ~línea 403+)

**Interfaces:**
- Consumes: `PORTADA.elegirProducto`, `MS.etiqueta`, `MS.descuento`, `mensajeProducto(p)` (app.js:281), `linkWa(canal, texto)` (app.js:47), `medir(evento, datos)`.
- Produces: `iniciarPortada(catalogo: Producto[]): void` en `app.js`; atributo `data-portada` en la portada y `data-wa-portada` en el botón de WhatsApp de la portada.

- [ ] **Step 1: En `build.js`**, cambiar el sello de la portada para que solo salga con `descuento(destacado) >= 10` (hoy sale si `enOferta`), agregar `data-portada` al `<a class="hero-prod">` y `data-wa-portada` al segundo botón (`data-wa="ventas" data-origen="portada"`, el que dice «Pregunta por tu crédito»). Dejar el producto destacado prerenderizado como está.

- [ ] **Step 2: En `public/index.html`**, cargar `<script src="/assets/portada.js"></script>` justo después de `comun.js`.

- [ ] **Step 3: Implementar `iniciarPortada(catalogo)` en `app.js`** y llamarla desde `arrancar` dentro del `.then` de `cargarCatalogo`: si no existe `[data-portada]` o `window.PORTADA` no está, salir. Leer `ms_ult` (con `try/catch`, JSON dañado = `null`), llamar `PORTADA.elegirProducto(catalogo, ultimo, Math.random)`; si devuelve `null`, no tocar el DOM. Si devuelve producto: reescribir el contenido de `[data-portada]` con el mismo marcado que `build.js` (foto, sello solo si `MS.descuento(p) >= 10`, nombre, `MS.etiqueta(p,'grande')`, «Ver producto»), apuntar el enlace a `p.url`, poner en `[data-wa-portada]` el texto «Lo quiero · cotizar por WhatsApp» y `href = linkWa('ventas', mensajeProducto(p))`, guardar `ms_ult = {dept:p.dept,id:p.id}` y reanimar con `data-entrar`. Medir `portada_vista` con `{ item_id: p.slug, item_category: p.dept, campana: document.body.getAttribute('data-campana') || 'normal' }`.

- [ ] **Step 4: Medición de WhatsApp.** En el clic de `[data-wa]` (`app.js:~54`) agregar `campana: document.body.getAttribute('data-campana') || 'normal'` y, si el enlace es `[data-wa-portada]`, `item_id` del producto vigente (guardarlo en `a.dataset.item`).

- [ ] **Step 5: CSS de movimiento en `styles.css`** (sin tocar la regla global de reducir movimiento): halo detrás de `.hero-foto` que respira (5 s), la foto flota ±12 px (6 s), el sello de años late (3,2 s), y `[data-wa-portada]` con pulso de sombra verde (2,6 s). Duraciones y curvas del prototipo `preview/portada-demo.html`.

- [ ] **Step 6: Verificar con Playwright** (servir `dist/` tras `node build.js`): tres cargas seguidas en un mismo contexto muestran productos y departamentos distintos entre una carga y la siguiente; un producto con descuento de 9 % no muestra sello; con `localStorage` reemplazado por un objeto que lanza error la portada se muestra y rota sin errores en consola; con la ruta `/catalogo.json` bloqueada se queda la portada prerenderizada sin errores en consola.
  Expected: las 4 comprobaciones pasan.

- [ ] **Step 7: Commit**
  ```bash
  git add build.js public/index.html public/assets/app.js public/assets/styles.css
  git commit -m "feat: portada rotativa por visita con WhatsApp del producto y movimiento"
  ```

---

### Task 3: Campaña vigente (cinta, tema y contador)

**Files:**
- Modify: `public/index.html` (hueco `{{CAMPANA_CINTA}}` antes de `<section class="portada">`, línea ~103; `data-tema` en `<body>`)
- Modify: `build.js` (cargar `portada.js` por `vm` junto a `comun.js:25`; reemplazar `{{CAMPANA_CINTA}}` y el titular de la portada)
- Modify: `public/assets/app.js` (nueva `iniciarCampana`)
- Modify: `public/assets/styles.css` (temas y cinta)

**Interfaces:**
- Consumes: `PORTADA.campanaVigente(ahora)`, `PORTADA.cuentaRegresiva(fin, ahora)`.
- Produces: `iniciarCampana(): void` en `app.js`; `document.body[data-campana]` = `id` de la campaña y `document.body[data-tema]` = `tema` (usados por Task 2 para medir).

**Temas** (variables en `body[data-tema="…"]`: `--camp-fondo` fondo de la portada, `--camp-acento` color de acento de la cinta y de «Cuotas desde»):

| tema | `--camp-fondo` | `--camp-acento` |
|---|---|---|
| normal | `#2E3095` | `#E4131F` |
| black | `#14163A` | `#FFD21F` |
| navidad | `#0F4C3A` | `#E4131F` |
| madre | `#7A1F5C` | `#FFB3D1` |
| padre | `#0F3A6B` | `#7CC4FF` |
| amistad | `#5B21B6` | `#FFD21F` |
| prima | `#1B1D63` | `#43F08A` |

- [ ] **Step 1: Build prerenderiza la campaña.** En `build.js` cargar `portada.js` con `vm`, calcular `PORTADA.campanaVigente(new Date())`, rellenar `{{CAMPANA_CINTA}}` con `<div class="camp-cinta" data-camp-cinta><b class="camp-tag">{nombre}</b><span>{textoCinta}</span><span class="camp-reloj" data-camp-reloj hidden></span></div>`, poner `data-campana` y `data-tema` en `<body>` (solo en la home) y usar `titular` en el `<h1>` y `subtitulo` en el párrafo de la portada. El texto «págalo en cuotas.» del `<h1>` actual conserva su subrayado rojo (`linea-roja`) en la campaña `normal`; en las demás el `titular` va sin subrayado.

- [ ] **Step 2: `iniciarCampana()` en `app.js`**, llamada al inicio de `arrancar` (antes de cargar el catálogo): recalcular con `new Date()`, actualizar `data-campana`, `data-tema`, texto de la cinta y titular; si `contador && fin`, mostrar el reloj (`DÍAS HORAS MIN SEG`) y actualizarlo cada segundo (apagar el intervalo si `cuentaRegresiva` devuelve `null`); sin `contador`, el reloj permanece `hidden`. Si `window.PORTADA` no existe, salir sin error.

- [ ] **Step 3: CSS de temas y cinta** con la tabla de arriba; la cinta lleva barrido de brillo (5 s) y la etiqueta de campaña late (2,4 s). La portada usa `background: var(--camp-fondo, var(--azul))`.

- [ ] **Step 4: Verificar con Playwright** sobreescribiendo la hora (`page.clock.setFixedTime`) en: `2026-11-28` → cinta «Black Days», tema `black`; `2026-12-05` → «Navidad»; `2026-08-10` → cinta «Crédito directo · entrega…», tema `normal`; ninguna muestra reloj ni «%». Con JavaScript desactivado, se ve la campaña prerenderizada.
  Expected: las 4 comprobaciones pasan.

- [ ] **Step 5: Commit**
  ```bash
  git add build.js public/index.html public/assets/app.js public/assets/styles.css
  git commit -m "feat: cinta y tema de campaña vigente con calendario por defecto"
  ```

---

### Task 4: «Lo que viste la última vez»

**Files:**
- Modify: `public/index.html` (sección `<section class="seccion" data-vistos hidden>` antes de `{{OFERTAS}}`, línea ~121)
- Modify: `public/assets/app.js` (nuevas `guardarVisto(slug)` e `iniciarVistos(catalogo)`)

**Interfaces:**
- Consumes: `MS.tarjeta(p)`, `buscarProducto` (app.js:119), `CATALOGO`.
- Produces: `guardarVisto(slug: string): void` (máximo 8, el más reciente primero, sin repetidos) e `iniciarVistos(catalogo: Producto[]): void` (pinta hasta 4 tarjetas y quita `hidden`).

- [ ] **Step 1: Implementar `guardarVisto(slug)`** y llamarla en `arrancar` cuando `window.__PRODUCTO` existe y en `abrirFicha(p)`. Toda lectura/escritura de `ms_vistos` con `try/catch`.

- [ ] **Step 2: Implementar `iniciarVistos(catalogo)`**, llamarla en el `.then` de `cargarCatalogo`: cruza los slugs guardados con el catálogo (ignora los que ya no existen), pinta hasta 4 con `MS.tarjeta` bajo el título «Lo que viste la última vez» y quita `hidden`; si no hay ninguno, la sección sigue oculta.

- [ ] **Step 3: Verificar con Playwright:** primera visita sin historial → sección oculta; abrir la ficha de dos productos y volver a la home → aparecen esos dos, el último visto primero; con un slug inexistente en `ms_vistos` → no falla; con `localStorage` que lanza error → sección oculta y sin errores en consola.
  Expected: las 4 comprobaciones pasan.

- [ ] **Step 4: Commit**
  ```bash
  git add public/index.html public/assets/app.js
  git commit -m "feat: sección «Lo que viste la última vez»"
  ```

---

### Task 5: Logo animado y verificación final

**Files:**
- Modify: `public/assets/styles.css` (a.marca del encabezado, `index.html:70`)
- Modify: `DESIGN.md` (sección Movimiento: reemplazar «Un momento por página» por la nueva regla)
- Modify: `docs/superpowers/specs/2026-11-29-web-dinamica-design.md` (estado: «Etapa 1 construida, pendiente de aprobación de Julio»)

**Interfaces:**
- Consumes: nada de otras tareas.
- Produces: nada que otras tareas usen.

- [ ] **Step 1: CSS del logo:** `a.marca` con `position:relative; overflow:hidden; border-radius:10px`, entrada suave (0,9 s, de arriba, leve escala) y un destello diagonal blanco que lo cruza cada 4,5 s con 1,2 s de espera inicial. Sin tocar `logo.png`. Con «reducir movimiento» queda quieto y visible.

- [ ] **Step 2: Actualizar `DESIGN.md`:** la regla de movimiento pasa a «portada viva (halo, flotado, pulso), cinta con brillo, logo con destello; todo se apaga con reducir movimiento» y se agrega la nota de la portada rotativa y el calendario de campañas.

- [ ] **Step 3: Verificación completa.** Run: `npm test` → PASS. Run: `node build.js` → termina sin errores (si Firestore no responde desde el entorno, usar `node build.js --local <docs>` con documentos del catálogo en el formato de `normalizar`, `build.js:151`). Con Playwright, capturar la portada en celular (390×844, factor 2) y computador (1280×800) en 3 visitas seguidas, y revisar que no haya errores en consola ni desborde horizontal.
  Expected: pruebas en verde, build sin errores, 6 capturas sin desborde.

- [ ] **Step 4: Mostrar las capturas a Julio** y esperar su opinión (le gusta / no le gusta) antes de seguir con la etapa 2. Borrar `preview/` solo cuando Julio apruebe la etapa 1.

- [ ] **Step 5: Commit y subir la rama**
  ```bash
  git add public/assets/styles.css DESIGN.md docs
  git commit -m "feat: logo animado y verificación de la etapa 1"
  git push -u origin claude/gracious-ramanujan-pdcfbl
  ```
