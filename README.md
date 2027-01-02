# Surco — Planificador de cultivos

**English:** [README.en.md](README.en.md)

**Surco** es una aplicación web instalable (PWA), en español e inglés, para planificar un huerto o una pequeña finca de hortalizas. Reúne parcelas y bancales, frutales, estructuras, mapa de campo, catálogo de cultivos y frutales, siembras y sucesiones, tareas y carga laboral, semilleros y semillas, cosechas, ventas de Huerto Mercadillo, costes y rentabilidad, informe y analítica de temporada, clima, cuaderno, insumos, riego y diseño hidráulico de goteo, sanidad vegetal y compras. Funciona sin conexión, guarda los datos en el dispositivo y puede sincronizarlos de forma cifrada con **Nube Surco** o WebDAV opcional.

**Estado:** proyecto en evolución continua. Versión publicada: **Surco 1.20.0**.

**Última actualización (enero de 2027):**
- **Historial del frutal, notas y sanidad (1.20.0):** cada frutal tiene **Ver historial**, con sus tareas, cosechas, riegos, notas y fotos y observaciones de Plagas y enfermedades, filtros por año y tipo, totales, edición y exportación CSV. El **Cuaderno** y **Plagas y enfermedades** permiten elegir un frutal opcional: las notas y fotos se muestran como «Frutal: …» y las observaciones en la parcela del frutal como «Frutal · …», con su parcela y sin bancal. Al borrar un frutal o su parcela, notas y observaciones se conservan sin el vínculo. No cambia el rendimiento de cultivos ni el balance de agua de los bancales. La suite unitaria pasa a 195 pruebas y las regresiones de navegador a 15.
- **Tareas, cosechas y riego de frutales (1.19.0):** cada frutal registrado tiene accesos rápidos para registrar una cosecha, añadir una tarea o anotar un riego. Las tareas manuales pueden vincularse a un frutal y se muestran en Tareas y en el calendario como «Frutal: …»; las tareas repetidas conservan el vínculo. Las cosechas de frutales se guardan en su propia colección, con fecha, kilos, calidad y notas, y se resumen por año en la sección Frutales, separadas del rendimiento de las hortalizas. Los riegos de frutales aparecen en Riego con su parcela y frutal, sin bancal, y no se suman al balance de agua de los bancales. Al borrar un frutal se eliminan sus cosechas y riegos y sus tareas quedan sin frutal. La suite unitaria pasa a 190 pruebas y las regresiones de navegador a 14.
- **Catálogo de frutales y fichas (1.18.0):** el Catálogo separa **Hortalizas** y **Frutales** en dos pestañas. La pestaña **Frutales** reúne 11 fichas agronómicas con clima, polinización, suelo, riego, poda, abonado, cosecha, plagas y variedades; se abren desde el catálogo, desde cada frutal registrado y desde la capa Frutales del mapa. Las fichas están en español e inglés y no cambian los datos de cultivos ni de frutales. La suite unitaria pasa a 181 pruebas y las regresiones de navegador a 13.
- **Frutales (1.17.0):** nueva sección **Frutales** en el menú Huerto para guardar un árbol o un grupo de árboles iguales dentro de una parcela, con especie, variedad, número de árboles, marco, año y notas. El mapa añade la capa **Frutales**, que muestra solo los frutales de cada parcela, sin bancales ni hortalizas. Los frutales no entran en el plan de cultivos, las rotaciones ni la superficie de bancales. La suite unitaria quedó en 179 pruebas y las regresiones de navegador en 12.
- **Resumen hídrico por parcela (1.16.1):** en Riego → Diseño hidráulico, la cabecera de cada parcela suma la demanda diaria estimada y el caudal total de los bancales con cultivos activos. Si faltan datos, muestra la suma disponible y cuántos bancales activos los tienen. La suite unitaria pasa a 175 pruebas.
- **Observación guiada en Plagas y enfermedades (1.16.0):** la sección añade «Aprende a mirar», un formulario con cultivo o siembra, señales, parte afectada, hasta tres fotos, nombre opcional, estado «En observación» y próxima revisión, y una primera ficha orientativa de pulgón. Las observaciones se muestran en tarjetas con foto o icono del cultivo y las existentes siguen siendo válidas. La suite unitaria pasa a 174 pruebas y las regresiones de navegador a 11.
- **Cultivos ordenados por ciclo en Rotaciones (1.15.9):** dentro de cada temporada, los cultivos de un bancal se ordenan por el inicio real de su ciclo (siembra o plantación; trasplante si viene de semillero), con la fecha de siembra y el identificador como desempate. Las siembras creadas más tarde ya no se intercalan con un bloque anterior. No cambia ningún dato ni el aviso de rotación. La suite unitaria pasa a 171 pruebas y las regresiones de navegador a 10.
- **Ingresos sin duplicar cosechas y ventas (1.15.8):** si un cultivo tiene ventas importadas de Huerto Mercadillo en la temporada, el informe usa el importe real de esas ventas y no suma el valor estimado de sus cosechas; si no hay ventas, mantiene el valor de las cosechas. Las ventas asignadas se reparten entre los bancales con cosecha del cultivo. Los kilos cosechados siguen siendo la producción física y no se suman a los kilos vendidos. La suite unitaria pasa a 170 pruebas y las regresiones de navegador a 9.
- **Rotación por ciclos reales (1.15.7):** el aviso de familia repetida compara los ciclos reales del mismo bancal (inicio en el bancal y fin de cosecha), no la temporada asignada. Solo cuenta un ciclo anterior ya terminado; las copias de una misma siembra en dos temporadas y los cultivos solapados no avisan, y una repetición real dentro de la misma temporada sí se detecta. El aviso muestra el cultivo anterior y la fecha de inicio. La suite unitaria quedó en 169 pruebas y las regresiones de navegador en 8.
- **Temporada de cosecha por año de la fecha (1.15.6):** cada cosecha pertenece a la temporada del año de su fecha de cosecha, no a la de su siembra. Una siembra de la temporada 2027 recolectada el 31 de diciembre de 2026 aparece en la temporada 2026. La vista Cosechas tiene un filtro por año (año actual por defecto, temporada activa y años con cosechas), cambia al año del registro al guardar y el CSV, el informe, la comparativa y la valoración del tiempo de cosecha siguen la misma regla. La temporada de la siembra no cambia. La suite unitaria quedó en 166 pruebas y las regresiones de navegador en 7.
- **Kc variable en varias siembras (1.15.5):** si un cultivo tiene varias siembras activas con Kc distintas, la tabla muestra «Kc variable · mínimo–máximo» en lugar de omitir la Kc. La necesidad sigue calculándose con la Kc de cada siembra y fase. La suite unitaria quedó en 165 pruebas y las regresiones de navegador en 6.
- **Orden único del mapa (1.15.4):** Parcelas y bancales, Mapa Tarjetas, Mapa Bancales, Mapa Riego y Riego → Diseño hidráulico usan el orden físico de las parcelas en el mapa, el mismo que se cambia al arrastrar parcelas en Bancales. Se eliminan las diferencias entre Tarjetas y Bancales y el orden alfabético del diseño hidráulico. No cambia ningún diseño, riego ni dato. Las regresiones de navegador siguen siendo 6.
- **Orden de Diseño hidráulico (1.15.3):** Riego → Diseño hidráulico y el modo Riego del Mapa usan el mismo orden de parcelas que Parcelas y bancales y las tarjetas del Mapa. Ya no alfabetizan las parcelas ni adelantan las que tienen diseño, y cada bancal permanece bajo su parcela. No cambia ningún diseño, riego ni dato. Las regresiones de navegador pasan a 6.
- **Zonas Hydrawise → parcelas (1.15.2):** cada zona de Hydrawise se asigna a su parcela de Surco, no a un bancal. El riego importado se registra para toda la parcela y el balance lo trata como recarga completa de todos sus bancales; no entra en el aviso de exceso. El caudal de la zona es opcional: con caudal, los litros usan la eficiencia de goteo por defecto del 90 %; sin caudal, el registro queda en 0 L. Los mapeos antiguos a bancal se convierten a la parcela de ese bancal. La suite unitaria sigue en 165 pruebas.
- **Controlador de Hydrawise (1.15.1):** si la cuenta tiene varios controladores, Surco pide elegir al conectar en lugar de usar el primero. Ajustes → Hydrawise permite cambiar de controlador sin volver a escribir la API key. Al cambiarlo se recargan las zonas, se borra el mapeo anterior y el puente reinicia el estado y los eventos del controlador; los riegos ya importados se conservan. La suite unitaria sigue en 165 pruebas.
- **Hydrawise por zona (1.15.0; mapeo a parcelas desde 1.15.2):** Ajustes → Hydrawise conecta con el Worker `surco-hydrawise` en Cloudflare. El puente guarda la API key, consulta el programador cada minuto y detecta el inicio y el fin de cada zona. Surco carga las zonas, permite mapear zona → parcela, muestra estado y próximo riego, e importa cada duración como un riego de la parcela con origen Hydrawise y sin duplicados. La API key no se guarda en Surco. Si el puente no está funcionando, el riego no se captura. Surco no arranca ni modifica el programador. La suite unitaria queda en 165 pruebas.
- **Aviso de exceso de riego (1.14.2):** Riego → Diseño hidráulico compara los litros aportados por los riegos parciales anotados desde el primero con la demanda estimada del mismo periodo más el déficit de reserva que había al empezar. Si los supera en más de un 25 %, muestra un aviso de posible exceso con los litros aportados, la demanda, el agua necesaria y los días considerados, y recomienda revisar el tiempo, el caudal o la apertura de líneas. No se aplica a riegos de toda la parcela ni a riegos sin litros ni caudal conocido. La suite unitaria queda en 163 pruebas.
- **Recargas parciales y ciclo teórico (1.14.1):** Riego → Diseño hidráulico simula día a día los últimos 14 días desde reserva llena. Un riego del bancal resta los litros anotados o, si solo hay minutos, minutos / 60 × caudal total × eficiencia; los riegos de toda la parcela y los del bancal sin litros ni caudal conocido se tratan como recarga completa y se avisan. En camas mixtas se usan la raíz más superficial y el agotamiento más bajo; el agotamiento se edita por cultivo y el del bancal queda como valor por defecto. El balance, la dosis y el tiempo usan la superficie total del bancal, con aviso si solo parte está cultivada. «Frecuencia orientativa» pasa a «Ciclo teórico de la reserva», con referencia diaria «Si riegas a diario, referencia: X L/día · Y min/día» y aviso si el ciclo supera 7 días con raíces de 25 cm o menos. No crea tareas ni registros de riego.
- **Reserva de agua y próximo riego (1.14.0):** Riego → Diseño hidráulico añade un balance de agua del suelo: reserva total y útil a partir de la textura, la profundidad de raíces y el agotamiento permitido; usa los últimos 14 días de Open-Meteo, la previsión y los riegos registrados. Muestra el agotamiento, la frecuencia orientativa, el próximo riego, la dosis en mm y litros y el tiempo, con avisos de datos recientes, riego antiguo, previsión insuficiente y perfil manual. No crea tareas ni registros de riego.
- **Necesidad diaria con ET0 y lluvia (1.13.0):** Riego → Diseño hidráulico usa la ET0 y la lluvia previstas de Open-Meteo. La necesidad es ET0 × Kc × ajuste local − lluvia efectiva; el Kc se edita por fase en la ficha del cultivo y el aprovechamiento de lluvia en el diseño de goteo. Sin ET0 o Kc se usa el perfil manual en mm/día. El panel muestra ET0, lluvia prevista y eficaz, Kc y avisos de respaldo manual, y Clima muestra la columna ET0.
- **Teclado en iPad (1.12.1):** los formularios se recolocan por encima del teclado y el campo activo se mantiene visible; en iPhone se conserva la hoja inferior. No cambia el cálculo de necesidades de 1.12.0.
- **Necesidad diaria de riego (1.12.0):** Riego → Diseño hidráulico estima el agua diaria de cada cultivo y el tiempo de riego del bancal a partir de la fase del cultivo, la superficie ocupada, el caudal, la eficiencia y un ajuste local. En camas mixtas reparte la superficie entre los cultivos que comparten líneas y muestra el tiempo conjunto para el más exigente. Las necesidades se editan en la ficha de cada cultivo.
- **Revisión documental 1.11.7:** el Manual de usuario dedica un capítulo propio a Riego (capítulo 14) con diseño hidráulico, mapa de riego y registros; los capítulos posteriores se renumeran hasta el 18. Se actualizan portadas, cabeceras y los cuatro PDF; también se corrige la numeración de páginas del índice en inglés. No hay cambios funcionales.
- **Revisión documental 1.11.6:** se actualiza el recuadro «Novedades de esta actualización» del manual en español e inglés con las funciones de la línea 1.11, se corrigen los recuentos de capítulos y secciones y se regeneran los cuatro PDF. No hay cambios funcionales respecto a 1.11.5.
- **Tramo libre con solo metros (1.11.5):** dentro de la barra del Plano se muestran solo los metros libres, por ejemplo «12 m»; el pie y el tooltip conservan «Libre 12 m de línea». Se reduce el relleno horizontal del tramo para que quepa incluso en barras estrechas.
- **Tramo libre legible (1.11.4):** en Plano, el hueco libre de una barra estrecha muestra una etiqueta compacta como «Libre 12 m» y conserva «Libre 12 m de línea» en el pie y el tooltip. El texto se limita a dos líneas para evitar cortes; la ocupación y las medidas no cambian.
- **Cama mixta por líneas (1.11.3):** con **Líneas de la cama** indicadas, la ocupación suma por línea los largos de los cultivos intercalados y limita cada línea al largo de la cama; sin líneas mantiene el cálculo por la siembra más larga. La ficha del bancal y la de la siembra muestran filas y líneas ocupadas. Ejemplo: 3 líneas de 12 m con Brócoli y Coliflor de 6 m cada uno en las líneas 2-3 dan 24 de 36 m de línea (67 %) y dejan libre la línea 1.
- **Mapa · Plano (1.11.2):** las fichas de parcela con muchos bancales se refluyen en vertical sin solaparse y el tablero crece con ellas; el ajuste de la vista pasa a ser al ancho legible. La ficha del bancal lista todas las siembras de la temporada, marca las que no están activas en la fecha de referencia y permite abrirlas; la ocupación y los tramos siguen usando solo las siembras activas en esa fecha. Incluye una prueba de regresión de navegador con 9 parcelas y 4 bancales por parcela en escritorio e iPad.
- **Revisión 1.11.1 (documentación):** se corrigió la comparación con QROP en la documentación técnica —su traducción al español en 0.4.6, la plataforma, el estado de mantenimiento y las funciones diferenciales—, se actualizaron las portadas y las referencias de versión, y se regeneraron los cuatro PDF. No hay cambios funcionales respecto a 1.11.0.
- **Riego · Diseño hidráulico de goteo:** la sección Riego separa **Registros** y **Diseño hidráulico**. Por cada bancal se definen una o varias líneas de goteros, con separación entre goteros (0,1–2000 cm) y caudal por gotero opcional (hasta 1000 L/h). Surco deriva los goteros por línea (longitud en cm ÷ separación, redondeado hacia abajo), el caudal por línea, el total de goteros y el caudal estimado, y dibuja un esquema proporcional del bancal con colores por separación. Ejemplo: en un bancal de 8 m, tres líneas cada 33 cm y una cada 50 cm, a 2 L/h por gotero, dan 88 goteros y 176 L/h. El diseño se guarda en el propio bancal, no crea registros de riego y se conserva en copias, exportación y sincronización. El **Mapa** incorpora el modo **Riego**, con las parcelas diseñadas primero, leyenda, totales y botón de imprimir; la impresión reparte los bancales en varias páginas sin cortar el esquema. Los diseños anteriores siguen siendo válidos y los datos guardados no necesitan migración manual.
- **Nube Surco:** sincronización cifrada entre dispositivos con código y frase de cifrado, sin configurar servidores; fusión por entidad, revisión optimista y respaldo SJCL cuando WebCrypto no está disponible.
- **Ventas de Huerto Mercadillo:** conexión local en el mismo navegador, entrega por portapapeles en iPad cuando las apps están aisladas, deduplicación de ventas por `sourceId` y sincronización de su estado entre dispositivos.
- **Mapa:** vistas Plano, Tarjetas, Real y Bancales alineadas con Capas y filtros, zoom y capas agronómicas; Mapa está en la barra inferior fija de tablets. El tablero de Tarjetas y Plano se amplió a tres columnas de parcelas, con más separación vertical para evitar solapamientos y migración automática de la distribución antigua. La vista Bancales usa también tres columnas, respeta el orden de lectura de Tarjetas y permite reordenar parcelas arrastrando su asa o con las flechas del teclado y mover un bancal a otra parcela arrastrando el asa de su cabecera.
- **Planificación:** sucesiones automáticas enlazadas, carga semanal con previsión de cuatro semanas, estructuras reales, comparativa entre temporadas y previsto frente a real. El cronograma de cultivos muestra las fases de semillero, crecimiento y cosecha como franjas completas y bien diferenciadas en escritorio e iPad, con un relleno verde sólido y un borde izquierdo del color del cultivo, sin `color-mix()` ni otras funciones de color modernas que Safari en iPad pueda invalidar. La hoja de estilos usa URL versionada para que el iPad descarte de inmediato una caché anterior.
- **Gestión:** insumos y existencias, riego, plagas y enfermedades, planificación de compras y cuaderno con notas y fotos vinculadas a siembras, bancales y tareas.
- **Catálogo:** los 62 iconos de cultivos se han renovado con ilustraciones vectoriales propias, más detalladas y diferenciadas por producto, y se han actualizado las capturas, los manuales y la documentación.
- **Comunidad:** el buzón de sugerencias y fallos está disponible en [huertomercadillo.es/soporte](https://huertomercadillo.es/soporte/) y desde **Ajustes → Acerca de**. Permite enviar avisos sin cuenta, adjuntar una captura y consultar su estado con un código de seguimiento.
- **Cosechas:** cada recolección guarda el bancal donde se recogió y se agrupa por el año de su fecha de cosecha, no por la temporada de la siembra. Mover una siembra a otro bancal ya no desplaza ni borra el historial del bancal de origen; las cosechas nuevas usan el bancal actual y las antiguas pueden corregirse desde el formulario de edición. Al añadir una cosecha nueva se pueden marcar **varios bancales**: la cantidad total se reparte entre ellos (con importes editables por bancal) y se guarda un registro histórico por bancal unido por `harvestGroupId`, sin duplicar kilos, minutos ni ingresos en los informes.
- **Acceso:** modo consulta local para equipos compartidos.
- **Documentación:** manuales en español e inglés actualizados y con capturas de la interfaz actual.

Está inspirada en la filosofía de **QROP** y **Brinjel**, herramientas libres creadas por y para horticultores, pero es un desarrollo independiente y original.

![Resumen de temporada](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-dashboard.png)

## Qué incluye

- **Resumen de temporada**: superficie planificada, cultivos, tareas pendientes, próximas cosechas, reparto por familias y alertas de rotación.
- **Arranque guiado**: primera bienvenida con elección explícita entre datos de ejemplo o huerto vacío; asistente de tres pasos con nombre del huerto, primera parcela/bancal y primera siembra.
- **Parcelas y bancales**: parcelas con color y notas; bancales con largo, ancho y superficie calculada; estructuras reales de túnel o invernadero con alta, edición, borrado y notas; asociación de bancales a estructuras, agrupación por ubicación y filtro por estructura o exterior en el plan; creación por lotes de bancales iguales, copia rápida y lista agrupada por ubicación.
- **Mapa de campo**: tablero visual con las parcelas colocadas por posición; arrastra las parcelas desde el asa, mueve las siembras entre bancales, edita o elimina una parcela desde su cabecera y crea parcelas o siembras desde el propio mapa. Incluye reorganización automática en cuadrícula, zoom, paneo, ajustar a pantalla, rueda con Ctrl, pinza táctil, atajos de teclado y vista recordada en el dispositivo. El modo **Plano** dibuja los bancales a escala, con un tramo por siembra, huecos libres, aviso de exceso y orientación horizontal o vertical configurable. El inspector lateral (hoja inferior en pantalla estrecha) permite consultar la ocupación, añadir siembras en el bancal, editar, mover bancales o siembras, duplicar, ver tareas y deshacer los movimientos. En las camas de cultivos intercalados, la opción **Cama mixta** mantiene el largo real y calcula la ocupación con la siembra más larga en vez de sumar todas. El panel **Capas y filtros** permite ocultar siembras, descansos o bancales vacíos y filtrar por familia, cultivo, estado y parcela; las preferencias se recuerdan. **Imprimir mapa** genera una hoja A4 horizontal con cabecera, leyenda y pie. La **capa agronómica** muestra por bancal avisos de rotación, tareas pendientes, próxima cosecha y cosechas registradas; «Solo lo que necesita atención» reúne los bancales con conflicto de rotación, tareas vencidas o próximas, o cosecha activa o inminente. La ocupación se calcula a una fecha de referencia (por defecto la próxima cosecha) y tiene en cuenta las líneas de la cama: número total de líneas en el bancal × largo × filas de cada siembra. El **modo Real** muestra una foto aérea o plano sin deformar, con fondo ajustable (arrastrar, escalar, girar), opacidad, escala en metros, norte y contornos poligonales con etiquetas por parcela. La vista **Bancales** dibuja cada parcela como canteros marrones translúcidos con las líneas numeradas y los iconos de los cultivos activos a la fecha; el formulario de siembra incluye **Líneas ocupadas** para elegir líneas cualesquiera (por ejemplo 1,4) y la vista también se imprime. En **Cama mixta**, cada línea alterna los cultivos activos asignados a esa línea. La cuadrícula ocupa todo el marco del mapa y permanece fija al mover parcelas; el zoom y el paneo se conservan al girar o reabrir el iPad, guardando el nuevo tamaño del marco sin aumentar la imagen. En tabletas Ajustes pasa a una columna y los campos evitan el zoom automático de Safari.
- **Catálogo editable**: 60 cultivos de ejemplo con iconos ilustrados propios, familia botánica, días de semillero, días hasta cosecha, duración de cosecha, marco de plantación, rendimiento estimado, precio de venta orientativo y datos de semillas (semillas por gramo, semillas por golpe, reserva, celdas por bandeja y pérdida de semillero); 21 variedades. Al actualizar la app, incorpora automáticamente los cultivos y variedades nuevos sin sobrescribir los editados. Incluye 5 asociaciones de ejemplo con comentario y el agricultor puede añadir las suyas.
- **Catálogo de frutales**: pestaña **Frutales** con buscador por especie, familia o variedad y 11 fichas agronómicas orientativas de clima, polinización, suelo, riego, poda, abonado, cosecha, plagas y variedades. La ficha se abre desde el catálogo, desde el enlace **Ver ficha** de cada frutal y desde el botón de información de su chip en la capa Frutales del mapa. Las especies escritas a mano se avisan como pendientes de ficha.
- **Plan de cultivos**:
  - cronograma anual con barras de semillero, crecimiento y cosecha;
  - vista de lista en tabla (escritorio) y tarjetas (móvil);
  - fechas calculadas automáticamente;
  - tipo de inicio por siembra: siembra directa, plántula hecha en casa o plántula comprada;
  - la longitud de la siembra se ajusta al largo del bancal elegido al crear o duplicar una siembra;
  - plantas, superficie y rendimiento estimados;
  - duplicar, editar y eliminar siembras;
  - selección y edición por lotes: mover a bancal, cambiar temporada, desplazar fechas y eliminar;
- duplicar varias siembras seleccionadas y reordenar el plan arrastrando una siembra o un bloque seleccionado;
- crear sucesiones de siembra automáticas con intervalo, repeticiones, insignias i/N, ampliación de la cadena, botón × para quitar una siembra y limpieza automática de sucesiones huérfanas;
  - exportar CSV del plan filtrado, imprimir o guardar en PDF y duplicar la temporada completa;
  - búsqueda y filtro por parcela.
- **Semillas y plantones**: listas generadas a partir de las siembras de la temporada:
  - semillas a comprar, con gramos y número de semillas;
  - plántulas a producir en semillero, con plantas a iniciar y bandejas necesarias;
  - plantones a comprar, para las siembras de plántula comprada;
  - stock de semillas por lote, con gramos o semillas, proveedor y caducidad; el stock se descuenta de la compra;
  - semilleros reales con bandejas, celdas, semillas sembradas, nacidas, trasplantadas y trasplante previsto;
  - búsqueda por cultivo, variedad o familia y botón **Imprimir / PDF**.
- **Cosechas**: registro de lo recolectado por siembra:
  - fecha, cantidad, unidad, precio de venta, calidad, tiempo de trabajo y notas;
  - resumen de kilos, tiempo total y cosechas por cultivo;
  - comparación del rendimiento real con el estimado de cada siembra;
  - filtro por temporada activa o historial completo, búsqueda, edición, borrado, **Exportar CSV** e **Imprimir / PDF**.
- **Ventas de Huerto Mercadillo**: conexión local con Huerto Mercadillo en el mismo dispositivo (facturas simplificadas y normales, productos, actualización y retirada de anulados) e importación de la copia JSON; en iPad, si las apps están instaladas por separado, el botón copia las ventas para pegarlas en Surco. Incluye asignación de productos a cultivos y variedades, resumen por factura, producto, cultivo, mes y forma de pago, deduplicación por `sourceId`, uso de sus ingresos reales en el informe de temporada (sin sumar el valor de las cosechas del mismo cultivo cuando hay ventas) y estado conectado persistente tras pegar.
- **Cuaderno**:
  - notas fechadas con título, texto, vínculo opcional a una siembra, un bancal y una tarea, y foto opcional;
  - compresión automática de la foto y visor ampliado;
  - búsqueda por título, texto, siembra, bancal, tarea o fecha y filtro por notas con o sin foto;
  - edición y borrado; las notas de una siembra eliminada se conservan como notas históricas;
   - las fotos se guardan en IndexedDB y las copias JSON incluyen las notas y las fotos;
- las notas y fotos se pueden vincular a una siembra, un bancal y una tarea, y se pueden buscar por esos nombres.
- **Mano de obra y costes**:
  - labores con fecha, descripción, vínculo opcional a una siembra, minutos y tarifa horaria propia;
  - gastos con categoría, descripción, importe y vínculo opcional a una siembra;
  - valoración automática del tiempo registrado en cosechas con la tarifa general de Ajustes;
  - resumen de horas, mano de obra, otros costes, coste total y coste por kilo cuando hay kilos registrados;
  - agrupación por cultivo y por categoría; los gastos sin siembra se muestran como generales;
  - exportación CSV del detalle y del trabajo de cosecha, e **Imprimir / PDF**;
  - ingresos, margen bruto y rentabilidad por cultivo y bancal;
  - las labores y costes de una siembra eliminada se conservan como históricos.
- **Informe de temporada**: gráficos de rendimiento, coste por cultivo, evolución mensual de cosechas y tareas completadas; tablas de plan, cosechas, costes, notas y rentabilidad; impresión o PDF único con todos los datos de la temporada.
- **Gráficos de evolución mensual**: rendimiento cosechado, ventas, costes y tareas planificadas frente a completadas, con tooltips y cambio de temporada.
- **Analítica avanzada**: comparativa entre temporadas de rendimiento, ingresos, costes, margen y tareas; previsto frente a real en rendimiento, ingresos, tareas y horas, con porcentaje de cumplimiento y exportación CSV independiente.
- **Nube Surco**: sincronización integrada con código y frase de cifrado, sin WebDAV; el Worker de Cloudflare guarda solo un bloque AES-GCM y la revisión, y Surco fusiona por entidad con sincronización manual o automática.
- **Acceso y colaboración local**: modo consulta para bloquear cambios accidentales en equipos compartidos, con aviso visible, lectura, exportación e impresión disponibles; se guarda solo en el dispositivo.
- **Insumos y existencias**: fertilizantes, fitosanitarios, sustratos y otros materiales con stock, stock mínimo, coste, proveedor, caducidad, avisos y filtros.
- **Riego**: historial de riegos por fecha, parcela, bancal y método, con duración, litros, medias, búsqueda, filtros y avisos de consumo. La pestaña **Diseño hidráulico** permite configurar por bancal las líneas de goteros (separación y caudal), previsualizar goteros y caudal estimados, consultar el detalle por línea y ver el diseño en el modo **Riego** del Mapa y en su impresión. El diseño es independiente del historial: no se crean riegos automáticamente. Es una herramienta de esquema y estimación de goteros, no un cálculo hidráulico de presiones ni pérdidas de carga. El bloque de **necesidad diaria estimada** añade el agua diaria por cultivo y el tiempo de riego con un perfil editable, la eficiencia y un ajuste local; en camas mixtas reparte la superficie por líneas y muestra el tiempo conjunto para el cultivo más exigente. En la cabecera de cada parcela se suma la demanda diaria y el caudal de los bancales con cultivos activos, indicando si faltan datos.
- **Plagas y enfermedades**: observaciones de plagas, enfermedades, malas hierbas y fauna beneficiosa en tarjetas, con ayuda para aprender a mirar, formulario guiado, hasta tres fotos, nombre opcional, gravedad por alcance, estado En observación, próxima revisión, seguimiento, filtros y una ficha orientativa de pulgón.
- **Planificación de compras**: lista de semillas, plantones, insumos y materiales con cantidad, proveedor, precio, prioridad, estado, presupuesto y sugerencias automáticas por stock bajo.
- **Calendario mensual** con semilleros, siembras, trasplantes, plantaciones, cosechas y tareas; filtros por parcela y tipo; detalle al pulsar un día.
- **Clima local**:
  - perfil con Open-Meteo o con fechas introducidas a mano;
  - cálculo histórico de la última y la primera helada, con fechas probables y seguras;
  - previsión de siete días con mínima, máxima, lluvia y viento;
  - avisos de helada, calor intenso y lluvia fuerte;
  - ventanas orientativas de semillero, trasplante, siembra directa y otoño para los cultivos de la temporada;
  - aviso en el formulario de siembra y en el calendario, sin bloquear ni cambiar fechas automáticamente.
- **Rotaciones**: historial de las cuatro últimas temporadas por bancal, con los cultivos de cada temporada ordenados por el inicio real de su ciclo, y avisos cuando una familia se repite antes del plazo configurado.
- **Suelo y agronomía**: descanso o abono verde por bancal, 5 asociaciones de ejemplo con comentario y lista plegable para no alargar la página, asoleamiento del bancal y necesidades del cultivo; Surco avisa al planificar una siembra y el agricultor puede añadir sus propias asociaciones.
- **Tareas**:
  - generadas automáticamente a partir de cada siembra: siembra en semillero o directa, trasplante, plantación (si la plántula es comprada), inicio y fin de cosecha;
  - tareas de itinerarios generadas con fechas relativas a los hitos de cada siembra;
  - tareas manuales independientes;
  - vista de lista agrupada (vencidas, hoy, próximos 7 días, más adelante, completadas) y vista semanal;
  - repetición diaria, semanal, quincenal o mensual, con fecha límite opcional;
  - posponer un día o una semana, fechas de realización visibles y filtros de hoy, atrasadas y próximos 7 días;
  - exportación de tareas pendientes a `.ics` para el calendario del móvil;
  - **Carga semanal**: equipo de personas con capacidad semanal, horas estimadas por tarea, horas por defecto editables, previsión automática de cuatro semanas, comparación de horas previstas y reales, totales diarios y semanales por persona, aviso de sobrecarga y arrastre de tareas entre días.
  - edición y borrado de tareas manuales.
- **Itinerarios y tareas personalizadas**:
  - plantillas de tareas con un hito de la siembra y un desplazamiento de días antes o después;
  - hitos disponibles: siembra en semillero, paso al bancal, inicio y fin de cosecha;
  - aplicación a una o varias siembras de la temporada activa;
  - las fechas se recalculan automáticamente si cambia la siembra o el itinerario;
  - creación, edición, duplicado y borrado de itinerarios y tareas;
  - las tareas generadas aparecen en Tareas, en el calendario y en el resumen.
- **Ajustes**: nombre de la finca, años mínimos antes de repetir familia, tarifa horaria e idioma; instalación de la app, exportación/importación de copia JSON, copias automáticas locales con restauración, almacenamiento persistente, **Nube Surco** con código y frase, WebDAV opcional, restauración de datos de ejemplo, vaciado de la planificación y **Permisos de este dispositivo** con modo consulta local.
- **PWA**: manifest, iconos, service worker, instalación desde el navegador, uso sin conexión, botón **Actualizar app** y atajos a Plan, Tareas, Ventas, Cosechas y Clima.
- **Responsive**: escritorio con barra lateral; tablets y móvil con menú desplegable, barra inferior fija de seis accesos —Inicio, Plan, Calendario, Tareas, Mapa y Más—, formularios en hoja inferior, áreas seguras y controles táctiles más grandes.
- **Accesibilidad y teclado**: foco visible, diálogos con foco atrapado, reducción de movimiento, ayuda con `?` y atajos `Alt+1`–`Alt+6`, `Alt+N` y `Alt+T`.
- **Control local por defecto**: no hay cuentas ni servidor obligatorio; los datos viven en el navegador. **Nube Surco** es opcional y solo almacena un bloque cifrado con AES-GCM y su revisión; WebDAV sigue disponible como alternativa. Varias personas pueden compartir la misma nube o URL y frase; la fusión es por entidad y los borrados se propagan. El clima solo usa Open-Meteo cuando el usuario busca un municipio o actualiza la previsión. La conexión local con Huerto Mercadillo no sale del navegador.
- **Licencia**: MIT. El texto completo está en [`LICENSE`](LICENSE).

| Plan de cultivos (escritorio) | Plan de cultivos (móvil) |
| --- | --- |
| ![Cronograma del plan](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-plan-timeline.png) | ![Plan en móvil](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/mobile-plan.png) |

| Edición por lotes | Duplicar temporada |
| --- | --- |
| ![Edición por lotes](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-plan-batch.png) | ![Duplicar temporada](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-duplicate-season.png) |

| Bienvenida | Asistente de inicio |
| --- | --- |
| ![Bienvenida de Surco](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-onboarding.png) | ![Asistente de inicio de Surco](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-onboarding-step.png) |

| Informe de temporada | Gráficos del informe |
| --- | --- |
| ![Informe de temporada](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-report.png) | ![Gráficos del informe](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-report-charts.png) |

| Descanso y abonos verdes | Asociaciones de cultivos |
| --- | --- |
| ![Descanso y abonos verdes](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-soil.png) | ![Asociaciones de cultivos](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-associations.png) |

| Asoleamiento en el mapa | Ayuda de teclado |
| --- | --- |
| ![Asoleamiento en el mapa](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-map.png) | ![Ayuda de teclado](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-keyboard-help.png) |

| Semillas y plantones (escritorio) | Semillas y plantones (móvil) |
| --- | --- |
| ![Semillas y plantones](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-seeds.png) | ![Semillas y plantones en móvil](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/mobile-seeds.png) |

| Semillero real y stock | Semillas a comprar |
| --- | --- |
| ![Semillero real y stock](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-seeds-stock.png) | ![Semillas a comprar](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-seeds-lists.png) |

| Tareas (escritorio) | Tareas (móvil) |
| --- | --- |
| ![Tareas](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-tasks.png) | ![Tareas en móvil](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/mobile-tasks.png) |

| Copias y sincronización | Ajustes (móvil) |
| --- | --- |
| ![Copias y sincronización](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-settings-cloud.png) | ![Ajustes en móvil](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/mobile-settings.png) |

| Itinerarios (escritorio) | Itinerarios (móvil) |
| --- | --- |
| ![Itinerarios](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-itineraries.png) | ![Itinerarios en móvil](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/mobile-itineraries.png) |

| Cuaderno (escritorio) | Cuaderno (móvil) |
| --- | --- |
| ![Cuaderno](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-notebook.png) | ![Cuaderno en móvil](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/mobile-notebook.png) |

| Mapa de campo (escritorio) | Mapa de campo (móvil) |
| --- | --- |
| ![Mapa de campo](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-map.png) | ![Mapa de campo en móvil](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/mobile-map.png) |

| Mano de obra y costes (escritorio) | Mano de obra y costes (móvil) |
| --- | --- |
| ![Mano de obra y costes](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-costs.png) | ![Mano de obra y costes en móvil](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/mobile-costs.png) |

## Documentación en PDF

- [**Documentación técnica**](docs/Surco-Documentacion.pdf): para qué sirve Surco, modelos en los que se inspira, funcionalidades, arquitectura, modelo de datos, calidad, limitaciones y referencias.
- [**Manual de usuario**](docs/Surco-Manual-Usuario.pdf): guía práctica paso a paso, desde la bienvenida y el asistente de inicio hasta las siembras, el mapa de campo, el riego, el diseño hidráulico de goteo y la estimación de necesidades diarias, las semillas y plantones con semillero real y stock, tareas repetibles, itinerarios, cosechas, mano de obra y costes, rentabilidad, informe de temporada, clima local, agronomía del suelo, edición por lotes, exportaciones, duplicado de temporada, copias automáticas, sincronización WebDAV, cuaderno con fotos en IndexedDB y atajos de teclado.
- [**User Manual (English)**](docs/Surco-User-Manual-EN.pdf): English translation of the practical step-by-step guide.
- [**Technical Documentation (English)**](docs/Surco-Technical-Documentation-EN.pdf): English translation of the technical documentation.
- [**Inventario y plan de traducción al inglés**](docs/i18n/PLAN-TRADUCCION-EN.md): recuento de los textos de la interfaz, el catálogo y la documentación, y fases propuestas para añadir inglés.
- [**Comparación con el Excel de rotaciones**](docs/COMPARACION-ROTACION-EXCEL.md): contraste de las fichas, marcos, familias, semilleros, abonos verdes y asociaciones del libro del Rincón con el catálogo de Surco.

Los PDF incluyen portada, índice con números de página, marcadores y numeración, y están actualizados a la versión 1.20.0. Las fuentes HTML/CSS usadas para generarlos están en `docs/pdf-src/`.

## Arrancar la aplicación

### Windows

Haz doble clic en **`iniciar.cmd`** (en la carpeta `surco`). El script:

1. Busca Node.js en el equipo (también reconoce el Node incluido en el entorno de trabajo).
2. Arranca el servidor local.
3. Abre el navegador en la URL que muestre la terminal (por defecto `http://127.0.0.1:4173/`).

### Manualmente

Necesitas **Node.js 18 o superior**:

```bash
node serve.mjs --open
```

o, si prefieres arrancar sin abrir el navegador:

```bash
node serve.mjs
# o, si tienes npm o pnpm:
npm start
pnpm start
```

La dirección por defecto es `http://127.0.0.1:4173/`. Si el puerto está ocupado, el servidor prueba los siguientes y muestra la URL resultante. Se puede cambiar con la variable de entorno `PORT` y el host con `HOST`.

> **Importante:** no abras `index.html` haciendo doble clic. La aplicación usa módulos ES, rutas y un service worker, por lo que debe servirse por HTTP/HTTPS. El servidor local incluido sirve para `localhost` o `127.0.0.1`; para usarla desde otro dispositivo con instalación PWA necesitarás servirla por HTTPS (o un túnel).

## Instalar como aplicación

Surco se puede instalar como app de escritorio o móvil:

- **Chrome / Edge en ordenador**: abre la URL que muestre la terminal (por defecto `http://127.0.0.1:4173/`). Si el navegador ofrece la instalación, aparecerá el botón **Instalar** en la barra superior o en la barra lateral. También puedes usar el icono de instalar de la barra de direcciones o el menú **⋮ → Instalar Surco**.
- **Android**: en Chrome, menú **⋮ → Instalar app** o **Añadir a pantalla de inicio**.
- **iPhone / iPad**: en Safari, **Compartir → Añadir a pantalla de inicio**.

En **Ajustes → Instalar y usar sin conexión** hay un botón con instrucciones. Cuando la app está instalada, el botón de instalación desaparece.

La instalación y el modo sin conexión requieren `localhost`, `127.0.0.1` o HTTPS. En `localhost` o `127.0.0.1` se puede probar el service worker tal cual.

## Uso rápido

Al abrir Surco por primera vez, elige entre **probar con datos de ejemplo** o **empezar tu huerto desde cero**. La segunda opción abre un asistente de tres pasos: nombre del huerto, primera parcela/bancal y primera siembra.

1. **Temporada**: usa las flechas `‹ ›` de la barra superior para cambiar el año que estás planificando. Al abrir la app por primera vez, la temporada activa es el año actual o el siguiente si ya estamos en otoño.
2. **Parcelas**: crea una parcela y sus bancales. Las medidas se usan para calcular superficie, número de plantas y rendimiento; puedes indicar su asoleamiento y planificar descansos o abonos verdes.
3. **Mapa**: abre **Mapa**, arrastra las parcelas desde el asa para colocarlas y mueve las siembras entre bancales arrastrando sus chips. **Reorganizar** devuelve las parcelas a una cuadrícula de tres columnas.
4. **Catálogo**: revisa los cultivos que vienen por defecto, edítalos o crea los tuyos. Cada cultivo puede tener varias variedades, sus datos de semillas y semillero, un precio de venta orientativo y su necesidad de sol. En la sección de asociaciones puedes indicar qué cultivos se llevan bien o mal.
5. **Plan de cultivos**: pulsa **Nueva siembra** y elige cultivo, variedad (opcional), bancal, tipo de inicio, fecha y días. Surco calcula:
   - tipo de inicio: siembra directa, plántula hecha en casa (semillero) o plántula comprada;
   - trasplante = siembra + días en semillero (si son 0, es siembra directa o plantación de plántula comprada);
   - inicio de cosecha = trasplante (o siembra/plantación directa) + días hasta cosecha;
   - fin de cosecha = inicio + duración de cosecha;
   - plantas = `suelo(largo en cm / distancia entre plantas)` × filas;
   - superficie = largo × ancho del bancal;
   - rendimiento estimado = superficie × rendimiento del cultivo.
   Con **Seleccionar** puedes editar varias siembras a la vez; **Exportar CSV** descarga la vista filtrada, **Imprimir / PDF** genera una tabla imprimible y **Duplicar temporada** copia el plan a otro año.
6. **Calendario**: revisa el mes, filtra por parcela o tipo y pulsa un día para ver el detalle.
7. **Tareas**: las tareas de cada siembra aparecen solas. Márcalas como hechas o añade tareas manuales. Puedes cambiar entre lista y semana.
8. **Itinerarios**: crea plantillas de tareas con un hito de la siembra y un desplazamiento antes o después. Aplica el itinerario a una o varias siembras de la temporada activa; las tareas aparecerán en Tareas y en el calendario.
9. **Rotaciones**: consulta el historial por bancal. Si repites una familia botánica en el mismo bancal antes de los años configurados, verás un aviso tanto en el plan como en la ficha de rotación.
10. **Semillas y plantones**: consulta las listas de la temporada. Surco calcula:
   - semillas = plantas × semillas por golpe × (1 + reserva);
   - plántulas a iniciar = plantas / (1 − pérdida de semillero);
   - bandejas = techo(plántulas a iniciar / celdas por bandeja);
   - gramos = semillas / semillas por gramo.
   Los datos de semillas y semillero se editan en el catálogo del cultivo. Las cantidades afectadas por datos incompletos se marcan como «Falta dato».
11. **Cosechas**: registra lo que recolectas desde **Cosechas** o con el botón **Registrar cosecha** del resumen. Indica siembra, fecha, cantidad, unidad, precio de venta opcional, calidad y tiempo de trabajo. Las cantidades en kg o g se comparan con el rendimiento estimado; unidades, manojos y litros se guardan como cifras independientes. La vista permite filtrar entre la temporada activa y todo el historial.
12. **Ventas**: importa la copia JSON de Huerto Mercadillo, revisa la asignación de productos a cultivos y variedades y consulta las facturas importadas. En el informe, las ventas de un cultivo sustituyen al valor estimado de sus cosechas cuando existen; las ventas sin cultivo se agrupan como Sin asignar y siguen contando en el total.
13. **Mano de obra y costes**: registra labores con minutos y tarifa y gastos con categoría e importe. El tiempo de las cosechas se valora con la tarifa general de Ajustes. Revisa el resumen por cultivo, el coste por kilo y el acceso al informe de rentabilidad.
14. **Cuaderno**: crea notas fechadas, vincúlalas a una siembra o déjalas como apuntes generales y adjunta una foto. Las fotos se guardan en IndexedDB y se cargan al abrir la app; puedes buscar, filtrar por notas con o sin foto, editar, eliminar y abrir las fotos ampliadas.
15. **Informe de temporada**: elige la temporada, revisa ingresos, costes, margen bruto, rentabilidad por cultivo y bancal, gráficos, plan, cosechas y notas, e imprime o guarda un PDF único. También puedes importar precios medios de venta desde un CSV.
16. **Ajustes**: cambia el nombre del huerto, los años de rotación y la tarifa horaria, exporta o importa copias y gestiona los datos de ejemplo.

### Datos de ejemplo

Si eliges **probar con datos de ejemplo**, Surco carga un huerto con dos parcelas, cuatro bancales, siembras de la temporada actual y de las dos anteriores, tareas, itinerarios, labores, costes, notas, cosechas, descansos y abonos verdes de ejemplo. El catálogo incluye asociaciones y necesidades de sol. Si eliges **empezar desde cero**, el asistente crea tu huerto y puedes añadir el resto de siembras cuando quieras. Ambos caminos se pueden cambiar después desde **Ajustes**.

## Datos, privacidad y copias

- El estado se guarda en `localStorage` del navegador con la clave `surco.state.v1`; las fotos del cuaderno se guardan en IndexedDB (`surco-photos`) y el estado solo conserva su referencia.
- Las copias automáticas locales se guardan en IndexedDB (`surco-backups`) y se conservan las últimas ocho.
- No se envía nada a Internet por defecto; el servidor local solo entrega los archivos estáticos. La sincronización WebDAV es opcional, la configura el usuario y viaja cifrada con AES-GCM. Si se comparte, la fusión se hace por entidad con marcas de tiempo y lápidas de borrado; las subidas usan `If-Match` cuando el servidor devuelve ETag.
- **Exportar copia** descarga un JSON con todo el estado y las fotos (`surco-copia-AAAAMM-DD.json`).
- **Importar copia** lee ese JSON y pide confirmación antes de reemplazar los datos actuales.
- **Ver copias automáticas** permite listar, restaurar y borrar las copias locales.
- Las credenciales WebDAV y la frase de cifrado se guardan solo en este navegador; no se incluyen en las copias JSON.
- Si limpias los datos del navegador, usas otro dispositivo o desinstalas la app sin exportar, tampoco se recuperan las copias automáticas locales.
- La app está preparada para funcionar sin conexión una vez cargada o instalada: el service worker precachea todos los archivos.

## Licencia

© 2026 Yapci Rodríguez Martín. Surco se distribuye bajo licencia **MIT**. El texto completo está en [`LICENSE`](LICENSE) y en [`NOTICE`](NOTICE). Es una aplicación independiente inspirada en QROP y Brinjel; no incluye código de esos proyectos.

## Estructura del proyecto

```text
surco/
├─ index.html               # Cascarón de la PWA
├─ LICENSE                  # Licencia MIT
├─ NOTICE                   # Autoría, copyright y licencia
├─ manifest.webmanifest     # Manifest de instalación
├─ sw.js                    # Service worker (precache y sin conexión)
├─ css/
│  └─ styles.css            # Estilos responsive
├─ js/
│  ├─ app.js                # Arranque, router, modales, eventos
│  ├─ actions.js            # Operaciones que modifican el estado
│  ├─ store.js              # Estado + persistencia en localStorage
│  ├─ backups.js            # Copias automáticas locales en IndexedDB
│  ├─ sync.js               # Cifrado AES-GCM, WebDAV opcional y fusión de estados
│  ├─ climate.js            # Clima local, Open-Meteo, heladas, alertas y ventanas de cultivo
│  ├─ sales.js              # Importación y análisis de ventas de Huerto Mercadillo
│  ├─ hydrawise.js          # Conexión con el puente de Hydrawise y conversión de zonas en riegos
│  ├─ photos.js             # Fotos del cuaderno en IndexedDB
│  ├─ seed.js               # Catálogo base, variedades y datos de ejemplo
│  ├─ model.js              # Fechas, métricas, semillas, cosechas, costes, itinerarios, notas, rotaciones, tareas
│  ├─ utils.js              # Fechas, formato, iconos y utilidades
│  ├─ constants.js          # Familias, meses y versión
│  └─ views/                # Vistas HTML de cada sección
├─ icons/                   # SVG y PNG de la app (incluye make_icons.py)
├─ tests/                   # Pruebas unitarias con node:test
├─ docs/                    # Capturas para la documentación
├─ serve.mjs                # Servidor local estático (Node, sin dependencias)
├─ iniciar.cmd              # Lanzador para Windows
├─ package.json
└─ README.md
```

No hay dependencias de runtime: la app usa JavaScript nativo, HTML y CSS. Las pruebas de navegador están fuera de esta carpeta, en `../surco-test-tools` (Playwright + jsdom), y no son necesarias para usar Surco.

## Pruebas

### Pruebas unitarias

Con Node.js 22 o superior:

```bash
npm test
```

o directamente:

```bash
node --test --test-isolation=none tests/*.test.mjs
```

Las pruebas cubren:

- utilidades de fechas y formato;
- cálculo de fechas, plantas, superficie y rendimiento;
- cálculo de semillas, plántulas, bandejas y listas de compra;
- stock de semillas, descuento de existencias y semilleros reales;
- registro, conversión y comparativa de cosechas;
- generación de tareas automáticas, de itinerarios y mezcla con tareas manuales;
- tareas repetidas, posponer, fechas de realización y exportación `.ics`;
- hitos, desplazamientos y aplicación de itinerarios a siembras;
- notas fechadas, fotos comprimidas, vínculos a siembras y conservación histórica;
- posiciones de parcelas en el mapa, reorganización y movimiento de siembras entre bancales;
- edición por lotes, duplicado de temporada y CSV del plan, cosechas y costes;
- labores, costes, tarifas horarias, resumen por cultivo, coste por kilo y conservación histórica;
- precios de venta, ingresos, margen bruto y rentabilidad por cultivo y bancal;
- importación de precios medios desde CSV;
- importación de ventas de Huerto Mercadillo, asignación de productos a cultivos e ingresos reales de ventas en el informe sin duplicar el valor de las cosechas;
- puente local con Huerto Mercadillo, actualización de ventas y retirada de facturas anuladas;
- avisos de rotación;
- descansos, abonos verdes, asociaciones de cultivos y asoleamiento;
- fotos en IndexedDB y estado persistente sin imágenes incrustadas;
- alta, edición y borrado en cascada de parcelas, bancales, cultivos, variedades, siembras y cosechas;
- exportación e importación de copias;
- cifrado AES-GCM, fusión de estados, lápidas de borrado y seguimiento de cambios;
- perfil climático, fechas de helada a partir de temperaturas diarias, alertas y ventanas de cultivo;
- estado de ejemplo, normalización del estado y migración del catálogo ampliado;
- fichas de los 11 frutales con campos completos en español e inglés, variedades y exclusión de las especies propias;
- tareas, cosechas y riegos de frutales: vínculo con el frutal, recurrencia, resumen anual, validaciones, normalización y cascadas al borrar el frutal, su parcela o vaciar el plan;
- historial del frutal, filtros y totales; notas y observaciones vinculadas, ubicación derivada, cascadas, normalización y exportación CSV;
- sincronización de la colección `fruitHarvests` y exclusión de los riegos de frutales en el balance de agua de los bancales;
- perfiles hídricos, Kc, raíces y agotamiento por cultivo, estimación de necesidades diarias con ET0, Kc y lluvia efectiva, reserva de agua y programación del riego con recargas parciales por litros o minutos, raíz y agotamiento restrictivos y dosis sobre la superficie del bancal, aviso de exceso de riego, integración de Hydrawise con mapeo y deduplicación, y reparto de superficies en camas mixtas;
- validez del manifest, iconos y recursos precacheados por el service worker.

Resultado en la verificación realizada: **195 pruebas, 195 correctas**.

### Pruebas de navegador

En `surco-test-tools` hay scripts de verificación con **Playwright** y **jsdom** que comprueban:

- carga de todas las secciones y consola sin errores;
- bienvenida y asistente de tres pasos para empezar desde cero;
- creación de parcela, bancal, siembra, tarea y variedad desde la interfaz;
- búsqueda/filtrado del plan;
- listas de semillas y plantones, stock, semillero real, búsqueda y botón de impresión;
- tareas repetidas, posponer, filtros, fecha de realización y exportación `.ics`;
- registro de cosechas, filtro histórico, rendimiento real y botón de impresión;
- creación de itinerarios y tareas, aplicación a siembras y tareas generadas;
- creación de notas, vinculación a siembras, foto comprimida, filtro y visor;
- persistencia de la foto en IndexedDB tras recargar la aplicación;
- agronomía: descanso, abono verde, asociaciones y atajos de teclado;
- mapa: carga de parcelas, bancales y siembras, reorganización, arrastre de siembras y parcelas, eliminación de una parcela con confirmación y arrastre táctil en móvil;
- frutales: alta y edición en una parcela, especies personalizadas, capa Frutales sin bancales, persistencia del modo y aviso cuando no hay frutales;
- catálogo de frutales: pestañas Hortalizas y Frutales, búsqueda, 11 fichas, ficha completa en español e inglés, acceso desde Frutales y mapa y diseño móvil sin desbordamiento;
- tareas, cosechas y riego de frutales: accesos rápidos desde cada frutal, alta y edición de cosechas con totales y filtro por año, tareas vinculadas con recurrencia, riego de frutal con parcela y bancal bloqueados, persistencia, etiquetas en inglés, diseño móvil sin desbordamiento y cascada al eliminar el frutal;
- historial del frutal: nota con foto desde el frutal, observación sanitaria vinculada, filtros, totales, exportación CSV, edición de tareas, inglés, móvil y conservación de notas y observaciones al borrar el frutal;
- mano de obra y costes: alta, edición y borrado de labores y gastos, tarifa horaria y resumen;
- informe de temporada: rentabilidad, gráficos e impresión;
- plan: selección y edición por lotes, exportación CSV, impresión y duplicado de temporada;
- cosechas: exportación CSV; costes: exportación CSV e impresión;
- modal de día del calendario;
- clima manual, configuración con Open-Meteo, previsión de siete días con ET0, últimos 14 días y aviso en el formulario de siembra;
- guardado de ajustes y aviso de rotación;
- rotación por fechas reales: copias en dos temporadas sin falso aviso y repetición real dentro de la misma temporada;
- orden de Rotaciones: un bloque de brócolis y coliflores sigue junto y por encima de lechugas y rábanos aunque las coliflores se creen después;
- ingresos del informe: una venta del cultivo sustituye al valor de su cosecha y no se suman los kilos vendidos;
- plagas y enfermedades: formulario guiado, fotos, estado En observación, ficha de pulgón, filtros y persistencia;
- exportación de copia;
- copia automática local y restauración;
- sincronización WebDAV entre dos dispositivos con fusión de cambios y propagación de un borrado;
- conexión local con Huerto Mercadillo en el mismo navegador: importación, actualización y retirada de ventas anuladas;
- estimación de necesidades diarias de riego: cálculo por cultivo, reparto de líneas en cama mixta, tiempo conjunto y campos de perfil y ajustes en los formularios;
- necesidad diaria con ET0 y lluvia: cálculo ET0 × Kc − lluvia efectiva, Kc editable, aprovechamiento de lluvia y respaldo manual;
- reserva de agua y próximo riego: textura, raíces, agotamiento, último riego, previsión, avisos y edición de raíces y suelo;
- teclado en iPad: el modal se limita al área visible, el campo enfocado queda por encima del teclado y el modo se limpia al cerrar;
- diseño móvil sin desbordamiento horizontal, barra inferior con **Más** y formularios en hoja inferior;
- service worker activo y **recarga sin conexión**;
- instalabilidad PWA: manifest sin errores, service worker controlando la página y `beforeinstallprompt` capturado en un perfil persistente (Chrome headless informa `in-incognito` en contextos temporales, por lo que la comprobación definitiva se hizo con perfil persistente).

## Referencias e inspiración

- **QROP** — software libre de planificación de cultivos, de escritorio, diseño original de André Hoarau con L'Atelier Paysan. Licencia GPLv3. Desarrollo detenido en 2023.  
  Web: <https://qrop.frama.io/> · Código: <https://framagit.org/ah/qrop>
- **Brinjel** — evolución web de QROP, con servicio de pago por suscripción y opción de autoalojamiento. Licencia AGPLv3.  
  Web: <https://brinjel.com/> · Código: <https://framagit.org/brinjel/brinjel>

La versión descargable de QROP que se usó como referencia está en `../referencias/Qrop-0.4.6-x64.exe` (35 MB). También se consultaron la documentación pública y capturas de QROP y Brinjel. Surco no incluye código de esos proyectos ni comparte datos con ellos: es una implementación independiente inspirada en sus ideas.

## Solución de problemas

- **No se abre la app**: comprueba que el servidor está en marcha y usa `http://` (no `file://`).
- **Puerto ocupado**: el servidor muestra la URL con el puerto alternativo. También puedes definir `PORT=4180` (PowerShell: `$env:PORT=4180; node serve.mjs`).
- **El botón de instalar no aparece**: abre la web en Chrome o Edge, espera unos segundos a que se active el service worker y revisa el menú del navegador. En iPhone hay que hacerlo desde Safari.
- **No funciona sin conexión**: recarga una vez con conexión después de instalar o abrir la app; el service worker necesita descargar los archivos. Asegúrate de estar en `localhost`, `127.0.0.1` o HTTPS.
- **He perdido los datos**: prueba primero **Ajustes → Ver copias automáticas** y restaura la más reciente. Si no existe, importa la última copia JSON exportada. Sin copia no se pueden recuperar desde un servidor, porque los datos nunca salen del navegador salvo en la sincronización WebDAV opcional.
- **Quiero empezar de cero**: en Ajustes, usa **Vaciar planificación** para conservar el catálogo, los itinerarios y los ajustes y borrar el resto (incluidas las notas, labores y costes), o **Restaurar datos de ejemplo** para volver al huerto de muestra.
