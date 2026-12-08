import { test, expect, type Page } from '@playwright/test'
import { sections, type Answers, type Question } from '../src/data/sections'

/**
 * Flujo principal de la Ficha de Transparencia (criterio de aceptación TRL 7):
 * portada → cuestionario → bloqueo por obligatorias → ficha completa →
 * vista previa → exportación (impresión a PDF).
 */

const EMAIL = 'e2e@goblab.test'
const CONTEXTO = 'chile'

/** Respuesta válida para cualquier tipo de pregunta (usa las opciones del contexto). */
function respuesta(q: Question) {
  const opciones = q.overrides?.[CONTEXTO]?.options ?? q.options ?? []
  switch (q.type) {
    case 'radio':
    case 'select':
      return opciones[0]
    case 'multiselect':
      return opciones.slice(0, 1)
    case 'slider':
      return q.min ?? 1
    case 'date':
      return '2026-01-15'
    default:
      return `Respuesta de prueba ${q.numero}`
  }
}

/** Responde TODAS las preguntas: así cualquier condicional visible queda respondida. */
function fichaCompleta(): Answers {
  const a: Answers = {}
  for (const s of sections) for (const q of s.questions) a[q.id] = respuesta(q)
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
  await expect(page.getByText(sections[0].questions[0].text).first()).toBeVisible()
  expect(errores).toEqual([])
})

test('no permite generar la ficha con obligatorias pendientes', async ({ page }) => {
  await iniciar(page)
  await page.getByRole('button', { name: /Vista previa \/ PDF/ }).click()
  await expect(page.getByText(/obligatoria\(s\)/).first()).toBeVisible()
  await expect(page.locator('#ficha-preview')).toHaveCount(0)
})

test('ficha completa → vista previa → exportación', async ({ page }) => {
  const respuestas = fichaCompleta()
  // Carga la ficha completa como si la persona la hubiera llenado y guardado.
  await page.addInitScript(([email, data]) => {
    localStorage.setItem('userEmail', email)
    localStorage.setItem(`answers_${email}`, data)
    localStorage.setItem(`surveySent_${email}`, '1') // la encuesta se prueba aparte
  }, [EMAIL, JSON.stringify(respuestas)] as const)

  const errores: string[] = []
  page.on('pageerror', (e) => errores.push(e.message))

  await page.goto(`/herramienta-transparencia?contexto=${CONTEXTO}`)
  await page.getByRole('button', { name: /Vista previa \/ PDF/ }).click()

  const ficha = page.locator('#ficha-preview')
  await expect(ficha).toBeVisible()
  await expect(ficha).toContainText(String(respuestas[sections[0].questions[0].id]))
  await expect(ficha).not.toContainText('La ficha está incompleta')

  // Exportar: react-to-print copia la ficha a un iframe oculto (#printWindow)
  // y abre la impresión del navegador (en modo headless no se muestra el diálogo).
  await page.getByRole('button', { name: 'DESCARGAR PDF' }).click()
  const iframe = page.locator('iframe#printWindow')
  await expect(iframe).toBeAttached()
  await expect(page.frameLocator('iframe#printWindow').locator('#ficha-preview'))
    .toContainText(String(respuestas[sections[0].questions[0].id]))
  expect(errores).toEqual([])
})

test('el contenido ingresado se muestra como texto (sin XSS)', async ({ page }) => {
  const respuestas = fichaCompleta()
  const nombre = sections[0].questions[0].id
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
