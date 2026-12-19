# Inventario de textos para traducir

Aquí está el inventario de textos en español de Surco 1.10.0 y el plan para añadir inglés.

- [`PLAN-TRADUCCION-EN.md`](PLAN-TRADUCCION-EN.md): resumen, fases y decisiones técnicas.
- [`inventario-textos.csv`](inventario-textos.csv): 1.887 textos visibles separados por etiquetas, con archivo, línea y área. Es la lista de trabajo para traducir.
- [`inventario-bloques.csv`](inventario-bloques.csv): 1.396 bloques de código candidatos (cadenas y plantillas HTML). Sirve para localizar y extraer los textos a claves de i18n.
- [`inventario-resumen.json`](inventario-resumen.json): totales por archivo y por área.
- [`IMPLEMENTACION.md`](IMPLEMENTACION.md): estado de la fase 1 (piloto) y lo que queda pendiente.

Las columnas `texto_en` y `estado` están vacías o en `pendiente` para trabajar sobre ellas. El inventario es una estimación extraída del código; al pasar los textos a claves de idioma, algunos se unirán o separarán.
