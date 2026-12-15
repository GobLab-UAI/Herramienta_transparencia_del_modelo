/**
 * Documentos adjuntos a una respuesta (preguntas con `adjuntos: true`).
 *
 * Se guardan sólo en el navegador, en IndexedDB: localStorage no sirve para
 * archivos (unos 5 MB en total y sólo texto). Nada se sube a un servidor.
 *
 * En las respuestas queda sólo la lista de metadatos (`AdjuntoMeta[]`) bajo
 * `claveAdjuntos(questionId)`; el archivo en sí vive aquí, con el mismo id.
 */

export interface AdjuntoMeta {
  id: string
  name: string
  size: number
}

/** Tamaño máximo por archivo. */
export const MAX_ADJUNTO_BYTES = 10 * 1024 * 1024

const DB = 'ficha-transparencia'
const STORE = 'adjuntos'

function abrir(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE)
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function tx<T>(modo: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await abrir()
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction(STORE, modo).objectStore(STORE))
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function guardarAdjunto(file: File): Promise<AdjuntoMeta> {
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
  await tx('readwrite', s => s.put(file, id))
  return { id, name: file.name, size: file.size }
}

export function leerAdjunto(id: string): Promise<Blob | undefined> {
  return tx('readonly', s => s.get(id) as IDBRequest<Blob | undefined>)
}

export async function borrarAdjunto(id: string): Promise<void> {
  await tx('readwrite', s => s.delete(id))
}

export async function descargarAdjunto(meta: AdjuntoMeta): Promise<boolean> {
  const blob = await leerAdjunto(meta.id)
  if (!blob) return false
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = meta.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return true
}

export function formatoTamano(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}
