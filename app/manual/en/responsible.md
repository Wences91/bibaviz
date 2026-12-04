# Responsible use and privacy

Bib-a-Viz is designed in line with DORA and CoARA. It is not a signatory nor is it certified by them. What follows is what that means when using it.

## What the application does for you

- There are no journal metrics and no h-index. Nothing is worked out that judges a work by the journal it appears in or that sums up a career in one number.
- Raw citations propose the normalised indicator first. Comparing citations between fields or between different years without normalising rewards the fields that cite most and the oldest works.
- Figures that compare people carry a fixed note, which recalls that an indicator does not replace qualitative judgement.
- Each figure is exported with its method note, which says where the data come from, what was counted and what its limits are.
- Every option is always shown. Those with no data come dimmed, with the reason and with the coverage, so that what is missing can be seen.

## What is up to you

- Start from a question. A figure without a question says little.
- Look at the coverage before interpreting. What a database does not index does not exist for the figure.
- State the limitations. The problems of the dataset, the filters applied and the cleaning decisions are part of the result.
- Do not use an indicator to decide about a person. Indicators describe sets.

## Inferred gender

Gender is inferred from the given name, and it is an estimate. The application always calls it inferred gender, shows the "undetermined" group and does not use pink and blue. Use it to describe large sets, never to assign a gender to anybody.

## Self-citations

Self-citations are estimated against the total citations the database gives, and only those that come from the dataset itself are seen. The result is always a minimum.

## Privacy

Your data are processed on your computer. Nothing leaves it except what you ask for in [Enriching](enrich.md) or when searching OpenAlex, and only with what is essential, which are the DOIs, the names of the institutions or, if you ask for it, the given names left unresolved.

In the web version data are processed in the browser and are not sent to any server either. Projects are kept inside the browser, on that computer. The desktop app is the safer choice for sensitive data.

## To know more

- The [point-by-point statement](https://github.com/Wences91/bibaviz/blob/main/docs/RESPONSIBLE-USE.md) of how the application responds to DORA and CoARA.
- The [methods and their limits](https://github.com/Wences91/bibaviz/blob/main/docs/METHODS.md), with the references of each algorithm.
