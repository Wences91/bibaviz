# Métodos, datos y límites

[English](METHODS.md) | Español | [Volver al README](../README.es.md)

Cómo construye Bib-a-Viz el conjunto de datos, qué ofrece cada figura, qué algoritmos usa y dónde
están sus límites. Los métodos se implementan a partir de sus publicaciones y se cita el
algoritmo, no un programa. Las referencias completas, con sus enlaces, están en *Acerca de*
dentro de la aplicación y en [LICENSE-CONTENT.md](../LICENSE-CONTENT.md).

## El conjunto de datos

- **Importación** de Web of Science (tabulado o texto plano), Scopus (CSV), OpenAlex (CSV o JSON),
  RIS, BibTeX y CSV genérico, y **recuperación desde la API de OpenAlex**. La búsqueda se arma
  por pestañas, una por tipo de condición, que son los términos (en título, resumen y palabras
  clave, solo en título o en el texto completo), las personas (por nombre o por ORCID), las
  revistas y fuentes (por nombre o por ISSN), las instituciones y los topics. Dentro de cada
  tipo, lo elegido se incluye o se excluye (NOT), y lo incluido vale como alternativas (OR) o
  se exige a la vez (AND). Los tipos se combinan entre sí (AND) y se acota por periodo, idioma,
  tipo documental, tipo de fuente y fuentes del núcleo de CWTS o de DOAJ. La consulta exacta
  queda anotada en el registro de decisiones, y la misma búsqueda se puede abrir en la web de
  OpenAlex. Los archivos se leen por trozos, con una barra que dice por dónde va la lectura, de
  modo que un archivo de cientos de megas no bloquea la ventana, y cada registro se queda solo
  con los campos que la aplicación usa.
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
- **Hoja de datos** editable, con orden, columnas configurables y deshacer. La búsqueda mira en
  todas las columnas que se ven o solo en el campo que se elija. El icono de
  cada columna dice qué tipo de dato guarda (texto, número, lista, categoría, año, país o
  identificador), avisa de los valores que no encajan, como un año imposible o varias palabras
  clave unidas en una, y ofrece corregirlos.
- **Volver atrás.** Deshacer revierte el último cambio hecho en los datos desde que se abrió el
  proyecto, y Restablecer los devuelve a como quedaron al importarlos, leyendo otra vez los
  archivos originales que el proyecto guarda. Se descartan limpieza, ediciones, fusiones,
  registros eliminados, enriquecimiento y género; se conservan las visualizaciones y el registro.
- **Resumen** en forma de tablero, con unos pocos recuentos arriba y unos cuadros debajo. Empieza
  con tres de cada para no abrumar, y se añaden y se quitan a gusto. Cada cuadro enseña una
  variable en barras o, cuando sus partes suman el total, en circular, y cuenta o agrega lo que
  se elija. Entre los recuentos están los autores y afiliaciones con posibles variantes de
  nombre y los agregados de las columnas numéricas.
- **Problemas** como campos vacíos, año en curso incompleto, tipologías menores, citas de bases
  mezcladas, falta de referencias o variantes de nombres, con su efecto sobre cada análisis.
  Van agrupados por lo que afectan, que es los datos que faltan, la cobertura y el periodo, los
  tipos de documento, los duplicados y versiones, los nombres sin unificar y el género inferido.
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
  OpenStreetMap). Las cuatro cosas que se pueden añadir, que son estas dos, el género inferido y
  las autocitas, se ofrecen con el mismo espacio, cada una con lo que da, por dónde va y si se
  conecta a internet.
- **Autocitas** estimadas sobre el total de citas de cada documento, a partir de las referencias
  de los propios registros y sin conexión a internet. Se elige qué cuenta como autocita, sea
  compartir autor, institución, país o fuente, o cualquier cita que llegue desde el conjunto.
- **Género inferido** de los autores a partir del nombre de pila, con el World Gender-Name
  Dictionary 2.0 de la OMPI, que va incluido (no se envía nada a internet), y respaldo opcional
  de genderize.io. Se puede revisar y corregir autor por autor. Véase «Métodos», más abajo.

## Las figuras

Una figura se monta en dos tiempos, los mismos en todos los gráficos. Primero se elige el
**nivel de análisis**, es decir, de quién o de qué habla. Los niveles se enseñan como una
pila de capas en perspectiva. La más grande, arriba, es la que más reúne, como un país o un
campo, y la más pequeña, abajo, la más fina, como un autor, una palabra clave o cada documento
por separado. En las evoluciones, encima de todas va la de todos los documentos juntos, sin dividir. Unas pestañas con
icono, sobre la pila, cambian de pregunta (quién, dónde se publica, sobre qué o, en algunas figuras, las
características del documento, como su tipo o su vía de acceso abierto) y con ella las capas
que se enseñan, y una línea bajo ellas dice qué responde cada una. Cada capa está unida a su nombre y se elige con un clic. Las capas sin
datos salen atenuadas con su cobertura. Hasta que no hay nivel no se ofrece nada más.

Después van los **indicadores**, cada uno a su espacio. La figura enseña su esqueleto con
espacios grandes donde el gráfico dibuja lo que contienen, el eje Y en vertical a la izquierda,
el eje X debajo y el color y el tamaño arriba, junto a la leyenda. A la izquierda quedan las
**dimensiones** (producción científica, impacto científico, colaboración, impacto social, acceso
abierto, liderazgo y género inferido, como en la bibliografía del autor), cada una con sus
indicadores, que se arrastran al espacio que les toca. Al empezar a arrastrar se marcan los
espacios donde encaja el indicador. Una figura nueva nace vacía, también las que aconseja el
análisis guiado, y lo que encaja con los datos se sugiere, pero no se coloca solo, porque lo que
importa es decidir qué se mide, a qué nivel y con qué indicador. Lo que un gráfico fija por su
cuenta, como el nivel de un mapa o lo que cuenta una red, se enseña como dado. Con la figura ya
dibujada, al arrastrar un campo sobre ella aparecen los espacios donde encaja, con lo que
sustituiría en cada uno, y cualquier espacio se puede vaciar. Los indicadores de un mismo tipo
se reúnen bajo una categoría, como las citas, el impacto normalizado o las autocitas. El resto
de opciones vive en un panel lateral que puede quedarse cerrado. Cada tipo incluye **consejos**
de uso y lectura.

Cada nivel tiene un icono y un color propios, los mismos en todas las figuras. Se ven sobre su
capa en la pila, en la lista de la izquierda y en el espacio que ocupa.

Con la figura ya dibujada, lo que va en cada eje se cambia desde la propia figura, con un clic
en el título de ese eje, que es lo que se exporta, sin rótulos de «eje X» o «eje Y». Lo que el
gráfico fija por su cuenta, como los años de una evolución, se dice con un candado y no se puede
cambiar. Debajo de la figura se intercambian los ejes (en la dispersión y en las barras por año,
que pasan a horizontales) y se añaden las variables que aún admite, como el tamaño o el color.
En las opciones se fijan los límites de cada eje, para quitar el espacio que sobra o acercarse
a una parte, y la escala logarítmica. La leyenda se arrastra sobre la figura y se queda en la
esquina o en el lado más cercano. En las evoluciones, los años se pueden agrupar en periodos de
dos, tres, cinco o diez, y un promedio de un periodo es el de sus documentos, no el de sus años.

Un **dashboard** es una hoja aparte, con su pestaña marcada, donde se colocan las figuras del
proyecto, se les da el tamaño que se quiera y se añaden bloques de texto escritos en Markdown.
Las figuras son las del proyecto, de modo que un cambio en una de ellas o en los datos llega
solo al dashboard, que se imprime o se guarda como PDF.

En la **tabla de indicadores** cada indicador que se elige es una columna, y en cada columna se
decide cómo se enseña. Puede ser la cifra sola, una barra, un mapa de calor, un círculo (de área
proporcional al valor o, en los porcentajes, con la parte que le corresponde), la densidad de
los documentos de la fila según el dato del que sale el indicador, con la mediana marcada, o su
tendencia por año de publicación. En todas se puede escribir o no la cifra. Las columnas se
reordenan, y un clic en el nombre de una ordena la tabla por ella. La densidad de las citas y de
otros datos muy asimétricos se dibuja en escala logarítmica, y así lo dice la cabecera.

| Familia | Tipos |
|---|---|
| Evolución y tendencias | barras por año, líneas y puntos, áreas apiladas, flujo (streamgraph), ranking en el tiempo, mapa de calor temporal |
| Comparativas y benchmarking | dispersión, piruleta, barras ordenadas, mancuernas, mapa de calor, pendientes entre dos periodos |
| Distribuciones | histograma, cajas, densidad, treemap, curva de concentración (Lorenz/Gini), composición, pictograma de personas, solapamiento entre bases de datos |
| Análisis de redes | colaboración, mapa temático de coocurrencia, citación directa, cocitación, emparejamiento bibliográfico; con cuatro disposiciones, clústeres de Leiden o Louvain, clústeres con nombre editable y escrito en su color sobre el mapa, que pueden tomarse como unidad (red de clústeres y diagrama de dispersión), centralidades, nodos que se separan o se dejan solapar, opacidad regulable, poda de los enlaces (Pathfinder o árbol de expansión máxima) y el detalle de lo que hay detrás de cada uno |
| Mapa geográfico | coropletas, burbujas, colaboración entre países, instituciones geolocalizadas |
| Tablas | tabla de indicadores, con cada columna como cifra, barra, mapa de calor, círculo, densidad o tendencia |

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
- **Poda de los enlaces.** Cuando una red tiene demasiados enlaces para leerse, la poda quita
  los que menos dicen, de dos maneras. **Pathfinder** deja los caminos más fuertes. Es la red
  PFNET(r = ∞, q = n − 1) de Schvaneveldt, Durso y Dearholt (1989), en la que la fuerza de un
  camino es la de su enlace más débil y un enlace se conserva cuando ningún otro camino entre
  sus dos extremos es más fuerte que él. Se calcula con el algoritmo MST-Pathfinder de Quirin,
  Cordón, Guerrero-Bote, Vargas-Quesada y Moya-Anegón (2008), que recorre los enlaces del más
  fuerte al más débil como el algoritmo de Kruskal y juzga juntos los que pesan lo mismo, de
  modo que el resultado es la unión de todos los árboles de expansión máximos. Por eso, en una
  red con muchos enlaces del mismo peso, como una coautoría en la que casi todas las parejas
  firman una vez juntas, quita poco. El **árbol de expansión máxima** (Kruskal, 1956) va más
  lejos y deja solo los enlaces imprescindibles para que todo siga unido, uno menos que nodos
  en cada componente. Entre enlaces igual de fuertes se queda antes con el de más peso. En los
  dos casos se parte de los enlaces tal como estén normalizados y ningún nodo queda suelto.
  **La poda cambia la red.** Los clústeres, la disposición y las centralidades se calculan
  sobre los enlaces que quedan, así que el mapa cambia, y la aplicación lo avisa antes de podar
  y lo anota en la ficha de método. En la citación directa todos los enlaces pesan lo mismo y
  no hay nada que podar. Comprobado contra la definición en la red del club de kárate.
- **Documentos con demasiados firmantes.** Un trabajo de un gran consorcio, con cientos de
  firmantes, añadiría decenas de miles de enlaces iguales entre todos ellos y taparía el resto
  de una red de coautoría. Los documentos con más de 200 elementos del nivel elegido se dejan
  fuera de la red, el número se puede cambiar, y la figura y su ficha de método dicen cuántos
  han sido. En las tablas y en el resto de figuras esos documentos cuentan como los demás.
- **Qué hay detrás de un enlace.** Un clic en un enlace abre bajo la red una ventana con lo que
  ese enlace representa, leído otra vez de los registros. Son los documentos que dos autores,
  instituciones o países firman juntos, los documentos en los que coinciden dos palabras clave,
  el documento que cita y el citado, los documentos del conjunto que citan juntas dos
  referencias, o las referencias que comparten dos documentos o los documentos de dos unidades.
  Entre dos clústeres son los enlaces de sus elementos.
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
*Acerca de* dentro de la aplicación y en [LICENSE-CONTENT.md](../LICENSE-CONTENT.md). En particular,
el degradado **Viridis** (van der Walt, Smith y Firing, matplotlib), el degradado **Zissou**
(paquete `wesanderson`, de Karthik Ram y Hadley Wickham), **D3** (Bostock, Ogievetsky y Heer),
la cartografía de **Natural Earth**, los datos y servicios abiertos de **OpenAlex**, **ROR** y
**OpenStreetMap**, el **World Gender-Name Dictionary 2.0** de la OMPI (Raffo, 2021; CC0),
**genderize.io** y la guía de color para datos de género de Lisa Charlotte Muth (Datawrapper,
2018). Si publicas una figura hecha con estas paletas o métodos, cítalos.

## Limitaciones conocidas

- Los lectores se han probado con exportaciones reales de WoS, Scopus y OpenAlex. Los recuentos
  de la aplicación (documentos, citas, fuentes, autores, coautorías, tipos y vías de acceso) se
  han contrastado con una lectura independiente de dos exportaciones reales de Scopus, de 939 y
  de 8.143 registros. Si una exportación da problemas, guarda una muestra para corregir el lector.
- **Tamaño.** Probado con exportaciones reales de Scopus de 42.083 registros (840 MB en tres
  archivos, con sus referencias) y con conjuntos sintéticos de hasta 100.000 registros. Los 840 MB
  se leen en unos quince segundos, ocupan algo más de 1 GB de memoria y el proyecto se reabre
  en pocos segundos. Los archivos se leen y los proyectos se guardan por partes, y los gráficos
  y redes se han dibujado con miles de combinaciones aleatorias de opciones sin errores. Por
  encima de ese tamaño no está probado; las redes muestran como máximo 1.000 nodos. En la
  versión web el proyecto se guarda dentro del navegador, que limita el espacio que deja usar.
- El CSV de la web de OpenAlex no relaciona cada autor con su institución ni da nombre a las
  referencias (solo identificadores); el JSON de la API es más completo.
- La normalización de nombres es heurística y propone grupos que hay que revisar.
- El género inferido es binario y aproximado; en conjuntos con muchas firmas con iniciales o
  con nombres poco cubiertos por el diccionario, la parte sin determinar puede ser muy alta.
- Los instaladores de Windows y Linux no se han probado todavía; el de macOS no está notarizado.
- Las citas de bases distintas no son comparables entre sí, así que usa las de una sola base para
  comparar.
