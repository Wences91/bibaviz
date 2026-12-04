# Enriching

**Enrich** adds to your records four things they did not bring, taken from open sources or worked out from the records themselves. All of them are optional.

![The four options of Enrich](../img/en/enrich.webp)

## Completing with OpenAlex

It looks each DOI up in OpenAlex and adds what your original database does not offer. It is useful above all for records from Web of Science or Scopus, which gain a common thematic classification and a normalised impact. You can ask for four things.

- The thematic classification, with topic, subfield, field and domain.
- The normalised impact, with the FWCI and the percentile, and the OpenAlex citations.
- The empty fields, such as the abstract, the countries, the institutions or open access.
- The cited references, for citation networks.

Only the DOIs are sent. OpenAlex assigns topics and affiliations automatically, so check whatever looks odd.

## Geolocating institutions

It looks for the coordinates of each institution to place it on the map. It only sends the names of the institutions. Without this step maps by country can be made, but not the one of institutions.

## Inferring the gender of the authors

It estimates gender from the given name, with a dictionary that travels with the application and works offline. The names it cannot resolve stay in the "undetermined" group, which is always shown.

It is an inference and not a piece of data. It serves to see patterns in a dataset, not to say anything about a person, and that is why the interface and the figures always speak of inferred gender. Before using it, read [Responsible use and privacy](responsible.md).

## Self-citations

It works out what share of the citations of each document comes from the dataset itself and, of those, which are self-citations under the criterion you choose. The result is estimated against the total citations the database gives, and it is always a minimum, because only the citations that come from the documents you have are seen.

## What leaves the computer

Enriching is the only moment in which Bib-a-Viz connects to the internet, and it sends only what is essential.

| Option | What is sent | To whom |
|---|---|---|
| Completing with OpenAlex | The DOIs | OpenAlex |
| Geolocating institutions | The names of the institutions | OpenAlex, ROR and OpenStreetMap |
| Inferring gender | Nothing, unless you ask to resolve online the given names that are left | genderize.io |
| Self-citations | Nothing | Nobody |
