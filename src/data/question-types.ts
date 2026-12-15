/**
 * Modelo del cuestionario y reglas de visibilidad.
 *
 * Vive aparte de `sections.ts` porque ese archivo se genera desde el Excel del
 * Hito 1 (ver docs/fta-gen/) y se puede volver a generar; esto no.
 *
 * El cuestionario y el PDF comparten `shouldShow`, `isAnswered` y `forContexto`
 * a propósito: si cada uno decidiera por su cuenta qué pregunta aplica y con qué
 * redacción, el documento terminaría mostrando respuestas de preguntas ocultas,
 * o el enunciado del contexto equivocado.
 */

import { CONTEXTO_DEFAULT, type Contexto } from '@/lib/contexto'

export type QuestionType =
  | 'text'
  | 'textarea'
  | 'radio'        // pocas opciones cortas, en línea
  | 'select'       // una opción entre alternativas largas
  | 'multiselect'  // varias alternativas a la vez
  | 'slider'
  | 'date'
  | 'auto'         // sin respuesta: muestra datos que la herramienta completa sola

/* eslint-disable-next-line @typescript-eslint/no-explicit-any */
export type Answers = Record<string, any>

/**
 * Una condición sobre otra pregunta. Se indica exactamente uno de los tres
 * operadores.
 */
export interface Condition {
  questionId: string
  /** Igualdad exacta — radio y select. */
  equals?: string | number
  /** El valor está entre los marcados — multiselect. */
  includes?: string
  /** Umbral — slider. */
  atLeast?: number
  /** El valor es uno de estos — radio y select. */
  in?: string[]
  /** El valor NO está entre los marcados — multiselect (sin respuesta cuenta como «no está»). */
  notIncludes?: string
}

export interface Question {
  id: string
  /** Numeración visible dentro de la dimensión, ej. "4.12". */
  numero: string
  text: string
  type: QuestionType
  options?: string[]
  isRequired: boolean
  tooltip: string
  placeholder?: string
  /** Subtítulo que agrupa preguntas dentro de una dimensión (lo usa Legal). */
  bloque?: string
  min?: number
  max?: number
  step?: number
  /** Se muestra sólo si se cumplen TODAS. */
  dependsOn?: Condition[]
  /** Además, debe cumplirse AL MENOS UNA (para reglas con «o»). */
  dependsOnAlguna?: Condition[]
  /**
   * Redacción alternativa según otra respuesta: se usa la primera cuya condición
   * se cumpla. La respuesta es una sola, cambie o no el enunciado.
   */
  variantes?: Array<{ cuando: Condition; text?: string; tooltip?: string }>
  /**
   * Respuesta fija según desde dónde participa la persona (portada): se muestra
   * ya respondida, sin poder cambiarla, con `nota` como explicación.
   */
  respuestaPorOrigen?: { origen: string; valor: string; nota: string }
  /**
   * Campos de texto adicionales, obligatorios: aparece bajo la respuesta el
   * primero cuyo `cuando` incluya la opción elegida (ej. 0.5 «¿Desde cuándo y
   * por qué?», 3.3 «¿Qué ley y qué artículo?»). La respuesta es una sola por pregunta.
   */
  detalle?: Array<{ label: string; cuando: string[]; placeholder?: string }>
  /**
   * Multiselect en grupos (ej. 3.14 «Tipo de contenido» / «Origen del contenido»).
   * Cada valor guardado es `«título»: «opción»` (ver `valorEnGrupo`) y hay que
   * marcar al menos una opción por grupo.
   */
  grupos?: Array<{ titulo: string; opciones: string[] }>
  /** Si se define, el enlace y los adjuntos sólo aparecen con esta respuesta (ej. «Sí»). */
  extrasSoloSi?: string | string[]
  /** Agrega un campo para un enlace bajo la respuesta; el texto es su ayuda. */
  enlace?: string
  /**
   * Sólo en la ficha/PDF: la respuesta se muestra justo después de esta otra
   * pregunta en vez de en su sección (ej. 4.C5 en el Resumen, tras el aviso de
   * IA 1.10). En el cuestionario se responde en su lugar de siempre.
   */
  enFichaTras?: string
  /** Multiselect: opción que, al marcarse, desmarca las demás (y viceversa). */
  opcionExcluyente?: string
  /** El enlace es obligatorio cuando se muestra. */
  enlaceObligatorio?: boolean
  /** Permite adjuntar documentos además de la respuesta (ver `src/lib/adjuntos.ts`). */
  adjuntos?: boolean
  /** Sólo aplica si el SDA incorpora IA generativa (ver `IA_GEN_QUESTION_ID`). */
  iaGen?: boolean
  /**
   * Contexto normativo exclusivo. Si se define, la pregunta no aparece en el
   * otro contexto. Sin definir, aplica a ambos.
   */
  soloContexto?: Contexto
  /**
   * Reescrituras por contexto. Lo que no se define hereda el valor base.
   *
   * Hoy lo usan cuatro preguntas de Legal y Ciberseguridad que citan normativa
   * chilena (la Ley Marco, la ANCI, las causales por letra) y que en el contexto
   * internacional se enuncian de forma neutra.
   */
  overrides?: Partial<Record<Contexto, {
    text?: string
    tooltip?: string
    options?: string[]
    placeholder?: string
  }>>
}

export interface Section {
  id: string
  title: string
  questions: Question[]
  /** Contexto exclusivo de la sección. Sin definir, aplica a ambos. */
  soloContexto?: Contexto
  /**
   * La sección sólo aplica si se cumple esta condición; si no, se muestra en
   * gris con `avisoNoAplica` y no tiene preguntas (ej. la 05 de Chile sólo para
   * sistemas de riesgo).
   */
  soloSi?: Condition
  avisoNoAplica?: string
}

/**
 * Pregunta que enciende el subconjunto de IA generativa: 0.3 «¿El sistema usa
 * inteligencia artificial generativa?» (consulta 4). Las preguntas con `iaGen`
 * solo se muestran si se respondió «Sí». Sólo rige en el contexto chileno: el
 * internacional no tiene la sección 00 y conserva su comportamiento original
 * (las preguntas `iaGen` se muestran siempre).
 */
export const IA_GEN_QUESTION_ID: string | null = 'd00_q03'
export const IA_GEN_CONTEXTO: Contexto = 'chile'

/**
 * Número visible de una sección por su posición en su contexto. En Chile parte
 * en 00 («Tipo de sistema», V3); el internacional conserva la numeración
 * original, que parte en 01.
 */
export function numeroSeccion(index: number, contexto: Contexto): string {
  return String(contexto === 'chile' ? index : index + 1).padStart(2, '0')
}

/**
 * Preguntas que identifican al SDA fuera del cuestionario: el encabezado del
 * cuestionario y el del documento.
 *
 * Están acá y no repetidas en cada componente porque los identificadores cambian
 * cuando se regenera `sections.ts`, y una referencia obsoleta no falla: el campo
 * simplemente queda vacío. Ya pasó una vez — el sidebar siguió apuntando a
 * `nombreModelo1` de la v4 y mostraba "Sistema sin nombre" con la ficha llena.
 *
 * `generar-sections.mjs` verifica que estos ids existan al regenerar.
 */
export const PREGUNTAS_CLAVE_INTERNACIONAL = {
  nombre: 'd01_q01',        // 1.1 Nombre del SDA
  organizacion: 'd01_q02',  // 1.2 Nombre de la organización responsable del SDA
  etapa: 'd00_q05',         // no existe en este contexto: queda vacío
  version: 'd02_q01',       // 2.1 ¿En qué versión se encuentra el SDA?
} as const

export function preguntasClave(contexto: Contexto) {
  return contexto === 'chile' ? PREGUNTAS_CLAVE : PREGUNTAS_CLAVE_INTERNACIONAL
}

export const PREGUNTAS_CLAVE = {
  nombre: 'res_q01',        // 1.1 ¿Cómo se llama el sistema?
  organizacion: 'res_q02',  // 1.2 ¿Qué institución usa el sistema?
  etapa: 'd00_q05',         // 0.5 ¿En qué etapa está el sistema?
  version: 'vg_q06',        // 2.6 ¿Qué versión del sistema está en uso?
} as const

/**
 * Clave dentro de las respuestas donde se guarda la fecha (ISO) del último
 * cambio. Va junto a las respuestas para que la ficha la lea sin más cableado.
 */
export const ACTUALIZADO_KEY = '_actualizadoEn'

/**
 * Versión de la ficha (bloque 1.13). Parte en 1 y sube cuando se genera el PDF
 * con respuestas distintas a las de la última versión generada. Se guardan la
 * última versión generada y una firma de sus respuestas.
 */
export const VERSION_KEY = '_versionFicha'
export const FIRMA_KEY = '_firmaVersion'

/** Firma corta de las respuestas (sin las claves internas, que empiezan con "_"). */
export function firmaRespuestas(answers: Answers): string {
  const limpio = Object.keys(answers)
    .filter(k => !k.startsWith('_'))
    .sort()
    .map(k => [k, answers[k]])
  const texto = JSON.stringify(limpio)
  let h = 5381
  for (let i = 0; i < texto.length; i++) h = ((h << 5) + h + texto.charCodeAt(i)) | 0
  return (h >>> 0).toString(36)
}

/**
 * Versión que corresponde a las respuestas actuales: la última generada si no
 * hubo cambios desde entonces, o la siguiente si los hubo.
 */
export function versionFicha(answers: Answers): number {
  const ultima = Number(answers[VERSION_KEY]) || 0
  if (!ultima) return 1
  return answers[FIRMA_KEY] === firmaRespuestas(answers) ? ultima : ultima + 1
}

/** Bloque automático (1.13): no se responde ni cuenta para el avance. */
export function esAutomatica(question: Question): boolean {
  return question.type === 'auto'
}

/** Valores del bloque automático, en el orden en que se muestran. */
export function datosAutomaticos(answers: Answers): Array<{ label: string; valor: string }> {
  const iso = answers[ACTUALIZADO_KEY]
  const fecha = iso ? new Date(iso) : null
  return [
    // Sólo el nombre de la etapa, sin la explicación que sigue a los dos puntos.
    { label: 'Estado del sistema', valor: String(answers[PREGUNTAS_CLAVE.etapa] || 'Sin indicar (pregunta 0.5)').split(':')[0] },
    {
      label: 'Fecha de actualización',
      valor: fecha && !isNaN(fecha.getTime())
        ? fecha.toLocaleDateString('es-CL', { day: '2-digit', month: '2-digit', year: 'numeric' })
        : 'Aún sin guardar',
    },
    { label: 'Versión de la ficha', valor: `V.${versionFicha(answers)}` },
  ]
}

/** Clave de localStorage con la opción «¿Desde dónde participas?» de la portada. */
export const ORIGEN_STORAGE_KEY = 'origenParticipante'

/** ¿La respuesta de esta pregunta está fijada por el origen de la persona? */
export function respuestaFijada(question: Question, origen: string | null): boolean {
  return !!question.respuestaPorOrigen && question.respuestaPorOrigen.origen === origen
}

/** ¿Se muestran el enlace y los adjuntos de esta pregunta con la respuesta actual? */
export function muestraExtras(question: Question, answers: Answers): boolean {
  if (question.extrasSoloSi === undefined) return true
  return coincide(answers[question.id], question.extrasSoloSi)
}

/**
 * ¿La respuesta coincide con alguna de las opciones? En un multiselect basta
 * con que esté marcada al menos una.
 */
function coincide(valor: unknown, opciones: string | string[]): boolean {
  const lista = Array.isArray(opciones) ? opciones : [opciones]
  return Array.isArray(valor) ? valor.some(v => lista.includes(v)) : lista.includes(valor as string)
}

/** Valor que se guarda al marcar una opción de un grupo (ver `Question.grupos`). */
export function valorEnGrupo(titulo: string, opcion: string): string {
  return `${titulo}: ${opcion}`
}

/** Clave de las respuestas donde va el texto del campo `detalle` número `i`. */
export function claveDetalle(questionId: string, i = 0): string {
  return i === 0 ? `${questionId}__detalle` : `${questionId}__detalle${i + 1}`
}

/**
 * Campos `detalle` que corresponden a la respuesta actual, con su clave. En un
 * multiselect pueden ser varios a la vez (ej. 3.14 «Otro» en los dos grupos).
 */
export function detallesActivos(question: Question, answers: Answers) {
  return (question.detalle ?? [])
    .map((d, i) => ({ ...d, clave: claveDetalle(question.id, i) }))
    .filter(d => coincide(answers[question.id], d.cuando))
}

/** Clave de las respuestas donde va el enlace de una pregunta con `enlace`. */
export function claveEnlace(questionId: string): string {
  return `${questionId}__enlace`
}

/** Clave de las respuestas donde va la lista de documentos adjuntos de una pregunta. */
export function claveAdjuntos(questionId: string): string {
  return `${questionId}__adjuntos`
}

/** ¿La respuesta cuenta como dada? Un multiselect vacío no cuenta. */
export function isAnswered(question: Question, answers: Answers): boolean {
  // El bloque automático siempre tiene contenido, así entra a la ficha.
  if (esAutomatica(question)) return true
  // Si corresponde el campo `detalle`, también tiene que estar escrito.
  if (detallesActivos(question, answers).some(d => !String(answers[d.clave] ?? '').trim())) return false
  // En grupos, al menos una opción marcada en cada uno.
  if (question.grupos) {
    const marcadas: string[] = Array.isArray(answers[question.id]) ? answers[question.id] : []
    if (!question.grupos.every(g => g.opciones.some(o => marcadas.includes(valorEnGrupo(g.titulo, o))))) return false
  }
  // Enlace obligatorio cuando se muestra.
  if (question.enlace && question.enlaceObligatorio && muestraExtras(question, answers)
    && !String(answers[claveEnlace(question.id)] ?? '').trim()) return false
  // Adjuntar un documento cuenta como responder.
  if (question.adjuntos && muestraExtras(question, answers) && answers[claveAdjuntos(question.id)]?.length) return true
  const v = answers[question.id]
  if (v === undefined || v === null) return false
  if (Array.isArray(v)) return v.length > 0
  return String(v).length > 0
}

function meets(cond: Condition, answers: Answers): boolean {
  const v = answers[cond.questionId]
  if (cond.includes !== undefined) {
    return Array.isArray(v) && v.includes(cond.includes)
  }
  if (cond.notIncludes !== undefined) {
    return !(Array.isArray(v) && v.includes(cond.notIncludes))
  }
  if (cond.in !== undefined) {
    return cond.in.includes(v)
  }
  if (cond.atLeast !== undefined) {
    return typeof v === 'number' && v >= cond.atLeast
  }
  return v === cond.equals
}

/**
 * Aplica las reescrituras del contexto activo. Devuelve la pregunta tal cual si
 * no tiene overrides, así que es barato llamarla siempre.
 */
export function forContexto(question: Question, contexto: Contexto = CONTEXTO_DEFAULT): Question {
  const o = question.overrides?.[contexto]
  return o ? { ...question, ...o } : question
}

/** Aplica la primera variante de redacción cuya condición se cumpla. */
export function conVariante(question: Question, answers: Answers): Question {
  const v = question.variantes?.find(x => meets(x.cuando, answers))
  if (!v) return question
  return { ...question, ...(v.text && { text: v.text }), ...(v.tooltip && { tooltip: v.tooltip }) }
}

/**
 * Índice id → pregunta de una dimensión, memoizado.
 *
 * Alcanza con un índice por sección porque **todas las dependencias del
 * cuestionario son intra-dimensión**; `generar-sections.mjs` avisa si alguna
 * llegara a cruzar. Un índice global obligaría a importar `sections.ts` desde
 * acá, y `sections.ts` ya reexporta este módulo: sería un ciclo.
 */
const indicePorSeccion = new WeakMap<Section, Map<string, Question>>()

function indiceDe(section: Section): Map<string, Question> {
  let idx = indicePorSeccion.get(section)
  if (!idx) {
    idx = new Map(section.questions.map(q => [q.id, q]))
    indicePorSeccion.set(section, idx)
  }
  return idx
}

/**
 * ¿Esta pregunta aplica?
 *
 * La condición se evalúa **de forma transitiva**: no basta con que el padre
 * tenga el valor esperado, el padre además tiene que estar visible. Las
 * respuestas nunca se purgan —a propósito, para que revertir un cambio no
 * borre lo ya escrito— así que sin esta comprobación una respuesta huérfana
 * mantiene viva toda su rama. En Ciberseguridad son 19 obligatorias colgando
 * de una sola pregunta: bastaba corregir `5.1` a "No" para quedar con la
 * descarga bloqueada por preguntas que ya no se muestran.
 *
 * `contexto` es obligatorio a propósito: si tuviera valor por defecto, un
 * componente que olvidara pasarlo mostraría el contenido chileno sin fallar.
 *
 * `index` es opcional para no romper llamadas sueltas; sin él se comporta como
 * antes (un solo nivel). `visibleQuestions` siempre lo pasa.
 */
export function shouldShow(
  question: Question,
  answers: Answers,
  contexto: Contexto,
  index?: Map<string, Question>,
  seen: Set<string> = new Set(),
): boolean {
  if (question.soloContexto && question.soloContexto !== contexto) return false
  if (question.iaGen && IA_GEN_QUESTION_ID && contexto === IA_GEN_CONTEXTO) {
    if (answers[IA_GEN_QUESTION_ID] !== 'Sí') return false
  }
  if (question.dependsOnAlguna?.length && !question.dependsOnAlguna.some(c => meets(c, answers))) return false
  if (!question.dependsOn?.length) return true

  // Corte de ciclos. Ante un ciclo en el contenido preferimos mostrar de más:
  // ocultar preguntas en silencio por un error de datos es mucho peor.
  if (seen.has(question.id)) return true
  const visto = new Set(seen).add(question.id)

  return question.dependsOn.every(c => {
    const padre = index?.get(c.questionId)
    if (padre && !shouldShow(padre, answers, contexto, index, visto)) return false
    return meets(c, answers)
  })
}

/**
 * Preguntas de la dimensión que aplican con las respuestas y el contexto
 * actuales, ya con la redacción del contexto resuelta.
 */
/** ¿La sección aplica con las respuestas actuales? (ver `Section.soloSi`) */
export function seccionAplica(section: Section, answers: Answers): boolean {
  return !section.soloSi || meets(section.soloSi, answers)
}

export function visibleQuestions(section: Section, answers: Answers, contexto: Contexto): Question[] {
  if (!seccionAplica(section, answers)) return []
  const index = indiceDe(section)
  return section.questions
    .filter(q => shouldShow(q, answers, contexto, index))
    .map(q => conVariante(forContexto(q, contexto), answers))
}

/** Porcentaje 0–100 de preguntas visibles respondidas. */
export function sectionProgress(section: Section, answers: Answers, contexto: Contexto): number {
  const visibles = visibleQuestions(section, answers, contexto).filter(q => !esAutomatica(q))
  if (!visibles.length) return 0
  return Math.round((visibles.filter(q => isAnswered(q, answers)).length / visibles.length) * 100)
}

/**
 * Una dimensión está completa cuando no le falta ninguna obligatoria visible.
 *
 * Se exige además al menos una respuesta: hay dimensiones sin preguntas
 * obligatorias (Consideraciones éticas, por ejemplo) y sin esta condición
 * aparecerían con el visto puesto desde antes de que el usuario las abra.
 */
export function isSectionComplete(section: Section, answers: Answers, contexto: Contexto): boolean {
  const visibles = visibleQuestions(section, answers, contexto).filter(q => !esAutomatica(q))
  if (!visibles.length) return false
  if (!visibles.some(q => isAnswered(q, answers))) return false
  return visibles.every(q => !q.isRequired || isAnswered(q, answers))
}
