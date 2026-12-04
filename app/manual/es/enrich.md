# Enriquecer

**Enriquecer** añade a tus registros cuatro cosas que no traían, tomadas de fuentes abiertas o calculadas a partir de ellos. Todas son opcionales.

![Las cuatro opciones de Enriquecer](../img/es/enrich.webp)

## Completar con OpenAlex

Busca cada DOI en OpenAlex y añade lo que tu base original no ofrece. Es útil sobre todo para registros de Web of Science o de Scopus, que así ganan una clasificación temática común y un impacto normalizado. Puedes pedir cuatro cosas.

- La clasificación temática, con topic, subcampo, campo y dominio.
- El impacto normalizado, con el FWCI y el percentil, y las citas de OpenAlex.
- Los campos vacíos, como el resumen, los países, las instituciones o el acceso abierto.
- Las referencias citadas, para las redes de citación.

Solo se envían los DOI. OpenAlex asigna temas y afiliaciones de forma automática, así que revisa lo que resulte extraño.

## Geolocalizar instituciones

Busca las coordenadas de cada institución para situarla en el mapa. Solo envía los nombres de las instituciones. Sin este paso se pueden hacer mapas por país, pero no el de instituciones.

## Inferir el género de los autores

Estima el género a partir del nombre de pila, con un diccionario que va dentro de la aplicación y funciona sin conexión. Los nombres que no resuelve se quedan en el grupo «sin determinar», que siempre se enseña.

Es una inferencia y no un dato. Sirve para ver patrones en un conjunto, no para decir nada de una persona, y por eso la interfaz y las figuras hablan siempre de género inferido. Antes de usarlo, lee [Uso responsable y privacidad](responsible.md).

## Autocitas

Calcula qué parte de las citas de cada documento llega del propio conjunto y, de ellas, cuáles son autocitas según el criterio que elijas. El resultado se estima sobre el total de citas que da la base de datos, y es siempre un mínimo, porque solo se ven las citas que llegan desde los documentos que tienes.

## Lo que sale del ordenador

Enriquecer es el único momento en que Bib-a-Viz se conecta a internet, y solo envía lo imprescindible.

| Opción | Qué se envía | A quién |
|---|---|---|
| Completar con OpenAlex | Los DOI | OpenAlex |
| Geolocalizar instituciones | Los nombres de las instituciones | OpenAlex, ROR y OpenStreetMap |
| Inferir el género | Nada, salvo que pidas resolver en línea los nombres de pila que quedan | genderize.io |
| Autocitas | Nada | Nadie |
