// What there is to learn from: the chapters of the manual and the example dataset. Only data,
// so that the tests can read it. The screens are ui/manual.js and ui/example.js.
import { asset } from '../core/asset.js';

/** The chapters of the manual, in order. The id is the name of the file in every language. */
export const CHAPTERS = [
  { id: 'start', icon: 'compass', title: { es: 'Empezar', en: 'Getting started' } },
  { id: 'data', icon: 'database', title: { es: 'Importar y combinar datos', en: 'Importing and combining data' } },
  { id: 'review', icon: 'alert', title: { es: 'Resumen y problemas', en: 'Summary and problems' } },
  { id: 'clean', icon: 'sparkle', title: { es: 'Limpiar', en: 'Cleaning' } },
  { id: 'enrich', icon: 'globe', title: { es: 'Enriquecer', en: 'Enriching' } },
  { id: 'figures', icon: 'iTrend', title: { es: 'Construir figuras', en: 'Building figures' } },
  { id: 'networks', icon: 'network', title: { es: 'Redes', en: 'Networks' } },
  { id: 'dashboards', icon: 'board', title: { es: 'Dashboards', en: 'Dashboards' } },
  { id: 'guided', icon: 'bulb', title: { es: 'Análisis guiado', en: 'Guided analysis' } },
  { id: 'responsible', icon: 'scale', title: { es: 'Uso responsable y privacidad', en: 'Responsible use and privacy' } },
  { id: 'tutorials', icon: 'play', title: { es: 'Tutoriales y ejemplo', en: 'Tutorials and example' } },
];
/** The languages the manual is written in, one folder each in app/manual/. */
export const MANUAL_LANGS = ['es', 'en', 'ca'];

/**
 * The example dataset and where it comes from: the journal articles and reviews with
 * "altmetrics" in the title published from 2012 to 2025, as OpenAlex returned them on the day
 * given. `query` is what was sent to its API. The file is gzipped JSON Lines with the fields
 * the reader of OpenAlex takes and nothing else. OpenAlex data are CC0.
 */
export const EXAMPLE = {
  file: asset('sample/altmetrics.dat'),
  source: 'OpenAlex altmetrics 2012-2025.jsonl',
  records: 982,
  retrieved: '2026-12-04',
  query: 'search.title=altmetrics & filter=type:article|review,primary_location.source.type:journal,publication_year:2012-2025',
};
