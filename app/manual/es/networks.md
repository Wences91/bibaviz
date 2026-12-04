# Redes

Una red dibuja relaciones. Cada nodo es un elemento del nivel elegido y cada enlace une dos que tienen algo en común. Bib-a-Viz construye cinco tipos.

| Red | Une dos elementos cuando |
|---|---|
| **Colaboración** | Firman juntos un documento |
| **Mapa temático (coocurrencia)** | Aparecen en el mismo documento, como dos palabras clave |
| **Citación directa** | Un documento del conjunto cita a otro |
| **Cocitación** | Un mismo documento los cita a los dos |
| **Emparejamiento bibliográfico** | Comparten referencias |

Las tres últimas necesitan las referencias de cada registro. Si tu conjunto no las tiene, se pueden pedir en [Enriquecer](enrich.md).

![Un mapa temático de palabras clave, con sus clústeres](../img/es/network.webp)

## Leer una red

- El tamaño de un nodo dice en cuántos documentos aparece.
- El grosor de un enlace dice cuánto comparten sus dos extremos.
- La cercanía la decide la disposición, que acerca lo que está más unido.
- El color dice a qué clúster pertenece cada nodo.

Las leyendas van siempre en el mismo sitio, el color arriba y el tamaño abajo a la derecha.

## Lo que hay detrás de un enlace

Un clic en un enlace abre bajo la red una ventana con lo que lo sostiene, leído otra vez de los registros. Según la red son los documentos en común, el documento que cita y el citado, los documentos que citan juntas dos referencias o las referencias compartidas. Sirve para comprobar que una relación llamativa es lo que parece.

[Un mapa de palabras clave y lo que hay tras un enlace (clip)](../clips/es/network.webm)

## Qué entra en la red

En las opciones, **Datos** decide qué entra.

- El mínimo de apariciones y el máximo de nodos dejan fuera lo que aparece poco.
- **Recuento** elige entre **Completo**, donde cada documento cuenta uno en cada enlace, y **Fraccionado**, donde un documento con muchos elementos reparte su peso.
- **Normalización** corrige que lo que más aparece tienda a unirse con todo. **Asociación** es la opción de partida.
- **Solo la componente principal** quita los grupos sueltos que no enlazan con el resto.

Los documentos con más de 200 elementos del nivel no entran en la red, porque uno solo generaría miles de enlaces. La figura dice cuántos son, y el límite se cambia en **Máx. de elementos por documento**.

## Clústeres

Los clústeres reúnen los nodos que más se relacionan entre sí. En **Clústeres** eliges el algoritmo, **Leiden** o **Louvain**, la resolución, que da más clústeres cuanto más alta, y el tamaño mínimo. La modularidad, que se lee debajo, mide cuánto se separan los grupos.

Los clústeres son además una unidad de análisis propia. El selector **Unidad** de encima de la red cambia de **Elementos** a **Clústeres**, y entonces la figura enseña la red de clústeres o los compara en un diagrama de dispersión. Sus nombres se editan, y el cambio se ve en la leyenda y sobre el mapa.

## Podar los enlaces

Una red densa no se lee. En **Enlaces**, **Poda** ofrece dos maneras de dejar solo los enlaces que la sostienen.

- **Pathfinder** deja los caminos más fuertes y conserva todos los empates, así que en redes con muchos enlaces del mismo peso quita poco.
- **Árbol de expansión máxima** deja un enlace menos que nodos, el esqueleto de la red.

> Podar cambia la red. Los clústeres, la disposición y las centralidades se calculan sobre los enlaces que quedan. La aplicación avisa antes de hacerlo y la ficha de método lo dice.

Si solo quieres aligerar el dibujo sin tocar el cálculo, **Enlaces que se muestran** enseña una parte de los enlaces y deja la red como está.

## Referencias de varias bases

Cada base escribe las referencias a su manera, y mezclarlas daría enlaces falsos. Antes de generar una red de citación, de cocitación o de emparejamiento con datos de varias bases, una ventana enseña cuánto se solapan y te deja elegir cuáles usar.

## Mapas

Los mapas geográficos son la otra forma de dibujar lugares y sus relaciones. Los de países salen de las afiliaciones, y un documento con varios países cuenta en cada uno. El de instituciones necesita haberlas geolocalizado antes en [Enriquecer](enrich.md).

![Los documentos por país](../img/es/map.webp)
