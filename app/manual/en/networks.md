# Networks

A network draws relations. Each node is an item of the level chosen and each link joins two that have something in common. Bib-a-Viz builds five kinds.

| Network | It joins two items when |
|---|---|
| **Collaboration** | They sign a document together |
| **Thematic map (co-occurrence)** | They appear in the same document, like two keywords |
| **Direct citation** | One document of the dataset cites another |
| **Co-citation** | One document cites them both |
| **Bibliographic coupling** | They share references |

The last three need the references of each record. If your dataset does not have them, they can be asked for in [Enriching](enrich.md).

![A thematic map of keywords, with its clusters](../img/en/network.webp)

## Reading a network

- The size of a node says in how many documents it appears.
- The width of a link says how much its two ends share.
- Closeness is decided by the layout, which brings together what is most joined.
- The colour says which cluster each node belongs to.

Legends always go in the same place, colour at the top and size at the bottom right.

## What is behind a link

A click on a link opens under the network a window with what holds it, read again from the records. Depending on the network these are the documents in common, the citing document and the cited one, the documents that cite two references together or the shared references. It serves to check that a striking relation is what it seems.

[A keyword map and what is behind a link (clip)](../clips/en/network.webm)

## What enters the network

In the options, **Data** decides what comes in.

- The minimum of occurrences and the maximum of nodes leave out what appears little.
- **Counting** chooses between **Full**, where each document counts one in each link, and **Fractional**, where a document with many items shares out its weight.
- **Normalisation** corrects that what appears most tends to join with everything. **Association** is the option to start from.
- **Main component only** takes away the loose groups that do not link with the rest.

Documents with more than 200 items of the level do not enter the network, because a single one would produce thousands of links. The figure says how many there are, and the limit is changed in **Max. items per document**.

## Clusters

Clusters gather the nodes that relate most to each other. In **Clusters** you choose the algorithm, **Leiden** or **Louvain**, the resolution, which gives more clusters the higher it is, and the minimum size. The modularity, read below, measures how far apart the groups are.

Clusters are also a unit of analysis of their own. The **Unit** selector above the network changes from **Items** to **Clusters**, and then the figure shows the network of clusters or compares them in a scatter plot. Their names can be edited, and the change shows in the legend and on the map.

## Pruning the links

A dense network cannot be read. Under **Links**, **Pruning** offers two ways of leaving only the links that hold it.

- **Pathfinder** leaves the strongest paths and keeps every tie, so in networks with many links of the same weight it removes little.
- **Maximum spanning tree** leaves one link fewer than nodes, the skeleton of the network.

> Pruning changes the network. Clusters, layout and centralities are worked out on the links that remain. The application warns before doing it and the method note says so.

If you only want to lighten the drawing without touching the calculation, **Links shown** shows part of the links and leaves the network as it is.

## References from several databases

Each database writes references in its own way, and mixing them would give false links. Before a citation, co-citation or coupling network is made with data from several databases, a window shows how much they overlap and lets you choose which to use.

## Maps

Geographic maps are the other way of drawing places and their relations. Those of countries come from the affiliations, and a document with several countries counts in each of them. The one of institutions needs them geolocated first in [Enriching](enrich.md).

![The documents by country](../img/en/map.webp)
