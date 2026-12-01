# InvenEasy — sistema visual (Figma de referencia)

Dirección de diseño tomada **sólo como referencia visual** de [e-commerce app (Community)](https://www.figma.com/design/WHTgXMtSVkCrY3TT2t7Jxk/e-commerce-app--Community-): fondo blanco, acento violeta `#6C4CE0`, tipografía Poppins geométrica, tarjetas redondeadas de sombra suave, chips y CTA en píldora, iconos de línea y tab bar inferior con el destino activo en violeta. El contenido sigue siendo de InvenEasy (armario, finanzas, hábitos…): no se copia nada del e-commerce.

Fuentes de criterio: **10 heurísticas de Nielsen** y las guías de [emilkowalski/skills](https://github.com/emilkowalski/skills) (`emil-design-eng`, `mobile-native`, `find-animation-opportunities`, `break-ui`, `ui-cheatsheet`).

## Tokens y motion

| Token | Valor | Uso |
| --- | --- | --- |
| `--aurora-gradient` | violeta `#8265ef` → `#6c4ce0` → `#5b3bd0` | banner, iconos, CTA, FAB |
| `--ease-out` | `cubic-bezier(0.23, 1, 0.32, 1)` | entradas y feedback (nunca `ease-in`) |
| `--ease-in-out` | `cubic-bezier(0.77, 0, 0.175, 1)` | movimiento en pantalla |
| `--ease-drawer` | `cubic-bezier(0.32, 0.72, 0, 1)` | hojas inferiores |
| `--surface` / `--line` | blancos por tema (gris muy claro en dark) | tarjetas y sidebar |
| `--font-sans` | `Poppins` | toda la app, como la geometría del Figma |
| `.num` | `font-variant-numeric: tabular-nums` | importes y porcentajes que no deben bailar |

Presupuesto: press 100–160 ms · tooltips/popovers 125–200 ms · sheets 200–500 ms · nada de animación en acciones de teclado (`⌘K`). Reduced motion conserva color y opacidad, elimina traslación.

## Las 10 heurísticas aplicadas

| # | Heurística | Implementación concreta |
| --- | --- | --- |
| 1 | Visibilidad del estado del sistema | Cargando con skeleton en el hero; `role="status"` en búsqueda; spinner y texto "Guardando…" en el registro rápido; aviso cuando una transacción se guarda offline y se sincronizará después; saldo con ojo para mostrar/ocultar. |
| 2 | Correspondencia sistema / mundo real | Lenguaje español y términos de uso diario ("Buenos días", "Gasto de hoy", "Todos tus espacios"); los importes usan `Intl.NumberFormat` con `es-CO`. |
| 3 | Control y libertad del usuario | Todo diálogo destructivo tiene **Cancelar** y responde a `Escape`; el foco empieza en la opción segura; `⌘K` abre/cierra búsqueda; se puede ocultar el saldo; las hojas se cierran con tirador, velocidad, backdrop o Escape. |
| 4 | Consistencia y estándares | Un solo conjunto de tokens, un solo `Sheet`, un solo `ConfirmModal`, una sola nav. La nav móvil y el sidebar comparten las mismas rutas; se eliminó el azul `#0084ff` foráneo y los pasteles literales del dashboard. |
| 5 | Prevención de errores | Validación de monto antes de guardar (error en línea, `role="alert"`); confirmación antes de cerrar sesión o borrar; `aria-pressed` en segmentos; etiquetas asociadas a cada input. |
| 6 | Reconocer en lugar de recordar | Icono **+ texto** en cada destino; el panel "Más" muestra nombre y pista de cada módulo; el gráfico tiene leyenda de periodo y ejes; la búsqueda agrupa resultados por sección. |
| 7 | Flexibilidad y eficiencia | Atajo `⌘K`, registro rápido siempre accesible, seis destinos principales a un toque y el resto en "Más"; periodos 7/30/90 días en un solo toque. |
| 8 | Estética minimalista | Jerarquía clara: une hero → resumen de hoy → espacios. Sin bordes de colores competentes: una sola gradiente, superficies neutras y micro-etiquetas en mayúsculas. |
| 9 | Ayudar a reconocer, diagnosticar y recuperar errores | Mensajes concretos de autenticación y de red; errores de formulario junto al campo; estados vacíos con pista y acción opcional; rollback de Capgo notificado al iniciar. |
| 10 | Ayuda y documentación | Textos de ayuda en estados vacíos, `title`/`aria-label` en controles, atajos visibles en tooltips y este documento como guía de decisiones para futuros cambios. |

## Revisión Emil — antes / después

| Antes | Después | Por qué |
| --- | --- | --- |
| Tokens CSS declarados pero sin usar; `bg-[#fbfaf8]` y `dark:bg-[#121214]` en `AppLayout` | `var(--bg-main)` / `var(--surface)` en el shell y componentes | Una sola fuente de verdad; blanco/violeta en claro y gris/violeta en oscuro |
| Tema oscuro rosa y tipografía Plus Jakarta | Figma: blanco, violeta `#6C4CE0`, Poppins | Se toma el lenguaje visual del Figma; el contenido de InvenEasy no cambia |
| `transition: all` y `duration-500` en barras de progreso | `transition: width 320ms var(--ease-out)` | Propiedades explícitas y entrada rápida con `ease-out` |
| `active:scale-95` mezclado con botones sin feedback | `.pressable` con `scale(0.97)` a 160 ms en todo elemento táctil | Feedback inmediato al apoyar el dedo, no al soltar |
| Hover sin condición en componentes compartidos | `.hover-lift` dentro de `@media (hover: hover) and (pointer: fine)` | Evita el hover pegajoso en táctil |
| `100vh` y sin `viewport-fit=cover` bien aprovechado | `100dvh`, `viewport-fit=cover`, `env(safe-area-inset-*)` e `interactive-widget=resizes-content` | La barra inferior no queda bajo el home indicator; el teclado no tapa campos |
| `prefers-reduced-motion` mataba toda transición a `0.01ms` | Se eliminan movimientos, se conservan opacidad/color a 120 ms | Movimiento reducido ≠ sin feedback |
| Nav móvil de 3 huecos (Inicio / + / Ajustes) | Píldora de 4 destinos + FAB violeta + panel "Más" | Acceso directo a los módulos más usados sin perder los demás |
| Gráfico decorativo del dashboard | Serie acumulada real de `financial_transactions`, con estado vacío honesto | La función no se sacrifica por el adorno; los datos no se inventan |
| Modal de confirmación sin foco ni `Escape` | `alertdialog`, foco en "Cancelar", `Escape` cancela | Prevención de error y recuperación |
| Sheet sin gesto | Tirador con `useDragControls`, cierre por desplazamiento o velocidad, spring `bounce 0.14` | Interrupible y con física, sin arrastrar el scroll del formulario |

## Efectos añadidos

| Efecto | Dónde | Por qué ahí | Timing |
| --- | --- | --- | --- |
| **Switch cascade** | Interruptores de notificaciones en `SettingsPage` | Preferencias se cambian pocas veces: hay presupuesto para un detalle con carácter. Tres olas violetas se llenan en secuencia (0/45/90 ms) bajo un knob con `--ease-drawer`. | 180 ms por ola, knob 260 ms |
| **Gooey tab menu** | Navegación inferior (`BottomTabBar`) | Es el rasgo más visible de la referencia. La píldora activa se mide contra el destino real y dos gotas rezagadas se funden mediante `filter: url(#gooey-tabs)`. Se mantiene corto para no castigar un gesto frecuente. | spring 520/36 (píldora) y 260/22 + 190/18 (gotas) |
| **Goal complete card** | `GoalsPage`, sólo cuando una meta **acaba de** completarse | Momento raro y de alta emoción: aquí sí cabe deleite. Check con spring, confeti escalonado 30 ms y `aria-live="polite"`. No aparece al cargar metas ya completadas. | entrada 280 ms, checkspring 500 ms bounce 0.25 |

Los tres respetan `prefers-reduced-motion`: el switch conserva el cambio de estado sin recorrido, la píldora salta sin spring y la tarjeta aparece con opacidad.

## Rechazos deliberados (no animar)

- Búsqueda global `⌘K`: se usa decenas de veces al día → sin animación de apertura.
- Cambio de periodo del gráfico: datos que se leen → sin `draw-in` ni rebote.
- Navegación entre pestañas: Operación frecuente → solo cambio de color/píldora, sin coreografía.
- Tarjetas de la cuadrícula al hacer scroll: entrada una sola vez por contenedor, sin stagger en listas largas.

## Verificación pendiente en dispositivo

Los siguientes puntos no se pueden confirmar con emulación: hover pegajoso, flash gris al toque,-safe areas del iPhone con Dynamic Island, teclado abierto y gesto de cierre de la hoja. Probar en un teléfono físico con Safari Web Inspector / `chrome://inspect` antes de dar por terminado el rediseño.
