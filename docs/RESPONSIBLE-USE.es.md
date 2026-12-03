# Uso responsable (DORA y CoARA)

[English](RESPONSIBLE-USE.md) | Español | [Volver al README](../README.es.md)

Bib-a-Viz se ha diseñado conforme a la Declaración de San Francisco sobre la Evaluación de la Investigación (DORA, 2012) y al Acuerdo sobre la Reforma de la Evaluación de la Investigación (CoARA, 2022). Es una declaración de diseño, no una adhesión ni una certificación. Dice qué cubre cada decisión y qué queda fuera, porque el uso responsable depende al final de quien analiza.

<p align="center"><img src="img/notice.png" width="760" alt="Aviso con el que empieza el análisis guiado, sobre lo que una herramienta así no da"></p>

| Punto | Qué pide | Qué hace Bib-a-Viz | Qué queda fuera | Estado |
|---|---|---|---|---|
| DORA 1 | No usar métricas de revista, como el factor de impacto, para valorar artículos o personas. | No calcula ni importa métricas de revista (factor de impacto, cuartiles, SJR, CiteScore). Una revista puede describirse como una unidad más, por lo que publica y lo que se cita dentro del conjunto, pero su valor no se traslada a sus artículos ni a quien los firma. | — | Cubierto |
| DORA 3, 5 | Considerar todos los resultados de investigación, también datos y software, y medidas de impacto variadas, incluidas las cualitativas. | Trabaja con todos los tipos documentales que traen las bases de datos y permite describirlos por separado. | Solo ve lo que está indexado y solo mide citas. No recoge la influencia en políticas o en la práctica ni ningún indicador cualitativo. | En parte |
| DORA 11 | Ser abiertos y transparentes con los datos y los métodos de cada indicador. | Código abierto, métodos implementados a partir de sus publicaciones y citados, registro de decisiones y una ficha de método que acompaña por defecto a cada figura exportada. | — | Cubierto |
| DORA 12 | Ofrecer los datos con una licencia que permita reutilizarlos y con acceso por programa. | Cada proyecto es una carpeta de archivos de texto que se leen sin la aplicación. | La licencia de los datos es la de su base de origen. Los de OpenAlex son CC0, mientras que Web of Science y Scopus tienen condiciones propias que Bib-a-Viz no puede cambiar. | En parte |
| DORA 13 | Dejar claro que no se tolera la manipulación de los indicadores y decir cómo se combate. | — | No detecta autocitas, citas coercitivas ni otras formas de manipulación. Quien analiza debe vigilarlas por su cuenta. | No lo cubre |
| DORA 14 | Tener en cuenta el tipo de documento y el área al usar, agregar o comparar indicadores. | Avisa cuando se comparan unidades con citas en bruto y propone antes el FWCI y el percentil de OpenAlex, normalizados por campo, año y tipo. Permite filtrar y desglosar por tipo documental. | Si el conjunto no tiene esos indicadores, las citas siguen sin normalizar y la figura lo advierte. | En parte |
| DORA 15, 17, 18 | Valorar por el contenido científico y no por indicadores de publicación, y promover buenas prácticas. | Cuando la unidad de análisis son personas, una nota fija recuerda que la figura describe un conjunto y no evalúa a nadie. El análisis guiado empieza con un aviso de que un indicador no mide la calidad de un trabajo ni el mérito de una persona. | No puede impedir un mal uso de las figuras una vez exportadas. | En parte |
| CoARA 1 | Reconocer la diversidad de contribuciones y de carreras. | Describe cualquier tipo de resultado indexado, no solo artículos. | No ve la docencia, la mentoría, la revisión por pares, la gestión de datos ni el resto de contribuciones que no dejan registro bibliográfico. | En parte |
| CoARA 2 | Basar la evaluación en el juicio cualitativo, con la revisión por pares en el centro y un uso responsable de los indicadores. | Los indicadores se presentan como apoyo. El análisis guiado empieza recordando que un indicador no decide, y las figuras que comparan personas llevan una nota que lo repite. | La evaluación cualitativa queda fuera de la aplicación. | En parte |
| CoARA 3 | Abandonar los usos inadecuados de las métricas de revista y de publicación, en particular del factor de impacto y del índice h. | No hay métricas de revista y el índice h se ha retirado. Los recuentos de documentos y citas por autor siguen disponibles para describir, con el aviso de que por sí solos no miden calidad ni impacto. | — | Cubierto |
| CoARA 4 | Evitar los rankings de organizaciones en la evaluación. | No usa ni reproduce rankings internacionales de universidades, y los consejos advierten de que una lista ordenada de instituciones no debe trasladarse a personas, equipos o unidades. | Sigue siendo posible ordenar instituciones por un indicador. Es una descripción de un conjunto concreto, no un ranking de calidad. | En parte |

En la práctica esto se traduce en cuatro cosas que se ven al trabajar.

- **Sin métricas de revista y sin índice h.** No están entre los indicadores. Una visualización
  guardada con el índice h muestra un aviso en lugar de dibujarse.
- **Aviso al comparar personas.** Cuando la unidad de análisis son autores, una nota fija recuerda
  que la figura describe un conjunto y no evalúa a nadie.
- **Citas con contexto.** Si se comparan unidades con citas en bruto y el conjunto tiene FWCI y
  percentil, se proponen antes, y son lo que se sugiere en las figuras nuevas.
- **Aviso y ficha de método.** El análisis guiado empieza con un aviso breve. Una herramienta
  así da en dos clics figuras que parecen resultados, y el aviso recuerda que una figura sin
  pregunta dice poco, que un indicador no decide y que todo sale de los datos. No se pregunta
  para qué se va a usar el análisis, porque vale cualquier uso. Cada figura se exporta por
  defecto con una ficha que recoge fuentes, indicadores, método, límites y decisiones registradas.

Los números remiten a las recomendaciones de la [Declaración de San Francisco sobre la Evaluación
de la Investigación](https://sfdora.org/read/) (2012) y a los compromisos del [Acuerdo sobre la
Reforma de la Evaluación de la Investigación](https://coara.org/agreement/the-agreement-full-text/) (CoARA, 2022).

La declaración vive en `app/js/data/responsible.js`, de donde la toma la aplicación, y esta tabla
se copia de ahí.
