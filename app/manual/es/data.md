# Importar y combinar datos

Todo empieza por los archivos que exportas de una base de datos. Bib-a-Viz los lee en tu ordenador, reconoce de qué base vienen y los combina en un único conjunto sin duplicados.

## Qué archivos lee

| Base de datos | Lo que conviene exportar |
|---|---|
| Web of Science | El registro completo con las referencias citadas, en un archivo de texto |
| Scopus | Un CSV con toda la información, incluidas las referencias |
| OpenAlex | El CSV o el JSON de su web, o una búsqueda hecha desde la propia aplicación |
| Otras | RIS y BibTeX, que traen menos campos |

Exporta siempre el registro completo. Lo que no se exporta no se puede analizar después, y sin las referencias no hay redes de citación. En la ventana de importar, **Cómo exportar de cada base** lo explica paso a paso.

## Importar

1. En un proyecto, abre **Fuentes** y pulsa **Añadir datos**.
2. Suelta los archivos en la ventana, o haz clic para elegirlos. Puedes mezclar varias bases. Los archivos grandes se leen por trozos y una barra enseña cuánto falta.
3. Pulsa **Continuar**. El asistente enseña los duplicados que ha encontrado y pregunta lo que no puede decidir solo.
4. Pulsa **Importar**.

Los archivos se leen en tu ordenador y no se envían a ningún servidor. Un proyecto guarda además una copia de cada uno, para poder volver a ellos.

## Duplicados y prioridad

Un mismo documento suele estar en varias bases. Los registros con el mismo DOI se fusionan siempre. Para los que no tienen DOI, **Comparar también por título** une los que comparten título, año y primer autor, y **Solo por DOI** los deja separados.

Cuando hay más de una base, el paso **Prioridad** pregunta cuál manda. La primera aporta el título, el año, la fuente, el tipo, los autores, las afiliaciones y las palabras clave de autor, y las demás rellenan huecos. Las citas de cada base se conservan por separado, porque no cuentan lo mismo.

Al terminar, **Solapamiento entre bases de datos** enseña cuánto comparten unas con otras.

## Buscar en OpenAlex sin salir

Si no tienes archivo, **Buscar en OpenAlex** trae los registros directamente. La búsqueda se monta por pestañas, que son **Términos**, **Personas**, **Revistas y fuentes**, **Instituciones**, **Topics** y **Filtros**. Las pestañas se combinan entre sí con AND, y dentro de cada una decides si sus entradas se suman, si deben cumplirse todas o si se excluyen.

Antes de traer nada se ve cuántos trabajos devuelve la búsqueda, y la consulta exacta queda anotada en el registro de decisiones. Escribe los términos en inglés, que es el idioma en el que OpenAlex indexa casi todo.

## La sección Fuentes

![La sección Fuentes, con el archivo importado y el conjunto combinado](../img/es/sources.webp)

**Archivos importados** lista cada archivo con su base y sus registros. **Conjunto combinado** dice cuántos registros únicos quedan y cuántos aporta cada base.

**Registro de decisiones** anota todo lo que cambia el conjunto, con los registros que quedan después de cada paso. Es lo que te permitirá contar en un trabajo cómo se construyeron los datos.

**Restablecer…** devuelve el conjunto a como se importó.

## La hoja de datos

**Hoja de datos** enseña el conjunto como una tabla, con un registro por fila.

- El buscador mira en toda la hoja o solo en el campo que elijas en el desplegable.
- **Columnas** decide qué campos se ven.
- Un clic en una cabecera ordena por ese campo.
- Un clic en el número de una fila abre el registro entero, con la base de la que procede cada dato.
- Un doble clic en una celda la deja editar. Lo que corrijas a mano no se toca al cambiar la prioridad entre bases.
- **Exportar a CSV** guarda el conjunto ya combinado y limpio.
