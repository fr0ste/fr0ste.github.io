// Portfolio content. Voice of the wizard: Sabio Pragmático — sober, short sentences.
// Epsilon is described generically on purpose (no clients, figures or screenshots).

export const PERSON = {
  name: 'Joel Figueroa Martínez',
  role: 'Licenciado en Informática',
  summary:
    'Diseño soluciones escalables, seguras y bien estructuradas bajo principios de arquitectura limpia. ' +
    'Me ocupo de todo el proceso: del requerimiento al despliegue.',
};

export const CONTACT = {
  email: 'figueroamartinezjoelfrancisco@gmail.com',
  linkedin: 'https://www.linkedin.com/in/froste-dev',
  github: 'https://github.com/fr0ste',
};

export const INTRO = {
  speaker: '???',
  text: 'La tormenta arrecia… vamos, sígueme. Te ayudaré en tu búsqueda.',
  // The walkable world plays these instead: the wizard knows why you came.
  lines: [
    'Nadie cruza este bosque con tormenta por gusto. Buscas a alguien, ¿verdad?',
    'Sé a quién. Sígueme, en mi cabaña está lo que necesitas.',
  ],
  action: 'Seguir la luz',
};

// Dialogue tree. Each node: lines said by the wizard, then options.
// An option either goes to another node (next) or focuses an object (focus) or closes (close).
export const DIALOGUE = {
  start: {
    lines: ['Bienvenido. Aquí el viento no entra.', '¿Qué buscas?'],
    options: [
      { text: '¿Quién creó este lugar?', next: 'quien' },
      { text: 'Muéstrame sus obras', next: 'obras' },
      { text: 'Busco contratarlo', next: 'contratar' },
      { text: 'Solo miro', next: 'mirar' },
    ],
  },
  quien: {
    lines: [
      'Joel Figueroa Martínez. Trabaja como ingeniero de software.',
      'No le basta con que algo funcione: quiere que siga funcionando cuando nadie lo mira.',
      'Prefiere el orden al ruido: arquitectura limpia, sistemas seguros, del requerimiento al despliegue.',
      'Se mueve por todo el camino: el servidor, los datos, la pantalla, y lo que haga falta automatizar en medio.',
      'Y no olvida a quien está del otro lado. Por eso estudió diseño de experiencia.',
      'Si tienes un problema difuso y necesitas que vuelva resuelto, ya sabes a quién escribirle.',
    ],
    options: [
      { text: 'Muéstrame sus obras', next: 'obras' },
      { text: '¿Qué domina?', next: 'domina' },
      { text: 'Busco contratarlo', next: 'contratar' },
    ],
  },
  obras: {
    lines: ['Sobre la mesa hay algunas de sus misiones. No todas: solo las que caben en un mapa.'],
    options: [{ text: 'Ver la mesa', focus: 'mesa' }],
  },
  domina: {
    lines: ['Está escrito en el grimorio.'],
    options: [{ text: 'Abrir el grimorio', focus: 'grimorio' }],
  },
  contratar: {
    lines: ['Sabia decisión. El cuervo lleva mensajes. Rápido y discreto.'],
    options: [{ text: 'Ir a la ventana', focus: 'ventana' }],
  },
  mirar: {
    lines: ['Explora. Lo que brilla, responde.'],
    options: [{ text: 'Seguir explorando', close: true }],
  },
};

// Missions, one per scroll and map marker. Glyph matches the marker on the map.
export const MISSIONS = [
  {
    id: 'epsilon_bi',
    glyph: 'rombo',
    title: 'Inteligencia de negocio desde cero',
    org: 'Epsilon Technologies',
    when: '2025 – hoy',
    challenge: 'Una empresa necesitaba reunir sus datos dispersos en un solo lugar para tomar decisiones.',
    solution:
      'Aplicaciones web internas hechas desde cero con Next.js y TypeScript, capas ETL que limpian y preparan los datos, ' +
      'y dashboards de Business Intelligence sobre PostgreSQL y SQL Server con Supabase. ' +
      'Encima, un servidor MCP que expone los datos del dashboard a cualquier cliente de IA, para conversar con ellos en lenguaje natural.',
    result: 'Procesos internos y reportes en una sola plataforma, con despliegue continuo y todos los plazos cumplidos. ' +
      'Y los datos, al alcance de una pregunta desde cualquier asistente de IA.',
    stack: ['Next.js', 'TypeScript', 'Supabase', 'PostgreSQL', 'SQL Server', 'ETL', 'MCP', 'Docker', 'Vercel'],
  },
  {
    id: 'epsilon_ia',
    glyph: 'rombo',
    title: 'Atención a clientes con IA',
    org: 'Epsilon Technologies',
    when: '2025 – hoy',
    challenge: 'Atender a los clientes por WhatsApp sin que el equipo respondiera cada mensaje a mano.',
    solution: 'Chatbots de WhatsApp impulsados por IA que automatizan la atención y se conectan con los procesos de la empresa.',
    result: 'Atención a clientes automatizada, trabajando bajo metodología ágil junto al líder técnico.',
    stack: ['IA', 'WhatsApp', 'Next.js', 'Supabase', 'CI/CD'],
  },
  {
    id: 'meltsan',
    glyph: 'triangulo',
    title: 'Un microservicio de seguridad',
    org: 'Meltsan Solutions',
    when: '2024',
    challenge: 'Un sistema necesitaba autenticación y autorización basada en roles, integrada al resto de sus servicios.',
    solution:
      'Servicios en Kotlin y Spring Framework, roles gestionados con Keycloak y pipelines de CI/CD con Gradle y GitHub Actions, ' +
      'coordinando con el líder de proyecto y el equipo frontend.',
    result: 'Autenticación segura integrada dentro de los tiempos del proyecto.',
    stack: ['Kotlin', 'Spring', 'Keycloak', 'JPA', 'MySQL', 'Gradle', 'GitHub Actions'],
  },
  {
    id: 'systech',
    glyph: 'x',
    title: 'Datos de gobierno sin trabajo manual',
    org: 'System Technology & Innovation',
    when: '2023',
    challenge: 'Una institución de gobierno analizaba sus datos a mano, a partir de hojas de Excel.',
    solution:
      'Una REST API con Grails y Spring Framework hecha desde cero, un algoritmo de carga masiva de Excel a MySQL ' +
      'y el análisis cualitativo y cuantitativo automatizado.',
    result: 'Menos tiempo de trabajo manual y mapas estadísticos generados automáticamente.',
    stack: ['Groovy', 'Grails', 'Spring', 'JPA', 'MySQL'],
  },
];

// Grimoire: schools of runes. Each rune is a skill; no percentages.
export const SCHOOLS = [
  { name: 'Inteligencia artificial', glyph: 'ᛊ', runes: [
    'Agentes de IA', 'Sistemas multiagente', 'RAG', 'MCP (Model Context Protocol)', 'Harness engineering', 'Construcción de harnesses',
    'Prompt engineering', 'Evaluación de modelos', 'Claude / Anthropic SDK', 'OpenAI',
    'Embeddings', 'pgvector',
  ] },
  { name: 'Automatización', glyph: 'ᚷ', runes: ['n8n', 'Make', 'Chatbots de WhatsApp con IA', 'Claude Code', 'Cursor'] },
  { name: 'Backend', glyph: 'ᛉ', runes: ['Java', 'Kotlin', 'Spring Boot', 'Spring Security', 'Grails', 'NestJS', 'Laravel', 'JWT', 'Keycloak'] },
  { name: 'Frontend', glyph: 'ᚠ', runes: ['TypeScript', 'Next.js', 'Angular', 'HTML', 'CSS'] },
  { name: 'Datos', glyph: 'ᛞ', runes: ['PostgreSQL', 'SQL Server (MSSQL)', 'MySQL', 'MariaDB', 'Supabase', 'JPA / Hibernate', 'ETL'] },
  { name: 'Infraestructura', glyph: 'ᚱ', runes: ['Docker', 'Docker Swarm', 'Nginx', 'Linux', 'GitHub Actions', 'Bitbucket Pipelines', 'Vercel', 'AWS S3', 'AWS ECS'] },
];

export const STUDIES = [
  { title: 'Licenciatura en Informática', place: 'Universidad de la Sierra Sur', when: '2019 – 2025' },
  { title: 'Certificación en Diseño UX', place: 'Google', when: '2022 – 2023' },
];

export const HOTSPOT_LABELS = {
  mago: 'El Mago',
  mesa: 'Mesa de mapas',
  grimorio: 'Grimorio',
  ventana: 'Ventana del cuervo',
};
