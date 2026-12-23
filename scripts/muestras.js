/* Fotos de muestra para productos que aún no tienen foto (Julio, 22/12/2026).
   producto (slug) → archivo de public/img/muestras. Solo se usan si el producto NO tiene foto en el panel.
   Todas son de Pexels (licencia gratuita, uso comercial permitido); el número es el de la foto: pexels.com/photo/<número>.
   A varias se les borró el logotipo de otra marca. No poner aquí fotos de otras tiendas. */
const FUENTES = {
  'cama-capitone-baja': 7546281, 'cama-capitone-alta': 8135248, 'cama-oscura': 29640156,
  'tv-pared-madera': 41491654, 'tv-mueble-azul': 28195650, 'tv-mueble-blanco': 37834298, 'tv-pared-beige': 7546717, 'tv-pared-blanca': 6020432, 'tv-pared-clara': 6588597,
  'parlante-portatil': 13658010, 'parlante-recargable': 6322727, 'parlante-madera': 9859589,
  'comedor-vidrio': 6436772, 'aire-split': 38788452, 'aire-split-2': 6316067, 'archivador-negro': 12485504, 'archivador-3-gavetas': 9827886,
  'bicicleta-spinning': 4162578, 'dispensador-agua': 18720050, 'estanteria': 5090651, 'folderama': 34293526, 'locker': 12255816,
  'estufa-blanca': 26546536, 'estufa-acero': 8266865, 'microondas-blanco': 4686822, 'microondas-negro': 32168944, 'freidora-aire': 35285814,
  'fileteadora': 6461147, 'maquina-coser-1': 34908665, 'maquina-coser-2': 36038131, 'maquina-coser-3': 6461128
};
const MUESTRAS = {
  'cama-s-doble-eduar': 'cama-capitone-baja', 'cama-h-doble-h': 'cama-capitone-alta', 'cama-premium-doble-eduar': 'cama-oscura',
  'tv-kalley-32-kalley': 'tv-pared-clara', 'televisor-kalley-32-pulgadas-kalley': 'tv-mueble-azul',
  'televisor-55-smarttv-challenger': 'tv-pared-blanca', 'televisor-smartv-50-challenger': 'tv-mueble-blanco',
  'televisor-hyundai-50-google-smart': 'tv-pared-madera', 'tv-hyundai-43-pulgadas-hyundai': 'tv-pared-beige',
  'parlante-recargable-520-samsung': 'parlante-recargable', 'parlante-kalley-bsk8n': 'parlante-portatil', 'parlante-kalley-k-pro300-en-madera': 'parlante-madera',
  'juego-de-sala-4-puestos-new': 'comedor-vidrio',
  'aire-acondicionado-finlandes-9000-btu-220v': 'aire-split-2', 'aire-acondicionado-mabe-12000-btu-220v': 'aire-split',
  'archivador-2x1-deco': 'archivador-negro', 'archivador-metalico-3-gavetas-deco': 'archivador-3-gavetas',
  'estanteria-uso-pesado-calibre-22-200x90x27': 'estanteria', 'folderama-deco-1-8': 'folderama', 'locker-metalico-6-puertas-deco': 'locker',
  'bicicleta-spinning-con-monitor-home-sale': 'bicicleta-spinning',
  'dispensador-de-agua-kalley': 'dispensador-agua', 'dispensador-de-agua-olimpo-de-pie': 'dispensador-agua',
  'estufa-abba-de-gabinete-gas-natural-4-puestos': 'estufa-blanca', 'estufa-indurama-capri-4-puestos-con-horno': 'estufa-acero', 'estufa-mabe-ccc20anxn-s-gas-natural': 'estufa-acero',
  'horno-microondas-haceb-0-7-blanco': 'microondas-blanco', 'horno-microondas-haceb-0-7-plateado': 'microondas-negro', 'olla-freidora-olimpo-4-2l': 'freidora-aire',
  'fileteadora-singer-hd0405': 'fileteadora', 'maquina-de-coser-singer-m1605b': 'maquina-coser-2', 'maquina-de-coser-singer-m2405': 'maquina-coser-1', 'maquina-de-coser-singer-m3405': 'maquina-coser-3'
};
module.exports = { MUESTRAS, FUENTES };
