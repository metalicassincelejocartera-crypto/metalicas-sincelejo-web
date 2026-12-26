/* ================================================================
   CONFIGURACIÓN DE LA TIENDA — edita SOLO este archivo.
   Lo usan la página (navegador) y el script build.js (SEO).
   Campos vacíos ('') simplemente no se muestran.
   ================================================================ */
window.TIENDA = {
  nombre: 'Almacén Metálicas Sincelejo',
  nombreCorto: 'Metálicas Sincelejo',
  lema: 'Calidad y servicio',
  anios: 30,                                   // "más de 30 años"
  dominio: 'https://metalicassincelejo.com',   // sin "/" al final
  logo: '/img/logo.png',                                  // ej: '/img/logo.png' (si lo dejas vacío se usa el logotipo de texto)

  // Números de WhatsApp en formato internacional, solo dígitos (57 + celular)
  whatsapp: {
    ventas:  '573163327031',
    cartera: '573052399487',
    soporte: '573215383876'
  },
  telefono: '+57 316 332 7031',
  correo: 'ventasmetalicassincelejo@gmail.com',   // correo de Ventas: sección de la tienda, pie de página y datos para Google. El de Cartera va en datosPersonales

  direccion: {
    calle: 'Cra. 25 #25-82, Avenida Okola',
    ciudad: 'Sincelejo',
    departamento: 'Sucre',
    codigoPostal: '700001',
    pais: 'CO'
  },
  // Coordenadas exactas del local: las del pin del Perfil de Empresa en Google (23/12/2026). Deben coincidir con él.
  geo: { lat: 9.3010951, lng: -75.387947 },

  // Horario. Formato 24h; si se cierra al mediodía va una línea por jornada. Debe coincidir con el Perfil de Empresa en Google.
  // Ej: { dias: ['Mo','Tu','We','Th','Fr'], abre: '08:00', cierra: '18:00' }
  horario: [
    { dias: ['Mo','Tu','We','Th','Fr'], abre: '08:00', cierra: '12:00' },
    { dias: ['Mo','Tu','We','Th','Fr'], abre: '14:00', cierra: '17:15' },
    { dias: ['Sa'], abre: '08:00', cierra: '13:00' }
  ],   // confirmado por Julio el 23/12/2026
  horarioTexto: 'Lunes a viernes, 8:00 a. m. a 12:00 m. y 2:00 a 5:15 p. m. Sábados, 8:00 a. m. a 1:00 p. m. Domingos y festivos, cerrado.',
  cierraFestivos: true,   // los festivos de Colombia salen como «cerrado» en los datos para Google (scripts/festivos.js)

  redes: {
    facebook: '',              // URL completa
    instagram: 'https://www.instagram.com/almacenmetalicassincelejo/',
    tiktok: '',
    youtube: ''
  },
  googlePerfil: 'https://share.google/iZpN5yipGssH2x0Dc',

  // Medición (se activan solo si el visitante acepta cookies)
  ga4: 'G-Q7FW6P5V07',                   // ej: 'G-XXXXXXXXXX'
  metaPixel: '',               // ej: '123456789012345'
  googleVerificacion: '',      // contenido de la meta "google-site-verification"
  metaVerificacion: '',        // contenido de la meta "facebook-domain-verification"

  // Firestore (proyecto principal, colección 'catalogo' y 'resenas')
  firebase: {
    projectId: 'prueba-para-debido',
    apiKey: 'AIzaSyA0-xfeXa5KcHVo011p0RTIHQ81-8pvsjY'
  },

  // Asesor que guía al comprador después de pulsar «¡Lo quiero!». Sin foto se dibuja un asesor; para poner una persona real:
  // foto: '/img/asesor.jpg' (cuadrada, se muestra en un círculo) y nombre: 'Laura, tu asesora de ventas'
  asesor: { nombre: 'Tu asesor virtual' },

  nit: '901.159.954-3',

  // Política de tratamiento de datos (/politica-de-privacidad/, enlace corto /datos).
  // Si cambias el texto de la política, sube la versión y la fecha.
  datosPersonales: {
    razonSocial: 'Almacén Metálicas Sincelejo S.A.S.',
    correo: 'metalicassincelejocartera@gmail.com',
    telefono: '305 239 9487 (WhatsApp de Cartera)',
    area: 'Departamento de Cartera, en la tienda de la Avenida Okola',
    version: '2',
    vigenteDesde: '11 de noviembre de 2026'
  },

  // Términos y condiciones de compra (/terminos-y-condiciones/, enlace corto /terminos).
  // Si cambias el texto, sube la versión y la fecha.
  condiciones: { version: '1', vigenteDesde: '23 de diciembre de 2026' },

  /* ---------------------------------------------------------------
     DEPARTAMENTOS — agrupan las categorías que escribes en el panel.
     'categorias' usa el nombre de la categoría tal como está en el panel,
     sin importar mayúsculas ni tildes. Si una categoría nueva no está
     en ninguna lista, cae en el último departamento ("Más para tu hogar").
     --------------------------------------------------------------- */
  departamentos: [
    { slug: 'neveras-y-congeladores', nombre: 'Neveras y congeladores', icono: 'nevera',
      categorias: ['Neveras', 'Neveras Inverter', 'Congeladores'] },
    { slug: 'lavadoras', nombre: 'Lavadoras', icono: 'lavadora',
      categorias: ['Lavadoras', 'Secadoras'] },
    { slug: 'estufas-y-cocina', nombre: 'Estufas y cocina', icono: 'estufa',
      categorias: ['Estufas', 'Cocina', 'Estufas de Gabinete', 'Estufas con Horno', 'Menaje', 'Hornos'] },
    { slug: 'televisores-y-audio', nombre: 'Televisores y audio', icono: 'tv',
      categorias: ['Televisores', 'Smart TV', 'Audio', 'Parlantes de Sonido'] },
    { slug: 'muebles-y-descanso', nombre: 'Muebles y descanso', icono: 'cama',
      categorias: ['Camas', 'Colchones', 'Closeth', 'Comedores', 'Salas'] },
    { slug: 'aires-acondicionados', nombre: 'Aires acondicionados', icono: 'aire',
      categorias: ['Aires Acondicionados', 'Ventiladores'] },
    { slug: 'equipos-para-negocio', nombre: 'Equipos para tu negocio', icono: 'vitrina',
      descripcion: 'Vitrinas, cubeteros y botelleros para tiendas, restaurantes y negocios.',
      categorias: ['Vitrina', 'Vitrinas', 'Cubeteros', 'Botelleros'] },
    { slug: 'muebles-metalicos', nombre: 'Muebles metálicos', icono: 'locker',
      descripcion: 'Archivadores, lockers y estanterías metálicas para oficina, colegio o bodega.',
      categorias: ['Archivadores Metálicos', 'Lockers Metálicos', 'Lockers s', 'Estantería Metálica'] },
    { slug: 'mas-para-tu-hogar', nombre: 'Más para tu hogar', icono: 'hogar',
      categorias: ['Máquinas de Coser', 'Gimnasio'] }
  ],

  // Corrige o une nombres de categorías del panel (izquierda) → nombre que se muestra (derecha)
  aliasCategorias: {
    'Closeth': 'Clósets',
    'Lockers s': 'Lockers metálicos',
    'Lockers Metálicos': 'Lockers metálicos',
    'Smart TV': 'Televisores',
    'Audio': 'Audio y parlantes',
    'Parlantes de Sonido': 'Audio y parlantes',
    'Cocina': 'Estufas',
    'comedores': 'Comedores y salas',
    'Vitrina': 'Vitrinas',
    'Neveras Inverter': 'Neveras inverter',
    'Estantería Metálica': 'Estanterías metálicas',
    'Archivadores Metálicos': 'Archivadores metálicos',
    'Estufas de Gabinete': 'Estufas de gabinete',
    'Estufas con Horno': 'Estufas con horno',
    'Aires Acondicionados': 'Aires acondicionados',
    'Máquinas de Coser': 'Máquinas de coser'
  },

  productosPorPagina: 24
};
