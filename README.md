# Bib-a-Viz

**Análisis bibliométricos con cabeza, de los datos a una figura clara, tomando tú cada decisión.**

> **Versión beta.** Bib-a-Viz es una herramienta a medida que EC3metrics está diseñando a partir
> de su experiencia en bibliometría. Mientras se verifica que todo funciona y se completan las
> pruebas sigue en fase beta, así que puede contener errores y sus funciones pueden cambiar.
> Contrasta los resultados antes de usarlos o publicarlos. Para cualquier duda o sugerencia,
> <info@ec3metrics.com>.

Bib-a-Viz es una aplicación de escritorio de código abierto para procesar datos bibliográficos y
construir visualizaciones bibliométricas de forma rápida, guiada y muy visual. Sirve tanto a
quien empieza como a quien ya domina estos análisis, porque propone, avisa y explica, pero no
decide por ti.

*(English summary [below](#english).)*

## Tres formas de trabajar

| Modo | Para qué |
|---|---|
| **Análisis guiado** | Parte de lo que quieres saber. Cuatro pasos —propósito, datos, revisión y visualización— que preguntan una cosa cada vez y se cierran con un resumen de lo decidido. Describes el tema con tus palabras y de ahí salen los conceptos y una primera estrategia de búsqueda para Web of Science, Scopus y OpenAlex. Según el tipo de documento, las áreas y la exhaustividad que busques, indica qué fuentes son prioritarias y cuáles complementarias, y al final propone las visualizaciones que responden a tu objetivo. Empieza con un aviso sobre los dos malos usos que la bibliometría no sostiene, que son publicar descripciones sin pregunta y decidir a partir de indicadores. |
| **Proyecto** | El modo completo. Una carpeta por proyecto con una zona de **datos** (fuentes, hoja de datos, resumen, problemas, limpieza, enriquecimiento) y tantas **visualizaciones** como necesites, en pestañas ligadas a los datos. |
| **Visualización rápida** | A tiro hecho. Importar, revisar lo mínimo, elegir una visualización y exportarla. Se puede convertir en proyecto en cualquier momento. |

## Datos

- **Importación** de Web of Science (tabulado o texto plano), Scopus (CSV), OpenAlex (CSV o JSON),
  RIS, BibTeX y CSV genérico, y **recuperación desde la API de OpenAlex**, por términos (en
  título, resumen y palabras clave, solo en título o en el texto completo), por persona y por
  topic, y acotando por periodo, idioma, tipo documental, tipo de fuente y fuentes del núcleo
  de CWTS o de DOAJ. La consulta exacta queda anotada en el registro de decisiones.
- **Combinación de bases de datos** en un formato único. El asistente pregunta lo que no puede
  decidir por ti.
  - *Duplicados*, siempre por DOI y opcionalmente por título normalizado (minúsculas, sin acentos
    ni puntuación) + año ± 1 + primer autor. Nunca fusiona por título dos registros de la misma
    base, ni un artículo con la comunicación o el preprint que lo precedió. Esos casos se listan
    como «posibles versiones» para que decidas. Un registro que llega otra vez de la misma base
    (el mismo archivo, o una descarga más reciente de la misma búsqueda) se reconoce por el
    identificador que le da esa base, de modo que no se duplica aunque no tenga DOI.
  - *Prioridad*, es decir, qué base manda para título, año, fuente, tipo, autores, afiliaciones y palabras
    clave. Los valores de las demás se conservan y la prioridad se puede cambiar después.
  - *Lo que no se elige*. Las citas (WoS, Scopus, OpenAlex), los identificadores, las referencias
    y las clasificaciones de cada base se guardan por separado.
- **Hoja de datos** editable, con búsqueda, orden, columnas configurables y deshacer. El icono de
  cada columna dice qué tipo de dato guarda (texto, número, lista, categoría, año, país o
  identificador), avisa de los valores que no encajan, como un año imposible o varias palabras
  clave unidas en una, y ofrece corregirlos.
- **Volver atrás.** Deshacer revierte el último cambio hecho en los datos desde que se abrió el
  proyecto, y Restablecer los devuelve a como quedaron al importarlos, leyendo otra vez los
  archivos originales que el proyecto guarda. Se descartan limpieza, ediciones, fusiones,
  registros eliminados, enriquecimiento y género; se conservan las visualizaciones y el registro.
- **Resumen** con las cifras clave del conjunto, entre ellas los autores y afiliaciones con
  posibles variantes de nombre, y con facetas que se añaden y se quitan a gusto. Cada faceta
  cuenta o agrega una variable, y también se pueden pedir agregados de las columnas numéricas.
- **Problemas** como campos vacíos, año en curso incompleto, tipologías menores, citas de bases
  mezcladas, falta de referencias o variantes de nombres, con su efecto sobre cada análisis.
- **Limpieza** en tres grupos, que son normalizar las variantes de autores, instituciones,
  palabras clave y fuentes, filtrar por tipos documentales, tipos de fuente y periodo, y revisar
  las posibles versiones del mismo trabajo. Por tipo
  documental, por tipo de fuente (revista, congreso, libro, repositorio…) y por periodo se puede
  tanto quedarse con lo marcado como eliminarlo. Cada tipo documental enseña en qué tipos de
  fuente está, lo que deja ver el ruido de OpenAlex, que trae como artículos muchas copias,
  preprints y datos depositados en repositorios. El tipo de fuente se lee de Web of Science y
  de OpenAlex, y donde la base de datos no lo indica se deduce del nombre de la fuente y del
  tipo documental. Un filtro no borra nada. Aparta los registros, queda a la vista con
  los que deja fuera y se puede quitar en cualquier momento, también al reabrir el proyecto.
  Todo queda en un **registro de decisiones**, que anota cuántos registros quedan en el
  conjunto después de cada una.
- **Enriquecimiento** opcional con servicios abiertos, tanto OpenAlex (temática, FWCI, percentil,
  campos vacíos, referencias) como la geolocalización de instituciones (OpenAlex/ROR y, si se pide,
  OpenStreetMap).
- **Autocitas** estimadas sobre el total de citas de cada documento, a partir de las referencias
  de los propios registros y sin conexión a internet. Se elige qué cuenta como autocita, sea
  compartir autor, institución, país o fuente, o cualquier cita que llegue desde el conjunto.
- **Género inferido** de los autores a partir del nombre de pila, con el World Gender-Name
  Dictionary 2.0 de la OMPI, que va incluido (no se envía nada a internet), y respaldo opcional
  de genderize.io. Se puede revisar y corregir autor por autor. Véase *Métodos*.

## Visualizaciones

Se construyen arrastrando campos a las zonas del gráfico (ejes, tamaño, color, desglose) o a la
propia figura. Una figura nueva nace vacía y dice qué le falta, también las que aconseja el
análisis guiado, porque lo que importa es decidir qué se mide, a qué nivel y con qué indicador.
Lo que encaja con los datos se sugiere, pero no se coloca solo. Si la zona ya tiene un campo, el
que se suelta lo sustituye, y cualquier zona se puede vaciar. Cada zona está donde el gráfico
dibuja lo que contiene, con el eje Y en vertical a la izquierda, el eje X debajo y el color y el
tamaño arriba, junto a la leyenda. Los campos se ordenan como
en la bibliografía del autor, primero la **dimensión** (producción científica, impacto
científico, colaboración, impacto social, acceso abierto, liderazgo y género inferido), después
el **nivel de análisis** y por último los **indicadores** de esa dimensión. Los niveles van
agrupados por lo que responden (quién, dónde se publica, sobre qué, documento a documento) y
son los mismos, en el mismo orden, en todos los gráficos que comparan unidades. Los indicadores
de un mismo tipo se reúnen bajo una categoría, como las citas, el impacto normalizado o las
autocitas. El resto de opciones vive en un panel lateral que puede
quedarse cerrado. Cada tipo incluye **consejos** de uso y lectura.

| Familia | Tipos |
|---|---|
| Evolución y tendencias | barras por año, líneas y puntos, áreas apiladas, flujo (streamgraph), ranking en el tiempo, mapa de calor temporal |
| Comparativas y benchmarking | dispersión, piruleta, barras ordenadas, mancuernas, mapa de calor, pendientes entre dos periodos |
| Distribuciones | histograma, cajas, densidad, treemap, curva de concentración (Lorenz/Gini), composición, pictograma de personas, solapamiento entre bases de datos |
| Análisis de redes | colaboración, mapa temático de coocurrencia, citación directa, cocitación, emparejamiento bibliográfico; con cuatro disposiciones, clústeres de Leiden o Louvain, clústeres con nombre editable y escrito en su color sobre el mapa, que pueden tomarse como unidad (red de clústeres y diagrama de dispersión), centralidades, nodos que se separan o se dejan solapar y opacidad regulable |
| Mapa geográfico | coropletas, burbujas, colaboración entre países, instituciones geolocalizadas |
| Tablas | tabla de indicadores con barras y tendencia |

Todas las opciones de análisis y niveles se muestran siempre. En la esquina de cada una figura
el porcentaje de registros que tiene los datos que necesita, y las que no pueden construirse
con el conjunto aparecen atenuadas con el motivo.

Líneas de referencia (media, mediana o valor), color según la referencia, etiquetas automáticas,
todas, ninguna o a mano (clic en un punto), anotaciones arrastrables, filtros por periodo, tipo
y base de datos, escalas logarítmicas, paletas propias y degradados (Bib-a-Viz, Viridis, Zissou,
blanco–rojo, blanco–azul) y colores personalizados. El tamaño del texto y el de los puntos se
regulan por separado, las etiquetas van en letra normal y el título, la fuente y las etiquetas
se pueden poner en negrita. Las escalas de tamaño se leen siempre en círculos concéntricos.
Exportación a **SVG**, **PNG** (doble y
cuádruple resolución) y CSV. Junto a la figura se guarda por defecto una **ficha de método**, un
texto en Markdown con las fuentes, los indicadores, el método y los límites, que se puede
desmarcar en el menú de exportación. La interfaz tiene **modo día y modo noche**; las figuras se exportan
siempre sobre fondo claro salvo que se pida lo contrario.

Los indicadores disponibles son documentos (recuento completo y fraccionado), citas por base de datos,
citas por documento, % sin citas, FWCI y % en el top 10 % (OpenAlex), % en acceso
abierto, % de colaboración internacional, autores por documento, primer/último año y año medio.
Con las autocitas calculadas se añaden las citas desde el conjunto y el % de autocitas, y en
el nivel de autores, los documentos y el porcentaje firmados en primer lugar.

Con el género inferido se añaden el **% de autorías de mujeres** y el **% de autorías sin género
determinado** (para cualquier unidad, sean países, instituciones, revistas, temas o años), el género
como color de los autores y en las redes de coautoría, y tres desgloses de los documentos, que son el
género de la primera autoría, el de la última y la composición del equipo (solo mujeres, mixto, solo
hombres). Los colores son violeta y verde, no rosa y azul.

## Instalar y ejecutar

**En el navegador.** Bib-a-Viz se puede usar sin instalar nada en
<https://wences91.github.io/bibaviz/>. Los datos se procesan en tu navegador y no salen de tu
ordenador. Los proyectos se guardan dentro del propio navegador y no en una carpeta, así que
para trabajar con carpetas de proyecto hace falta la aplicación de escritorio.

**Usuarios.** Descarga el instalador de tu sistema (`.dmg` en macOS, `.exe` en Windows,
`.AppImage` en Linux) y ábrelo. No necesita nada más. En macOS, al no estar firmada con un
certificado de desarrollador, la primera vez hay que abrirla con clic derecho → *Abrir*.

**Desde el código** (Node.js 20 o posterior). El código está en
<https://github.com/Wences91/bibaviz>, donde se recogen también los errores y las propuestas de
mejora.

```bash
git clone https://github.com/Wences91/bibaviz.git
```

```bash
npm install
```

```bash
npm start
```

```bash
npm run dist
```

Si el repositorio está en una carpeta sincronizada (OneDrive, Dropbox…), usa
`scripts/desktop.sh run` y `scripts/desktop.sh package mac`, que instalan las dependencias y
generan los instaladores en `~/.bibaviz-dev/dist`, fuera de la carpeta sincronizada. Al generar
unos nuevos, los anteriores pasan a `~/.bibaviz-dev/dist-historial`.

La interfaz no tiene paso de compilación, son módulos ES en `app/`. Para trabajar en ella con
un navegador ejecuta `npm run web` (en Windows, `python scripts/dev-server.py 8791`) y abre
<http://127.0.0.1:8791/app/>. Las pruebas de la capa de
datos, del género inferido y de los algoritmos de redes (contra resultados publicados) se lanzan
con `npm test`.

## La carpeta de un proyecto

```
mi-proyecto/
  bibaviz.json         ajustes, fuentes, reglas de limpieza y registro de decisiones
  README.md            descripción legible de cómo se construyó el conjunto de datos
  data/records.jsonl   el conjunto unificado, un registro por línea
  data/removed.jsonl   los registros que apartan los filtros de limpieza, para poder quitarlos
  sources/             copia intacta de los archivos importados
  views/<id>.json      un archivo por visualización
  exports/             figuras y tablas exportadas
```

Todo son archivos de texto que se pueden versionar con Git y leer sin Bib-a-Viz.

## Privacidad

Los archivos se procesan en tu ordenador. La aplicación solo se conecta a internet cuando lo
pides —recuperación o enriquecimiento— y únicamente con los datos imprescindibles (términos de
búsqueda, DOI, nombres de instituciones) a `api.openalex.org`, `api.ror.org` y
`nominatim.openstreetmap.org`. La inferencia de género se hace en local; solo si activas el
respaldo se envían a `api.genderize.io` los nombres de pila no resueltos (sin apellidos) y el
código de país.

## Uso responsable (DORA y CoARA)

Bib-a-Viz se ha diseñado conforme a la Declaración de San Francisco sobre la Evaluación de la Investigación (DORA, 2012) y al Acuerdo sobre la Reforma de la Evaluación de la Investigación (CoARA, 2022). Es una declaración de diseño, no una adhesión ni una certificación. Dice qué cubre cada decisión y qué queda fuera, porque el uso responsable depende al final de quien analiza.

| Punto | Qué pide | Qué hace Bib-a-Viz | Qué queda fuera | Estado |
|---|---|---|---|---|
| DORA 1 | No usar métricas de revista, como el factor de impacto, para valorar artículos o personas. | No calcula ni importa métricas de revista (factor de impacto, cuartiles, SJR, CiteScore). Una revista puede describirse como una unidad más, por lo que publica y lo que se cita dentro del conjunto, pero su valor no se traslada a sus artículos ni a quien los firma. | — | Cubierto |
| DORA 3, 5 | Considerar todos los resultados de investigación, también datos y software, y medidas de impacto variadas, incluidas las cualitativas. | Trabaja con todos los tipos documentales que traen las bases de datos y permite describirlos por separado. | Solo ve lo que está indexado y solo mide citas. No recoge la influencia en políticas o en la práctica ni ningún indicador cualitativo. | En parte |
| DORA 11 | Ser abiertos y transparentes con los datos y los métodos de cada indicador. | Código abierto, métodos implementados a partir de sus publicaciones y citados, registro de decisiones y una ficha de método que acompaña por defecto a cada figura exportada. | — | Cubierto |
| DORA 12 | Ofrecer los datos con una licencia que permita reutilizarlos y con acceso por programa. | Cada proyecto es una carpeta de archivos de texto que se leen sin la aplicación. | La licencia de los datos es la de su base de origen. Los de OpenAlex son CC0, mientras que Web of Science y Scopus tienen condiciones propias que Bib-a-Viz no puede cambiar. | En parte |
| DORA 13 | Dejar claro que no se tolera la manipulación de los indicadores y decir cómo se combate. | — | No detecta autocitas, citas coercitivas ni otras formas de manipulación. Quien analiza debe vigilarlas por su cuenta. | No lo cubre |
| DORA 14 | Tener en cuenta el tipo de documento y el área al usar, agregar o comparar indicadores. | Avisa cuando se comparan unidades con citas en bruto y propone antes el FWCI y el percentil de OpenAlex, normalizados por campo, año y tipo. Permite filtrar y desglosar por tipo documental. | Si el conjunto no tiene esos indicadores, las citas siguen sin normalizar y la figura lo advierte. | En parte |
| DORA 15, 17, 18 | Valorar por el contenido científico y no por indicadores de publicación, y promover buenas prácticas. | Cuando la unidad de análisis son personas, una nota fija recuerda que la figura describe un conjunto y no evalúa a nadie. El análisis guiado pregunta para qué se va a usar el resultado. | No puede impedir un mal uso de las figuras una vez exportadas. | En parte |
| CoARA 1 | Reconocer la diversidad de contribuciones y de carreras. | Describe cualquier tipo de resultado indexado, no solo artículos. | No ve la docencia, la mentoría, la revisión por pares, la gestión de datos ni el resto de contribuciones que no dejan registro bibliográfico. | En parte |
| CoARA 2 | Basar la evaluación en el juicio cualitativo, con la revisión por pares en el centro y un uso responsable de los indicadores. | Los indicadores se presentan como apoyo. Si se declara que el análisis servirá a una evaluación, cada figura recuerda que acompañan al juicio experto y no lo sustituyen. | La evaluación cualitativa queda fuera de la aplicación. | En parte |
| CoARA 3 | Abandonar los usos inadecuados de las métricas de revista y de publicación, en particular del factor de impacto y del índice h. | No hay métricas de revista y el índice h se ha retirado. Los recuentos de documentos y citas por autor siguen disponibles para describir, con el aviso de que por sí solos no miden calidad ni impacto. | — | Cubierto |
| CoARA 4 | Evitar los rankings de organizaciones en la evaluación. | No usa ni reproduce rankings internacionales de universidades, y los consejos advierten de que una lista ordenada de instituciones no debe trasladarse a personas, equipos o unidades. | Sigue siendo posible ordenar instituciones por un indicador. Es una descripción de un conjunto concreto, no un ranking de calidad. | En parte |

En la práctica esto se traduce en cuatro cosas que se ven al trabajar.

- **Sin métricas de revista y sin índice h.** No están entre los indicadores. Una visualización
  guardada con el índice h muestra un aviso en lugar de dibujarse.
- **Aviso al comparar personas.** Cuando la unidad de análisis son autores, una nota fija recuerda
  que la figura describe un conjunto y no evalúa a nadie.
- **Citas con contexto.** Si se comparan unidades con citas en bruto y el conjunto tiene FWCI y
  percentil, se proponen antes, y son lo que se sugiere en las figuras nuevas.
- **Finalidad y ficha de método.** El análisis guiado empieza recordando los dos malos usos y
  pregunta para qué se va a usar el resultado, sea explorar y localizar lecturas, conocer un
  campo, describir la actividad de una institución o apoyar una evaluación. El método vale en
  los cuatro casos y lo que cambia es lo que conviene cuidar. Cada figura se exporta por defecto
  con una ficha que recoge fuentes, indicadores, método, límites y decisiones registradas.

Los números remiten a las recomendaciones de la [Declaración de San Francisco sobre la Evaluación
de la Investigación](https://sfdora.org/read/) (2012) y a los compromisos del [Acuerdo sobre la
Reforma de la Evaluación de la Investigación](https://coara.org/agreement/the-agreement-full-text/) (CoARA, 2022).

## Métodos

- **Disposición de las redes.** Cuatro algoritmos, elegibles en las opciones. Son la técnica de mapeo VOS
  (van Eck, Waltman, Dekker y van den Berg, 2010; Waltman, van Eck y Noyons, 2010), el modelo de
  energía LinLog con repulsión ponderada por el grado (Noack, 2007, 2009), ForceAtlas2 (Jacomy,
  Venturini, Heymann y Bastian, 2014) y Fruchterman–Reingold (1991). Los modelos de energía y
  las leyes de fuerza son los de las publicaciones; es propio de Bib-a-Viz el método de
  minimización de VOS y LinLog, el escalado de los pesos a media 1 y el tratamiento de las redes
  que no son conexas, que esos métodos no definen. En ellas cada componente se dispone por
  separado, con un área proporcional a su número de nodos, y las menores se colocan alrededor
  de la mayor, en columnas a sus lados o en filas encima y debajo si es muy alargada, de modo
  que la distancia entre componentes no significa nada. Las
  opciones permiten quedarse solo con la componente principal. Al cambiar de disposición los
  nodos viajan en pantalla desde donde estaban hasta su nuevo sitio; el resultado es el mismo
  con la misma semilla. Los enlaces se normalizan por fuerza de asociación (van Eck y Waltman,
  2009) y el recuento puede ser completo o fraccionado (Perianes-Rodríguez, Waltman y van Eck,
  2016).
- **Clústeres de las redes.** Algoritmo de Leiden (Traag, Waltman y van Eck, 2019) o de Louvain
  (Blondel, Guillaume, Lambiotte y Lefebvre, 2008), sobre la modularidad con parámetro de
  resolución (Newman y Girvan, 2004; Reichardt y Bornholdt, 2006) o, con los enlaces
  normalizados, sobre su equivalente para la técnica VOS (Waltman, van Eck y Noyons, 2010). Se
  repiten con varios arranques aleatorios y se conserva la mejor partición. Siempre se muestra
  la **modularidad Q** estándar (resolución 1, pesos originales). El tamaño mínimo de clúster
  es un paso posterior, ajeno a los algoritmos, en el que los clústeres menores se fusionan con el
  vecino al que están más enlazados. Comprobado con la red del club de kárate de Zachary, donde ambos
  alcanzan el óptimo conocido, Q = 0,4198 con cuatro clústeres.
- **Clústeres como unidad.** Sobre la red, el selector «Unidad» pasa de los elementos a los
  clústeres, que entonces son la unidad de análisis. Pueden verse como red de clústeres, donde
  el valor de cada nodo es el total, la media, la mediana o el número de sus elementos y el de
  cada enlace, la suma, la media o la mediana de los enlaces existentes entre los miembros de
  ambos, o como diagrama de dispersión. Por defecto este es el diagrama estratégico del análisis
  de palabras asociadas (Callon, Courtial y Laville, 1991), con la centralidad (suma del peso de
  los enlaces con otros clústeres) frente a la densidad (suma del peso de los enlaces internos
  por elemento), sobre los enlaces tal como estén normalizados, y las medianas como referencia.
  Cada clúster lleva el nombre de sus dos elementos principales hasta que se le escribe otro,
  que pasa a la leyenda, al mapa, al diagrama y a los datos exportados.
- **Centralidad en las redes.** Grado y fuerza (Freeman, 1978; Barrat et al., 2004), intermediación
  (Freeman, 1977) con el algoritmo de Brandes (2001) sobre caminos más cortos no ponderados,
  cercanía armónica (Marchiori y Latora, 2000) y vector propio (Bonacich, 1972) sobre los pesos
  de los enlaces. La red se trata como no dirigida.
- **Referencias citadas.** Cada base escribe las referencias a su manera. Cuando los datos traen
  listas de varias, antes de generar una red de citación, cocitación o emparejamiento se abre una
  ventana que dice cuántos documentos tienen referencias en cada base, cuántos en varias a la
  vez y cuántas referencias se repetirían si las listas se mezclaran sin más, y deja elegir una
  base, varias o todas. La citación directa puede leerlas todas sin contar nada dos veces,
  porque cada referencia se busca entre los documentos del conjunto (por DOI, por el
  identificador de OpenAlex, por primer autor, año, volumen y página en Web of Science o por
  título y año en Scopus). En la cocitación y el emparejamiento, por defecto con una sola base,
  al elegir varias cada documento aporta una única lista, la de la base con más prioridad, y
  entre listas de bases distintas una referencia solo se reconoce como la misma por su DOI o
  por ser un documento del conjunto. Los enlaces de la citación directa son dirigidos, del
  documento que cita al citado, y se dibujan con punta de flecha. En el emparejamiento de autores, fuentes,
  instituciones o países un documento nunca se empareja consigo mismo, así que dos autores no
  quedan unidos por las referencias del trabajo que firman juntos.
- **Tipografía y leyendas.** Los títulos de las figuras y de la interfaz van en Source Serif 4
  (Adobe, licencia OFL), incluida en la aplicación; el resto de cada figura sigue en Helvetica o
  Arial, como piden las revistas. En el PNG la tipografía viaja dentro de la imagen; en el SVG
  se nombra y, si no está instalada, el programa que lo abra usará otra serif. En las redes el
  color se explica arriba, centrado, y el tamaño abajo a la derecha, con círculos concéntricos.
- **Color.** La paleta categórica se validó con simulación de daltonismo (protanopia y
  deuteranopia; Machado, Oliveira y Fernandes, 2009) en modo día y en modo noche; se asigna en
  orden fijo y, a partir del noveno elemento, se agrupa en «Otros».

- **Género inferido.** Para cada autor se toma el nombre de pila (se ignoran las iniciales) y
  se busca en el World Gender-Name Dictionary 2.0 (Raffo, 2021; Lax Martínez et al., 2021)
  junto con su país más frecuente; si el diccionario no tiene datos para ese país, se combinan
  los países donde el nombre aparece. Solo se asigna un género cuando su peso alcanza el umbral
  (0,90 por defecto, como en el CWTS Leiden Ranking); el resto queda «sin determinar». El
  porcentaje de autorías de mujeres se calcula sobre las autorías de género determinado
  (equivalente a PA(F|MF)) y se acompaña siempre del porcentaje sin determinar (PA(unknown)).
  Es una estimación estadística y binaria a partir de nombres, no la identidad de género de
  nadie. No reconoce a las personas no binarias, acierta menos con los nombres de algunos
  orígenes y no dice nada de quien firma con iniciales (Santamaría y Mihaljević, 2018;
  Mihaljević et al., 2019; Lockhart, King y Munsch, 2023). Sirve para describir conjuntos, no
  para etiquetar a personas. El diccionario compacto se genera con
  `scripts/build_gender_dict.py`.

- **Autocitas.** Cada documento tiene un total de citas, el que da su base de datos. Las que
  llegan desde otros documentos del conjunto se pueden ver, con el mismo emparejamiento de
  referencias que usa la red de citación, y de ellas cuentan como autocita las que cumplen un
  criterio. Por defecto es compartir algún autor, la autocita de autor (Aksnes, 2003; Glänzel,
  Thijs y Schlemmer, 2004). También puede ser compartir institución, país o fuente, o cualquier
  cita que llegue desde el conjunto, para cuando este es la producción de una persona, un grupo,
  una institución o una revista. El porcentaje de autocitas es autocitas entre citas totales.
  Es un mínimo, porque no se ven las autocitas de documentos que no están en el conjunto, y la
  estimación mejora cuanto más completa esté en él la producción de quien se estudia. Los
  nombres se comparan tal como están escritos, por lo que conviene unificar antes las
  variantes. Citarse es habitual y legítimo, y la cifra por sí sola no indica una mala práctica.
- **Dimensiones de los indicadores.** Cada indicador pertenece a una de las dimensiones que
  distingue Arroyo-Machado (2024) en *Fuentes bibliométricas*, que son producción científica,
  impacto científico, colaboración, impacto social, acceso abierto y liderazgo, a las que se suma
  el género inferido. El impacto social figura atenuado porque necesita altmétricas, que la
  aplicación todavía no recoge.

## Trabajos en los que se basa

Bib-a-Viz nace de los cursos, notas y publicaciones de su autor sobre cómo plantear y hacer un
análisis bibliométrico. De ellos proceden el análisis guiado, los avisos sobre los datos y los
consejos de cada visualización.

- Arroyo-Machado, W. (2026). *Bibliometría con cabeza: análisis riguroso vs. bibliometría pop*.
  Taller #YosigoUGR, 20 de febrero de 2026. HackMD. <https://hackmd.io/@Wences/bibliometria_pop>
- Arroyo-Machado, W. (2021). *Cómo no hacer un análisis bibliométrico*. Curso #YoSigoPublicando,
  29 de octubre de 2021. Zenodo. <https://doi.org/10.5281/zenodo.5624316>
- Arroyo-Machado, W. (2025). Minimalismo bibliométrico: contra el abuso y la banalización de las
  métricas. *Anuario ThinkEPI*, 19, e19a06. <https://doi.org/10.3145/thinkepi.2025.e19a06>
- Arroyo-Machado, W. (2024). *Fuentes bibliométricas: guía práctica de selección y uso*. Editorial
  UOC. Borrador del manuscrito en Zenodo. <https://doi.org/10.5281/zenodo.15873669>
- Torres-Salinas, D. y Arroyo-Machado, W. (2026). OpenAlex. Grandeza y cicatrices de un
  Frankenstein bibliográfico. *Anuario ThinkEPI*, 20, e20a12.
  <https://doi.org/10.3145/thinkepi.2026.e20a12>
- Arroyo-Machado, W. y Torres-Salinas, D. (2026). OpenAlex. Del kintsugi bibliográfico al control
  de daños. *Anuario ThinkEPI*, 20, e20a18.
- Arroyo-Machado, W. (2025). *Scientometric tools: Overview and examples*. ESSS, Granada, 10 de
  septiembre de 2025. Zenodo. <https://doi.org/10.5281/zenodo.17090921>
- Arroyo-Machado, W., Torres-Salinas, D. y Robinson-Garcia, N. (2021). Identifying and
  characterizing social media communities: a socio-semantic network approach to altmetrics.
  *Scientometrics*, 126(11), 9267–9289. <https://doi.org/10.1007/s11192-021-04167-8>

## Agradecimientos y recursos

Bib-a-Viz se apoya en el trabajo de otras personas; la lista completa, con sus referencias, está en
*Acerca de* dentro de la aplicación y en [LICENSE-CONTENT.md](LICENSE-CONTENT.md). En particular,
el degradado **Viridis** (van der Walt, Smith y Firing, matplotlib), el degradado **Zissou**
(paquete `wesanderson`, de Karthik Ram y Hadley Wickham), **D3** (Bostock, Ogievetsky y Heer),
la cartografía de **Natural Earth**, los datos y servicios abiertos de **OpenAlex**, **ROR** y
**OpenStreetMap**, el **World Gender-Name Dictionary 2.0** de la OMPI (Raffo, 2021; CC0),
**genderize.io** y la guía de color para datos de género de Lisa Charlotte Muth (Datawrapper,
2018). Si publicas una figura hecha con estas paletas o métodos, cítalos.

## Limitaciones conocidas

- Los lectores se han probado con exportaciones reales pequeñas de WoS, Scopus y OpenAlex; si
  una exportación da problemas, guarda una muestra para corregir el lector.
- **Tamaño.** Probado con conjuntos sintéticos de hasta 100.000 registros (unos 400 MB de
  exportaciones), con lectura y fusión en pocos segundos y alrededor de 1,5 GB de memoria. Los
  proyectos se guardan y se leen por partes, y los gráficos y redes se han dibujado con miles
  de combinaciones aleatorias de opciones sin errores. Por encima de ese tamaño no está
  probado; las redes muestran como máximo 1.000 nodos.
- El CSV de la web de OpenAlex no relaciona cada autor con su institución ni da nombre a las
  referencias (solo identificadores); el JSON de la API es más completo.
- La normalización de nombres es heurística y propone grupos que hay que revisar.
- El género inferido es binario y aproximado; en conjuntos con muchas firmas con iniciales o
  con nombres poco cubiertos por el diccionario, la parte sin determinar puede ser muy alta.
- Los instaladores de Windows y Linux no se han probado todavía; el de macOS no está notarizado.
- Las citas de bases distintas no son comparables entre sí, así que usa las de una sola base para
  comparar.

## Autoría y uso de IA

Bib-a-Viz ha sido **ideada por Wenceslao Arroyo-Machado**, que ha guiado su elaboración mediante
**Claude (modelo Fable 5.2, de Anthropic)**. El diseño, los criterios metodológicos y las
decisiones son del autor; el código ha sido generado con IA bajo su dirección y revisión.

## Cómo citar

Si usas Bib-a-Viz en un trabajo, cita la aplicación con la versión que hayas empleado.

> Arroyo-Machado, W. (2026). *Bib-a-Viz* (versión 0.3.1) [Software]. EC3metrics.

Los métodos y recursos de terceros se citan aparte, con las referencias de *Métodos* y de
*Acerca de*.

## Licencia

Código bajo licencia [MIT](LICENSE). Guías, textos de ayuda, ilustraciones y paletas bajo
[CC BY 4.0](LICENSE-CONTENT.md).

---

<a id="english"></a>

## English

**Bib-a-Viz** is an open-source desktop app to process bibliographic data and build bibliometric
visualisations in a guided, visual way. It imports Web of Science, Scopus, OpenAlex, RIS and
BibTeX files (or retrieves records from the OpenAlex API), merges them into one dataset —
asking how to handle duplicates and which database takes priority, while keeping each
database's citations separately—, flags problems that may affect the analysis, offers basic
cleaning (author, institution, keyword and source variants; document types; possible versions)
and optional enrichment from open services (OpenAlex, ROR, OpenStreetMap). It can also infer
the authors' gender from given names with WIPO's World Gender-Name Dictionary 2.0 (bundled, so
nothing leaves your computer; genderize.io is an optional fallback), which adds the share of
authorships by women, first/last-author gender and team composition to every analysis, plus a
people pictogram — in violet and green rather than pink and blue. It is a binary, statistical
estimate from names, not anyone's gender identity, and is always shown with its undetermined
share.

The data sheet shows the type of each column and flags the values that do not fit it, the summary
is made of key figures and facets you can add or remove, cleaning filters (by document type,
source type and period, keeping or removing what is ticked) set records aside without deleting
them and can be taken away at any time, and self-citations are estimated over each document's
total citations from the records' own references, with a criterion you choose (Aksnes, 2003;
Glänzel, Thijs and Schlemmer, 2004).

The guided analysis opens with a notice on the two misuses bibliometrics does not hold up
(publishing descriptions with no question behind them, and deciding on indicators), turns a
topic described in your own words into concepts and a first search strategy for Web of Science,
Scopus and OpenAlex, and tells which sources are the priority ones and which complementary from
the document type, the areas and the exhaustiveness you are after. The OpenAlex search takes
terms, people and topics, and narrows by type of source, language and CWTS core or DOAJ sources.
The decisions log keeps the exact query and how many records are left after each decision.

Visualisations are built by dragging fields onto the parts of the chart; a new figure starts empty
and says what it still needs, and what fits the data is suggested but never placed on its own.
Fields are arranged by dimension (output, impact, collaboration,
societal impact, open access, leadership and inferred gender), then level of analysis, then
indicators. They cover trends, comparisons,
distributions, network maps (collaboration, co-occurrence, citation, co-citation, bibliographic
coupling; VOS, LinLog, ForceAtlas2 and Fruchterman–Reingold layouts; Leiden or Louvain clusters
with modularity Q; aggregation by cluster; degree, betweenness, closeness and eigenvector
centrality), geographic maps and indicator tables, with reference lines, labels, annotations and
export to SVG/PNG. There are three modes, **Guided analysis**, **Project** (a plain, versionable folder
with data and visualisation tabs) and **Quick viz**. Interface in Spanish and English.

Bib-a-Viz also runs in a browser, with nothing to install, at
<https://wences91.github.io/bibaviz/>. Data are processed in your browser and never leave your
computer, and projects are stored inside the browser rather than in a folder, so project folders
need the desktop application.

The code is at <https://github.com/Wences91/bibaviz>, and bugs and suggestions are collected
there. Run from source with `npm install` and `npm start`; build installers with `npm run dist`.

Bib-a-Viz was conceived by Wenceslao Arroyo-Machado, who built it by guiding Claude (Fable 5.2
model, by Anthropic). Code under the MIT licence; guides, help texts, illustrations and
palettes under CC BY 4.0. It is designed in line with DORA and CoARA, with no journal metrics and no
h-index, a fixed note when a figure compares people, normalised impact offered before raw
citations, and a method note saved by default with each exported figure. This is a statement of design, not a
signature or a certificate (see *Uso responsable* above). It builds on the author's own courses, notes and papers on how to plan
and carry out a bibliometric analysis, listed above under *Trabajos en los que se basa*.

To cite it, use the version you worked with.

> Arroyo-Machado, W. (2026). *Bib-a-Viz* (Version 0.3.1) [Computer software]. EC3metrics.
