# Importar i combinar dades

Tot comença pels fitxers que exportes d'una base de dades. Bib-a-Viz els llegeix al teu ordinador, reconeix de quina base venen i els combina en un únic conjunt sense duplicats.

## Quins fitxers llegeix

| Base de dades | El que convé exportar |
|---|---|
| Web of Science | El registre complet amb les referències citades, en un fitxer de text |
| Scopus | Un CSV amb tota la informació, incloses les referències |
| OpenAlex | El CSV o el JSON del seu web, o una cerca feta des de la mateixa aplicació |
| Altres | RIS i BibTeX, que porten menys camps |

Exporta sempre el registre complet. El que no s'exporta no es pot analitzar després, i sense les referències no hi ha xarxes de citació. A la finestra d'importar, **Com exportar de cada base** ho explica pas a pas.

## Importar

1. En un projecte, obre **Fonts** i prem **Afegir dades**.
2. Deixa anar els fitxers a la finestra, o fes clic per triar-los. Pots barrejar diverses bases. Els fitxers grans es llegeixen per trossos i una barra ensenya quant falta.
3. Prem **Continuar**. L'assistent ensenya els duplicats que ha trobat i pregunta el que no pot decidir sol.
4. Prem **Importar**.

Els fitxers es llegeixen al teu ordinador i no s'envien a cap servidor. Un projecte desa a més una còpia de cadascun, per poder-hi tornar.

## Duplicats i prioritat

Un mateix document sol ser en diverses bases. Els registres amb el mateix DOI es fusionen sempre. Per als que no tenen DOI, **Comparar també per títol** uneix els que comparteixen títol, any i primer autor, i **Només per DOI** els deixa separats.

Quan hi ha més d'una base, el pas **Prioritat** pregunta quina mana. La primera aporta el títol, l'any, la font, el tipus, els autors, les afiliacions i les paraules clau d'autor, i les altres omplen buits. Les citacions de cada base es conserven per separat, perquè no compten el mateix.

En acabar, **Solapament entre bases de dades** ensenya quant comparteixen les unes amb les altres.

## Cercar a OpenAlex sense sortir

Si no tens fitxer, **Cercar a OpenAlex** porta els registres directament. La cerca es munta per pestanyes, que són **Termes**, **Persones**, **Revistes i fonts**, **Institucions**, **Topics** i **Filtres**. Les pestanyes es combinen entre elles amb AND, i dins de cadascuna decideixes si les seves entrades se sumen, si s'han de complir totes o si s'exclouen.

Abans de portar res es veu quants treballs retorna la cerca, i la consulta exacta queda anotada al registre de decisions. Escriu els termes en anglès, que és l'idioma en què OpenAlex indexa gairebé tot.

## La secció Fonts

![La secció Fonts, amb el fitxer importat i el conjunt combinat](../img/ca/sources.webp)

**Fitxers importats** llista cada fitxer amb la seva base i els seus registres. **Conjunt combinat** diu quants registres únics queden i quants n'aporta cada base.

**Registre de decisions** anota tot el que canvia el conjunt, amb els registres que queden després de cada pas. És el que et permetrà explicar en un treball com es van construir les dades.

**Restablir…** torna el conjunt a com es va importar.

## El full de dades

**Full de dades** ensenya el conjunt com una taula, amb un registre per fila.

- El cercador mira a tot el full o només al camp que triïs al desplegable.
- **Columnes** decideix quins camps es veuen.
- Un clic en una capçalera ordena per aquell camp.
- Un clic al número d'una fila obre el registre sencer, amb la base de la qual procedeix cada dada.
- Un doble clic en una cel·la la deixa editar. El que corregeixis a mà no es toca en canviar la prioritat entre bases.
- **Exportar a CSV** desa el conjunt ja combinat i net.
