<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/img/logo-dark.svg">
    <img src="docs/img/logo.svg" width="104" height="104" alt="Bib-a-Viz logo, two nodes for eyes and a curved edge for a smile">
  </picture>
</p>

<h1 align="center">Bib-a-Viz</h1>

<p align="center"><b>Thoughtful bibliometric analysis, from the data to a clear figure, with every decision in your hands.</b></p>

<p align="center">
  <a href="https://wences91.github.io/bibaviz/">Try it in your browser</a> |
  <a href="#install-and-run">Install</a> |
  <a href="app/manual/en/README.md">Manual</a> |
  <a href="docs/METHODS.md">Methods</a> |
  <a href="docs/RESPONSIBLE-USE.md">Responsible use</a> |
  <a href="README.es.md">Español</a>
</p>

<p align="center"><img src="docs/img/welcome.gif" width="860" alt="Bib-a-Viz opening. The logo blinks, smiles and settles above the three ways of working"></p>

Bib-a-Viz is an open-source app to process bibliographic data and build bibliometric
visualisations in a quick, guided and very visual way. It runs on the desktop (macOS, Windows
and Linux) and in the browser, in English, Spanish and Catalan. It serves those who are starting
as much as those who already master these analyses, because it proposes, warns and explains,
but does not decide for you.

> **Beta.** Bib-a-Viz is a made-to-measure tool that EC3metrics is designing out of its experience
> in bibliometrics. It may contain errors and its features may change, so check what you get
> before using or publishing it. For any question or suggestion, write to <info@ec3metrics.com>.

## Three ways of working

| Mode | What for |
|---|---|
| **Guided analysis** | Start from what you want to know. It asks one thing at a time, with a bar that shows how far you are, turns your topic into concepts and a first search strategy for Web of Science, Scopus and OpenAlex, says which sources come first and proposes the figures that answer your goal. Your purpose stays at hand throughout and can be taken away as a file. |
| **Project** | The full mode. A folder per project, with a data area (sources, data sheet, summary, problems, cleaning and enrichment) and as many visualisations and dashboards as you need, in tabs linked to the data. |
| **Quick viz** | Straight to the point. Import, check the minimum, pick one visualisation and export it. It can become a project at any time. |

## Learn to use it

- **The manual** explains how each thing is done, chapter by chapter. It travels inside the
  application, under *Help*, and it is also read here in [English](app/manual/en/README.md),
  [Spanish](app/manual/es/README.md) and [Catalan](app/manual/ca/README.md). In the web version
  it has its own address, <https://wences91.github.io/bibaviz/#manual>.
- **The example project** opens with one click from the start screen. It holds 982 journal
  articles and reviews on altmetrics from OpenAlex, whose data are CC0, and a walk of eleven
  steps goes through its data, its figures and its networks. No step compares people.
- **The tutorials** are short clips of the most common tasks, with captions and no voice. They
  are in the last chapter of the manual.

## From the data to the figure

**Data you know, because you decided how they were built.**

- **Import** files from Web of Science, Scopus, OpenAlex, RIS, BibTeX and generic CSV, or
  retrieve the records from the OpenAlex API, with a search built from conditions on terms,
  people, journals, institutions and topics. Large files are read in pieces, with a bar that
  says how far the reading has got.
- **Combine databases** into one dataset. The assistant asks what it cannot decide for you, which
  is how to identify duplicates and which database rules, and keeps the citations, identifiers
  and references of each one apart.
- **Look before you analyse**, with an editable data sheet, a summary board of counts and boxes
  you choose, and a list of problems, grouped by what they affect, that says how much each one
  limits every analysis.
- **Clean without deleting.** Normalise name variants, filter by document type, source type and
  period, and review possible versions. A filter sets records aside and can be taken away at any
  time, and every decision goes to a log.
- **Enrich**, if you want, from open services (OpenAlex, ROR, OpenStreetMap), estimate
  self-citations and infer the gender of the authors from their given names, always shown with
  its undetermined share.

**Figures that do not decide for you.**

<p align="center"><img src="docs/img/builder.gif" width="860" alt="Building a figure. It starts empty, the level of analysis is chosen on a stack of layers, an indicator is dragged to its space and it is exported with its method note"></p>

A new figure starts empty. First you choose the level of analysis on a stack of layers, from the
largest, which gathers most, such as a country, to the finest, such as an author or each document.
Then you drag each indicator, arranged by dimension, to its space, which sits where the chart
draws it. What fits the data is suggested but never placed on its own. Every option is always in
view, with the share of records that hold the data it needs. Each level has an icon and a colour
of its own, the same in every figure.

Once the figure is drawn, what goes on each axis is changed with a click on the title of that
axis, in the figure itself. The axes can be swapped and given limits or a logarithmic scale, the
legend is dragged to any corner or side, years can be gathered in periods, and size and colour
are added as a third and a fourth variable.

| Family | Charts |
|---|---|
| Evolution & trends | bars per year, lines, stacked areas, streamgraph, ranking over time, temporal heatmap |
| Comparison & benchmarking | scatter plot, lollipop, ranked bars, dumbbell, heatmap, slope chart |
| Distributions | histogram, box plot, density, treemap, concentration curve, composition, people pictogram, overlap between databases |
| Network analysis | collaboration, thematic map, direct citation, co-citation and bibliographic coupling, with four layouts, Leiden or Louvain clusters, centralities, pruning of the links (Pathfinder or maximum spanning tree) and the detail of what is behind each link |
| Geographic map | choropleths, bubbles, collaboration between countries, geolocated institutions |
| Tables | indicators table, with each column as a figure, a bar, a heat cell, a circle, a density or a trend |

Figures are exported to SVG, PNG and CSV, by default with a **method note** next to them that
states the sources, the indicators, the method and the limits.

**Dashboards made to measure.** A dashboard is a sheet of its own where you lay out the figures
of the project, size them as you like and add blocks of text written in Markdown. A change in a
figure or in the data reaches the dashboard on its own, and it is printed or saved as a PDF.

## A look inside

<table>
  <tr>
    <td width="50%"><img src="docs/img/guided.png" alt="Guided analysis, with a topic turned into concepts and a query for each database"><br><sub><b>Guided analysis.</b> A topic in your own words becomes concepts and a search strategy for each database.</sub></td>
    <td width="50%"><img src="docs/img/duplicates.png" alt="Import assistant asking how to identify duplicates without a DOI"><br><sub><b>Combining databases.</b> The assistant asks how to treat duplicates without a DOI and shows what each answer gives.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/img/problems.png" alt="List of problems found in the data, each with how much it limits the analysis"><br><sub><b>Problems.</b> What is missing or mixed in the data, and how much it limits each analysis.</sub></td>
    <td><img src="docs/img/network.png" alt="Thematic map of keywords, coloured by cluster"><br><sub><b>Thematic map.</b> Co-occurrence of keywords with Leiden clusters, their modularity and names you can edit.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/img/map.png" alt="World map with arcs for the collaboration between countries"><br><sub><b>Geographic map.</b> Collaboration between countries, with the options in a side panel.</sub></td>
    <td><img src="docs/img/notice.png" alt="Notice shown before a guided analysis starts"><br><sub><b>Before you start.</b> The guided analysis opens with a short notice on what a tool like this does not give.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/img/summary.png" alt="Summary of the dataset, with three counts on top and three boxes with bars and a ring"><br><sub><b>Summary.</b> A few counts and boxes, as bars or a ring, to get to know the dataset before analysing it.</sub></td>
    <td><img src="docs/img/dashboard.png" alt="A dashboard with a block of text, bars per year, a map of collaboration and a thematic map"><br><sub><b>Dashboard.</b> Figures of the project laid out to measure on a sheet, with blocks of text.</sub></td>
  </tr>
</table>

<sub>The images show the interface in English and light mode, with the author's own publications as sample data.</sub>

## Install and run

**In the browser.** Bib-a-Viz runs with nothing to install at <https://wences91.github.io/bibaviz/>.
Data are processed in your browser and are not sent to any server. Projects are kept inside the
browser, on your computer, and not in a folder, so project folders need the desktop app, which
is also the safer choice for sensitive data.

**On the desktop.** The installers for macOS (Apple Silicon) and for Windows are on the
[releases page](https://github.com/Wences91/bibaviz/releases/latest). They are not code-signed,
so the system warns before opening them, and the notes of each release say how to allow them.

**From the code**, with Node.js 20 or later.

```bash
git clone https://github.com/Wences91/bibaviz.git
cd bibaviz
npm install
npm start
```

`npm run dist` builds the installer of your system (`.dmg` on macOS, `.exe` on Windows,
`.AppImage` on Linux).

The interface has no build step, it is plain ES modules in `app/`. `npm run web` serves it to a
browser at <http://127.0.0.1:8791/app/> (on Windows, `python scripts/dev-server.py 8791`) and
`npm test` runs the tests. In a synced folder (OneDrive, Dropbox…), `scripts/desktop.sh run` and
`scripts/desktop.sh package mac` keep the dependencies and the installers outside it, in
`~/.bibaviz-dev`. The images of this page are taken again with `scripts/screenshots.mjs`, and
the pictures and clips of the manual with `scripts/manual-media.mjs`.

## A project is a folder

```
my-project/
  bibaviz.json         settings, sources, cleaning rules and decisions log
  README.md            readable account of how the dataset was built
  data/records.jsonl   the unified dataset, one record per line
  data/removed.jsonl   the records set aside by the cleaning filters, so that they can come back
  data/gender.json     the gender inferred for each author name, when it has been inferred
  sources/             untouched copy of the imported files
  views/<id>.json      one file per visualisation
  boards/<id>.json     one file per dashboard
  exports/             exported figures and tables
```

They are all text files, which can be versioned with Git and read without Bib-a-Viz.

## Privacy

Files are processed on your computer. The app only goes online when you ask it to, to retrieve or
enrich records, and only with the data it needs (search terms, DOIs, names of institutions), to
`api.openalex.org`, `api.ror.org` and `nominatim.openstreetmap.org`. Gender is inferred locally.
Only if you turn on the fallback are the unresolved given names (no surnames) and the country
code sent to `api.genderize.io`.

## Responsible use

Bib-a-Viz is designed in line with DORA and CoARA. This is a statement of design, not a signature
or a certificate. There are no journal metrics and no h-index, a fixed note appears when a figure
compares people, normalised impact is offered before raw citations, and the guided analysis opens
with a short notice on what a tool like this does not give, which is that a figure with no
question says little, that an indicator does not decide and that everything comes from the data. The
[statement, point by point](docs/RESPONSIBLE-USE.md), says what each decision covers and what is
left out.

## Methods and limits

Methods are implemented from their publications and the algorithm is cited, not a program. Among
them are VOS, LinLog, ForceAtlas2 and Fruchterman–Reingold for the layouts, Leiden and Louvain
for the clusters, Pathfinder and the maximum spanning tree for pruning, and WIPO's World
Gender-Name Dictionary for the inferred gender.
[Methods, data and limits](docs/METHODS.md) describes how the dataset is built, each method with
its references, the author's works the app builds on, the resources of others and the known
limitations.

## How to cite

If you use Bib-a-Viz in a piece of work, cite the app with the version you used.

> Arroyo-Machado, W. (2026). *Bib-a-Viz* (Version 0.5.1) [Computer software]. EC3metrics.

The methods and resources of others are cited apart, with the references of
[Methods](docs/METHODS.md) and of *About* inside the app.

## Authorship and use of AI

Bib-a-Viz was **conceived by Wenceslao Arroyo-Machado**, who built it by guiding **Claude (Fable
5.2 model, by Anthropic)**. The design, the methodological criteria and the decisions are the
author's, and the code was generated with AI under the author's direction and review.

## Licence

Code under the [MIT](LICENSE) licence. Guides, help texts, illustrations and palettes under
[CC BY 4.0](LICENSE-CONTENT.md). Bugs and suggestions are collected in the
[issues](https://github.com/Wences91/bibaviz/issues) of the repository.
