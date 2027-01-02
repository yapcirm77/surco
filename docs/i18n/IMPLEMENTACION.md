# Estado de la traducción al inglés

**Fecha:** 02/01/2027
**Versión:** 1.19.0
**Estado:** traducción completada de interfaz, catálogo y documentación.

## Hecho

- `js/i18n.js`: carga de catálogos, traducción `t()`, plurales `tn()`/`tc()`, fallback al español y preferencia guardada en el dispositivo.
- `js/locales/es.json` y `js/locales/en.json`: catálogos paralelos.
- Selector **Español / English (pilot)** en Ajustes.
- Navegación lateral, grupos, barra superior, barra inferior y títulos de página traducidos.
- **Resumen**: tarjetas, tareas, cosechas, familias y rotaciones.
- **Plan de cultivos**: cronograma, tabla, tarjetas, filtros, selección por lotes y estados vacíos.
- **Tareas**: lista, semana, filtros, acciones, estados vacíos y nombres de tareas automáticas.
- **Calendario**: meses, días de la semana, filtros, avisos de clima y etiquetas de eventos.
- **Parcelas y bancales**: tarjetas, medidas, exposición solar, descansos y abonos verdes.
- **Frutales**: sección propia, fichas por parcela, formulario de especie, variedad, número de árboles, marco, año y notas; capa **Frutales** del mapa con textos, leyenda, estados vacíos e impresión. Accesos rápidos desde cada frutal para ver la ficha, registrar una cosecha, añadir una tarea y anotar un riego. Nombres de las 11 especies iniciales traducidos (aguacate, naranjo, platanera, granada, papaya, limonero, lima, guayaba, guanábana, peral y mango).
- **Tareas, cosechas y riego de frutales**: selector de frutal en tareas y riegos, tareas manuales con vínculo al frutal y recurrencia, riegos dirigidos al frutal con parcela y bancal bloqueados, cosechas de frutales con fecha, kilos, calidad y notas, filtro por año, totales y estados vacíos.
- **Fichas de frutales**: pestañas Hortalizas y Frutales del Catálogo, buscador propio, etiquetas de las fichas, resumen y datos rápidos, secciones de clima, polinización, suelo, riego, poda, abonado, cosecha, plagas, variedades y consejo, además de las 11 fichas completas en español e inglés.
- **Mapa de campo**: parcelas, camas, leyendas y acciones.
- **Rotaciones**: resumen, tarjetas por bancal, avisos y estados vacíos.
- **Plagas y enfermedades**: ayuda para aprender a mirar, formulario guiado, tarjetas, fotos, estados, revisión y ficha orientativa de pulgón.
- **Itinerarios**: tarjetas, tareas, anclas y desplazamientos de fechas.
- **Mano de obra y costes**: tarjetas, resumen por cultivo, avisos y estados vacíos.
- **Catálogo**: pestañas Hortalizas y Frutales, fichas de cultivos, variedades, asociaciones y estados vacíos.
- **Clima local**: previsión, ventanas de cultivo, avisos, sensibilidad y formulario.
- **Semillas y plantones**: compras, bandejas, semilleros, stock, faltantes y estados vacíos.
- **Cosechas**: históricos, filtro por año de cosecha, calidad, unidades, rendimiento, ingresos, tiempo y gráficos.
- **Ventas**: conexión local con Huerto Mercadillo, importación, productos, historial y resumen.
- **Cuaderno**: notas, fotos, filtros, vínculos con siembras y avisos.
- **Riego**: pestañas Registros y Diseño hidráulico, editor de líneas de goteros, vista previa, resumen, detalle por línea, leyendas y textos del modo Riego del Mapa y de su impresión. La estimación diaria usa ET0, Kc y lluvia prevista cuando hay clima, con el perfil manual como respaldo; el aprovechamiento de lluvia se edita en el diseño de goteo. El bloque de reserva usa textura, raíces, agotamiento por cultivo y bancal y registros de riego para estimar el ciclo teórico, el próximo riego, la dosis y el tiempo con recargas parciales por litros o minutos, raíz y agotamiento más restrictivos, dosis sobre la superficie del bancal, un aviso de exceso de riego cuando los litros anotados superan la demanda del periodo más el déficit inicial y la integración con Hydrawise (Ajustes → Hydrawise), con conexión al puente, mapeo zona → parcela e importación de riegos de toda la parcela.
- **Informe de temporada**: resumen, rentabilidad, gráficos, plan, cosechas, ventas, costes y notas.
- **Ajustes**: finca, instalación, copias de seguridad, WebDAV, almacenamiento, zona de peligro y créditos.
- **Avisos y validaciones**: errores de `actions.js` y `app.js`, toasts de acciones, importaciones, copias, clima y Huerto Mercadillo.
- **Formularios iniciales**: bienvenida y pasos de alta, parcela, bancal, descanso o abono verde, cultivo, asociación y variedades.
- **Formularios principales**: siembra, cosecha, labor y coste, incluidas previsualizaciones, avisos de clima y rotación.
- **Más formularios**: edición por lotes, tareas manuales, stock de semillas, semilleros reales, itinerarios, tareas de itinerario y aplicación de itinerarios.
- **Cuaderno y fotos**: notas, fotos, vinculación a siembras y estados de preparación.
- **Vista de día**, **atajos de teclado**, **ayuda de instalación** y **copias automáticas**.
- **Confirmaciones**: borrados, restauración, importación, copia remota, credenciales y planificación.
- **Catálogo**: nombres de 59 cultivos, familias, variedades y notas de cultivo traducidos para la interfaz.
- **Documentación**: `README.en.md`, manual de usuario en inglés y documentación técnica en inglés, con fuentes HTML y PDFs.
- Fechas relativas, nombres de meses y días, números e importes usan el locales del idioma activo.
- El service worker precachea los catálogos (incluidos los módulos `js/views/hydraulics.js`, `js/views/fruits.js` y `js/fruit-profiles.js`) y usa la caché `surco-v1.19.0-frutales-3`. La hoja de estilos se enlaza como `css/styles.css?v=1.19.0-frutales-3` y se precachea con esa misma URL versionada para que un iPad con el service worker anterior no siga sirviendo el CSS viejo.
- La revisión 1.11.1 corrige la comparación con QROP en la documentación técnica, actualiza portadas y referencias de versión y mantiene sin cambios la interfaz y las traducciones de 1.11.0.
- La revisión 1.11.2 corrige el mapa Plano (reflujo de fichas sin solapes, ajuste al ancho y ficha de bancal con todas las siembras de la temporada) y añade los textos `map.inspector.plantingInactive`, `map.inspector.seasonPlantings` y `map.inspector.seasonPlantingsHint`, además de cambiar `map.zoom.fit` a «Ajustar ancho»/«Fit width».
- La revisión 1.11.3 corrige la ocupación de la cama mixta por líneas y añade `map.inspector.linesLabel` y `map.inspector.mixedLineNote`; actualiza las ayudas de Líneas de la cama y Cama mixta.
- La revisión 1.11.4 acorta la etiqueta del hueco libre dentro de la barra del Plano, conserva el texto completo en pie/tooltip y limita el texto a dos líneas.
- La revisión 1.11.5 deja dentro de la barra solo los metros libres («12 m»), reduce el relleno del tramo y mantiene el texto completo en pie/tooltip.
- La revisión 1.11.6 es documental: actualiza el recuadro de novedades del manual en español e inglés, corrige los recuentos de capítulos y secciones y regenera los cuatro PDF. No cambia la interfaz, las traducciones ni el comportamiento de la aplicación.
- La revisión 1.11.7 también es documental: reordena el manual para que Riego sea el capítulo 14, actualiza los capítulos siguientes, los recuentos y los PDF, y corrige la numeración de páginas del índice en inglés. No cambia la interfaz, las traducciones ni el comportamiento de la aplicación.
- La versión 1.12.0 incorpora la estimación de necesidad diaria de riego: perfiles hídricos editables por cultivo y fase, ajuste local, eficiencia, reparto de superficie en camas mixtas y textos en español e inglés para el panel y los formularios.
- La versión 1.12.1 corrige el teclado en iPad: limita el modal al área visible de `visualViewport`, desplaza el campo enfocado por encima del pie y mantiene la hoja inferior en iPhone. No cambia los textos ni el cálculo.
- La versión 1.13.0 incorpora la estimación con ET0 y lluvia: añade `forecastWaterForDate()` en `js/climate.js`, los perfiles Kc y manual en la ficha del cultivo, el aprovechamiento de lluvia en el diseño de goteo, textos nuevos en español e inglés y la regresión `test-irrigation-et0.mjs`. Los campos nuevos son opcionales y el perfil manual actúa como respaldo.
- La versión 1.19.0 añade las tareas, cosechas y riegos de frutales: 54 claves nuevas por idioma (errores, confirmaciones, toasts, selectores de frutal, tareas vinculadas, riegos dirigidos al frutal, accesos rápidos, cosechas de frutales y sus filtros, totales y estados vacíos). Los catálogos ES/EN quedan en 3346 claves cada uno. La suite unitaria queda en 190 pruebas y las regresiones de navegador pasan a 14 con `test-fruit-followup.mjs`.
- La versión 1.18.0 añade las pestañas Hortalizas y Frutales del Catálogo y las fichas agronómicas de los 11 frutales: 184 claves nuevas por idioma (30 de interfaz y 154 de fichas) y el cambio de `catalog.title` a «Cultivos y frutales». Los textos de las fichas viven en `catalogue.fruit.<especie>.profile.*`; los metadatos científicos, el marco, la exposición y la familia botánica están en `js/fruit-profiles.js`. La suite unitaria queda en 181 pruebas y las regresiones de navegador pasan a 13 con `test-fruit-catalog.mjs`.
- La versión 1.17.0 añade los textos en español e inglés de la sección **Frutales** y de la capa Frutales del mapa: navegación, fichas, formulario, leyenda, avisos, confirmaciones, toasts, errores y nombres de las especies iniciales. La suite unitaria quedó en 179 pruebas y las regresiones de navegador pasaron a 12 con `test-fruits.mjs`.
- La versión 1.16.1 añade los textos en español e inglés del resumen hídrico por parcela: demanda diaria estimada, caudal total de bancales activos y avisos de datos parciales. La suite unitaria queda en 175 pruebas; las regresiones de navegador siguen en 11, con `test-irrigation-needs.mjs` ampliado.
- La versión 1.16.0 añade los textos en español e inglés de la observación guiada de Plagas y enfermedades: ayuda «Aprende a mirar», señales, partes, gravedad por alcance, estados, próxima revisión, fotos, nombre opcional y la ficha orientativa de pulgón. La suite unitaria quedó en 174 pruebas y las regresiones de navegador en 11, con `test-scouting.mjs` actualizado.
- La versión 1.15.9 ordena los cultivos de Rotaciones por el inicio real de su ciclo mediante `rotationPlantings()`, sin añadir claves de traducción ni cambiar los avisos. La suite unitaria quedó en 171 pruebas y las regresiones de navegador en 10, con `test-rotation-order.mjs`.
- La versión 1.15.8 añade `report.summary.revenueSubMixed` («Ventas + cosechas sin venta» / «Sales + unsold harvests») y `report.table.estimatedValue` («Valor estimado» / «Estimated value»), y actualiza los textos de ingresos, rentabilidad, cosechas y ventas del informe para explicar que las ventas reales del cultivo sustituyen al valor estimado de sus cosechas. La suite unitaria queda en 170 pruebas y las regresiones de navegador en 9, con `test-report-sales-overlap.mjs`.
- La versión 1.15.7 cambia los textos de rotación para mostrar el cultivo anterior y la fecha de inicio de su ciclo (`inicio {date}` / `started {date}`) y la ayuda de Rotaciones explica que se comparan las fechas reales de cada ciclo. No añade claves nuevas; sustituye los marcadores `{season}` y `{gap}` por `{crop}` y `{date}` en las claves de aviso. La suite unitaria quedó en 169 pruebas y las regresiones de navegador en 8, con `test-rotation-dates.mjs`.
- La versión 1.15.6 agrupa las cosechas por el año de su fecha: añade `harvests.filter.season` («Temporada {season}» / «Season {season}») y `harvests.seasonRule` («Las cosechas se agrupan por el año de su fecha de cosecha.» / «Harvests are grouped by the year of their harvest date.»). El filtro de Cosechas usa años y el CSV, el informe y la valoración del trabajo de cosecha aplican la misma regla. Se amplía la suite unitaria a 166 pruebas y las regresiones de navegador a 7, con `test-harvest-season.mjs`.
- La versión 1.15.5 añade la etiqueta `irrigation.need.kcVariable` en ES/EN. Si las siembras activas de un cultivo tienen Kc distintas, la tabla muestra «Kc variable · mínimo–máximo»; si comparten una sola, mantiene «Kc X». `bedWaterEstimate()` expone `kcVariable`, `kcMin` y `kcMax`; el cálculo no cambia. Se amplían la prueba unitaria de ET0 y la regresión de navegador; la suite unitaria quedó en 165 pruebas y las regresiones de navegador en 6.
- La versión 1.15.4 completa la unificación del orden: Parcelas y bancales, Mapa Tarjetas, Mapa Bancales, Mapa Riego y Diseño hidráulico ordenan las parcelas con `compareParcelMapPosition`, el orden físico que se modifica al arrastrar parcelas en Bancales. Se actualiza `test-hydraulic-order.mjs` para comprobar todas esas vistas; la suite unitaria sigue en 165 pruebas y las regresiones de navegador en 6.
- La versión 1.15.3 unifica el orden de parcelas y bancales en Riego → Diseño hidráulico y en el modo Riego del Mapa: ambos recorren `state.parcels` y sus bancales en el mismo orden que Parcelas y bancales y las tarjetas, sin alfabetizar ni adelantar parcelas con diseño. No cambia ningún texto, cálculo ni dato. Añade la regresión `test-hydraulic-order.mjs`; la suite unitaria sigue en 165 pruebas y las regresiones de navegador pasan a 6.
- La versión 1.15.2 corrige el mapeo de Hydrawise: la zona se asigna a una parcela, no a un bancal, y el riego se guarda con `parcelId` y `bedId=null`. El balance lo trata como recarga completa de todos los bancales de la parcela y lo excluye del aviso de exceso. El caudal es opcional y, si se indica, los litros usan la eficiencia de goteo por defecto del 90 %. Los mapeos antiguos con `bedId` se convierten a la parcela del bancal al normalizar. Se sustituyen los textos `hydrawise.bed` y `hydrawise.noBed` por `hydrawise.parcel` y `hydrawise.noParcel`, se actualizan las ayudas y se amplían la prueba unitaria y la regresión de navegador; la suite unitaria sigue en 165 pruebas.
- La versión 1.15.1 corrige la elección de controlador cuando la cuenta Hydrawise tiene varios: el puente exige `controllerId` y devuelve la lista, y Ajustes muestra un selector para cambiar de controlador sin volver a escribir la API key. Añade `switchHydrawiseController()`, los textos `hydrawise.invalidController`, `hydrawise.controllerSwitchTitle`, `hydrawise.controllerSwitchHint`, `hydrawise.controllerSwitch` y `hydrawise.controllerChanged`, el endpoint `/select` y la recuperación de la lista en conexiones antiguas. Al cambiar se recargan las zonas y se borra el mapeo; los riegos ya importados se conservan. Se amplían las pruebas del Worker y la regresión de navegador; la suite unitaria sigue en 165 pruebas.
- La versión 1.15.0 añade la integración con Hunter Hydrawise: Ajustes → Hydrawise, conexión con el Worker `surco-hydrawise`, mapeo inicial a bancal (corregido a parcelas en 1.15.2), estado y próximo riego, e importación de duraciones con origen Hydrawise y deduplicación. La API key se queda en el puente. Añade textos ES/EN, `js/hydrawise.js`, `js/hydrawise.test.mjs`, el Worker con sus pruebas y la regresión `test-hydrawise-integration.mjs`; la suite queda en 165 pruebas.
- La versión 1.14.2 añade el aviso de exceso de riego: compara los litros de los riegos parciales anotados desde el primero con la demanda estimada del periodo más el déficit inicial y avisa si los supera en más de un 25 %. Añade textos en español e inglés, la prueba unitaria y la comprobación de navegador del aviso; la suite queda en 163 pruebas.
- La versión 1.14.1 corrige el balance: parte de la reserva llena al inicio de los 14 días, simula los riegos del bancal como recargas parciales (litros o minutos × caudal × eficiencia), trata los de parcela y los no medidos como recarga completa con aviso, usa la superficie total del bancal en demanda, lluvia, agua aplicada, dosis y tiempo, la raíz más superficial y el agotamiento más bajo, añade el agotamiento editable por cultivo y muestra el ciclo teórico con referencia diaria y avisos de raíces superficiales. Añade textos nuevos en español e inglés y amplía `test-irrigation-balance.mjs`; la suite queda en 162 pruebas.
- La versión 1.14.0 añade la reserva de agua del suelo y el próximo riego: textura del suelo y agotamiento permitido en el diseño de goteo, profundidad de raíces por cultivo, últimos 14 días de Open-Meteo junto a la previsión, último riego registrado como recarga, frecuencia, dosis y avisos. Añade textos nuevos en español e inglés y la regresión `test-irrigation-balance.mjs`.
- Pruebas de catálogos, marcadores, plurales y llamadas `t()`/`tn()`/`tc()`.

## Verificación

- Suite de Surco: **190 pruebas, 190 correctas**.
- Pruebas en navegador: cambio de idioma y persistencia tras recargar, Resumen, Plan y Tareas en inglés, Catálogo de frutales en español e inglés, ficha de aguacate, búsqueda y diseño móvil, tareas, cosechas y riego de frutales en español e inglés, sin errores de consola.

## Pendiente

- Mantener las traducciones sincronizadas con futuros cambios de la aplicación.
- Revisión editorial continua.

## Nota

En modo inglés los datos escritos por el usuario siguen en su idioma original: nombres de parcelas, bancales, tareas, notas, clientes y proveedores, y los textos de catálogo que el usuario haya editado. Eso es intencionado: los datos del usuario no se traducen.
