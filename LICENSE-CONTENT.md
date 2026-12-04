# Licencia de los contenidos · Content licence

El **código** de Bib-a-Viz se distribuye bajo la licencia MIT (véase `LICENSE`).

Los **contenidos no ejecutables** —las guías y textos de ayuda de la aplicación (consejos de
cada visualización, avisos del panel de problemas, textos del análisis guiado), el manual con
sus capturas y sus clips, la documentación, las ilustraciones y las paletas de color propias de Bib-a-Viz— se distribuyen
bajo **Creative Commons Atribución 4.0 Internacional (CC BY 4.0)**:
<https://creativecommons.org/licenses/by/4.0/deed.es>

Puedes copiarlos, adaptarlos y redistribuirlos, también con fines comerciales, siempre que
reconozcas la autoría:

> Bib-a-Viz, por Wenceslao Arroyo-Machado (2026). Licencia CC BY 4.0.

---

The **code** of Bib-a-Viz is released under the MIT licence (see `LICENSE`).

The **non-executable content** —in-app guides and help texts (tips for each visualisation,
notices in the problems panel, texts of the guided analysis), the manual with its pictures
and clips, documentation, illustrations
and Bib-a-Viz's own colour palettes— is released under **Creative Commons Attribution 4.0
International (CC BY 4.0)**: <https://creativecommons.org/licenses/by/4.0/>

You may copy, adapt and redistribute it, including commercially, as long as you give credit:

> Bib-a-Viz, by Wenceslao Arroyo-Machado (2026). Licensed under CC BY 4.0.

## Componentes de terceros · Third-party components

| Componente | Licencia |
|---|---|
| [D3](https://d3js.org) | ISC |
| [TopoJSON client](https://github.com/topojson/topojson-client) | ISC |
| [Preact](https://preactjs.com) + [htm](https://github.com/developit/htm) | MIT / Apache-2.0 |
| [world-atlas](https://github.com/topojson/world-atlas) (Natural Earth) | ISC / dominio público |
| [world-countries](https://github.com/mledoze/countries) | ODbL-1.0 |
| Degradado Viridis (Stéfan van der Walt, Nathaniel Smith y Eric Firing, matplotlib) | CC0 |
| Degradado Zissou (paleta Zissou1 del paquete `wesanderson`, Karthik Ram y Hadley Wickham) | MIT |
| Datos de [OpenAlex](https://openalex.org) (Priem, Piwowar y Orr, 2022) y [ROR](https://ror.org), incluido el conjunto del proyecto de ejemplo (`app/sample/altmetrics.dat`, 982 registros de OpenAlex recuperados el 04-12-2026) | CC0 |
| Geolocalización con Nominatim, © colaboradores de [OpenStreetMap](https://www.openstreetmap.org/copyright) | ODbL-1.0 |
| [Electron](https://www.electronjs.org) | MIT |
| Tipografía [Source Serif 4](https://github.com/adobe-fonts/source-serif) 4.005 (© 2014-2023 Adobe, diseñada por Frank Grießhammer), sin modificar, en `app/vendor/fonts/` | SIL Open Font License 1.1, cuyo texto va junto a la fuente en `app/vendor/fonts/OFL.txt` |
| [World Gender-Name Dictionary 2.0](https://doi.org/10.7910/DVN/MSEGSJ) (Raffo, 2021; OMPI/WIPO), en `app/vendor/gender/` | CC0 1.0 |
| Respaldo opcional de [genderize.io](https://genderize.io) (Demografix ApS) | servicio externo, no se redistribuye |

Los algoritmos de redes se han implementado a partir de sus publicaciones, sin reutilizar código
de terceros. Son la disposición VOS (van Eck, Waltman, Dekker y van den Berg, 2010; Waltman, van Eck y
Noyons, 2010), LinLog (Noack, 2007, 2009), ForceAtlas2 (Jacomy, Venturini, Heymann y Bastian,
2014) y Fruchterman–Reingold (1991); clústeres con Leiden (Traag, Waltman y van Eck, 2019) y
Louvain (Blondel, Guillaume, Lambiotte y Lefebvre, 2008); intermediación con el algoritmo de
Brandes (2001); centralidad y densidad de los clústeres según Callon, Courtial y Laville (1991);
poda de los enlaces con la red Pathfinder de Schvaneveldt, Durso y Dearholt (1989), calculada con
el algoritmo de Quirin, Cordón, Guerrero-Bote, Vargas-Quesada y Moya-Anegón (2008), o con el
árbol de expansión máxima de Kruskal (1956).
La lista completa de referencias está en *Acerca de*. La validación de la paleta
usa el modelo de simulación de daltonismo de Machado, Oliveira y Fernandes (2009).

Las autocitas siguen la definición de autocita de autor de Aksnes (2003) y de Glänzel, Thijs y
Schlemmer (2004), y las dimensiones de los indicadores, las de Arroyo-Machado (2024), *Fuentes
bibliométricas*.

La inferencia de género usa el World Gender-Name Dictionary 2.0 (Lax Martínez et al., 2021,
WIPO Economic Research Working Paper n.º 64), compactado con `scripts/build_gender_dict.py`.
Los indicadores siguen los del CWTS Leiden Ranking (PA(F|MF), PA(unknown)) y los colores,
la recomendación de Muth (2018, Datawrapper) de evitar el rosa y el azul.

El uso responsable de los indicadores sigue la San Francisco Declaration on Research Assessment
(DORA, 2012, <https://sfdora.org/read/>) y el Agreement on Reforming Research Assessment (CoARA, 2022,
<https://coara.org/agreement/the-agreement-full-text/>). Bib-a-Viz se ha diseñado conforme a ambos textos. Es una declaración de
diseño, no una adhesión ni una certificación.

## Trabajos del autor en los que se basa · Works by the author it builds on

El análisis guiado, los avisos sobre los datos y los consejos de cada visualización proceden de
los cursos, notas y publicaciones del autor.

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

## Cómo citar · How to cite

> Arroyo-Machado, W. (2026). *Bib-a-Viz* (versión 0.1.0-beta.1) [Software]. EC3metrics.
