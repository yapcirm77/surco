# Plan de traducción de Surco al inglés

**Versión analizada:** 1.10.0  
**Fecha:** 19/12/2026  
**Estado:** inventario y plan; todavía no se ha traducido la aplicación.

## 1. Resumen

Surco tiene los textos en español escritos directamente en el código. No existe todavía una capa de idiomas.

El inventario da estas cifras:

| Medida | Total |
|---|---:|
| Archivos JavaScript analizados | 31 |
| Cadenas y plantillas de código examinadas | 5.822 |
| Bloques candidatos a traducción | 1.396 |
| Bloques candidatos únicos | 1.104 |
| Textos visibles separados por etiqueta HTML | 1.887 |
| Textos visibles únicos | 1.342 |
| Textos de interfaz (sin catálogo/demo) | 1.688 |
| Textos de interfaz únicos | 1.191 |
| Textos de catálogo, variedades y demo | 199 |
| Textos de catálogo/demo únicos | 153 |

Los **1.342 textos visibles únicos** son la referencia principal para calcular el esfuerzo de interfaz. No son todavía claves de traducción: al extraerlos a JSON habrá que unir unos fragmentos y separar otros, y algunos se resolverán con plurales o formatos.

## 2. Qué incluye el inventario

Se analizaron con Acorn 8.19.2 los 31 archivos JavaScript de la aplicación, incluidas las vistas y el service worker. Se recogieron literales de cadena y plantillas HTML, y se separaron los textos visibles de las etiquetas.

Para evitar ruido se descartaron claves técnicas, rutas, selectores CSS, eventos, iconos, identificadores, valores internos y atajos de teclado. No se incluyen:

- Las pruebas automáticas.
- El código de terceros de `js/vendor`.
- Los textos del servidor local de desarrollo.
- El manual, la documentación técnica ni el README, que se cuentan aparte en el apartado 5.

El inventario es una estimación de trabajo, no una extracción definitiva de claves. Algunas plantillas contienen varios textos unidos y conviene darles contexto antes de traducirlas.

## 3. Dónde están los textos

| Archivo | Textos visibles |
|---|---:|
| `js/app.js` | 792 |
| `js/seed.js` | 199 |
| `js/views/seeds.js` | 101 |
| `js/actions.js` | 96 |
| `js/views/harvests.js` | 70 |
| `js/views/sales.js` | 65 |
| `js/views/plan.js` | 64 |
| `js/views/dashboard.js` | 57 |
| `js/views/climate.js` | 52 |
| `js/views/report.js` | 49 |
| Resto de archivos (21) | 342 |

`js/app.js` es el más grande porque contiene la navegación, los formularios, los avisos y buena parte de las interacciones.

`js/seed.js` contiene el catálogo: nombres de cultivos, familias, variedades, notas y datos de ejemplo. Es contenido agronómico y no se debe traducir con el mismo criterio que un botón.

Las vistas de semillas, cosechas, ventas y plan son las siguientes áreas con más textos.

## 4. Propuesta técnica

Hacer la internacionalización **en la misma aplicación**, no duplicar Surco.

1. Crear `js/i18n.js` con una función `t(clave, parámetros)` y un conjunto de locales.
2. Pasar los textos a archivos de idioma, por ejemplo `js/locales/es.json` y `js/locales/en.json`.
3. Usar claves estables por área: `nav.plan`, `plan.newPlanting`, `seeds.stockEmpty`, `common.save`.
4. Mantener el español como idioma de referencia. Si falta una traducción en inglés, debe mostrarse el texto español, nunca la clave.
5. Guardar la preferencia de idioma en Ajustes. Si va dentro de `surco.state.v1`, viajará en las copias JSON y en la sincronización; hay que decidir si eso es deseable.
6. Cambiar dinámicamente el atributo `lang` del documento.
7. Usar `Intl.DateTimeFormat` y `Intl.NumberFormat` para fechas, números y unidades. No basta con cambiar las palabras: hay que revisar comas decimales, fechas y nombres de meses.
8. Incluir las traducciones en el precache del service worker y subir la versión de caché.
9. Traducir también las etiquetas de PDF y CSV exportados.
10. Añadir pruebas que comprueben que las claves existen en ambos idiomas y que no haya claves visibles en la interfaz.

No se traducirían los datos que escribe el usuario: nombres de finca, parcelas, cultivos personalizados, notas, clientes, ventas ni observaciones. El idioma cambia la interfaz y los textos del catálogo, no los datos guardados.

## 5. Documentación

La documentación necesita un plan distinto, porque es texto largo, no interfaz:

| Documento | Medida |
|---|---:|
| Manual de usuario | 57 páginas · unas 12.295 palabras |
| Documentación técnica | 34 páginas · unas 9.127 palabras |
| README | unas 4.211 palabras |

La traducción del manual y de la documentación técnica es un proyecto aparte. No debería frenar una primera versión inglesa de la interfaz, pero sí conviene tener al menos un README en inglés y un manual resumido antes de anunciar Surco como bilingüe.

## 6. Plan por fases

### Fase 0. Decidir alcance

- Idioma por defecto: español.
- Añadir inglés como segundo idioma.
- Decidir si el inglés incluye solo interfaz o también catálogo, documentos y demo.
- Etiquetar la versión actual como referencia `v1.10.0`.

### Fase 1. Infraestructura

- Crear `js/i18n.js` y los archivos de idioma.
- Extraer primero los textos comunes: navegación, botones, estados vacíos, confirmaciones y errores.
- Añadir el selector Español / English en Ajustes.
- No cambiar aún el aspecto de la aplicación.

### Fase 2. Flujo principal

Traducir primero lo que más se usa:

1. Resumen y navegación.
2. Plan de cultivos, calendario y tareas.
3. Semillas, cosechas y cuaderno.
4. Formularios y avisos de `js/app.js`.
5. Validaciones y mensajes de `js/actions.js`.
6. Ventas y ajustes.

Con esto se puede probar una versión inglesa de uso diario.

### Fase 3. Resto de la interfaz

- Clima, costes, informe de temporada, mapa, rotaciones e itinerarios.
- Estados vacíos, ayuda, atajos de teclado y textos de instalación.
- PDF y CSV.
- Mensajes de la conexión con Huerto Mercadillo.

### Fase 4. Catálogo y datos de ejemplo

- Nombres comunes ingleses de cultivos y variedades.
- Familias botánicas y notas de cultivo.
- Datos de ejemplo y descripciones de demo.
- Revisión con criterio agronómico: algunas palabras canarias no tienen una traducción única. Se puede conservar el nombre local entre paréntesis.

### Fase 5. Documentación y lanzamiento

- README en inglés.
- Manual y documentación técnica.
- Capturas y textos de la PWA.
- Subir la versión de caché y comprobar la instalación.
- Revisión final de la interfaz en inglés: textos demasiado largos, fechas, unidades y plurales.

## 7. Esfuerzo y prioridad

- Traducir la interfaz es un proyecto de varios días, no un cambio de una tarde.
- La parte más pesada es convertir las 1.191 cadenas únicas de interfaz y revisarlas en contexto.
- El catálogo y los datos de ejemplo son 153 textos únicos adicionales.
- La documentación es un trabajo independiente de unas 21.400 palabras entre manual y documentación técnica.
- El valor principal de publicar el inglés es abrir Surco a usuarios y colaboradores internacionales. Si el objetivo es solo el agricultor de Canarias, puede esperar.

## 8. Próximo paso recomendado

Empezar por la **Fase 1** y una muestra pequeña de la **Fase 2**: navegación, Resumen, Plan y Tareas. Si esa prueba queda bien, continuar con el resto sin rehacer la arquitectura.

Antes de traducir hay que confirmar dos decisiones:

1. ¿El inglés incluye el catálogo de cultivos o solo la interfaz en la primera versión?
2. ¿La preferencia de idioma debe viajar en las copias y la sincronización o ser local de cada dispositivo?

