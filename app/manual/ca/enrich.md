# Enriquir

**Enriquir** afegeix als teus registres quatre coses que no portaven, preses de fonts obertes o calculades a partir d'ells. Totes són opcionals.

![Les quatre opcions d'Enriquir](../img/ca/enrich.webp)

## Completar amb OpenAlex

Cerca cada DOI a OpenAlex i afegeix el que la teva base original no ofereix. És útil sobretot per a registres de Web of Science o de Scopus, que així guanyen una classificació temàtica comuna i un impacte normalitzat. Pots demanar quatre coses.

- La classificació temàtica, amb topic, subcamp, camp i domini.
- L'impacte normalitzat, amb el FWCI i el percentil, i les citacions d'OpenAlex.
- Els camps buits, com el resum, els països, les institucions o l'accés obert.
- Les referències citades, per a les xarxes de citació.

Només s'envien els DOI. OpenAlex assigna temes i afiliacions de manera automàtica, així que revisa el que resulti estrany.

## Geolocalitzar institucions

Cerca les coordenades de cada institució per situar-la al mapa. Només envia els noms de les institucions. Sense aquest pas es poden fer mapes per país, però no el d'institucions.

## Inferir el gènere dels autors

Estima el gènere a partir del nom de pila, amb un diccionari que va dins de l'aplicació i funciona sense connexió. Els noms que no resol es queden al grup «sense determinar», que sempre s'ensenya.

És una inferència i no una dada. Serveix per veure patrons en un conjunt, no per dir res d'una persona, i per això la interfície i les figures parlen sempre de gènere inferit. Abans de fer-lo servir, llegeix [Ús responsable i privadesa](responsible.md).

## Autocitacions

Calcula quina part de les citacions de cada document arriba del mateix conjunt i, d'aquestes, quines són autocitacions segons el criteri que triïs. El resultat s'estima sobre el total de citacions que dona la base de dades, i és sempre un mínim, perquè només es veuen les citacions que arriben des dels documents que tens.

## El que surt de l'ordinador

Enriquir és l'únic moment en què Bib-a-Viz es connecta a internet, i només envia l'imprescindible.

| Opció | Què s'envia | A qui |
|---|---|---|
| Completar amb OpenAlex | Els DOI | OpenAlex |
| Geolocalitzar institucions | Els noms de les institucions | OpenAlex, ROR i OpenStreetMap |
| Inferir el gènere | Res, tret que demanis resoldre en línia els noms de pila que queden | genderize.io |
| Autocitacions | Res | Ningú |
