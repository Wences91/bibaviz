<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/img/logo-dark.svg">
    <img src="docs/img/logo.svg" width="104" height="104" alt="Logo de Bib-a-Viz, dos nodos como ojos y una arista curva como sonrisa">
  </picture>
</p>

<h1 align="center">Bib-a-Viz</h1>

<p align="center"><b>Análisis bibliométricos con cabeza, de los datos a una figura clara, tomando tú cada decisión.</b></p>

<p align="center">
  <a href="https://wences91.github.io/bibaviz/">Pruébalo en el navegador</a> |
  <a href="#instalar-y-ejecutar">Instalar</a> |
  <a href="app/manual/es/README.md">Manual</a> |
  <a href="docs/METHODS.es.md">Métodos</a> |
  <a href="docs/RESPONSIBLE-USE.es.md">Uso responsable</a> |
  <a href="README.md">English</a>
</p>

<p align="center"><img src="docs/img/welcome.gif" width="860" alt="Bib-a-Viz al abrirse. El logo pestañea, sonríe y ocupa su sitio sobre las tres formas de trabajar"></p>

Bib-a-Viz es una aplicación de código abierto para procesar datos bibliográficos y construir
visualizaciones bibliométricas de forma rápida, guiada y muy visual. Funciona en el escritorio
(macOS, Windows y Linux) y en el navegador, en español, en inglés y en catalán. Sirve tanto a
quien empieza como a quien ya domina estos análisis, porque propone, avisa y explica, pero no
decide por ti.

> **Versión beta.** Bib-a-Viz es una herramienta a medida que EC3metrics está diseñando a partir
> de su experiencia en bibliometría. Puede contener errores y sus funciones pueden cambiar, así
> que contrasta los resultados antes de usarlos o publicarlos. Para cualquier duda o sugerencia,
> <info@ec3metrics.com>.

## Tres formas de trabajar

| Modo | Para qué |
|---|---|
| **Análisis guiado** | Parte de lo que quieres saber. Pregunta una cosa cada vez, con una barra que dice por dónde vas, convierte tu tema en conceptos y en una primera estrategia de búsqueda para Web of Science, Scopus y OpenAlex, indica qué fuentes son prioritarias y propone las figuras que responden a tu objetivo. Tu propósito queda siempre a mano y te lo puedes llevar como archivo. |
| **Proyecto** | El modo completo. Una carpeta por proyecto, con una zona de datos (fuentes, hoja de datos, resumen, problemas, limpieza y enriquecimiento) y tantas visualizaciones y dashboards como necesites, en pestañas ligadas a los datos. |
| **Visualización rápida** | A tiro hecho. Importar, revisar lo mínimo, elegir una visualización y exportarla. Se puede convertir en proyecto en cualquier momento. |

## Aprender a usarlo

- **El manual** explica cómo se hace cada cosa, capítulo a capítulo. Va dentro de la
  aplicación, en *Ayuda*, y se lee también aquí en [español](app/manual/es/README.md), en
  [inglés](app/manual/en/README.md) y en [catalán](app/manual/ca/README.md). En la versión web
  tiene su propia dirección, <https://wences91.github.io/bibaviz/#manual>.
- **El proyecto de ejemplo** se abre con un clic desde la pantalla de inicio. Trae 982 artículos
  y revisiones de revista sobre altmetrics de OpenAlex, cuyos datos son CC0, y un recorrido de
  once pasos pasa por sus datos, sus figuras y sus redes. Ningún paso compara personas.
- **Los tutoriales** son clips cortos de las tareas más comunes, con rótulos y sin voz. Están
  en el último capítulo del manual.

## De los datos a la figura

**Datos que conoces, porque has decidido cómo se construyen.**

- **Importa** archivos de Web of Science, Scopus, OpenAlex, RIS, BibTeX y CSV genérico, o
  recupera los registros desde la API de OpenAlex, con una búsqueda hecha de condiciones sobre
  términos, personas, revistas, instituciones y topics. Los archivos grandes se leen por
  trozos, con una barra que dice por dónde va la lectura.
- **Combina bases de datos** en un único conjunto. El asistente pregunta lo que no puede decidir
  por ti, que es cómo identificar los duplicados y qué base manda, y guarda por separado las
  citas, los identificadores y las referencias de cada una.
- **Mira antes de analizar**, con una hoja de datos editable, un resumen en forma de tablero,
  con los recuentos y los cuadros que elijas, y una lista de problemas, agrupados por lo que
  afectan, que dice cuánto limita cada uno cada análisis.
- **Limpia sin borrar.** Normaliza variantes de nombres, filtra por tipo documental, tipo de
  fuente y periodo, y revisa posibles versiones. Un filtro aparta los registros y se puede quitar
  en cualquier momento, y cada decisión queda en un registro.
- **Enriquece**, si quieres, con servicios abiertos (OpenAlex, ROR, OpenStreetMap), estima las
  autocitas e infiere el género de los autores a partir del nombre de pila, siempre junto a la
  parte sin determinar.

**Figuras que no deciden por ti.**

<p align="center"><img src="docs/img/builder.gif" width="860" alt="Construcción de una figura. Nace vacía, se elige el nivel de análisis en una pila de capas, se arrastra un indicador a su espacio y se exporta con su ficha de método"></p>

Una figura nueva nace vacía. Primero eliges el nivel de análisis en una pila de capas, de la más
grande, que es la que más reúne, como un país, a la más fina, como un autor o cada documento. Después arrastras cada
indicador, ordenados por dimensión, a su espacio, que está donde el gráfico lo dibuja. Lo que
encaja con los datos se sugiere, pero nunca se coloca solo. Todas las opciones están siempre a
la vista, con el porcentaje de registros que tiene los datos que necesitan. Cada nivel tiene un
icono y un color propios, los mismos en todas las figuras.

Con la figura ya dibujada, lo que va en cada eje se cambia con un clic en el título de ese eje,
en la propia figura. Los ejes se pueden intercambiar y acotar, o pasar a escala logarítmica, la
leyenda se arrastra a cualquier esquina o lado, los años se agrupan en periodos, y el tamaño y
el color se añaden como tercera y cuarta variable.

| Familia | Gráficos |
|---|---|
| Evolución y tendencias | barras por año, líneas, áreas apiladas, flujo (streamgraph), ranking en el tiempo, mapa de calor temporal |
| Comparativas y benchmarking | dispersión, piruleta, barras ordenadas, mancuernas, mapa de calor, pendientes |
| Distribuciones | histograma, cajas, densidad, treemap, curva de concentración, composición, pictograma de personas, solapamiento entre bases de datos |
| Análisis de redes | colaboración, mapa temático, citación directa, cocitación y emparejamiento bibliográfico, con cuatro disposiciones, clústeres de Leiden o Louvain, centralidades, poda de los enlaces (Pathfinder o árbol de expansión máxima) y el detalle de lo que hay detrás de cada enlace |
| Mapa geográfico | coropletas, burbujas, colaboración entre países, instituciones geolocalizadas |
| Tablas | tabla de indicadores, con cada columna como cifra, barra, mapa de calor, círculo, densidad o tendencia |

Las figuras se exportan a SVG, PNG y CSV, por defecto con una **ficha de método** al lado que
recoge las fuentes, los indicadores, el método y los límites.

**Dashboards a medida.** Un dashboard es una hoja aparte donde colocas las figuras del proyecto,
les das el tamaño que quieras y añades bloques de texto escritos en Markdown. Un cambio en una
figura o en los datos llega solo al dashboard, que se imprime o se guarda como PDF.

## Un vistazo

<table>
  <tr>
    <td width="50%"><img src="docs/img/guided.png" alt="Análisis guiado, con un tema convertido en conceptos y en una consulta para cada base de datos"><br><sub><b>Análisis guiado.</b> Un tema descrito con tus palabras se convierte en conceptos y en una estrategia de búsqueda para cada base de datos.</sub></td>
    <td width="50%"><img src="docs/img/duplicates.png" alt="Asistente de importación preguntando cómo identificar los duplicados sin DOI"><br><sub><b>Combinación de bases.</b> El asistente pregunta cómo tratar los duplicados sin DOI y enseña qué da cada respuesta.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/img/problems.png" alt="Lista de problemas detectados en los datos, cada uno con cuánto limita el análisis"><br><sub><b>Problemas.</b> Lo que falta o viene mezclado en los datos, y cuánto limita cada análisis.</sub></td>
    <td><img src="docs/img/network.png" alt="Mapa temático de palabras clave, coloreado por clúster"><br><sub><b>Mapa temático.</b> Coocurrencia de palabras clave con clústeres de Leiden, su modularidad y nombres que se pueden editar.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/img/map.png" alt="Mapa del mundo con arcos que unen los países que colaboran"><br><sub><b>Mapa geográfico.</b> Colaboración entre países, con las opciones en un panel lateral.</sub></td>
    <td><img src="docs/img/notice.png" alt="Aviso que se muestra antes de empezar un análisis guiado"><br><sub><b>Antes de empezar.</b> El análisis guiado arranca con un aviso breve sobre lo que una herramienta así no da.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/img/summary.png" alt="Resumen del conjunto, con tres recuentos arriba y tres cuadros con barras y un gráfico circular"><br><sub><b>Resumen.</b> Unos pocos recuentos y cuadros, en barras o en circular, para conocer el conjunto antes de analizarlo.</sub></td>
    <td><img src="docs/img/dashboard.png" alt="Un dashboard con un bloque de texto, barras por año, un mapa de colaboración y un mapa temático"><br><sub><b>Dashboard.</b> Figuras del proyecto colocadas a medida en una hoja, con bloques de texto.</sub></td>
  </tr>
</table>

<sub>Las imágenes muestran la interfaz en inglés y en modo día, con las publicaciones del propio autor como datos de muestra.</sub>

## Instalar y ejecutar

**En el navegador.** Bib-a-Viz se puede usar sin instalar nada en
<https://wences91.github.io/bibaviz/>. Los datos se procesan en tu navegador y no se envían a
ningún servidor. Los proyectos se guardan dentro del propio navegador, en tu ordenador, y no en
una carpeta, así que para trabajar con carpetas de proyecto hace falta la aplicación de
escritorio, que es además la opción más segura para datos sensibles.

**En el escritorio.** Los instaladores de macOS (Apple Silicon) y de Windows están en la
[página de versiones](https://github.com/Wences91/bibaviz/releases/latest). No están firmados,
así que el sistema avisa antes de abrirlos, y las notas de cada versión dicen cómo permitirlos.

**Desde el código**, con Node.js 20 o posterior.

```bash
git clone https://github.com/Wences91/bibaviz.git
cd bibaviz
npm install
npm start
```

`npm run dist` genera el instalador de tu sistema (`.dmg` en macOS, `.exe` en Windows,
`.AppImage` en Linux).

La interfaz no tiene paso de compilación, son módulos ES en `app/`. `npm run web` la sirve a un
navegador en <http://127.0.0.1:8791/app/> (en Windows, `python scripts/dev-server.py 8791`) y
`npm test` lanza las pruebas. En una carpeta sincronizada (OneDrive, Dropbox…),
`scripts/desktop.sh run` y `scripts/desktop.sh package mac` dejan las dependencias y los
instaladores fuera de ella, en `~/.bibaviz-dev`. Las imágenes de esta página se vuelven a tomar
con `scripts/screenshots.mjs`, y las capturas y los clips del manual con
`scripts/manual-media.mjs`.

## Un proyecto es una carpeta

```
mi-proyecto/
  bibaviz.json         ajustes, fuentes, reglas de limpieza y registro de decisiones
  README.md            descripción legible de cómo se construyó el conjunto de datos
  data/records.jsonl   el conjunto unificado, un registro por línea
  data/removed.jsonl   los registros que apartan los filtros de limpieza, para poder quitarlos
  data/gender.json     el género inferido de cada nombre de autor, cuando se ha inferido
  sources/             copia intacta de los archivos importados
  views/<id>.json      un archivo por visualización
  boards/<id>.json     un archivo por dashboard
  exports/             figuras y tablas exportadas
```

Todo son archivos de texto que se pueden versionar con Git y leer sin Bib-a-Viz.

## Privacidad

Los archivos se procesan en tu ordenador. La aplicación solo se conecta a internet cuando lo
pides, para recuperar o enriquecer registros, y únicamente con los datos imprescindibles
(términos de búsqueda, DOI, nombres de instituciones), a `api.openalex.org`, `api.ror.org` y
`nominatim.openstreetmap.org`. La inferencia de género se hace en local. Solo si activas el
respaldo se envían a `api.genderize.io` los nombres de pila no resueltos (sin apellidos) y el
código de país.

## Uso responsable

Bib-a-Viz se ha diseñado conforme a DORA y CoARA. Es una declaración de diseño, no una adhesión
ni una certificación. No hay métricas de revista ni índice h, una nota fija aparece cuando una
figura compara personas, el impacto normalizado se propone antes que las citas en bruto y el
análisis guiado empieza con un aviso breve sobre lo que una herramienta así no da, que es que una
figura sin pregunta dice poco, que un indicador no decide y que todo sale de los datos. La
[declaración punto por punto](docs/RESPONSIBLE-USE.es.md) dice qué cubre cada decisión y qué
queda fuera.

## Métodos y límites

Los métodos se implementan a partir de sus publicaciones y se cita el algoritmo, no un programa.
Entre ellos están VOS, LinLog, ForceAtlas2 y Fruchterman–Reingold para las disposiciones, Leiden
y Louvain para los clústeres, Pathfinder y el árbol de expansión máxima para la poda, y el World
Gender-Name Dictionary de la OMPI para el género inferido. [Métodos, datos y límites](docs/METHODS.es.md) describe cómo se construye el conjunto
de datos, cada método con sus referencias, los trabajos del autor en los que se basa la
aplicación, los recursos de terceros y las limitaciones conocidas.

## Cómo citar

Si usas Bib-a-Viz en un trabajo, cita la aplicación con la versión que hayas empleado.

> Arroyo-Machado, W. (2026). *Bib-a-Viz* (versión 0.5.1) [Software]. EC3metrics.

Los métodos y recursos de terceros se citan aparte, con las referencias de
[Métodos](docs/METHODS.es.md) y de *Acerca de* dentro de la aplicación.

## Autoría y uso de IA

Bib-a-Viz ha sido **ideada por Wenceslao Arroyo-Machado**, que ha guiado su elaboración mediante
**Claude (modelo Fable 5.2, de Anthropic)**. El diseño, los criterios metodológicos y las
decisiones son del autor; el código ha sido generado con IA bajo su dirección y revisión.

## Licencia

Código bajo licencia [MIT](LICENSE). Guías, textos de ayuda, ilustraciones y paletas bajo
[CC BY 4.0](LICENSE-CONTENT.md). Los errores y las propuestas de mejora se recogen en las
[incidencias](https://github.com/Wences91/bibaviz/issues) del repositorio.
