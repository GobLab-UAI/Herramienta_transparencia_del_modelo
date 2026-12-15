'use client'

/**
 * Anexos de la ficha: los documentos adjuntos a las respuestas, al final del PDF.
 *
 * El PDF lo genera la impresión del navegador (react-to-print), que sólo imprime
 * lo que está en la página. Por eso cada anexo se dibuja aquí como imagen:
 *  - Imágenes (PNG, JPG, …): tal cual.
 *  - PDF: cada página se convierte en imagen con pdf.js.
 *  - Otros formatos (Word, Excel, …): el navegador no los sabe dibujar; se
 *    indica el nombre y que hay que entregarlo aparte.
 *
 * Mientras se preparan, `onListo(false)`; el botón de descarga espera a `true`
 * para que el PDF no salga con anexos a medio cargar.
 */

import React, { useEffect, useState } from 'react'
import { T, SERIF, MONO } from '@/lib/civic'
import { leerAdjunto, type AdjuntoMeta } from '@/lib/adjuntos'

export interface Anexo {
  n: number
  numero: string
  pregunta: string
  meta: AdjuntoMeta
}

type Contenido =
  | { tipo: 'imagenes'; urls: string[]; omitidas: number }
  | { tipo: 'no-imprimible' }
  | { tipo: 'no-encontrado' }

/** Páginas máximas por PDF adjunto, para no generar documentos inmanejables. */
const MAX_PAGINAS = 40

async function paginasDePdf(blob: Blob): Promise<{ urls: string[]; omitidas: number }> {
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise
  const total = Math.min(doc.numPages, MAX_PAGINAS)
  const urls: string[] = []
  for (let i = 1; i <= total; i++) {
    const page = await doc.getPage(i)
    const viewport = page.getViewport({ scale: 2 })
    const canvas = document.createElement('canvas')
    canvas.width = viewport.width
    canvas.height = viewport.height
    await page.render({ canvas, canvasContext: canvas.getContext('2d')!, viewport }).promise
    urls.push(canvas.toDataURL('image/jpeg', 0.85))
  }
  await doc.destroy()
  return { urls, omitidas: doc.numPages - total }
}

function leerComoDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result as string)
    r.onerror = () => reject(r.error)
    r.readAsDataURL(blob)
  })
}

async function preparar(meta: AdjuntoMeta): Promise<Contenido> {
  const blob = await leerAdjunto(meta.id)
  if (!blob) return { tipo: 'no-encontrado' }
  const nombre = meta.name.toLowerCase()
  if (blob.type === 'application/pdf' || nombre.endsWith('.pdf')) {
    return { tipo: 'imagenes', ...(await paginasDePdf(blob)) }
  }
  if (blob.type.startsWith('image/') || /\.(png|jpe?g|gif|webp)$/.test(nombre)) {
    // data: y no blob:, para que la copia que imprime react-to-print la vea igual.
    return { tipo: 'imagenes', urls: [await leerComoDataUrl(blob)], omitidas: 0 }
  }
  return { tipo: 'no-imprimible' }
}

export function AnexosFicha({ anexos, onListo }: { anexos: Anexo[]; onListo: (listo: boolean) => void }) {
  const [contenidos, setContenidos] = useState<Record<string, Contenido>>({})
  const clave = anexos.map(a => a.meta.id).join('|')

  useEffect(() => {
    let vivo = true
    onListo(anexos.length === 0)
    Promise.all(anexos.map(a => preparar(a.meta).catch((): Contenido => ({ tipo: 'no-imprimible' }))))
      .then(res => {
        if (!vivo) return
        setContenidos(Object.fromEntries(anexos.map((a, i) => [a.meta.id, res[i]])))
        onListo(true)
      })
    return () => { vivo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave])

  if (anexos.length === 0) return null

  return (
    <section style={{ breakBefore: 'page', marginTop: 28 }}>
      <h2 style={{ fontFamily: SERIF, fontWeight: 500, fontSize: 22, letterSpacing: -0.5, margin: '0 0 6px', color: T.ink }}>Anexos</h2>
      <p style={{ fontSize: 10.5, color: T.ink60, margin: '0 0 14px' }}>
        Documentos adjuntos a las respuestas de la ficha.
      </p>
      <ol style={{ margin: '0 0 8px', paddingLeft: 18, fontSize: 10.5, lineHeight: 1.6, color: T.ink80 }}>
        {anexos.map(a => (
          <li key={a.meta.id}><strong>Anexo {a.n}</strong> · Pregunta {a.numero} · {a.meta.name}</li>
        ))}
      </ol>

      {anexos.map(a => {
        const c = contenidos[a.meta.id]
        const titulo = (
          <div style={{ marginBottom: 10, breakAfter: 'avoid' }}>
            <div style={{ fontFamily: MONO, fontSize: 9.5, letterSpacing: 1.4, color: T.burgundy }}>
              ANEXO {a.n} · PREGUNTA {a.numero}
            </div>
            <div style={{ fontSize: 11, fontWeight: 700, color: T.ink, margin: '3px 0 2px' }}>{a.pregunta}</div>
            <div style={{ fontSize: 10.5, color: T.ink60 }}>Archivo: {a.meta.name}</div>
          </div>
        )
        if (!c) {
          return (
            <div key={a.meta.id} style={{ breakBefore: 'page', paddingTop: 16 }}>
              {titulo}
              <p style={{ fontSize: 11, color: T.ink60 }}>Preparando el anexo…</p>
            </div>
          )
        }
        if (c.tipo !== 'imagenes') {
          return (
            <div key={a.meta.id} style={{ breakBefore: 'page', paddingTop: 16 }}>
              {titulo}
              <p style={{ fontSize: 11, lineHeight: 1.6, color: T.ink80, padding: '12px 14px', background: T.paperDeep, borderRadius: 8 }}>
                {c.tipo === 'no-encontrado'
                  ? 'El archivo no está disponible en este navegador (se adjuntó en otro equipo o se borraron los datos del sitio). Debe entregarse por separado.'
                  : 'Este tipo de archivo no se puede incluir dentro del PDF. Debe entregarse por separado junto con la ficha.'}
              </p>
            </div>
          )
        }
        return (
          <React.Fragment key={a.meta.id}>
            {c.urls.map((url, i) => (
              <div key={i} style={{ breakBefore: 'page', breakInside: 'avoid', paddingTop: 16 }}>
                {i === 0
                  ? titulo
                  : <div style={{ fontFamily: MONO, fontSize: 8.5, color: T.ink60, marginBottom: 6 }}>ANEXO {a.n} · página {i + 1} de {c.urls.length}</div>}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={url}
                  alt={`Anexo ${a.n}, ${c.urls.length > 1 ? `página ${i + 1}` : a.meta.name}`}
                  style={{ display: 'block', maxWidth: '100%', maxHeight: '225mm', margin: '0 auto', border: `1px solid ${T.line}` }}
                />
              </div>
            ))}
            {c.omitidas > 0 && (
              <p style={{ fontSize: 10.5, color: T.ink60 }}>
                Se incluyen las primeras {c.urls.length} páginas; faltan {c.omitidas}. El documento completo debe entregarse por separado.
              </p>
            )}
          </React.Fragment>
        )
      })}
    </section>
  )
}
