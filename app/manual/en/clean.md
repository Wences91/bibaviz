# Cleaning

A clean dataset is one in which you know what there is and can justify each decision. The tools of **Cleaning** propose and you decide. Everything is written down in the decisions log.

![Cleaning, with its three groups of tools](../img/en/clean.webp)

## Active now

At the very top, **Active now** lists the filters and the rules that are applied. Any of them can be taken away from there, also after closing the project and opening it again.

## Normalising

The tools under **Normalise** unify the different ways of writing the same thing. They remove no record, but they change how things are counted, because each variant left as it is counts as a different author, institution or term.

| Tool | What it joins |
|---|---|
| **Authors** | The ways of writing the name of one person |
| **Institutions** | Acronyms, languages and variants of each institution |
| **Keywords** | Singulars and plurals, hyphens and variants of the same term |
| **Sources** | Journals written in full and abbreviated |

Each tool proposes groups of variants and you approve the ones that are the same. It pays to normalise keywords before any thematic map, and authors before any co-authorship network.

## Filtering

A filter does not delete, it sets aside. **Types & period** decides which document types, which types of source and which years enter the analysis.

1. Tick the types you are interested in, or the ones that are not wanted.
2. Click **Keep what is ticked** or **Remove what is ticked**.
3. The filter appears in **Active now**, with the records it has set aside.

The document type says what each record is, and the type of source, where it is, be it a journal, a conference, a book or a repository. It pays to look at them together, above all with OpenAlex, which brings as articles many records that are copies, preprints or data deposited in a repository. **Tick repositories** marks them all at once.

In the period, **Up to last year** leaves out the current year, which is incomplete and distorts trends.

[Filtering by document type and taking the filter away (clip)](../clips/en/clean.webm)

## Reviewing duplicates

**Possible versions** shows the works with the same title that were not merged by themselves, such as a preprint and its article. You decide whether they count as one work or as two.

## Undoing and going back

There are three ways of going back, from less to more.

- **Undo** reverts the last change.
- Taking a filter or a rule away in **Active now** brings its records back to the dataset.
- **Reset…**, in **Sources**, reads the files again and leaves the dataset as it was imported.

> If you only want to narrow one figure, there is no need to filter the dataset. Each figure has its own filter by period and by types in its options.
