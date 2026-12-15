import { test, expect, type Page } from '@playwright/test'
import { preguntasClave, claveDetalle, claveEnlace, claveAdjuntos, valorEnGrupo, type Answers, type Question } from '../src/data/sections'
import { seccionesDe } from '../src/data/secciones'
import type { Contexto } from '../src/lib/contexto'

/**
 * Flujo principal de la Ficha de Transparencia (criterio de aceptación TRL 7):
 * portada → cuestionario → bloqueo por obligatorias → ficha completa →
 * vista previa → exportación (impresión a PDF).
 */

const EMAIL = 'e2e@goblab.test'
const CONTEXTO: Contexto = 'chile'
// La V3 sólo cambia Chile; el internacional conserva la estructura original.
const CONTEXTOS: Contexto[] = ['chile', 'internacional']

/** Respuesta válida para cualquier tipo de pregunta (usa las opciones del contexto). */
function respuesta(q: Question, contexto: Contexto) {
  const opciones = q.overrides?.[contexto]?.options ?? q.options ?? []
  switch (q.type) {
    case 'radio':
    case 'select':
      return opciones[0]
    case 'multiselect':
      // En grupos (ej. 3.14) hace falta una opción por grupo.
      return q.grupos ? q.grupos.map(g => valorEnGrupo(g.titulo, g.opciones[0])) : opciones.slice(0, 1)
    case 'slider':
      return q.min ?? 1
    case 'date':
      return '2026-01-15'
    default:
      return `Respuesta de prueba ${q.numero}`
  }
}

/** Responde TODAS las preguntas del contexto: así cualquier condicional visible queda respondida. */
function fichaCompleta(contexto: Contexto = CONTEXTO): Answers {
  const a: Answers = {}
  for (const s of seccionesDe(contexto)) {
    for (const q of s.questions) {
      if (q.type === 'auto') continue
      a[q.id] = respuesta(q, contexto)
      // Campos adicionales obligatorios (detalle, enlace).
      q.detalle?.forEach((_, i) => { a[claveDetalle(q.id, i)] = `Detalle de prueba ${q.numero}` })
      if (q.enlace) a[claveEnlace(q.id)] = 'https://ejemplo.test/publicacion'
    }
  }
  a[preguntasClave(contexto).nombre] = `Sistema e2e ${contexto}`
  return a
}

async function iniciar(page: Page) {
  await page.goto('/')
  await page.getByPlaceholder('nombre@ejemplo.cl').fill(EMAIL)
  await page.getByText('Organismo público', { exact: true }).click()
  await page.getByRole('button', { name: /INICIAR FICHA/ }).click()
  await expect(page).toHaveURL(/\/herramienta-transparencia/)
}

test('portada → cuestionario sin errores de React', async ({ page }) => {
  const errores: string[] = []
  page.on('pageerror', (e) => errores.push(e.message))
  await iniciar(page)
  await expect(page.getByText(seccionesDe(CONTEXTO)[0].questions[0].text).first()).toBeVisible()
  expect(errores).toEqual([])
})

test('no permite generar la ficha con obligatorias pendientes', async ({ page }) => {
  await iniciar(page)
  await page.getByRole('button', { name: /Vista previa \/ PDF/ }).click()
  await expect(page.getByText(/obligatoria\(s\)/).first()).toBeVisible()
  await expect(page.locator('#ficha-preview')).toHaveCount(0)
})

for (const contexto of CONTEXTOS) test(`ficha completa → vista previa → exportación (${contexto})`, async ({ page }) => {
  const respuestas = fichaCompleta(contexto)
  const nombre = String(respuestas[preguntasClave(contexto).nombre])
  // Carga la ficha completa como si la persona la hubiera llenado y guardado.
  await page.addInitScript(([email, data]) => {
    localStorage.setItem('userEmail', email)
    localStorage.setItem(`answers_${email}`, data)
    localStorage.setItem(`surveySent_${email}`, '1') // la encuesta se prueba aparte
  }, [EMAIL, JSON.stringify(respuestas)] as const)

  const errores: string[] = []
  page.on('pageerror', (e) => errores.push(e.message))

  await page.goto(`/herramienta-transparencia?contexto=${contexto}`)
  await page.getByRole('button', { name: /Vista previa \/ PDF/ }).click()

  const ficha = page.locator('#ficha-preview')
  await expect(ficha).toBeVisible()
  await expect(ficha).toContainText(nombre)
  await expect(ficha).not.toContainText('La ficha está incompleta')

  // Respuestas movidas en la ficha (Chile: 4.C5 sólo en el Resumen, justo tras la 1.10).
  for (const q of seccionesDe(contexto).flatMap(s => s.questions).filter(q => q.enFichaTras)) {
    const texto = await ficha.innerText()
    const tras = String(respuestas[q.enFichaTras!])
    expect(texto.split(String(respuestas[q.id])).length - 1).toBe(1)
    expect(texto.indexOf(String(respuestas[q.id]))).toBeGreaterThan(texto.indexOf(tras))
    expect(texto.indexOf(String(respuestas[q.id]))).toBeLessThan(texto.indexOf('Visión general y detalles del sistema'))
  }

  // Exportar: react-to-print copia la ficha a un iframe oculto (#printWindow)
  // y abre la impresión del navegador (en modo headless no se muestra el diálogo).
  await page.getByRole('button', { name: 'DESCARGAR PDF' }).click()
  const iframe = page.locator('iframe#printWindow')
  await expect(iframe).toBeAttached()
  await expect(page.frameLocator('iframe#printWindow').locator('#ficha-preview'))
    .toContainText(nombre)
  expect(errores).toEqual([])
})

test('el contenido ingresado se muestra como texto (sin XSS)', async ({ page }) => {
  const respuestas = fichaCompleta()
  const nombre = preguntasClave(CONTEXTO).nombre
  respuestas[nombre] = '<img src=x onerror="window.__xss=1">Sistema <b>prueba</b>'
  await page.addInitScript(([email, data]) => {
    localStorage.setItem('userEmail', email)
    localStorage.setItem(`answers_${email}`, data)
    localStorage.setItem(`surveySent_${email}`, '1')
  }, [EMAIL, JSON.stringify(respuestas)] as const)

  await page.goto(`/herramienta-transparencia?contexto=${CONTEXTO}`)
  await page.getByRole('button', { name: /Vista previa \/ PDF/ }).click()
  await expect(page.locator('#ficha-preview')).toContainText('<b>prueba</b>')
  expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined()
})

test('los adjuntos entran a la ficha como anexos (chile)', async ({ page }) => {
  const respuestas = fichaCompleta('chile')
  const conAdjuntos = seccionesDe('chile').flatMap(s => s.questions).find(q => q.adjuntos && !q.extrasSoloSi)!
  const metas = [
    { id: 'e2e-pdf', name: 'informe.pdf', size: 1 },
    { id: 'e2e-png', name: 'diagrama.png', size: 1 },
    { id: 'e2e-doc', name: 'acta.docx', size: 1 },
  ]
  respuestas[claveAdjuntos(conAdjuntos.id)] = metas
  await page.addInitScript(([email, data]) => {
    localStorage.setItem('userEmail', email)
    localStorage.setItem(`answers_${email}`, data)
    localStorage.setItem(`surveySent_${email}`, '1')
  }, [EMAIL, JSON.stringify(respuestas)] as const)

  const errores: string[] = []
  page.on('pageerror', (e) => errores.push(e.message))
  await page.goto('/herramienta-transparencia?contexto=chile')

  // Archivos en IndexedDB, como los deja el componente de adjuntos.
  await page.evaluate(async () => {
    const pdf = `%PDF-1.4
1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj
2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj
3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj
4 0 obj<</Length 44>>stream
BT /F1 24 Tf 40 100 Td (Anexo de prueba) Tj ET
endstream endobj
5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj
trailer<</Root 1 0 R>>
%%EOF`
    const canvas = document.createElement('canvas')
    canvas.width = 200; canvas.height = 100
    canvas.getContext('2d')!.fillRect(10, 10, 80, 40)
    const png: Blob = await new Promise(r => canvas.toBlob(b => r(b!), 'image/png'))
    const archivos: Array<[string, Blob]> = [
      ['e2e-pdf', new Blob([pdf], { type: 'application/pdf' })],
      ['e2e-png', png],
      ['e2e-doc', new Blob(['x'], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })],
    ]
    const db: IDBDatabase = await new Promise((res, rej) => {
      const req = indexedDB.open('ficha-transparencia', 1)
      req.onupgradeneeded = () => req.result.createObjectStore('adjuntos')
      req.onsuccess = () => res(req.result)
      req.onerror = () => rej(req.error)
    })
    await new Promise<void>((res, rej) => {
      const tx = db.transaction('adjuntos', 'readwrite')
      for (const [id, blob] of archivos) tx.objectStore('adjuntos').put(blob, id)
      tx.oncomplete = () => res()
      tx.onerror = () => rej(tx.error)
    })
  })

  await page.getByRole('button', { name: /Vista previa \/ PDF/ }).click()
  const ficha = page.locator('#ficha-preview')
  await expect(ficha.getByRole('heading', { name: 'Anexos' })).toBeVisible()
  await expect(ficha).toContainText('informe.pdf (Anexo 1)')
  await expect(ficha).toContainText(`ANEXO 1 · PREGUNTA ${conAdjuntos.numero}`)
  // El PDF se convierte en imágenes por página; la imagen va tal cual.
  await expect(ficha.getByRole('img', { name: /Anexo 1/ })).toHaveCount(1)
  await expect(ficha.getByRole('img', { name: 'Anexo 2, diagrama.png' })).toBeVisible()
  await expect(ficha).toContainText('Este tipo de archivo no se puede incluir dentro del PDF')
  await expect(page.getByRole('button', { name: 'DESCARGAR PDF' })).toBeEnabled()

  // La copia que se imprime también lleva los anexos.
  await page.getByRole('button', { name: 'DESCARGAR PDF' }).click()
  const impresa = page.frameLocator('iframe#printWindow').locator('#ficha-preview')
  await expect(impresa.getByRole('img', { name: 'Anexo 2, diagrama.png' })).toBeAttached()

  // Para revisar a ojo: CAPTURA_PDF=ruta.pdf guarda la copia impresa como PDF.
  if (process.env.CAPTURA_PDF) {
    const html = await page.frame({ name: 'printWindow' })?.content()
      ?? await page.locator('iframe#printWindow').evaluate(f => (f as HTMLIFrameElement).contentDocument!.documentElement.outerHTML)
    const hoja = await page.context().newPage()
    await hoja.goto('/')
    await hoja.setContent(html, { waitUntil: 'load' })
    await hoja.emulateMedia({ media: 'print' })
    await hoja.pdf({ path: process.env.CAPTURA_PDF, preferCSSPageSize: true, printBackground: true })
  }
  expect(errores).toEqual([])
})
