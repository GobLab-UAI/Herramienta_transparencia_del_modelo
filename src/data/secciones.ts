/**
 * Secciones del cuestionario según el contexto normativo.
 *
 * La V3 (secciones 00 a 03 y las que vengan) se aplica sólo al contexto
 * chileno; el internacional conserva la estructura original. Cada sección puede
 * declarar `soloContexto`; las que no lo declaran se comparten.
 *
 * Como una sección compartida tiene distinto número en cada contexto, el número
 * visible de sus preguntas se recalcula aquí: se conserva lo que va después del
 * punto («3.12» → «.12») y se antepone el número de la sección en ese contexto.
 */

import { sections } from './sections'
import { numeroSeccion, type Section } from './question-types'
import { type Contexto } from '@/lib/contexto'

const cache = new Map<Contexto, Section[]>()

export function seccionesDe(contexto: Contexto): Section[] {
  let lista = cache.get(contexto)
  if (!lista) {
    lista = sections
      .filter(s => !s.soloContexto || s.soloContexto === contexto)
      .map((s, i) => {
        const n = Number(numeroSeccion(i, contexto))
        return {
          ...s,
          questions: s.questions.map(q => ({ ...q, numero: `${n}.${q.numero.split('.')[1] ?? ''}` })),
        }
      })
    cache.set(contexto, lista)
  }
  return lista
}
