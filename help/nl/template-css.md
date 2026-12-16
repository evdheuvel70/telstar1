# Sjabloon-CSS en paginaopmaak

Hoe CSS de afgedrukte pagina's van een sjabloon bepaalt: paginaformaat en marges met `@page`,
een afwijkende eerste, linker- en rechterpagina, paginanummers en andere tekst in de
paginamarges, en pagina-einden. PDF-uitvoer wordt gemaakt door Chromium (via de PDF-dienst
Gotenberg). Alles wat Chromium voor afdrukken ondersteunt werkt dus, en niet meer dan dat.

## Waar de CSS vandaan komt

De uitvoer van een sjabloon gebruikt twee bronnen voor stijlen, in deze volgorde:

1. **Het gekoppelde stijlblad** (optioneel): een gedeelde stijl uit **Beheer > Stijlen**,
   gekozen op het tabblad **Koppelingen** van het sjabloon. Het sjabloon gebruikt altijd de
   nieuwste versie.
2. **De sjabloonstijlen**: de CSS op het tabblad **Stijlen** van het sjabloon, opgeslagen met
   het sjabloon.

Omdat de sjabloonstijlen als laatste komen, gaan ze voor op het gedeelde stijlblad als beide
hetzelfde instellen. Een goede verdeling: lettertypen, kleuren en alineastijlen in een gedeeld
stijlblad waar elk sjabloon van een merk naar verwijst; de paginaopmaak (`@page`) en wat alleen
voor één brief geldt in de sjabloonstijlen.

Een nieuw sjabloon begint met:

```css
@page {
	size: A4;
	margin: 20mm;
}
```

CSS wordt niet gepersonaliseerd: `{{velden}}` werken alleen in de HTML van het sjabloon, niet in
de stijlen.

## Paginaformaat en marges: @page

```css
@page {
	size: A4; /* of A5, A3, Letter, Legal, ... of een breedte en hoogte: 210mm 297mm */
	margin: 45mm 20mm 25mm; /* boven, links/rechts, onder: zoals de eigenschap margin */
}
```

- `size` krijgt een naam (`A3`, `A4`, `A5`, `B4`, `B5`, `Letter`, `Legal`, `Ledger`), eventueel
  gevolgd door `portrait` of `landscape` (`size: A4 landscape`), of een of twee lengtes.
- `margin` krijgt 1 tot 4 lengtes, net als de gewone eigenschap `margin`, of gebruik
  `margin-top`, `margin-right`, `margin-bottom` en `margin-left`. Gebruik `mm`, `cm`, `in` of
  `pt`.
- In de marges komt geen pagina-inhoud (de HTML van het sjabloon). Daar komen wel
  paginanummers en andere margetekst (zie [Paginanummers](#paginanummers-en-margetekst)).
- Zonder `@page`-regel wordt de PDF A4 zonder marges.

### Eerste, linker- en rechterpagina's

```css
@page :first {
	margin-top: 90mm; /* ruimte voor het adresvenster en briefhoofd op pagina 1 */
}
@page :left {
	margin-left: 25mm; /* even pagina's */
}
@page :right {
	margin-right: 25mm; /* oneven pagina's; pagina 1 is een rechterpagina */
}
```

`:first` is pagina 1, `:left` de even pagina's en `:right` de oneven pagina's. Een specifiekere
regel gaat voor op gewoon `@page` (`:first` voor `:left`/`:right`). Stel alleen in wat afwijkt:
de rest komt uit de gewone `@page`-regel.

### Benoemde pagina's: een liggende pagina tussendoor

Geef een element een paginanaam met de eigenschap `page`, en stijl die pagina met
`@page naam`. Het element begint op een nieuwe pagina met die opmaak:

```css
@page wide {
	size: A4 landscape;
	margin: 15mm;
}
.overview-table {
	page: wide;
}
```

Benoemde pagina's werken in de PDF. Het voorbeeld op het tabblad Ontwerp toont alleen de gewone
`@page`-regel, en [pagina-achtergronden](page-backgrounds.md) negeren benoemde pagina's.

## Paginanummers en margetekst

De paginamarges hebben 16 **margevakken** voor tekst zoals paginanummers, een kenmerk of een
vertrouwelijkheidsregel. Schrijf ze binnen een `@page`-regel:

```css
@page {
	size: A4;
	margin: 30mm 20mm 25mm;

	@bottom-right {
		content: 'Pagina ' counter(page) ' van ' counter(pages);
		font-size: 8pt;
	}
	@top-left {
		content: 'Vertrouwelijk';
		font-size: 8pt;
		color: #666;
	}
}

/* Geen paginanummer op de eerste pagina */
@page :first {
	@bottom-right {
		content: none;
	}
}
```

- `counter(page)` is het huidige paginanummer, `counter(pages)` het totale aantal pagina's.
- De vakken zijn `@top-left`, `@top-center`, `@top-right`, `@bottom-left`, `@bottom-center`,
  `@bottom-right`, de hoeken `@top-left-corner`, `@top-right-corner`, `@bottom-left-corner`,
  `@bottom-right-corner`, en aan de zijkanten `@left-top`, `@left-middle`, `@left-bottom`,
  `@right-top`, `@right-middle`, `@right-bottom`.
- Een margevak heeft alleen ruimte binnen de paginamarge, dus geef de pagina aan die kant een
  marge.
- Margevakken nemen hun lettertype over van het element `html`, niet van `body`. Stel het
  lettertype in op `html` (of in het margevak zelf), anders gebruiken paginanummers het
  standaardlettertype:

  ```css
  html {
  	font-family: 'Open Sans', sans-serif;
  }
  ```

- Tekst in margevakken is vaste tekst uit de CSS: velden kunnen daar niet worden gebruikt.
  Lopende koppen die een kop uit het document herhalen (`string-set`) ondersteunt Chromium niet.
- Gebruik `content: none` om een vak op sommige pagina's weg te laten (`:first`, `:left`,
  `:right`, een benoemde pagina).

## Pagina-einden

| CSS                            | Effect                                                           |
| ------------------------------ | ---------------------------------------------------------------- |
| `break-before: page`           | Dit element begint op een nieuwe pagina                          |
| `break-after: page`            | Na dit element begint een nieuwe pagina                          |
| `break-inside: avoid`          | Houd het element op één pagina (een ondertekening, een tabelrij) |
| `break-after: avoid` op koppen | Houd een kop bij de tekst erna                                   |
| `orphans: 3; widows: 3`        | Minstens 3 regels van een alinea onder- of bovenaan een pagina   |

Tabelkoppen (`<thead>`) worden bovenaan elke pagina herhaald als een tabel op de volgende pagina
doorloopt.

## Achtergronden en kleuren

Kleuren en CSS-achtergronden worden afgedrukt. Gebruik voor briefpapier (een briefhoofd-PDF
achter de pagina) [pagina-achtergronden](page-backgrounds.md):
`--page-background: media("Naam")`. Een sjabloon dat de hele pagina wit maakt
(`body { background: #fff }`) verbergt de pagina-achtergrond.

## Lettertypen en afbeeldingen

- Lettertypen: gebruik lettertypen die in de PDF-dienst zijn geïnstalleerd. Eigen lettertypen
  uploaden kan nog niet.
- Afbeeldingen: afbeeldingen uit de mediabibliotheek in de HTML van het sjabloon zetten kan nog
  niet. Gebruik voor een briefhoofd een [pagina-achtergrond](page-backgrounds.md).

## Voorbeeld en PDF

| Getoond                                    | Voorbeeld (Ontwerp)  | PDF downloaden                                            |
| ------------------------------------------ | -------------------- | --------------------------------------------------------- |
| Formaat en marges van gewoon `@page`       | Ja, als één lang vel | Ja                                                        |
| Pagina-einden, `:first`, `:left`, `:right` | Nee                  | Ja                                                        |
| Benoemde pagina's                          | Nee                  | Ja                                                        |
| Paginanummers en margevakken               | Nee                  | Ja                                                        |
| Pagina-achtergronden                       | Nee                  | Ja                                                        |
| Velden                                     | Zoals getypt         | Ingevuld met de eerste ontvanger uit de voorbeeldgegevens |

Controleer de paginaopmaak dus met **PDF downloaden** op het tabblad **Ontwerp** van het
sjabloon. Die gebruikt de eerste ontvanger uit de
[voorbeeldgegevens](templates.md#voorbeeldgegevens) van het sjabloon.

## Zie ook

- [Pagina-achtergronden (virtueel briefpapier)](page-backgrounds.md)
- [Velden en Handlebars](handlebars.md)
- [Tekstgebieden](content-areas.md)
- [Sjablonen](templates.md)
