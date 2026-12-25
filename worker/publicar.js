// Publica la web a los pocos minutos de un cambio en el panel.
// Cada 5 minutos (wrangler.jsonc › triggers) compara la hora del último cambio guardado con la hora de la web publicada.
// Si el cambio es más nuevo, llama al «deploy hook» de Cloudflare, que vuelve a construir la web.
// El hook es una dirección secreta: va en el secreto GANCHO_PUBLICAR del Worker, nunca en el código. Sin él no hace nada.
// Lo que no se ve aquí (borrar un producto, ocultar una entrega, cambio de campaña) lo recoge el flujo de GitHub «Publicar catálogo».
const DOCS = 'https://firestore.googleapis.com/v1/projects/prueba-para-debido/databases/(default)/documents:runQuery?key=AIzaSyA0-xfeXa5KcHVo011p0RTIHQ81-8pvsjY';
export const VENTANA_MS = 30 * 60000;   // si la construcción falla, deja de insistir a la media hora

async function consultar(consulta, pedir) {
  const r = await pedir(DOCS, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ structuredQuery: consulta }) });
  if (!r.ok) throw new Error('Firestore respondió ' + r.status);
  return (await r.json()).filter(x => x.document).map(x => x.document.fields || {});
}
const fecha = v => { const t = Date.parse((v && v.stringValue) || ''); return Number.isNaN(t) ? 0 : t; };

// Hora del último cambio. Del catálogo lee un solo producto (el más reciente) para no gastar la cuota diaria de Firestore.
export async function ultimoCambio(pedir) {
  const [productos, entregas] = await Promise.all([
    consultar({ select: { fields: [{ fieldPath: 'actualizado' }] }, from: [{ collectionId: 'catalogo' }], orderBy: [{ field: { fieldPath: 'actualizado' }, direction: 'DESCENDING' }], limit: 1 }, pedir),
    consultar({ select: { fields: [{ fieldPath: 'creado' }, { fieldPath: 'editado' }] }, from: [{ collectionId: 'entregas' }], where: { fieldFilter: { field: { fieldPath: 'publicar' }, op: 'EQUAL', value: { booleanValue: true } } } }, pedir)
  ]);
  return Math.max(0, ...productos.map(f => fecha(f.actualizado)), ...entregas.map(f => Math.max(fecha(f.creado), fecha(f.editado))));
}

// Un cambio con hora futura (reloj del computador adelantado) espera: si no, la web se publicaría sin parar.
export function hayQuePublicar(cambio, publicada, ahora) {
  return cambio > publicada && cambio <= ahora && ahora - cambio < VENTANA_MS;
}

export async function revisarPanel(env, pedir = fetch, ahora = Date.now()) {
  if (!env.GANCHO_PUBLICAR) return 'falta el secreto GANCHO_PUBLICAR';
  const version = await env.ASSETS.fetch(new Request('https://metalicassincelejo.com/version.json'));
  if (!version.ok) return 'no se pudo leer version.json';
  const publicada = Date.parse((await version.json()).generado);
  if (Number.isNaN(publicada)) return 'version.json sin fecha';
  if (!hayQuePublicar(await ultimoCambio(pedir), publicada, ahora)) return 'sin cambios nuevos';
  const r = await pedir(env.GANCHO_PUBLICAR, { method: 'POST' });
  if (!r.ok) throw new Error('El deploy hook respondió ' + r.status);
  return 'cambio nuevo, publicando';
}
