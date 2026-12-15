'use client'

/**
 * Portada de la Ficha de Transparencia, con el sistema visual "Civic Rose"
 * (ver src/lib/civic.ts) que ya usa la Evaluación de Impacto Algorítmico.
 *
 * El registro del correo (sólo si acepta recibir novedades, igual que la EIA)
 * y `tool_start` se disparan aquí, al iniciar la ficha;
 * antes vivían en el montaje de transparency-tool.tsx, donde el evento se
 * emitía dos veces al volver a entrar con respuestas guardadas.
 */

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import { T, SERIF, MONO } from '@/lib/civic'
import { I } from '@/components/civic-icons'
import { FeedbackPill } from '@/components/FeedbackPill'
import { numeroSeccion } from '@/data/sections'
import { seccionesDe } from '@/data/secciones'
import { ORIGEN_STORAGE_KEY } from '@/data/question-types'
import { trackToolStart, registerToolUser } from '@/lib/analytics'
import { CONTEXTOS, CONTEXTO_DEFAULT, CONTEXTO_STORAGE_KEY, type Contexto } from '@/lib/contexto'

/* ── Rótulo "Herramientas Algoritmos Éticos" en texto ─────────────── */
function LogoHerramientas({ scale = 0.7 }: { scale?: number }) {
  return (
    <div style={{ fontWeight: 800, lineHeight: 0.95, textAlign: 'right', letterSpacing: -0.3 }}>
      <div style={{ fontSize: 18 * scale, color: T.rose }}>HERRAMIENTAS</div>
      <div style={{ fontSize: 22 * scale, color: T.ink }}>ALGORITMOS<br />ÉTICOS</div>
    </div>
  )
}

/**
 * Rótulos del grafo: el título completo de algunas secciones no cabe en el
 * viewBox, así que se cortan a mano con "·" marcando el salto de línea (misma
 * convención que la EIA). El orden sigue al de `sections`; si se agrega una
 * sección sin entrada aquí, se cae al título completo.
 */
const GRAPH_LABELS: Record<string, string> = {
  'Categorización o elaboración de perfiles': 'Categorización · y perfiles',
  'Advertencias y recomendaciones': 'Advertencias y · recomendaciones',
  'Consideraciones éticas': 'Consideraciones · éticas',
  'Datos de entrenamiento': 'Datos de · entrenamiento',
  'Datos de evaluación': 'Datos de · evaluación',
  'Métricas de desempeño': 'Métricas de · desempeño',
  'Visión general y detalles del sistema': 'Visión general y · detalles del sistema',
}

/* ── Grafo radial de las secciones del cuestionario ───────────────── */
function SectionGraph({ contexto }: { contexto: Contexto }) {
  const sections = seccionesDe(contexto)
  const CX = 400, CY = 400, R = 180
  // Las coordenadas se redondean a propósito: sin esto, el servidor y el
  // navegador serializan los flotantes de cos/sin con distinta precisión y React
  // reporta un desajuste de hidratación en cada nodo del grafo.
  const r2 = (v: number) => Math.round(v * 100) / 100
  const nodes = sections.map((s, i) => {
    const angle = (i / sections.length) * Math.PI * 2 - Math.PI / 2
    return {
      n: numeroSeccion(i, contexto),
      title: GRAPH_LABELS[s.title] ?? s.title,
      x: r2(CX + Math.cos(angle) * R),
      y: r2(CY + Math.sin(angle) * R),
    }
  })

  return (
    <svg viewBox="0 0 800 800" style={{ width: '100%', maxWidth: 680 }}>
      <defs>
        <radialGradient id="ft-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={T.rose} stopOpacity="0.15" />
          <stop offset="70%" stopColor={T.rose} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx={CX} cy={CY} r="220" fill="url(#ft-glow)" />

      {[220, 170, 120, 70].map((rr, i) => (
        <circle key={i} cx={CX} cy={CY} r={rr} fill="none" stroke={T.roseLight} strokeWidth="1" strokeDasharray={i % 2 ? '2 5' : '0'} />
      ))}

      {nodes.map((n, i) => (
        <line key={'sp' + i} x1={CX} y1={CY} x2={n.x} y2={n.y} stroke={T.roseLight} strokeWidth="1" />
      ))}

      <polygon points={nodes.map(n => `${n.x},${n.y}`).join(' ')} fill={T.rose} fillOpacity="0.09" stroke={T.rose} strokeWidth="1.5" />

      {([[0, 3], [1, 5], [2, 6], [4, 7], [0, 5]] as const).map(([a, b], i) => (
        <line key={'x' + i} x1={nodes[a].x} y1={nodes[a].y} x2={nodes[b].x} y2={nodes[b].y} stroke={T.rose} strokeOpacity="0.16" strokeWidth="1" strokeDasharray="1 3" />
      ))}

      {nodes.map(n => (
        <g key={n.n}>
          <circle cx={n.x} cy={n.y} r="22" fill="#fff" stroke={T.rose} strokeWidth="1.5" />
          <circle cx={n.x} cy={n.y} r="13" fill={T.rose} />
          <text x={n.x} y={n.y + 4} textAnchor="middle" dominantBaseline="middle" fill="#fff" fontFamily={MONO} fontWeight="700" fontSize="11">{n.n}</text>
        </g>
      ))}

      <g transform={`translate(${CX},${CY})`}>
        <circle r="62" fill="#fff" stroke={T.rose} strokeWidth="1.5" />
        <circle r="52" fill={T.rosePaper} />
        <text y="-7" textAnchor="middle" fill={T.burgundy} fontFamily={SERIF} fontStyle="italic" fontSize="30" fontWeight="500">FT</text>
        <text y="14" textAnchor="middle" fill={T.ink60} fontFamily={MONO} fontSize="8" letterSpacing="1.5">{sections.length} SECCIONES</text>
      </g>

      {/* Etiquetas: los títulos largos se parten en dos líneas para que no
          invadan el círculo ni se salgan del viewBox. */}
      {nodes.map((n, i) => {
        const dx = n.x - CX, dy = n.y - CY
        const len = Math.sqrt(dx * dx + dy * dy)
        const LABEL_R = 248
        const lx = r2(CX + (dx / len) * LABEL_R), ly = r2(CY + (dy / len) * LABEL_R)
        const anchor = dx > 15 ? 'start' : dx < -15 ? 'end' : 'middle'

        const parts = n.title.split('·').map(p => p.trim())

        const lineH = 15
        const totalH = parts.length * lineH
        const maxLen = Math.max(...parts.map(p => p.length))
        const estW = maxLen * 7 + 8
        const bx = anchor === 'start' ? lx - 4 : anchor === 'end' ? lx - estW + 4 : lx - estW / 2
        const by = ly - totalH / 2 - 4
        return (
          <g key={'lb' + i}>
            <rect x={bx} y={by} width={estW} height={totalH + 8} rx="5" fill="white" opacity="0.92" />
            <text textAnchor={anchor} fill={T.ink} fontSize="12" fontWeight="600">
              {parts.map((p, pi) => (
                <tspan key={pi} x={lx} y={ly + (pi - (parts.length - 1) / 2) * lineH}>{p}</tspan>
              ))}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

/* ── Contenido de la portada ──────────────────────────────────────── */
const whyCards = (nSecciones: number) => [
  {
    icon: I.target,
    q: '¿Por qué utilizarla?',
    items: [
      'Transparenta el funcionamiento de un algoritmo ante usuarios finales y actores externos.',
      'Sirve como estándar de documentación interna de los sistemas automatizados de la organización.',
      'Facilita el cumplimiento de estándares de transparencia algorítmica y fortalece la rendición de cuentas.',
    ],
  },
  {
    icon: I.doc,
    q: '¿En qué consiste?',
    items: [
      `Un cuestionario de ${nSecciones} secciones que recorre el ciclo de vida del SDA: propósito, datos, métricas, consideraciones éticas y vías de reclamación.`,
      'Cada pregunta trae una ayuda con ejemplos para orientar la respuesta.',
    ],
  },
  {
    icon: I.flag,
    q: '¿Qué obtienes?',
    items: [
      'Una ficha de transparencia en PDF, lista para publicar o entregar a terceros.',
    ],
  },
]

const STEPS: [string, string][] = [
  ['01', 'Ingresa tu correo'],
  ['02', 'Completa la ficha'],
  ['03', 'Descarga el PDF'],
  ['04', 'Evalúa la herramienta'],
]

/**
 * Definición corta de la ficha, en la gramática visual de la EIA: una frase de
 * entrada y tarjetas con rótulo en mono. Antes eran cinco párrafos justificados
 * que repetían lo que ya dicen las tarjetas del hero y la de "Mejor en equipo".
 */
const LEAD = 'Un documento breve y en lenguaje claro que resume cómo funciona un sistema de decisiones automatizado: para qué se usa, con qué datos se construyó, qué tan bien funciona y a quién reclamar si una decisión te afecta.'

const CONCEPTOS: { rotulo: string; texto: React.ReactNode }[] = [
  {
    rotulo: 'QUÉ ES UN SDA',
    texto: <>Un <strong>sistema de decisiones automatizado</strong>: algoritmos, sistemas de IA o modelos de aprendizaje automático que intervienen en decisiones, de forma automática o asistida. Usamos ese término para alinearnos con el Consejo para la Transparencia (CPLT).</>,
  },
  {
    rotulo: 'CUÁNDO USARLA',
    texto: <>Con sistemas <strong>ya desarrollados</strong>, próximos a implementarse o en etapa de pilotaje. No es un instrumento de diseño: documenta algo que ya existe.</>,
  },
  {
    rotulo: 'EN QUÉ SE BASA',
    texto: <>En el enfoque de <em>Model Cards for Model Reporting</em> (Mitchell et al., 2019), adaptado al sector público chileno con las Recomendaciones de Transparencia Algorítmica del CPLT, que el cuestionario incorpora y organiza.</>,
  },
]

const DISCLAIMER = [
  'La ficha de transparencia es, como su nombre lo indica, una herramienta desarrollada para apoyar la transparencia en la implementación de modelos de ciencia de datos e inteligencia artificial (IA). La ficha está diseñada únicamente como un soporte para quienes buscan entregar mayor información a sus usuarios o al público sobre el desarrollo de sus modelos, con el fin de fomentar la explicabilidad de las decisiones que utilizan IA o ciencia de datos. Esta es una herramienta de referencia, que debe ser completada con la información requerida por los encargados de las instituciones que la utilizarán.',
  'La Universidad Adolfo Ibáñez (UAI) no ofrece garantías sobre el funcionamiento o el desempeño de los sistemas de ciencia de datos e IA que utilicen esta ficha. La Universidad no es responsable de ningún tipo de daño directo, indirecto, incidental, especial o consecuente, ni de pérdidas de beneficios que puedan surgir directa o indirectamente de la aplicación de la ficha en el uso o la confianza en los resultados obtenidos a través de esta herramienta.',
  'El empleo de las herramientas desarrolladas por la Universidad no implica ni constituye un sello ni certificado de aprobación por parte de la Universidad Adolfo Ibáñez respecto al cumplimiento legal, ético o funcional de un algoritmo de inteligencia artificial. La Universidad Adolfo Ibáñez no se hace responsable de la implementación de los algoritmos de inteligencia artificial que utilicen esta ficha, ni de las decisiones que se tomen en base a la información proporcionada por la misma.',
]

const ORIGIN_OPTIONS = [
  'Organismo público',
  'Empresa privada',
  'Institución académica',
  'Organización de la sociedad civil',
  'Persona independiente',
]

/* ── Página ───────────────────────────────────────────────────────── */
export default function LandingPage() {
  const [email, setEmail] = useState('')
  const [origin, setOrigin] = useState('')
  const [subscribe, setSubscribe] = useState(false)
  const [starting, setStarting] = useState(false)
  const [contexto, setContexto] = useState<Contexto>(CONTEXTO_DEFAULT)
  const router = useRouter()

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email) return
    setStarting(true)

    localStorage.setItem('userEmail', email)
    localStorage.setItem(CONTEXTO_STORAGE_KEY, contexto)
    // Queda sólo en este navegador: la 7.1 de Chile se completa sola si es «Organismo público».
    if (origin) localStorage.setItem(ORIGEN_STORAGE_KEY, origin)
    const savedAnswers = localStorage.getItem(`answers_${email}`)
    if (savedAnswers) localStorage.setItem('currentAnswers', savedAnswers)

    if (subscribe) await registerToolUser(email, origin)
    trackToolStart()

    setStarting(false)
    router.push(`/herramienta-transparencia?contexto=${contexto}`)
  }

  const fieldStyle: React.CSSProperties = {
    width: '100%', border: `1px solid ${T.roseLight}`, background: T.rosePaper,
    borderRadius: 10, padding: '11px 14px', fontSize: 14, outline: 'none', fontFamily: 'inherit',
  }

  return (
    <div style={{ background: '#fff', color: T.ink, minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>

      {/* ── Barra superior ── */}
      <header style={{ padding: '14px 40px', background: '#fff', borderBottom: `1px solid ${T.roseLight}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap', minWidth: 0 }}>
          <img src="/images/logo-goblab-uai.png" alt="GobLab · Universidad Adolfo Ibáñez" style={{ height: 38, width: 'auto', display: 'block', borderRadius: 4 }} />
          <div className="ft-logo-sep" style={{ width: 1, height: 24, background: T.roseLight }} />
          <LogoHerramientas scale={0.7} />
        </div>
        <span style={{ background: T.rosePaper, border: `1px solid ${T.roseLight}`, borderRadius: 99, padding: '5px 12px', fontSize: 12, color: T.burgundy, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <I.globe /> ES
        </span>
      </header>

      {/* ── Hero ── */}
      <section className="ft-hero" style={{ background: T.rosePaper, borderBottom: `1px solid ${T.roseLight}` }}>
        <div className="ft-hero-copy" style={{ padding: '48px 44px 44px', display: 'flex', flexDirection: 'column', justifyContent: 'center', borderRight: `1px solid ${T.roseLight}` }}>
          <div style={{ display: 'inline-flex', alignSelf: 'flex-start', alignItems: 'center', gap: 8, padding: '4px 12px', borderRadius: 99, background: '#fff', color: T.burgundy, fontSize: 11, fontWeight: 600, letterSpacing: 0.4, marginBottom: 18, border: `1px solid ${T.roseLight}` }}>
            <span style={{ width: 6, height: 6, background: T.rose, borderRadius: 99 }} /> Herramienta · {seccionesDe(contexto).length} secciones
          </div>
          <h1 style={{ fontFamily: SERIF, fontWeight: 500, fontSize: 'clamp(34px, 4vw, 52px)', lineHeight: 1.02, margin: '0 0 16px', letterSpacing: -1.5, color: T.ink }}>
            Ficha de<br /><em style={{ color: T.burgundy }}>transparencia</em> algorítmica.
          </h1>
          <p style={{ fontSize: 16, lineHeight: 1.6, color: T.ink60, margin: '0 0 32px', maxWidth: 460 }}>
            Documenta tu sistema de decisiones automatizado en un lenguaje claro y accesible, y obtén un documento listo para publicar.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 480 }}>
            {whyCards(seccionesDe(contexto).length).map((card, ci) => (
              <div key={ci} style={{ background: '#fff', border: `1px solid ${T.roseLight}`, borderRadius: 12, padding: '14px 16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <div style={{ width: 26, height: 26, borderRadius: 8, background: T.rosePaper, color: T.burgundy, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <card.icon />
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: T.ink }}>{card.q}</div>
                </div>
                <ul style={{ margin: 0, padding: '0 0 0 16px', display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {card.items.map((item, ii) => (
                    <li key={ii} style={{ fontSize: 12.5, color: T.ink60, lineHeight: 1.5 }}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '28px 10px', background: `radial-gradient(circle at 50% 50%, ${T.rosePaper} 0%, #fff 75%)` }}>
          <SectionGraph contexto={contexto} />
        </div>
      </section>

      {/* ── Pasos ── */}
      <section style={{ padding: '28px 40px', background: '#fff', borderBottom: `1px solid ${T.roseLight}` }}>
        <div style={{ display: 'flex', alignItems: 'center', maxWidth: 860, flexWrap: 'wrap', gap: '10px 0' }}>
          {STEPS.map((s, i) => (
            <div key={i} style={{ display: 'contents' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 32, height: 32, borderRadius: 99, background: i === 0 ? T.burgundy : T.rosePaper, color: i === 0 ? '#fff' : T.burgundy, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: MONO, fontSize: 11, fontWeight: 700, flexShrink: 0 }}>{s[0]}</div>
                <div style={{ fontSize: 13, fontWeight: 500, color: T.ink80, whiteSpace: 'nowrap' }}>{s[1]}</div>
              </div>
              {i < STEPS.length - 1 && <div style={{ flex: 1, height: 1, background: T.roseLight, margin: '0 14px', minWidth: 20 }} />}
            </div>
          ))}
        </div>
      </section>

      {/* ── Qué es una ficha de transparencia ── */}
      <section style={{ padding: '40px 40px 36px', background: '#fff', borderBottom: `1px solid ${T.roseLight}` }}>
        <div style={{ maxWidth: 1120, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div>
            <div style={{ fontFamily: MONO, fontSize: 10, letterSpacing: 2, color: T.burgundy, marginBottom: 10 }}>SOBRE LA HERRAMIENTA</div>
            <h2 style={{ fontFamily: SERIF, fontWeight: 500, fontSize: 30, letterSpacing: -0.8, margin: 0, lineHeight: 1.15 }}>
              ¿Qué es una ficha de transparencia?
            </h2>
          </div>
          <p style={{ fontSize: 17, lineHeight: 1.6, color: T.ink80, margin: 0, maxWidth: 720 }}>
            {LEAD}
          </p>

          <div className="ft-intro" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14 }}>
            {CONCEPTOS.map(c => (
              <div key={c.rotulo} style={{ background: '#fff', border: `1px solid ${T.roseLight}`, borderRadius: 12, padding: '16px 18px' }}>
                <div style={{ fontFamily: MONO, fontSize: 10, letterSpacing: 1.6, color: T.burgundy, marginBottom: 8 }}>{c.rotulo}</div>
                <p style={{ fontSize: 13, lineHeight: 1.6, color: T.ink80, margin: 0 }}>{c.texto}</p>
              </div>
            ))}
          </div>

          <a
            href="https://www.consejotransparencia.cl/wp-content/uploads/destacados/2025/03/GUIA-Transparencia-Algoritmica_ene2025_v3.pdf-copia.pdf"
            target="_blank"
            rel="noopener noreferrer"
            style={{ fontSize: 12.5, color: T.burgundy, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6, textDecoration: 'none' }}
          >
            Leer las Recomendaciones de Transparencia Algorítmica del CPLT <I.external />
          </a>
        </div>
      </section>

      {/* ── Formulario + avisos ── */}
      <section className="ft-form-grid" style={{ padding: '32px 40px', background: T.rosePaper, flex: 1 }}>

        <form onSubmit={handleStart} style={{ background: '#fff', border: `1px solid ${T.roseLight}`, borderRadius: 16, padding: '26px 28px', alignSelf: 'start' }}>
          <div style={{ fontSize: 17, fontWeight: 600, marginBottom: 6 }}>Comienza tu ficha de transparencia</div>
          <p style={{ fontSize: 12.5, color: T.ink60, lineHeight: 1.55, margin: '0 0 20px' }}>
            Tus respuestas se guardan en este navegador asociadas a tu correo, así puedes retomar la ficha más tarde.
          </p>

          {/* Contexto normativo. Cambia la redacción de las preguntas que citan
              leyes chilenas y queda declarado en la ficha, así que conviene
              elegirlo antes de empezar y no a mitad del cuestionario. */}
          <div style={{ marginBottom: 18 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: T.ink80, display: 'block', marginBottom: 6 }}>
              ¿Bajo qué marco normativo respondes?
            </span>
            <div role="group" aria-label="Contexto normativo de la ficha" style={{ display: 'inline-flex', border: `1.5px solid ${T.roseLight}`, borderRadius: 10, overflow: 'hidden' }}>
              {CONTEXTOS.map((c, i) => {
                const on = contexto === c.id
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setContexto(c.id)}
                    aria-pressed={on}
                    style={{
                      display: 'inline-flex', alignItems: 'center', gap: 6,
                      padding: '8px 14px', fontSize: 13, fontWeight: on ? 700 : 500,
                      fontFamily: 'inherit', cursor: 'pointer', border: 'none',
                      borderLeft: i > 0 ? `1.5px solid ${T.roseLight}` : 'none',
                      background: on ? T.burgundy : '#fff',
                      color: on ? '#fff' : T.ink80,
                      transition: 'all .15s',
                    }}
                  >
                    <span aria-hidden>{c.icon}</span> {c.short}
                  </button>
                )
              })}
            </div>
            <p style={{ fontSize: 11.5, color: T.ink60, lineHeight: 1.5, margin: '7px 0 0' }}>
              {contexto === 'chile'
                ? 'Las preguntas citan la normativa chilena: Ley Marco de Ciberseguridad, ANCI y la ley de protección de datos.'
                : 'Las preguntas se enuncian en términos generales, sin referencias a la normativa chilena.'}
            </p>
          </div>

          <div style={{ marginBottom: 14 }}>
            <label htmlFor="email" style={{ fontSize: 12, fontWeight: 600, color: T.ink80, display: 'block', marginBottom: 5 }}>Correo electrónico</label>
            <input
              id="email"
              type="email"
              required
              placeholder="nombre@ejemplo.cl"
              value={email}
              onChange={e => setEmail(e.target.value)}
              style={fieldStyle}
            />
          </div>

          <div style={{ marginBottom: 16 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: T.ink80, display: 'block', marginBottom: 8 }}>¿Desde dónde participas?</span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {ORIGIN_OPTIONS.map(op => (
                <label key={op} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', borderRadius: 9, border: `1.5px solid ${origin === op ? T.burgundy : T.roseLight}`, background: origin === op ? T.rosePaper : '#fff', cursor: 'pointer', fontSize: 13 }}>
                  <input
                    type="radio"
                    name="origin"
                    value={op}
                    checked={origin === op}
                    onChange={() => setOrigin(op)}
                    style={{ position: 'absolute', opacity: 0, width: 0, height: 0 }}
                  />
                  <span aria-hidden style={{ width: 16, height: 16, borderRadius: 99, border: `1.5px solid ${origin === op ? T.burgundy : T.ink40}`, background: origin === op ? T.burgundy : '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    {origin === op && <span style={{ width: 6, height: 6, borderRadius: 99, background: '#fff' }} />}
                  </span>
                  {op}
                </label>
              ))}
            </div>
          </div>

          <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 8, cursor: 'pointer', fontSize: 12.5, color: T.ink60, lineHeight: 1.5 }}>
            <input
              type="checkbox"
              checked={subscribe}
              onChange={e => setSubscribe(e.target.checked)}
              style={{ position: 'absolute', opacity: 0, width: 0, height: 0 }}
            />
            <span aria-hidden style={{ width: 16, height: 16, borderRadius: 4, border: `1.5px solid ${subscribe ? T.burgundy : T.ink40}`, background: subscribe ? T.burgundy : '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1, color: '#fff' }}>
              {subscribe && <I.check width={10} height={10} />}
            </span>
            Acepto recibir novedades del proyecto y de la herramienta.
          </label>
          <p style={{ fontSize: 11.5, color: T.ink60, lineHeight: 1.5, margin: '0 0 18px 26px' }}>
            Tus respuestas se quedan en tu dispositivo. Solo guardamos tu correo si marcas esta casilla.{' '}
            <Link href="/privacidad" style={{ color: T.burgundy, fontWeight: 600 }}>Cómo tratamos tus datos</Link>
          </p>

          <button
            type="submit"
            disabled={starting}
            style={{ width: '100%', background: T.burgundy, color: '#fff', border: 'none', borderRadius: 10, padding: 14, fontSize: 15, fontWeight: 700, cursor: starting ? 'wait' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, fontFamily: 'inherit', letterSpacing: 0.5, opacity: starting ? 0.7 : 1 }}
          >
            {starting ? 'INICIANDO…' : <>INICIAR FICHA <I.arrow /></>}
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginTop: 14, fontSize: 11.5, color: T.ink60 }}>
            <span style={{ color: T.burgundy, display: 'inline-flex' }}><I.lock width={12} height={12} /></span>
            Las preguntas marcadas con <strong style={{ color: T.burgundy }}>*</strong> son obligatorias para descargar la ficha.
          </div>
        </form>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ background: '#fff', border: `1px solid ${T.roseLight}`, borderRadius: 14, padding: '18px 20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <div style={{ width: 30, height: 30, borderRadius: 99, background: T.rosePaper, color: T.burgundy, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><I.users /></div>
              <div style={{ fontSize: 13, fontWeight: 700, color: T.burgundy }}>Mejor en equipo</div>
            </div>
            <p style={{ fontSize: 13, color: T.ink80, margin: 0, lineHeight: 1.6 }}>
              Recomendamos completarla con perfiles de <strong>jefatura de proyecto, ciencia de datos, legal</strong> y <strong>comunicaciones</strong>, para reflejar todo el ciclo de vida del SDA.
            </p>
          </div>

          <div style={{ background: '#fff', border: `1px solid ${T.roseLight}`, borderRadius: 14, padding: '18px 20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, color: T.burgundy }}>
              <I.lock />
              <div style={{ fontSize: 13, fontWeight: 700, color: T.ink }}>Privacidad</div>
            </div>
            <p style={{ fontSize: 12.5, color: T.ink60, margin: 0, lineHeight: 1.6 }}>
              La información que ingreses en la ficha no se almacena en la plataforma: se procesa localmente en tu navegador. Si aceptas recibir novedades, tu correo y desde dónde participas se registran únicamente para enviarte novedades del proyecto y con fines estadísticos anonimizados, y nunca se comparten con terceros.
            </p>
            <Link href="/privacidad" style={{ marginTop: 10, fontSize: 12, color: T.burgundy, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 5, textDecoration: 'none' }}>
              Leer política completa <I.arrow />
            </Link>
          </div>

          <details style={{ background: T.rosePaper, border: `1px solid ${T.roseLight}`, borderRadius: 14, padding: '16px 18px' }}>
            <summary style={{ fontFamily: MONO, fontSize: 11, letterSpacing: 1, color: T.ink60, cursor: 'pointer' }}>
              EXENCIÓN DE RESPONSABILIDAD
            </summary>
            <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {DISCLAIMER.map((p, i) => (
                <p key={i} style={{ fontSize: 12, color: T.ink60, margin: 0, lineHeight: 1.6, textAlign: 'justify' }}>{p}</p>
              ))}
              <p style={{ fontSize: 12, color: T.ink60, margin: 0, lineHeight: 1.6, textAlign: 'justify' }}>
                Quienes quieran ser considerados como caso de éxito mediante el uso de estas herramientas de IA responsable pueden inscribirse en los pilotos en{' '}
                <a href="https://algoritmospublicos.cl/quiero_participar" target="_blank" rel="noopener noreferrer" style={{ color: T.burgundy, fontWeight: 600, textDecoration: 'none' }}>
                  algoritmospublicos.cl/quiero_participar
                </a>. El uso de nuestras herramientas y sus resultados no aseguran por sí mismos que un algoritmo cumpla con los estándares éticos requeridos.
              </p>
            </div>
          </details>

        </div>
      </section>

      {/* ── Agradecimientos ──
          Sección propia antes del pie, como en la EIA: estaba metida como una
          tarjeta más en la columna de avisos y el logo de ANID quedaba diminuto
          al lado de la exención de responsabilidad. */}
      <section style={{ background: '#fff', borderTop: `1px solid ${T.roseLight}`, padding: '30px 40px' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto', display: 'flex', alignItems: 'center', gap: 30, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontSize: 11, fontFamily: MONO, letterSpacing: 1.5, color: T.ink60, textTransform: 'uppercase' }}>Agradecimientos</div>
            <Image src="/images/ANID.png" alt="Agencia Nacional de Investigación y Desarrollo (ANID)" width={228} height={76} style={{ height: 76, width: 'auto' }} />
          </div>
          <p style={{ fontSize: 13.5, color: T.ink80, margin: 0, lineHeight: 1.65, maxWidth: 560, flex: '1 1 320px' }}>
            Esta herramienta es desarrollada por <strong>GobLab UAI</strong> con el apoyo de la <strong>Agencia Nacional de Investigación y Desarrollo (ANID)</strong> — Subdirección de Investigación Aplicada / Concurso IDeA I+D 2023, proyecto <strong>ID23I10357</strong>, y proyecto <strong>Plataforma Algoritmos Públicos: Hacia una IA Generativa Responsable y Ética (ANID IT25I0161)</strong>.
          </p>
        </div>
      </section>

      {/* ── Pie ── */}
      <footer style={{ padding: '14px 40px', background: T.ink, color: 'rgba(255,255,255,.75)', fontSize: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <span>Desarrollado por <strong style={{ color: '#fff' }}>GobLab UAI</strong> · Escuela de Gobierno UAI</span>
        <span style={{ fontSize: 11.5, opacity: 0.75 }}>Proyecto Plataforma Algoritmos Públicos: Hacia una IA Generativa Responsable y Ética · <span style={{ fontFamily: MONO, fontSize: 11 }}>ANID IT25I0161</span></span>
      </footer>

      <FeedbackPill context={{ pantalla: 'portada' }} defaultEmail={email} />

      <style jsx>{`
        .ft-hero {
          display: grid;
          grid-template-columns: minmax(360px, 1fr) minmax(560px, 1.2fr);
        }
        .ft-form-grid {
          display: grid;
          grid-template-columns: 1.2fr 1fr;
          gap: 28px;
        }
        @media (max-width: 1100px) {
          .ft-hero { grid-template-columns: 1fr; }
          .ft-hero-copy { border-right: none !important; }
          .ft-form-grid { grid-template-columns: 1fr; }
          .ft-intro { grid-template-columns: 1fr !important; }
        }
        @media (max-width: 1100px) and (min-width: 700px) {
          .ft-intro { grid-template-columns: 1fr 1fr !important; }
        }
        /* Con el logo institucional envuelto, el separador vertical sobra. */
        @media (max-width: 560px) {
          .ft-logo-sep { display: none; }
        }
      `}</style>
    </div>
  )
}
