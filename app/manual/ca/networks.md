# Xarxes

Una xarxa dibuixa relacions. Cada node és un element del nivell triat i cada enllaç n'uneix dos que tenen alguna cosa en comú. Bib-a-Viz en construeix cinc tipus.

| Xarxa | Uneix dos elements quan |
|---|---|
| **Col·laboració** | Signen junts un document |
| **Mapa temàtic (coocurrència)** | Apareixen al mateix document, com dues paraules clau |
| **Citació directa** | Un document del conjunt en cita un altre |
| **Cocitació** | Un mateix document els cita tots dos |
| **Aparellament bibliogràfic** | Comparteixen referències |

Les tres últimes necessiten les referències de cada registre. Si el teu conjunt no les té, es poden demanar a [Enriquir](enrich.md).

![Un mapa temàtic de paraules clau, amb els seus clústers](../img/ca/network.webp)

## Llegir una xarxa

- La mida d'un node diu en quants documents apareix.
- El gruix d'un enllaç diu quant comparteixen els seus dos extrems.
- La proximitat la decideix la disposició, que acosta el que està més unit.
- El color diu a quin clúster pertany cada node.

Les llegendes van sempre al mateix lloc, el color a dalt i la mida a baix a la dreta.

## El que hi ha darrere d'un enllaç

Un clic en un enllaç obre sota la xarxa una finestra amb el que el sosté, llegit una altra vegada dels registres. Segons la xarxa són els documents en comú, el document que cita i el citat, els documents que citen juntes dues referències o les referències compartides. Serveix per comprovar que una relació cridanera és el que sembla.

[Un mapa de paraules clau i el que hi ha darrere d'un enllaç (clip)](../clips/ca/network.webm)

## Què entra a la xarxa

A les opcions, **Dades** decideix què hi entra.

- El mínim d'aparicions i el màxim de nodes deixen fora el que apareix poc.
- **Recompte** tria entre **Complet**, on cada document compta un a cada enllaç, i **Fraccionat**, on un document amb molts elements reparteix el seu pes.
- **Normalització** corregeix que el que més apareix tendeixi a unir-se amb tot. **Associació** és l'opció de partida.
- **Només el component principal** treu els grups solts que no enllacen amb la resta.

Els documents amb més de 200 elements del nivell no entren a la xarxa, perquè un de sol generaria milers d'enllaços. La figura diu quants són, i el límit es canvia a **Màx. d'elements per document**.

## Clústers

Els clústers reuneixen els nodes que més es relacionen entre ells. A **Clústers** tries l'algorisme, **Leiden** o **Louvain**, la resolució, que dona més clústers com més alta és, i la mida mínima. La modularitat, que es llegeix a sota, mesura quant se separen els grups.

Els clústers són a més una unitat d'anàlisi pròpia. El selector **Unitat** de sobre de la xarxa canvia d'**Elements** a **Clústers**, i llavors la figura ensenya la xarxa de clústers o els compara en un diagrama de dispersió. Els seus noms s'editen, i el canvi es veu a la llegenda i sobre el mapa.

## Podar els enllaços

Una xarxa densa no es llegeix. A **Enllaços**, **Poda** ofereix dues maneres de deixar només els enllaços que la sostenen.

- **Pathfinder** deixa els camins més forts i conserva tots els empats, així que en xarxes amb molts enllaços del mateix pes en treu pocs.
- **Arbre d'expansió màxima** deixa un enllaç menys que nodes, l'esquelet de la xarxa.

> Podar canvia la xarxa. Els clústers, la disposició i les centralitats es calculen sobre els enllaços que queden. L'aplicació avisa abans de fer-ho i la fitxa de mètode ho diu.

Si només vols alleugerir el dibuix sense tocar el càlcul, **Enllaços que es mostren** n'ensenya una part i deixa la xarxa com està.

## Referències de diverses bases

Cada base escriu les referències a la seva manera, i barrejar-les donaria enllaços falsos. Abans de generar una xarxa de citació, de cocitació o d'aparellament amb dades de diverses bases, una finestra ensenya quant se solapen i et deixa triar quines fer servir.

## Mapes

Els mapes geogràfics són l'altra manera de dibuixar llocs i les seves relacions. Els de països surten de les afiliacions, i un document amb diversos països compta a cadascun. El d'institucions necessita haver-les geolocalitzat abans a [Enriquir](enrich.md).

![Els documents per país](../img/ca/map.webp)
