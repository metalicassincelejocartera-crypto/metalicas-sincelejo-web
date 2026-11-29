# Web dinámica orientada a venta — diseño

Fecha: 29/11/2026 · Estado: **aprobado por Julio**. Etapa 1 publicada (PR 1 y 2). Etapas 2 y 3 (pantalla de campañas en el panel y la web que las lee) hechas en ramas `claude/campanas-web` (panel) y `claude/campanas-desde-panel` (web), pendientes de que Julio las pruebe y diga «publícalo». Etapa 4: publicar, con las reglas primero.

## 1. Intención y por qué

La web de Almacén Metálicas Sincelejo es hoy una tienda estática: el visitante que vuelve ve lo mismo. Julio quiere
una web que **venda** y que **perdure y se refresque sola**, enfocada en lo que mueve a un cliente a comprar, no en un
adorno de temporada. Dos capas:

1. **Motor de venta (permanente):** lo que siempre atrae y empuja a comprar.
2. **Campañas (por temporada):** Black Friday, Navidad, Día de la Madre, etc. Rotan solas por fecha y Julio las
   controla desde el panel que ya administra el catálogo.

Las fotos y las ofertas las publica Julio desde el panel; este trabajo no las genera ni las inventa.

## 2. Metas, no-metas, anti-metas

**Metas**
- Portada que cambia en cada visita (otro departamento y otro producto que la visita anterior).
- Cuota mensual, crédito y confianza como protagonistas en todo momento.
- Campañas por temporada activables desde el panel, con calendario por defecto que nunca deja la web sin campaña.
- Logo y portada con movimiento sutil que dé vida y llame la atención.
- Medir qué portada y qué campaña genera clics a WhatsApp.

**No-metas**
- Generar o editar fotos con IA (Julio las publica). Video con IA queda como opción futura.
- Rehacer el catálogo, las fichas de producto o el SEO que ya funciona.

**Anti-metas (fallo aunque "funcione")**
- Escasez o urgencia falsa ("quedan 3", "7 personas cotizaron"). Solo urgencia real: la fecha fin de una campaña.
- Descuentos o "hasta X %" que Julio no haya escrito. Las campañas por defecto no traen % ni contador.
- Perder velocidad o posicionamiento en Google: la portada prerenderizada sigue siendo la que lee Google.
- Que la web quede sin campaña o con una vencida si Firestore falla.
- Publicar en la web real o tocar el panel en producción sin que Julio diga «publícalo».

## 3. Restricciones del proyecto

- **Web** (`metalicas-sincelejo-web`): estática, `build.js` la genera desde Firestore; Cloudflare la publica; GitHub reconstruye cada 10 min.
- **Panel** (`metalicas-bot-v2`, Vue): trabaja por sprints. Reglas de su `CLAUDE.md`: leer `PRD.md` y `BACKLOG.md`, tareas nuevas se anotan en `BACKLOG.md`, cada cambio se registra en `docs/ESTADO.md`, las reglas de Firebase se entregan **completas** y se publican por el flujo `publicar-reglas` desde `main`, se trabaja en rama `claude/...` y se une a `main` solo cuando Julio diga «publícalo».
- Colección pública nueva exige regla de lectura sin sesión y escritura solo para quien edita Ventas IA (mismo criterio que `entregas`).
- Accesibilidad: todo movimiento se apaga con «reducir movimiento»; contraste legible en celular.

## 4. Enfoques considerados

| | Enfoque | Resultado |
|---|---|---|
| **A** | **Rotación en el navegador** + campañas en Firestore con calendario por defecto | **Elegido por Julio** |
| B | Servidor (Cloudflare Worker) arma una portada distinta por visita | Descartado: más complejo, riesgo para Google, sin ventaja |
| C | Cambio diario al construir | Descartado: el cliente que vuelve el mismo día ve lo mismo |

Sub-decisión (cómo se manejan las campañas), llamada mía, a confirmar:

| Opción | Resultado |
|---|---|
| Campañas en un archivo del repositorio | Descartada: Julio no puede cambiarlas solo |
| **Campañas en Firestore (`campanas_web`) + calendario por defecto en la web** | **Elegida:** Julio las edita en el panel; cambian en vivo sin reconstruir; si falla, manda el calendario |

## 5. Diseño

### 5.1 Motor de venta (capa permanente)
- **Portada rotativa.** Al cargar, el navegador elige el producto protagonista así: (1) productos con foto y oferta ≥ umbral (por defecto 10 %); (2) si no hay, productos marcados «destacado»; (3) si no hay, los más recientes con foto. Nunca el mismo departamento ni producto que la visita anterior (se guarda en `localStorage`). Sin JavaScript, o para Google, se ve el producto destacado prerenderizado.
- **Cuota como protagonista**, precio de contado y antes/ahora, sello de descuento solo si el descuento es real y ≥ 10 %.
- **Barra de confianza:** crédito directo, aprobación rápida, entrega a domicilio en Sucre y Córdoba, más de 30 años. Entregas reales y reseñas, que ya existen, suben de importancia.
- **«Lo que viste la última vez»:** productos vistos antes (se guarda su código al abrir una ficha) junto a ofertas nuevas.
- **Botón WhatsApp siempre visible** con el producto de la portada ya escrito en el mensaje (incluye el código para el bot).
- **Vida visual:** destello periódico y entrada suave del logo; el producto flota con un halo; botón de WhatsApp que pulsa; textos que entran en cascada. Todo CSS, sin librerías, apagado con «reducir movimiento».
- **Medición:** el clic a WhatsApp y la vista de portada envían a GA4 el departamento, el producto y la campaña activa (solo si el visitante aceptó cookies, como ya funciona).

### 5.2 Campañas (capa por temporada)
Documento `campanas_web/{id}` en Firestore (proyecto `prueba-para-debido`):

| Campo | Para qué |
|---|---|
| `nombre` | «Navidad», «Black Days»… |
| `tema` | paleta predefinida: `normal`, `black`, `navidad`, `madre`, `padre`, `amistad`, `prima` |
| `inicio`, `fin` | fechas; el contador usa `fin` |
| `titular`, `subtitulo`, `textoCinta` | mensajes |
| `hastaPct` | opcional: solo se muestra «hasta X %» si Julio lo escribe |
| `contador` | sí/no; solo si hay `fin` |
| `departamento` | opcional: protagonista de la portada durante la campaña |
| `modo` | `auto` (por fechas) · `forzar` (activa ya) · `apagar` |
| `prioridad` | si coinciden dos campañas, gana la mayor |

**Cuál se muestra:** `forzar` → campaña del panel dentro de fechas (mayor prioridad) → calendario por defecto → tema `normal`. Siempre hay una.

**Calendario por defecto (en la web, editable por Julio en el panel):** Día de la Madre, Día del Padre, Amor y Amistad, prima de junio, Black Friday/Cyber Monday, prima y Navidad de diciembre. Fechas calculadas cada año; sin % ni contador hasta que Julio los complete.

**Lectura:** el navegador pide `campanas_web` por la API REST de Firestore al cargar (caché corta), así el cambio se ve en vivo. `build.js` pinta la campaña vigente en el HTML para que no haya salto visual ni dependa de JavaScript.

### 5.3 Cambios en el panel (`metalicas-bot-v2`)
- Nueva pantalla **Ventas › Campañas de la web**, junto a Entregas: lista, crear/editar, vista previa de colores y mensaje, interruptor Auto / Forzar / Apagar. Permiso: el de Ventas IA (igual que Entregas).
- En **Catálogo**: casilla «Destacado en la portada» por producto.
- **Reglas de Firebase:** bloque `campanas_web` (leer: público; escribir: administrador o quien edita `ventas-ia`) en `reglas/firestore-prueba-para-debido.rules`, entregado completo y publicado por el flujo existente.
- Registro en `docs/ESTADO.md` y tareas en `BACKLOG.md`, según las reglas de ese repositorio.

## 6. Entrega por etapas (cada una se prueba y Julio aprueba antes de seguir)

1. **Web:** portada rotativa, motor de venta, logo animado, campañas con calendario por defecto (sin Firestore). Se prueba en una rama con capturas de celular y computador.
2. **Panel y reglas:** pantalla de campañas, casilla «destacado», regla `campanas_web`. En rama del panel; Julio la prueba en el panel.
3. **Conexión:** la web lee las campañas del panel. Prueba de punta a punta: crear una campaña en el panel y verla en la web.
4. **Publicación:** solo cuando Julio diga «publícalo»; luego se confirma el despliegue y se anota en `ESTADO.md`.

## 7. Llamadas mías (para que Julio las revise)

- Umbral de oferta para rotar: 10 % (ajustable).
- Permiso de la pantalla de campañas: el de Ventas IA.
- Tema por defecto y paletas: azul y rojo de la marca como base; cada campaña cambia el color de acento y el fondo.
- Prototipo `preview/portada-demo.html`: desechable; se borra al terminar la etapa 1.
- `localStorage` guarda solo ids de productos vistos y la última portada; no datos personales.

## 8. Fuera de este diseño, para después
- Video o fondos con IA a partir de las fotos (requiere vincular Weave y gastar créditos de Julio).
- Pruebas A/B entre portadas.
