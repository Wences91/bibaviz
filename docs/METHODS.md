# Methods, data and limits

English | [Español](METHODS.es.md) | [Back to the README](../README.md)

How Bib-a-Viz builds the dataset, what each figure offers, which algorithms it uses and where its
limits are. Methods are implemented from their publications and the algorithm is cited, not a
program. The full references, with their links, are under *About* inside the application and in
[LICENSE-CONTENT.md](../LICENSE-CONTENT.md).

## The dataset

- **Import** from Web of Science (tab-delimited or plain text), Scopus (CSV), OpenAlex (CSV or
  JSON), RIS, BibTeX and generic CSV, and **retrieval from the OpenAlex API**. The search is
  built in tabs, one per kind of condition, which are the terms (in title, abstract and
  keywords, in the title only or in the full text), people (by name or by ORCID), journals and
  sources (by name or by ISSN), institutions and topics. Within a kind, what is chosen is
  included or left out (NOT), and what is included counts as alternatives (OR) or is required
  all at once (AND). The kinds are combined with each other (AND), and the search is narrowed by
  period, language, document type, source type and sources of the CWTS core or of DOAJ. The
  exact query is noted in the decisions log, and the same search can be opened on the OpenAlex
  website. Files are read in pieces, with a bar that says how far the reading has got, so that
  a file of hundreds of megabytes does not freeze the window, and each record keeps only the
  fields the application uses.
- **Combining databases** into a single format. The assistant asks what it cannot decide for you.
  - *Duplicates*, always by DOI and optionally by normalised title (lowercase, no accents or
    punctuation) plus year ± 1 plus first author. It never merges by title two records from the
    same database, nor an article with the conference paper or preprint that preceded it. Those
    cases are listed as "possible versions" for you to decide. A record that arrives again from
    the same database (the same file, or a later download of the same search) is recognised by
    the identifier that database gives it, so it is not duplicated even without a DOI.
  - *Priority*, that is, which database rules for title, year, source, type, authors,
    affiliations and keywords. The values of the others are kept and the priority can be changed
    later.
  - *What is not chosen*. The citations (WoS, Scopus, OpenAlex), identifiers, references and
    classifications of each database are stored separately.
- **Data sheet**, editable, with sorting, configurable columns and undo. The search looks in
  every column shown or only in the field you choose. The icon of each
  column says which type of data it holds (text, number, list, category, year, country or
  identifier), flags the values that do not fit, such as an impossible year or several keywords
  joined into one, and offers to fix them.
- **Going back.** Undo reverts the last change made to the data since the project was opened, and
  Reset takes them back to how they were when imported, reading again the original files the
  project keeps. Cleaning, edits, merges, removed records, enrichment and gender are dropped, and
  the visualisations and the log are kept.
- **Summary** as a board, with a few counts on top and a few boxes below. It starts with three of
  each so as not to overwhelm, and they are added and removed at will. Each box shows one
  variable as bars or, when its parts add up to the whole, as a ring, and counts or aggregates
  what you choose. Among the counts are the authors and affiliations with possible name
  variants and the aggregates of the numeric columns.
- **Problems** such as empty fields, an incomplete current year, minor document types, citations
  from mixed databases, missing references or name variants, each with its effect on every
  analysis. They come grouped by what they affect, which is missing data, coverage and period,
  document types, duplicates and versions, names not unified and inferred gender.
- **Cleaning** in three groups, which are normalising the variants of authors, institutions,
  keywords and sources, filtering by document types, source types and period, and reviewing the
  possible versions of the same work. By document type, by source type (journal, conference,
  book, repository…) and by period you can either keep what is ticked or remove it. Each document
  type shows which source types it sits in, which exposes the noise of OpenAlex, where many
  copies, preprints and datasets deposited in repositories come as articles. The source type is
  read from Web of Science and OpenAlex, and where the database does not state it, it is inferred
  from the name of the source and the document type. A filter deletes nothing. It sets the
  records aside, stays in view with what it leaves out and can be taken away at any time, also
  after reopening the project. Everything goes to a **decisions log**, which notes how many
  records are left in the dataset after each decision.
- **Enrichment**, optional, from open services, both OpenAlex (topics, FWCI, percentile, empty
  fields, references) and the geolocation of institutions (OpenAlex/ROR and, on request,
  OpenStreetMap). The four things that can be added, which are these two, inferred gender and
  self-citations, are offered with the same room, each with what it gives, where it stands and
  whether it goes online.
- **Self-citations** estimated over the total citations of each document, from the references of
  the records themselves and with no internet connection. You choose what counts as a
  self-citation, be it sharing an author, an institution, a country or a source, or any citation
  that comes from the dataset.
- **Inferred gender** of the authors from the given name, with WIPO's World Gender-Name
  Dictionary 2.0, which is bundled (nothing is sent to the internet), and genderize.io as an
  optional fallback. It can be reviewed and corrected author by author. See *Methods* below.

## The figures

A figure is built in two moves, the same in every chart. First comes the **level of analysis**,
that is, who or what it is about. Levels are shown as a stack of layers in perspective. The largest,
on top, is the one that gathers most, such as a country or a field, and the smallest, at the
bottom, is the finest, such as an author, a keyword or each document on its own. In the trends,
the layer of all documents together, not divided, goes on top of them all. Tabs with an icon, above the stack, change the
question (who, where it is published, about what or, in some figures, the characteristics of the
document, such as its type or its open access route) and the layers shown with it, and a line
under them says what each one answers. Each layer is
tied to its name and is chosen with a click. Layers with no data appear dimmed with their
coverage. Nothing else is offered until there is a level.

Then come the **indicators**, each to its space. The figure shows its skeleton with large spaces
where the chart draws what they hold, the Y axis upright on the left, the X axis below and
colour and size above, next to the legend. At the left sit the **dimensions** (scientific
output, scientific impact, collaboration, societal impact, open access, leadership and inferred
gender, as in the author's own writings), each with its indicators, which are dragged to the
space they belong to. Starting to drag marks the spaces the indicator fits. A new figure starts
empty, including those the guided analysis advises, and what fits the data is suggested, but
never placed on its own, because what matters is deciding what is measured, at which level and
with which indicator. What a chart sets by itself, such as the level of a map or what a network
counts, is shown as given. Once the figure is drawn, dragging a field over it brings up the
spaces it fits, with what it would replace in each, and any space can be emptied. Indicators of
one kind are gathered under a category, such as citations, normalised impact or self-citations.
The remaining options live in a side panel that can stay closed. Every chart type comes with
**tips** on how to use and read it.

Each level has an icon and a colour of its own, the same in every figure. They show on its
layer in the stack, in the list at the left and in the space it takes.

Once the figure is drawn, what goes on each axis is changed from the figure itself, with a click
on the title of that axis, which is what gets exported, with no "X axis" or "Y axis" captions.
What the chart sets by itself, such as the years of a trend, is said with a lock and cannot be
changed. Under the figure the axes are swapped (in the scatter and in the bars per year, which
turn horizontal) and the variables it can still take, such as size or colour, are added. The
options set the limits of each axis, to drop spare room or zoom into a part, and the
logarithmic scale. The legend is dragged over the figure and settles at the nearest corner or
side. In trends, years can be gathered in periods of two, three, five or ten, and an average
over a period is that of its documents, not of its years.

A **dashboard** is a sheet of its own, with its tab outlined, where the figures of the project
are laid out, sized at will and joined by blocks of text written in Markdown. The figures are
those of the project, so a change in one of them or in the data reaches the dashboard on its
own, and it is printed or saved as a PDF.

In the **indicators table** every indicator chosen is a column, and each column decides how it
is shown. It can be the figure alone, a bar, a heat cell, a circle (with its area in proportion
to the value or, for percentages, with the part that share takes), the density of the documents
of the row over the figure the indicator comes from, with the median marked, or its trend by
publication year. In all of them the figure can be written or left out. Columns can be
reordered, and a click on the name of one sorts the table by it. The density of citations and of
other highly skewed figures is drawn on a logarithmic scale, and the header says so.

| Family | Types |
|---|---|
| Evolution & trends | bars per year, lines and points, stacked areas, streamgraph, ranking over time, temporal heatmap |
| Comparison & benchmarking | scatter plot, lollipop, ranked bars, dumbbell, heatmap, slope chart between two periods |
| Distributions | histogram, box plot, density, treemap, concentration curve (Lorenz/Gini), composition, people pictogram, overlap between databases |
| Network analysis | collaboration, thematic co-occurrence map, direct citation, co-citation, bibliographic coupling; with four layouts, Leiden or Louvain clusters, clusters with an editable name written in their colour on the map, which can be taken as the unit (network of clusters and scatter plot), centralities, nodes that keep apart or are left to overlap, adjustable opacity, pruning of the links (Pathfinder or maximum spanning tree) and the detail of what is behind each one |
| Geographic map | choropleths, bubbles, collaboration between countries, geolocated institutions |
| Tables | indicators table, with each column as a figure, a bar, a heat cell, a circle, a density or a trend |

All analysis options and levels are always shown. The corner of each one carries the share of
records that hold the data it needs, and those that cannot be built with the dataset appear
dimmed with the reason.

Reference lines (mean, median or a value), colour by the reference, labels that are automatic,
all, none or set by hand (a click on a point), draggable annotations, filters by period, type and
database, logarithmic scales, palettes and ramps (Bib-a-Viz, Viridis, Zissou, white–red,
white–blue) and custom colours. Text size and point size are set separately, labels go in regular
weight, and the title, the source and the labels can be set in bold. Size scales are always read
on concentric circles. Export to **SVG**, **PNG** (double and quadruple resolution) and CSV. A
**method note** is saved next to the figure by default, a Markdown text with the sources, the
indicators, the method and the limits, which can be unticked in the export menu. The interface
has a **light and a dark mode**, and figures are always exported on a light background unless
asked otherwise.

The indicators available are documents (full and fractional counting), citations per database,
citations per document, % uncited, FWCI and % in the top 10% (OpenAlex), % open access,
% international collaboration, authors per document, first and last year and mean year. With the
self-citations computed, citations from the dataset and the % of self-citations are added, and at
the level of authors, the documents and the share signed in first place.

With the inferred gender come the **% of authorships by women** and the **% of authorships of
undetermined gender** (for any unit, be it countries, institutions, journals, topics or years),
gender as the colour of authors and in co-authorship networks, and three breakdowns of the
documents, which are the gender of the first authorship, that of the last one and the composition
of the team (women only, mixed, men only). The colours are violet and green, not pink and blue.

## Methods

- **Network layout.** Four algorithms, to choose in the options. They are the VOS mapping
  technique (van Eck, Waltman, Dekker and van den Berg, 2010; Waltman, van Eck and Noyons, 2010),
  the LinLog energy model with degree-weighted repulsion (Noack, 2007, 2009), ForceAtlas2
  (Jacomy, Venturini, Heymann and Bastian, 2014) and Fruchterman–Reingold (1991). The energy
  models and the force laws are those of the publications. What is Bib-a-Viz's own is the
  minimisation method for VOS and LinLog, the scaling of the weights to a mean of 1 and the
  treatment of networks that are not connected, which those methods do not define. In them each
  component is laid out on its own, with an area proportional to its number of nodes, and the
  smaller ones are placed around the largest, in columns at its sides or in rows above and below
  if it is very elongated, so the distance between components means nothing. The options let you
  keep the main component only. When the layout changes, the nodes travel on screen from where
  they were to their new place, and the result is the same with the same seed. Links are
  normalised by association strength (van Eck and Waltman, 2009) and counting can be full or
  fractional (Perianes-Rodríguez, Waltman and van Eck, 2016).
- **Network clusters.** The Leiden algorithm (Traag, Waltman and van Eck, 2019) or the Louvain
  algorithm (Blondel, Guillaume, Lambiotte and Lefebvre, 2008), on modularity with a resolution
  parameter (Newman and Girvan, 2004; Reichardt and Bornholdt, 2006) or, with normalised links,
  on its equivalent for the VOS technique (Waltman, van Eck and Noyons, 2010). They are repeated
  from several random starts and the best partition is kept. The standard **modularity Q**
  (resolution 1, original weights) is always shown. The minimum cluster size is a later step,
  foreign to the algorithms, in which the smaller clusters are merged with the neighbour they are
  most linked to. Checked against the network of Zachary's karate club, where both reach the
  known optimum, Q = 0.4198 with four clusters.
- **Clusters as the unit.** Above the network, the "Unit" selector goes from the items to the
  clusters, which are then the unit of analysis. They can be seen as a network of clusters, where
  the value of each node is the total, the mean, the median or the number of its items and that
  of each link, the sum, the mean or the median of the existing links between the members of
  both, or as a scatter plot. By default this is the strategic diagram of co-word analysis
  (Callon, Courtial and Laville, 1991), with centrality (sum of the weight of the links with
  other clusters) against density (sum of the weight of the internal links per item), on the
  links as they are normalised, and the medians as reference. Each cluster carries the name of
  its two main items until another one is written, which goes to the legend, the map, the diagram
  and the exported data.
- **Pruning of the links.** When a network has too many links to be read, pruning removes the
  ones that say least, in two ways. **Pathfinder** leaves the strongest paths. It is the
  PFNET(r = ∞, q = n − 1) network of Schvaneveldt, Durso and Dearholt (1989), in which the
  strength of a path is that of its weakest link and a link is kept when no other path between
  its two ends is stronger than it. It is computed with the MST-Pathfinder algorithm of Quirin,
  Cordón, Guerrero-Bote, Vargas-Quesada and Moya-Anegón (2008), which takes the links from the
  strongest to the weakest as Kruskal's algorithm does and judges together those that weigh the
  same, so the result is the union of all the maximum spanning trees. That is why, in a network
  with many links of the same weight, such as a co-authorship where nearly every pair signs
  once together, it removes little. The **maximum spanning tree** (Kruskal, 1956) goes further
  and leaves only the links needed for everything to stay joined, one fewer than nodes in each
  component. Among links of the same strength it keeps first the one with more weight. In both
  cases the links are taken as they are normalised, and no node is cut off. **Pruning changes
  the network.** Clusters, layout and centrality are worked out on the links that are left, so
  the map changes, and the application says so before pruning and notes it in the method note.
  In direct citation every link weighs the same and there is nothing to prune. Checked against
  the definition on the karate club network.
- **Documents with too many authors.** A paper by a large consortium, with hundreds of authors,
  would add tens of thousands of equal links among them all and bury the rest of a
  co-authorship network. Documents with more than 200 items of the chosen level are left out of
  the network, the number can be changed, and the figure and its method note say how many they
  were. In tables and in every other figure those documents count like the rest.
- **What is behind a link.** A click on a link opens, under the network, a window with what that
  link stands for, read again from the records. These are the documents two authors,
  institutions or countries sign together, the documents where two keywords meet, the document
  that cites and the one cited, the documents of the dataset that cite two references together,
  or the references shared by two documents or by the documents of two units. Between two
  clusters they are the links of their items.
- **Network centrality.** Degree and strength (Freeman, 1978; Barrat et al., 2004), betweenness
  (Freeman, 1977) with the algorithm of Brandes (2001) on unweighted shortest paths, harmonic
  closeness (Marchiori and Latora, 2000) and eigenvector (Bonacich, 1972) on the weights of the
  links. The network is treated as undirected.
- **Cited references.** Each database writes references in its own way. When the data bring lists
  from several, before a citation, co-citation or coupling network is generated a window says how
  many documents have references in each database, how many in several at once and how many
  references would be repeated if the lists were simply mixed, and lets you choose one database,
  several or all. Direct citation can read them all without counting anything twice, because
  each reference is looked up among the documents of the dataset (by DOI, by the OpenAlex
  identifier, by first author, year, volume and page in Web of Science or by title and year in
  Scopus). In co-citation and coupling, with a single database by default, when several are
  chosen each document contributes a single list, that of the database with the highest
  priority, and between lists from different databases a reference is only recognised as the same
  by its DOI or by being a document of the dataset. The links of direct citation are directed,
  from the citing document to the cited one, and are drawn with an arrowhead. In the coupling of
  authors, sources, institutions or countries a document is never coupled with itself, so two
  authors are not joined by the references of the work they sign together.
- **Typography and legends.** The titles of the figures and of the interface are set in Source
  Serif 4 (Adobe, OFL licence), bundled with the application, and the rest of each figure stays
  in Helvetica or Arial, as journals ask. In the PNG the typeface travels inside the image. In
  the SVG it is named and, if it is not installed, the program that opens it will use another
  serif. In networks colour is explained at the top, centred, and size at the bottom right, with
  concentric circles.
- **Colour.** The categorical palette was validated with a simulation of colour blindness
  (protanopia and deuteranopia; Machado, Oliveira and Fernandes, 2009) in light and in dark mode.
  It is assigned in a fixed order and, from the ninth item on, grouped into "Other".
- **Inferred gender.** For each author the given name is taken (initials are ignored) and looked
  up in the World Gender-Name Dictionary 2.0 (Raffo, 2021; Lax Martínez et al., 2021) together
  with their most frequent country. If the dictionary has no data for that country, the countries
  where the name appears are combined. A gender is only assigned when its weight reaches the
  threshold (0.90 by default, as in the CWTS Leiden Ranking), and the rest stays "undetermined".
  The share of authorships by women is computed over the authorships of determined gender
  (equivalent to PA(F|MF)) and always goes with the undetermined share (PA(unknown)). It is a
  statistical, binary estimate from names, not anyone's gender identity. It does not recognise
  non-binary people, is less accurate with names of some origins and says nothing about those who
  sign with initials (Santamaría and Mihaljević, 2018; Mihaljević et al., 2019; Lockhart, King
  and Munsch, 2023). It serves to describe sets, not to label people. The compact dictionary is
  generated with `scripts/build_gender_dict.py`.
- **Self-citations.** Each document has a total number of citations, the one its database gives.
  Those that come from other documents of the dataset can be seen, with the same matching of
  references the citation network uses, and of them those that meet a criterion count as
  self-citations. By default it is sharing an author, the author self-citation (Aksnes, 2003;
  Glänzel, Thijs and Schlemmer, 2004). It can also be sharing an institution, a country or a
  source, or any citation that comes from the dataset, for when the dataset is the output of a
  person, a group, an institution or a journal. The share of self-citations is self-citations
  over total citations. It is a minimum, because self-citations from documents outside the
  dataset are not seen, and the estimate improves the more complete the output of whoever is
  studied is in it. Names are compared as they are written, so it is worth unifying the variants
  first. Citing oneself is common and legitimate, and the figure alone does not point to bad
  practice.
- **Dimensions of the indicators.** Each indicator belongs to one of the dimensions that
  Arroyo-Machado (2024) distinguishes in *Fuentes bibliométricas*, which are scientific output,
  scientific impact, collaboration, societal impact, open access and leadership, plus the
  inferred gender. Societal impact appears dimmed because it needs altmetrics, which the
  application does not collect yet.

## Works it builds on

Bib-a-Viz grows out of its author's courses, notes and publications on how to plan and carry out a
bibliometric analysis. The guided analysis, the warnings about the data and the tips of each
visualisation come from them.

- Arroyo-Machado, W. (2026). *Bibliometría con cabeza: análisis riguroso vs. bibliometría pop*.
  #YosigoUGR workshop, 20 February 2026. HackMD. <https://hackmd.io/@Wences/bibliometria_pop>
- Arroyo-Machado, W. (2021). *Cómo no hacer un análisis bibliométrico*. #YoSigoPublicando course,
  29 October 2021. Zenodo. <https://doi.org/10.5281/zenodo.5624316>
- Arroyo-Machado, W. (2025). Minimalismo bibliométrico: contra el abuso y la banalización de las
  métricas. *Anuario ThinkEPI*, 19, e19a06. <https://doi.org/10.3145/thinkepi.2025.e19a06>
- Arroyo-Machado, W. (2024). *Fuentes bibliométricas: guía práctica de selección y uso*. Editorial
  UOC. Draft of the manuscript on Zenodo. <https://doi.org/10.5281/zenodo.15873669>
- Torres-Salinas, D. and Arroyo-Machado, W. (2026). OpenAlex. Grandeza y cicatrices de un
  Frankenstein bibliográfico. *Anuario ThinkEPI*, 20, e20a12.
  <https://doi.org/10.3145/thinkepi.2026.e20a12>
- Arroyo-Machado, W. and Torres-Salinas, D. (2026). OpenAlex. Del kintsugi bibliográfico al control
  de daños. *Anuario ThinkEPI*, 20, e20a18.
- Arroyo-Machado, W. (2025). *Scientometric tools: Overview and examples*. ESSS, Granada, 10
  September 2025. Zenodo. <https://doi.org/10.5281/zenodo.17090921>
- Arroyo-Machado, W., Torres-Salinas, D. and Robinson-Garcia, N. (2021). Identifying and
  characterizing social media communities: a socio-semantic network approach to altmetrics.
  *Scientometrics*, 126(11), 9267–9289. <https://doi.org/10.1007/s11192-021-04167-8>

## Acknowledgements and resources

Bib-a-Viz builds on the work of other people. The full list, with its references, is under *About*
inside the application and in [LICENSE-CONTENT.md](../LICENSE-CONTENT.md). In particular, the
**Viridis** ramp (van der Walt, Smith and Firing, matplotlib), the **Zissou** ramp (`wesanderson`
package, by Karthik Ram and Hadley Wickham), **D3** (Bostock, Ogievetsky and Heer), the
cartography of **Natural Earth**, the open data and services of **OpenAlex**, **ROR** and
**OpenStreetMap**, WIPO's **World Gender-Name Dictionary 2.0** (Raffo, 2021; CC0),
**genderize.io** and Lisa Charlotte Muth's guide to colour for gender data (Datawrapper, 2018).
If you publish a figure made with these palettes or methods, cite them.

## Known limitations

- The readers have been tried with real exports from WoS, Scopus and OpenAlex. The counts of the
  application (documents, citations, sources, authors, co-authorships, types and access routes)
  have been checked against an independent reading of two real Scopus exports, of 939 and of
  8,143 records. If an export gives trouble, keep a sample so that the reader can be fixed.
- **Size.** Tested with real Scopus exports of 42,083 records (840 MB in three files, with their
  references) and with synthetic datasets of up to 100,000 records. The 840 MB are read in about
  fifteen seconds, take a little over 1 GB of memory, and the project reopens in a few seconds.
  Files are read and projects are saved in pieces, and charts and networks have been drawn with
  thousands of random combinations of options without errors. Beyond that size it is untested,
  and networks show 1,000 nodes at most. In the web version the project is kept inside the
  browser, which limits the room it lets a page use.
- The CSV from the OpenAlex website does not link each author to their institution or name the
  references (identifiers only). The JSON from the API is more complete.
- The normalisation of names is heuristic and proposes groups that have to be reviewed.
- The inferred gender is binary and approximate. In datasets with many signatures by initials or
  with names the dictionary covers poorly, the undetermined share can be very high.
- The Windows and Linux installers have not been tried yet, and the macOS one is not notarised.
- Citations from different databases are not comparable with each other, so use those of a single
  database to compare.
