// Datos y motor de crítica SIMULADA (modo demo). La IA real llega con el backend.

export const ARCHETYPES = [
  { id: 'michelin', name: 'El Michelin frustrado', desc: 'Planea tres estrellas y ejecuta con una sartén prestada.' },
  { id: 'abuela', name: 'La abuela que no mide', desc: 'Todo a ojo y todo a fuego lento. Casi siempre acierta.' },
  { id: 'madrugada', name: 'El de las 3 a.m.', desc: 'Cocina con hambre, sin testigos y sin remordimientos.' },
  { id: 'trufa', name: 'El influencer de la trufa', desc: 'Si no lleva trufa, no existe. Si la lleva, tampoco.' },
  { id: 'fp', name: 'El estudiante de FP', desc: 'Técnica correcta, alma todavía en prácticas.' },
  { id: 'salsa', name: 'El que lo ahoga todo en salsa', desc: 'Debajo de esa salsa hay algo. Nadie sabe qué.' },
  { id: 'domingo', name: 'El cocinero de domingo', desc: 'Un solo plato, perfeccionado a base de repetirlo.' },
  { id: 'microondas', name: 'El maestro del microondas', desc: 'Domina los dos minutos treinta como nadie.' },
  { id: 'minimal', name: 'La minimalista involuntaria', desc: 'Un plato casi vacío y una confianza enorme.' },
  { id: 'fusion', name: 'El de la fusión imposible', desc: 'Mezcla culturas que no habían pedido conocerse.' },
  { id: 'meal', name: 'La del táper del lunes', desc: 'Orden, método y cero emociones a mediodía.' },
  { id: 'parrilla', name: 'El rey de la parrilla', desc: 'Todo lo que toca el fuego acaba con la misma cara.' },
];

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const r1 = (n) => Math.round(n * 10) / 10;
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;

const POOL = {
  low: {
    review: [
      'El plato llega con más ambición que ejecución. La cocción no acompaña y el emplatado parece una despedida. Hay intención, eso sí; se nota en lo poco que ha salido bien.',
      'Todo está en el plato, pero nada está en su sitio. La salsa se ha rendido antes de llegar a la mesa y el color general pide perdón.',
      'Es comida, técnicamente. Las proporciones discuten entre sí y la guarnición mira hacia otro lado. Con calma, esto tiene arreglo.',
    ],
    best: ['Esto no es un plato, es una disculpa con guarnición.', 'La salsa ha visto cosas que no puede contar.', 'Hay platos que se comen con los ojos. Este se come con los ojos cerrados.'],
    neg: ['La cocción no es uniforme', 'Salsa sin ligar', 'Emplatado apelotonado', 'Color apagado'],
    pos: ['Hay intención de plato', 'Cantidad generosa'],
    tip: 'Cocina menos cosas a la vez. Elige un ingrediente protagonista, resuelve su punto de cocción y deja el resto en silencio.',
  },
  mid: {
    review: [
      'Un plato correcto que no molesta ni emociona. La técnica aguanta, el emplatado cumple y el color podría ser más valiente. Aprueba con el pulso tranquilo.',
      'Hay buenas decisiones y un par de descuidos evidentes. El punto principal está bien; los bordes del plato cuentan otra historia.',
      'Se nota oficio. Lo que falta es un detalle que lo haga recordable: un contraste, una textura, un toque de ácido.',
    ],
    best: ['Correcto es el peor insulto cuando se aspira a más.', 'Un plato que sabe lo que es y no pretende ser otra cosa. Qué descanso.', 'Funciona. Ahora haz que importe.'],
    neg: ['Falta contraste de color', 'Guarnición sin personalidad', 'Bordes del plato sin limpiar'],
    pos: ['Cocción bien resuelta', 'Proporciones razonables', 'Buena temperatura aparente'],
    tip: 'Limpia el borde del plato con un paño y añade un elemento crujiente o ácido. Son dos gestos de diez segundos que suben medio punto.',
  },
  high: {
    review: [
      'Esto sí es cocinar. El producto manda, el emplatado respira y los colores conversan entre ellos. Aún hay margen, pero me cuesta encontrarlo.',
      'Plato muy bien resuelto: textura, brillo y equilibrio. Se nota cabeza detrás de las manos. Mi única objeción es que tengo hambre.',
      'Una ejecución limpia y con criterio. Pocos platos llegan hasta aquí sin ahogarse en adornos; este sabe cuándo parar.',
    ],
    best: ['Me ha costado encontrar un defecto y me he enfadado por ello.', 'Un plato que no pide permiso para ser bueno.', 'Con esto en la mesa, hasta el crítico se calla un momento.'],
    neg: ['Un punto más de sal visual', 'Podría arriesgar más'],
    pos: ['Emplatado limpio', 'Color y contraste muy bien medidos', 'Textura creíble', 'Cocción en su punto'],
    tip: 'Para llegar al 9 hace falta riesgo: una textura inesperada o un ingrediente que cuestione al resto. Ya tienes la base.',
  },
};
const SOFT = { low: ['Hay una base interesante, aunque la cocción necesita práctica.'], mid: ['Un plato honesto con bastante potencial.'], high: ['Precioso trabajo. Da gusto verlo.'] };

const BAD_NOTES = ['zanahoria pasada', 'salsa cortada', '¿esto es perejil?', 'plato con huellas', 'arroz apelmazado', 'proporciones dudosas', 'aceite de más', 'color apagado', 'corte irregular'];
const GOOD_NOTES = ['buen punto', 'bonito contraste', 'corte limpio', 'salsa brillante', 'textura creíble'];
const DISHES = ['Plato del día', 'Receta sin nombre', 'Experimento de cocina', 'Cena improvisada', 'Plato casero'];

/** Genera una crítica simulada con la misma forma que devolverá la Edge Function. */
export function mockCritique(cruelty = 'piedad') {
  const score = r1(clamp(5 + gauss() * 2.4, 1.2, 9.4));
  const band = score < 4.5 ? 'low' : score < 7 ? 'mid' : 'high';
  const P = POOL[band];
  const cat = () => r1(clamp(score + gauss() * 1.4, 0.5, 10));
  const bad = [...BAD_NOTES].sort(() => Math.random() - 0.5).slice(0, band === 'high' ? 1 : 3);
  const good = [...GOOD_NOTES].sort(() => Math.random() - 0.5).slice(0, band === 'low' ? 1 : 2);
  // cada marca en su propia franja vertical para que las etiquetas no se pisen
  const total = bad.length + good.length; let k = 0;
  const spot = () => ({ x: 0.28 + Math.random() * 0.44, y: 0.16 + (k++ / total) * 0.62 + Math.random() * 0.05 });
  const annotations = [
    ...bad.map((text) => ({ ...spot(), r: 0.09 + Math.random() * 0.04, text, type: 'fallo' })),
    ...good.map((text) => ({ ...spot(), r: 0.06, text, type: 'acierto' })),
  ];
  let review = pick(P.review);
  if (cruelty === 'amable') review = pick(SOFT[band]) + ' ' + review.split('. ').slice(1).join('. ');
  return {
    is_food: true,
    dish_name: pick(DISHES),
    score,
    verdict: score < 5 ? 'SUSPENSO' : score < 7 ? 'APROBADO' : score < 9 ? 'NOTABLE' : 'SOBRESALIENTE',
    categories: { presentacion: cat(), tecnica: cat(), color: cat(), creatividad: cat(), apetecible: cat() },
    annotations,
    review,
    best_line: pick(P.best),
    positives: [...P.pos].sort(() => Math.random() - 0.5).slice(0, 2),
    negatives: [...P.neg].sort(() => Math.random() - 0.5).slice(0, 2),
    tip: P.tip,
    chef_archetype: pick(ARCHETYPES).id,
    authenticity: { suspicious: false, confidence: 0.9, reason: 'Modo demo: no se analiza la autenticidad.' },
  };
}

export const CATEGORY_LABELS = {
  presentacion: 'Presentación', tecnica: 'Técnica', color: 'Color y contraste',
  creatividad: 'Creatividad', apetecible: 'Lo pediría',
};

/** Ilustración de plato (plana, sin foto) para portada y tarjetas. */
export function plateSVG(seed = 0) {
  const hue = ['#E8663D', '#7FA65B', '#D9A441'][seed % 3];
  return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <circle cx="100" cy="100" r="92" fill="#fff"/><circle cx="100" cy="100" r="92" fill="none" stroke="#E7E5DE" stroke-width="2"/>
  <circle cx="100" cy="100" r="66" fill="#F4F3EF"/>
  <path d="M62 104c4-22 30-30 50-20s30 30 12 44-52 8-62-24Z" fill="#C9743F"/>
  <path d="M70 100c10-12 30-16 44-8" stroke="#A85B2C" stroke-width="3" fill="none" stroke-linecap="round"/>
  <ellipse cx="128" cy="72" rx="20" ry="9" fill="${hue}" transform="rotate(-24 128 72)"/>
  <ellipse cx="136" cy="94" rx="18" ry="8" fill="${hue}" transform="rotate(14 136 94)"/>
  <circle cx="74" cy="134" r="6" fill="#5E8C3A"/><circle cx="87" cy="141" r="6" fill="#6FA044"/><circle cx="66" cy="146" r="6" fill="#5E8C3A"/>
  <path d="M96 52c8 6 6 14 14 18M84 56c4 6 0 10 4 16" stroke="#5E8C3A" stroke-width="3.5" fill="none" stroke-linecap="round"/></svg>`;
}
