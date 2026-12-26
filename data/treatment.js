// Approximate reference points, not a certified lot specification.
// H is Grossmann quench severity in inverse inches. Sources include page numbers.
const treatment1045={
 H:{water:1,oil:.3},
 onsetRate:60,
 quenchUpperHB:595,
 // Temperature °C, graph reading HRC, approximate HB from a steel conversion table
 temper:[[200,55,559],[300,49,467],[400,42,391],[500,35,325]],
 sources:{
  severity:'https://www.fa-fe.com/files/pdf/libri_articoli/en/1_Steel_metallurgy_Vol_I.pdf#page=211',
  threshold:'https://www.osti.gov/servlets/purl/898032#page=13',
  upper:'https://apm.matweb.com/search/datasheettext.aspx?matguid=e2fd4473c1ac4dd5a49b20ddeff4f1ac',
  temper:'https://files.abrams-industries.com/steel/en_eu/1045.pdf#page=4',
  hardnessConversion:'https://surfacetechnologies.curtisswright.com/sites/default/files/Resources/tac/shot-peening/MIC-CWST-ShotPeeningApplications10thEdition.pdf#page=4'
 }
}
