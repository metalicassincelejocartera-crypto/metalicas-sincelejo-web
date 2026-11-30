# Diseño — Almacén Metálicas Sincelejo

Referencias: Alkosto/Ktronix, Éxito, Falabella y Mercado Libre (tiendas más visitadas de Colombia).
Esencia: tienda de barrio con más de 30 años, crédito directo, cuota mensual como protagonista.

## Colores
| Token | Hex | Uso |
|---|---|---|
| --azul | #2E3095 | Marca, barra de departamentos, cuota, botones primarios |
| --azul-900 | #1B1D63 | Franja superior, banda de negocio |
| --rojo | #E4131F | Descuentos (-%), llamadas a la acción de venta, acento |
| --wa | #1FAF55 | Solo para WhatsApp |
| --ink / --ink-2 / --ink-3 | #14163A / #4A4D6E / #6E7192 | Texto |
| --fondo / --linea | #F4F5FA / #E3E5F0 | Secciones alternas, bordes |

## Tipografía
- Títulos y cifras de cuota: Bricolage Grotesque 800, tracking -0.03em.
- Texto: Figtree 400–800.

## Estructura (rediseño nov 2026, con impeccable + taste-skill + Emil Kowalski)
- Inicio: portada única (sin carrusel) con el producto en oferta en grande, su etiqueta de cuota, el sello rojo "Más de 30 años en Sucre" y "Cuotas desde" → cinta de entregas reales que desfila → franja de confianza en una línea → mosaico de departamentos (2 grandes + resto) → ofertas en franja roja → banda negocio → 2 vitrinas por departamento → así compras (producto real, chat de WhatsApp, entrega) → canales → opiniones → momento "Más de 30 años en Sucre" con fachada y mapa (la Avenida Okola queda como dirección) → preguntas.
- Departamentos (config.js) → categorías → producto. 24 productos por página, cada página con su URL.
- Tarjeta: marca, nombre (2 líneas), etiqueta de precio (fondo azul-50 con "ojal": cuota grande en azul, contado debajo), -% en rojo con forma de etiqueta, botón "Agregar a cotización".
- Ficha de producto en celular: barra fija abajo con la cuota y "Lo quiero"; sin botón flotante.

## Web dinámica (nov 2026, etapa 1)
- **Portada rotativa:** en cada visita el navegador elige otro departamento y otro producto que la visita anterior (`public/assets/portada.js` › `elegirProducto`; guarda `ms_ult` en `localStorage`). Candidatos: con foto y oferta ≥ 10 %; si no hay, destacados; si no, todo lo que tenga foto. Sin JavaScript o para Google queda el producto destacado prerenderizado.
- **Campañas por temporada:** `portada.js` › `campanaVigente` decide por fecha (hora de Bogotá): Día de la Madre, del Padre, primas, Amor y Amistad, Black Days, Navidad; sin ellas, la campaña `normal`. Define cinta, tema de color (`body[data-tema]`) y titular. Las campañas por defecto no traen «hasta X %» ni contador.
- **Campañas desde el panel** (colección `campanas_web`, pantalla «Ventas › Campañas de la web» del panel `metalicas-bot-v2`): el navegador las pide al abrir (caché de 5 min por pestaña, tope de 4 s) y `build.js` las usa para el HTML prerenderizado; la huella del catálogo las incluye para republicar al cambiar una. Un documento con el id de una campaña por defecto (`madre`, `padre`, `prima-junio`, `amistad`, `black`, `navidad`, `prima-diciembre`) la personaliza (lo vacío, incluidas las fechas, hereda el calendario) o la apaga (`modo: 'apagar'`); con otro id es una campaña propia y necesita `inicio`. `forzar` la muestra ya. Si Firestore falla o la regla niega la lectura, manda el calendario. La lógica está en `portada.js` (`docsDeFirestore`, `desdeFirestore`, `campanaVigente`, `cintaHtml`) y su copia de validación en el panel (`dominio/ventas/campanas.ts`): si cambia una regla, cambia la otra. El «Hasta -X %» y el contador solo salen si se escriben en el panel.
- **Destacado:** `destacado: true` (casilla del Catálogo del panel) llega a `catalogo.json`; la portada lo usa cuando no hay ofertas del 10 % o más. Si la campaña trae `departamento`, la portada rota productos solo de ese departamento.
- **Lo que viste la última vez:** ids de productos vistos (`ms_vistos`, máx. 8) en la portada de quien vuelve.
- **Nunca** escasez o urgencia falsa; solo la fecha fin real de una campaña.
- **Botón de compra:** «¡Lo quiero!» (portada, ficha y envío del pedido), no «cotizar». Al pulsarlo WhatsApp se abre en pestaña nueva sin demora y, en la página, aparece **el asesor que guía al comprador** (`mostrarGuia` en app.js): avatar, mensaje, producto y 4 pasos. La foto del asesor se cambia en `config.js › asesor.foto`.
- **El texto del mensaje de WhatsApp NO se cambia por gusto:** el bot de Ventas lo reconoce por «me interesa este producto» y «quiero cotizar estos productos de la página web» (`metalicas-bot › lib/cotizacionWeb.js`). Los armadores están en `comun.js` (`mensajeProducto`, `mensajeCotizacion`) y los protege `tests/mensajes-bot.test.js`. Si se quiere otra frase, se cambia primero el bot.
- **«Mi pedido» en vez de «cotización» (Julio, 29/11/2026):** cotizar suena a mirar precios; pedido y «¡Lo quiero!» suenan a cerrar el negocio. El comprador ve «Mi pedido», «Agregar a mi pedido», «Vaciar pedido» y «¡Lo quiero! Enviar mi pedido por WhatsApp» (nunca «cotización»; lo cuida `tests/mi-pedido.test.js`). Los mensajes de WhatsApp pasan a «Hola, ¡lo quiero! Este es mi pedido de la página web:» y «Hola, ¡lo quiero! Me interesa este producto:». Los nombres internos (`data-abrir-cotizacion`, `ms_cotizacion`, `whatsapp_cotizacion` en Analytics) y los textos de SEO («Cotiza por WhatsApp») no cambian. **Orden de publicación:** primero el bot (`metalicas-bot`, rama `claude/mi-pedido-web`: entiende la frase nueva y la vieja) y después la web; si la web saliera antes, el bot publicado no reconocería el pedido nuevo.
- **Logo animado estilo «marca de campaña»** (referencia: el logo animado de Alkosto, que es un video diseñado; aquí se replica el estilo en código, sin copiar su archivo): escenario oscuro (`--camp-fondo`), cintas de luz que orbitan con chispas (canvas, `iniciarLogo` en app.js) y el logo que se transforma en la etiqueta de la campaña vigente y vuelve. Cada temporada tiene su estilo propio de luz y chispas (`portada.js › estiloLogo`: estrellas en Black Days y Día del Padre, copos en Navidad, corazones en Madre y Amistad, monedas en las primas). Cambia solo con el calendario de campañas. El canvas dibuja ~1,5 s por ciclo y descansa en blanco el resto; con «reducir movimiento» el logo queda quieto.
- **Marca:** siempre «Almacén Metálicas Sincelejo» completo en titulares; «Metálicas» solo se confunde con artículos metálicos (`tests/portada.test.js`).

## Movimiento
- Curvas: --ease-out cubic-bezier(0.23,1,0.32,1) para UI, --ease-drawer cubic-bezier(0.32,0.72,0,1) para el panel, --ease-mov cubic-bezier(0.77,0,0.175,1) para el vuelo a la cotización.
- Portada viva: entrada escalonada (700 ms, 80 ms), halo que respira, foto que flota, botón de WhatsApp que pulsa; cinta de campaña con brillo y etiqueta que late; logo con entrada suave y destello cada 4,5 s; foto que vuela a "Mi cotización" (560 ms) con salto del contador.
- Todo se apaga con "reducir movimiento". La regla global usa `*` y no alcanza a ::before/::after: los pseudo-elementos animados se apagan con su propia regla (final de styles.css).
- Hover solo con mouse: tarjeta sube 2 px y la foto se acerca 3 %. Todo se apaga con "reducir movimiento".

## Fotos pendientes (reemplazan elementos dibujados)
- Camión o moto entregando (paso 3 de "Así compras", marcado con comentario FOTO en build.js).
- Fachada en alta resolución (la actual es de 647 px).

## Sprint 1 «Que se entienda y se pueda comprar» (30/11/2026, rama `claude/sprint1-claridad`)
- **Portada que se explica sola:** línea fija `.hero-vende` «Electrodomésticos y muebles a crédito directo en Sincelejo» bajo el subtítulo de la campaña (está en `build.js › SLIDER`, no viene del panel ni de `portada.js`; el titular y subtítulo de campaña no se tocan). Junto a la etiqueta de cuota del producto de portada sale la pastilla `.sin-banco` «Sin banco» (solo si ese producto tiene cuota real; también la pone `app.js › htmlPortada` al rotar el producto).
- **Aviso de cookies delgado:** en celular es una franja pegada abajo de unos 60-70 px en una sola fila: texto (2-3 líneas cortas) + «Solo necesarias» (enlace pequeño, 13 px, objetivo de 44 px de alto, sin márgenes negativos, foco visible propio) + «Aceptar» (botón azul de 44 px). Mientras está visible el `body` lleva `hay-consent` y `--consent-h` (su alto real; `app.js › iniciarConsentimiento` lo mide con `ResizeObserver` mientras el aviso esté visible y deja de observar al ocultarse): el botón flotante de WhatsApp, el menú de canales y el aviso (toast) suben por encima y la página gana ese espacio abajo. En la portada el flotante se oculta mientras el aviso está visible (el WhatsApp del encabezado y de los botones sigue), para no tapar la cuota ni el sello. En la ficha el aviso se sienta encima de la barra de compra (68 px): el toast sube sobre la barra y el aviso, y el espacio inferior se cuenta una sola vez (padding en `main`, no en `body`). El consentimiento de GA4 no cambió (`ms_consent` si/no → `activarMedicion`).
- **Portada en celular (≤760 px):** el producto de portada (cuota + «Sin banco») sube justo debajo de la línea `.hero-vende`; los botones y «Cuotas desde» quedan debajo. Se compactaron márgenes y tamaños (titular 32-38 px, `.hero-vende` 15 px) sin cambiar el texto del titular de campaña ni quitar la línea. Con el aviso visible, cuota y «Sin banco» se ven en 390x844 y 360x740 (lo comprueba `tests/sprint1.test.js` con Playwright si hay navegador).
- **«Mi pedido» en celular:** el botón del encabezado muestra icono + «Mi pedido» + contador (el contador rojo aparece al agregar el primer producto); solo el botón de WhatsApp queda con icono. El logo animado mide 150 px (134 px en pantallas de 380 px o menos) para que todo quepa en una fila sin desbordar.
- **Una acción principal:** «¡Lo quiero!» (verde, mismo texto en la barra fija y el botón grande de la ficha, y en la ficha emergente); «Agregar a mi pedido» pasa a contorno (`.btn-sec` en ficha, `.tarjeta .agregar` en tarjetas). Los mensajes de WhatsApp no cambiaron.
- **Texto de especificaciones:** `scripts/texto.js › normalizarTexto` (usado por `build.js › normalizar` sobre `desc`) aplica solo correcciones EXPLÍCITAS: «DobleTina-carga» → «Doble tina, carga» y las palabras mal tecleadas de la lista `ERRORES` (supeior, gabetas, comprensor, exibidor, horinzontal, renfrigerador), respetando la mayúscula inicial. Todo lo demás (marcas como «iPhone», «WiFi», guiones, mayúsculas, comas) se devuelve idéntico. Para corregir otro error, agregarlo a la lista con su prueba. Solo actúa al construir; Firestore queda igual.
- **Títulos:** páginas de departamento y categoría (y sus páginas 2, 3…) terminan en «| Almacén Metálicas Sincelejo». Productos, búsqueda y 404 siguen con la marca corta (pendiente de decidir).
- **Pruebas:** `tests/sprint1.test.js` (el build corre con `--local` y `DIST_DIR` temporal, no toca `dist/` ni Firestore). `DIST_DIR` se valida en `scripts/dist.js`: solo se admite una carpeta bajo la carpeta temporal del sistema (se rechaza la raíz del repo, `/` y cualquier otra), antes de borrar nada.
