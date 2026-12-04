// Where the files that travel with the interface are.
//
// Data, fonts and images in vendor/ and img/, the manual in manual/ and the example in sample/
// are asked for next to this code and not next to
// the page that loads it. The page that is published sits one folder above the interface (see
// scripts/site.mjs), so an address written as 'vendor/…' would look for the file where it is
// not. A test fails if a file of the interface is asked for without this.
//
// This module depends on nothing, so that data and drawing code can use it too.

/** The address of a file of the interface, as in asset('vendor/countries.json'). */
export const asset = (path) => new URL('../../' + path, import.meta.url).href;
