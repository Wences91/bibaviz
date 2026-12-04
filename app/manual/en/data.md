# Importing and combining data

It all starts with the files you export from a database. Bib-a-Viz reads them on your computer, recognises which database they come from and combines them into a single dataset with no duplicates.

## Which files it reads

| Database | What to export |
|---|---|
| Web of Science | The full record with the cited references, as a text file |
| Scopus | A CSV with all the information, references included |
| OpenAlex | The CSV or the JSON of its website, or a search made from the application itself |
| Others | RIS and BibTeX, which bring fewer fields |

Always export the full record. What is not exported cannot be analysed later, and without the references there are no citation networks. In the import window, **How to export from each database** explains it step by step.

## Importing

1. In a project, open **Sources** and click **Add data**.
2. Drop the files on the window, or click to choose them. You can mix several databases. Large files are read in pieces and a bar shows how much is left.
3. Click **Continue**. The assistant shows the duplicates it has found and asks what it cannot decide by itself.
4. Click **Import**.

Files are read on your computer and are not sent to any server. A project also keeps a copy of each one, so that it can go back to them.

## Duplicates and priority

One document is often in several databases. Records with the same DOI are always merged. For those with no DOI, **Also compare by title** joins the ones that share title, year and first author, and **DOI only** leaves them apart.

When there is more than one database, the **Priority** step asks which one leads. The first one supplies the title, the year, the source, the type, the authors, the affiliations and the author keywords, and the others fill the gaps. The citations of each database are kept apart, because they do not count the same.

At the end, **Overlap between databases** shows how much they share with each other.

## Searching OpenAlex without leaving

If you have no file, **Search OpenAlex** brings the records directly. The search is built in tabs, which are **Terms**, **People**, **Journals and sources**, **Institutions**, **Topics** and **Filters**. The tabs are combined with each other with AND, and within each one you decide whether its entries add up, must all be met or are left out.

Before anything is retrieved you see how many works the search returns, and the exact query is written down in the decisions log. Write the terms in English, which is the language OpenAlex indexes nearly everything in.

## The Sources section

![The Sources section, with the imported file and the combined dataset](../img/en/sources.webp)

**Imported files** lists each file with its database and its records. **Combined dataset** says how many unique records are left and how many each database supplies.

**Decisions log** writes down everything that changes the dataset, with the records left after each step. It is what will let you tell, in a paper, how the data were built.

**Reset…** takes the dataset back to how it was imported.

## The data sheet

**Data sheet** shows the dataset as a table, with one record per row.

- The search box looks in the whole sheet or only in the field you choose in the drop-down.
- **Columns** decides which fields are shown.
- A click on a header sorts by that field.
- A click on the number of a row opens the whole record, with the database each piece of data comes from.
- A double click on a cell lets you edit it. What you correct by hand is not touched when the priority between databases changes.
- **Export as CSV** saves the dataset already combined and cleaned.
