# Responsible use (DORA and CoARA)

English | [Español](RESPONSIBLE-USE.es.md) | [Back to the README](../README.md)

Bib-a-Viz is designed in line with the San Francisco Declaration on Research Assessment (DORA, 2012) and the Agreement on Reforming Research Assessment (CoARA, 2022). This is a statement of design, not a signature or a certificate. It says what each decision covers and what is left out, because responsible use rests in the end with whoever does the analysis.

<p align="center"><img src="img/notice.png" width="760" alt="The notice a guided analysis opens with, on what a tool like this does not give"></p>

| Point | What it asks | What Bib-a-Viz does | What is left out | Status |
|---|---|---|---|---|
| DORA 1 | Do not use journal-based metrics, such as the impact factor, to judge articles or people. | It neither computes nor imports journal metrics (impact factor, quartiles, SJR, CiteScore). A journal can be described as one more unit, by what it publishes and how it is cited within the dataset, but its value is never passed on to its articles or their authors. | — | Covered |
| DORA 3, 5 | Consider all research outputs, datasets and software included, and a broad range of impact measures, qualitative ones among them. | It works with every document type the databases carry and lets you describe them separately. | It only sees what is indexed and only measures citations. It captures neither influence on policy or practice nor any qualitative indicator. | Partly |
| DORA 11 | Be open and transparent about the data and methods behind every metric. | Open source, methods implemented from their publications and cited, a decisions log, and a method note that goes by default with every exported figure. | — | Covered |
| DORA 12 | Provide the data under a licence that allows reuse, with computational access. | Every project is a folder of text files that can be read without the application. | The licence of the data is that of their source. OpenAlex data are CC0, while Web of Science and Scopus have terms of their own that Bib-a-Viz cannot change. | Partly |
| DORA 13 | Be clear that manipulation of metrics is not tolerated and say how it is fought. | — | It does not detect self-citation, coercive citation or other forms of manipulation. Whoever does the analysis has to watch for them. | Not covered |
| DORA 14 | Account for document types and subject areas when metrics are used, aggregated or compared. | It warns when units are compared on raw citations and first offers the OpenAlex FWCI and percentile, normalised by field, year and type. It lets you filter and break down by document type. | If the dataset lacks those indicators, citations stay unnormalised and the figure says so. | Partly |
| DORA 15, 17, 18 | Assess on scientific content rather than publication metrics, and promote good practice. | When the unit of analysis is people, a fixed note recalls that the figure describes a set and assesses no one. The guided analysis opens with a notice that an indicator measures neither the quality of a work nor the merit of a person. | It cannot prevent misuse of the figures once exported. | Partly |
| CoARA 1 | Recognise the diversity of contributions and careers. | It describes any kind of indexed output, not only articles. | It does not see teaching, mentoring, peer review, data stewardship or any other contribution that leaves no bibliographic record. | Partly |
| CoARA 2 | Base assessment on qualitative judgement, with peer review at the centre and responsible use of indicators. | Indicators are presented as support. The guided analysis opens by recalling that an indicator does not decide, and the figures that compare people carry a note that says it again. | Qualitative evaluation lies outside the application. | Partly |
| CoARA 3 | Abandon inappropriate uses of journal- and publication-based metrics, in particular the impact factor and the h-index. | There are no journal metrics and the h-index has been removed. Counts of documents and citations per author remain available for description, with the warning that on their own they measure neither quality nor impact. | — | Covered |
| CoARA 4 | Avoid rankings of research organisations in assessment. | It neither uses nor reproduces international university rankings, and the tips warn that an ordered list of institutions must not be carried over to people, teams or units. | Institutions can still be ordered by an indicator. That is a description of one dataset, not a ranking of quality. | Partly |

In practice this comes down to four things you see while working.

- **No journal metrics and no h-index.** They are not among the indicators. A visualisation saved
  with the h-index shows a notice instead of being drawn.
- **A notice when people are compared.** When the unit of analysis is authors, a fixed note
  recalls that the figure describes a set and assesses no one.
- **Citations with context.** If units are compared on raw citations and the dataset has FWCI and
  percentile, these are offered first, and they are what new figures suggest.
- **Notice and method note.** The guided analysis opens with a short notice. A tool like this
  gives in two clicks figures that look like results, and the notice recalls that a figure with
  no question says little, that an indicator does not decide and that everything comes from the
  data. It does not ask what the analysis will be used for, because any use is fine. Every
  figure is exported by default with a note that gathers sources, indicators, method, limits
  and the decisions on record.

The numbers refer to the recommendations of the [San Francisco Declaration on Research
Assessment](https://sfdora.org/read/) (2012) and to the commitments of the [Agreement on Reforming
Research Assessment](https://coara.org/agreement/the-agreement-full-text/) (CoARA, 2022).

The statement lives in `app/js/data/responsible.js`, where the application takes it from, and
this table is copied from there.
