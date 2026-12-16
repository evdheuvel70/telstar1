# Pagina-achtergronden (virtueel briefpapier)

Zet een PDF uit de mediabibliotheek achter de pagina's van PDF-uitvoer, zoals een briefhoofd op
de eerste pagina en vervolgpapier op de andere. De achtergrond stel je in met CSS, in de stijlen
van een sjabloon of in het gekoppelde stijlblad.

## Snel aan de slag

1. Upload de briefpapier-PDF in **Beheer > Media**, bijvoorbeeld als "Acme briefhoofd" en
   "Acme vervolgpapier".
2. Zet de achtergronden op het tabblad **Stijlen** van het sjabloon in de `@page`-regels:

   ```css
   @page {
   	size: A4;
   	margin: 45mm 20mm 25mm;
   	--page-background: media('Acme vervolgpapier');
   }
   @page :first {
   	--page-background: media('Acme briefhoofd');
   }
   ```

3. Klik op **PDF downloaden** op het tabblad **Ontwerp** om het resultaat te zien. Het voorbeeld
   op het tabblad Ontwerp toont geen achtergronden.

## De achtergrond kiezen

| Waarde             | Betekenis                                               |
| ------------------ | ------------------------------------------------------- |
| `media("Naam")`    | Pagina 1 van de PDF met die naam in de mediabibliotheek |
| `media("Naam", 2)` | Pagina 2 van die PDF                                    |
| `none`             | Geen achtergrond op deze pagina's                       |

- De naam is de naam van het media-item. Hoofdletters maken niet uit, en het item naar een
  andere map verplaatsen blijft werken. De naam wijzigen verbreekt de koppeling.
- Het bestand moet een PDF zijn. De nieuwste versie wordt gebruikt, dus het bestand vervangen in
  de mediabibliotheek werkt elk sjabloon bij dat het gebruikt.
- Eén briefpapier-PDF met twee pagina's (briefhoofd en vervolg) kan ook:
  `media("Acme briefpapier", 1)` op `:first`, `media("Acme briefpapier", 2)` op `@page`.

### Welke pagina's

| Regel          | Pagina's                                        |
| -------------- | ----------------------------------------------- |
| `@page`        | Alle pagina's                                   |
| `@page :first` | Pagina 1                                        |
| `@page :left`  | Even pagina's                                   |
| `@page :right` | Oneven pagina's (pagina 1 is een rechterpagina) |

De specifiekste regel wint: `:first` gaat voor op `:left` en `:right`, die gaan voor op gewoon
`@page`. Tussen gelijke regels wint de laatste. Benoemde pagina's (`@page cover`) en `:blank`
worden voor achtergronden niet ondersteund en genegeerd.

## Afloop, snijtekens, formaat en positie

Briefpapier van een ontwerper (InDesign, Illustrator) heeft vaak afloop en snijtekens rond de
afgewerkte pagina. De afgewerkte pagina is de **trim box** (het eindformaat) van de PDF, die
deze programma's in de PDF opslaan. Standaard wordt de achtergrond:

- **bijgesneden tot de trim box** als de PDF die heeft (anders tot de zichtbare pagina), zodat
  afloop en snijtekens wegvallen, en
- op **ware grootte** en **gecentreerd** geplaatst, zodat het ontwerp 1:1 op de pagina valt.

De detailpagina in de mediabibliotheek toont het **Eindformaat** van een PDF naast het volledige
paginaformaat.

Drie eigenschappen veranderen dit. Net als `--page-background` kun je ze per paginaregel
instellen:

| Eigenschap                   | Waarden                                                                                                                       | Standaard         |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| `--page-background-trim`     | 1 tot 4 lengtes (`mm`, `cm`, `in`, `pt`), zoals `margin`: snij zoveel van elke kant af in plaats van de trim box te gebruiken | `auto` (trim box) |
| `--page-background-size`     | `auto` (ware grootte) of `fit` (passend op de pagina, met behoud van verhoudingen)                                            | `auto`            |
| `--page-background-position` | Een of twee van `top`, `bottom`, `left`, `right`, `center`, zoals `background-position`                                       | `center`          |

```css
@page {
	/* Een PDF met 3 mm afloop maar zonder trim box */
	--page-background: media('Oud briefhoofd');
	--page-background-trim: 3mm;
}
@page :first {
	/* Een smalle logostrook linksboven */
	--page-background: media('Logostrook');
	--page-background-position: top left;
}
```

## Controles

Het tabblad **Stijlen** waarschuwt voor:

- waarden die niet te lezen zijn,
- namen die geen PDF in de mediabibliotheek zijn,
- pagina's die een PDF niet heeft,
- een achtergrond op ware grootte die niet bij het paginaformaat past (gecontroleerd als de
  sjabloonstijlen `size` instellen, voor pagina 1 van de PDF). Gebruik het juiste briefpapier,
  of `--page-background-size: fit`.

**PDF downloaden** stopt met dezelfde meldingen als de problemen er nog zijn.

## Goed om te weten

- De achtergrond komt achter de pagina-inhoud. Een sjabloon dat zelf een witte pagina tekent
  (`body { background: #fff }`) verbergt hem.
- Elke achtergrond wordt één keer per PDF opgeslagen, hoeveel pagina's hem ook gebruiken, dus
  brieven blijven klein.
- Achtergronden zitten de toegankelijkheid niet in de weg: ze zijn gemarkeerd als decoratie,
  dus getagde (toegankelijke) PDF's blijven geldig en links blijven werken.
- Nog niet beschikbaar: een achtergrond vastzetten op één mediaversie, een mediakiezer op het
  tabblad Stijlen, en achtergronden uitzetten voor één uitvoerkanaal (voor afdrukken op
  voorbedrukt papier).

## Zie ook

- [Sjabloon-CSS en paginaopmaak](template-css.md)
- [Mediabibliotheek](media-library.md)
