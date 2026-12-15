'use client'

/**
 * Lista de documentos adjuntos de una pregunta, con botón para agregar más.
 * Los archivos quedan en este navegador (IndexedDB); ver `src/lib/adjuntos.ts`.
 */

import { useRef, useState } from 'react'
import { T } from '@/lib/civic'
import { I } from '@/components/civic-icons'
import {
  MAX_ADJUNTO_BYTES,
  borrarAdjunto,
  descargarAdjunto,
  formatoTamano,
  guardarAdjunto,
  type AdjuntoMeta,
} from '@/lib/adjuntos'

type Props = {
  questionId: string
  adjuntos: AdjuntoMeta[]
  onChange: (adjuntos: AdjuntoMeta[]) => void
}

export function Adjuntos({ questionId, adjuntos, onChange }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [subiendo, setSubiendo] = useState(false)

  const agregar = async (files: FileList | null) => {
    if (!files?.length) return
    setError(null)
    setSubiendo(true)
    const nuevos: AdjuntoMeta[] = []
    const rechazados: string[] = []
    for (const f of Array.from(files)) {
      if (f.size > MAX_ADJUNTO_BYTES) { rechazados.push(f.name); continue }
      try {
        nuevos.push(await guardarAdjunto(f))
      } catch {
        rechazados.push(f.name)
      }
    }
    setSubiendo(false)
    if (nuevos.length) onChange([...adjuntos, ...nuevos])
    if (rechazados.length) {
      setError(`No se pudo adjuntar: ${rechazados.join(', ')}. El máximo es ${formatoTamano(MAX_ADJUNTO_BYTES)} por archivo.`)
    }
    if (inputRef.current) inputRef.current.value = ''
  }

  const quitar = async (a: AdjuntoMeta) => {
    onChange(adjuntos.filter(x => x.id !== a.id))
    await borrarAdjunto(a.id).catch(() => {})
  }

  const descargar = async (a: AdjuntoMeta) => {
    const ok = await descargarAdjunto(a)
    if (!ok) setError(`«${a.name}» no está en este navegador (quizás se adjuntó en otro equipo).`)
  }

  const linkBtn: React.CSSProperties = {
    border: 'none', background: 'transparent', padding: 0, cursor: 'pointer',
    fontFamily: 'inherit', fontSize: 12.5,
  }

  return (
    <div style={{ marginTop: 10 }}>
      {adjuntos.length > 0 && (
        <ul style={{ listStyle: 'none', margin: '0 0 8px', padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
          {adjuntos.map(a => (
            <li key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 10px', borderRadius: 8, background: T.rosePaper, border: `1px solid ${T.roseLight}`, fontSize: 12.5 }}>
              <button type="button" onClick={() => descargar(a)} title="Descargar" style={{ ...linkBtn, color: T.ink, textAlign: 'left', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textDecoration: 'underline' }}>
                {a.name}
              </button>
              <span style={{ color: T.ink60, flexShrink: 0 }}>{formatoTamano(a.size)}</span>
              <button type="button" onClick={() => quitar(a)} aria-label={`Quitar ${a.name}`} style={{ ...linkBtn, color: T.ink60, display: 'inline-flex', flexShrink: 0 }}>
                <I.close width={13} height={13} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <input
        ref={inputRef}
        id={`${questionId}-adjuntos`}
        type="file"
        multiple
        onChange={e => agregar(e.target.files)}
        style={{ display: 'none' }}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={subiendo}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '7px 12px', borderRadius: 8, border: `1px dashed ${T.roseLight}`, background: '#fff', color: T.burgundy, fontSize: 12.5, fontWeight: 600, cursor: subiendo ? 'wait' : 'pointer', fontFamily: 'inherit' }}
      >
        + {subiendo ? 'Adjuntando…' : 'Adjuntar documento'}
      </button>
      <span style={{ marginLeft: 10, fontSize: 11.5, color: T.ink60 }}>
        Se guardan solo en este navegador. Los PDF e imágenes se incluyen como anexos al final del PDF de la ficha; otros formatos (Word, Excel…) solo aparecen por nombre.
      </span>

      {error && <div role="alert" style={{ marginTop: 6, fontSize: 12, color: T.burgundy }}>{error}</div>}
    </div>
  )
}
