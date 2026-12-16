# Tekstblokken en stijlen

Gedeelde bouwstenen voor sjablonen, onder **Beheer > Tekstblokken** en **Beheer > Stijlen**.
Beide hebben mappen en versies, zie [Mappen en versies](folders-and-versions.md).

## Tekstblokken

Een tekstblok (snippet) is een stuk HTML-tekst dat meerdere sjablonen delen, zoals een
polisbepaling of een slotalinea. Schrijf het één keer en houd het op één plek actueel.

- Tekstblokken worden gebruikt in [tekstgebieden](content-areas.md): als standaardtekst van een
  bewerkbare alinea, of als opties om uit te kiezen. Een keuzegebied kan elk tekstblok in een map
  aanbieden, dus een map per onderwerp ("Polisbepalingen / Auto") is een handige bibliotheek.
- Een tekstblok kan velden bevatten, zoals `{{firstName}}`.
- Sjablonen gebruiken de nieuwste versie van een tekstblok, tenzij het tekstgebied een versie
  vastzet.

## Stijlen

Een stijl is een gedeeld CSS-stijlblad, zoals de huisstijl van een merk: lettertypen, kleuren,
koppen, tabellen. Een sjabloon koppelt één stijl op het tabblad **Koppelingen** en gebruikt altijd
de nieuwste versie, dus een wijziging in de stijl verandert elk sjabloon dat eraan gekoppeld is.

- De eigen CSS van het sjabloon (het tabblad **Stijlen**) komt na de gekoppelde stijl, dus een
  sjabloon kan de huisstijl overschrijven.
- Een stijl die sjablonen gebruiken, kan niet worden verwijderd.
- Zet paginaopmaak die per sjabloon verschilt, zoals `@page`-marges, in de sjabloonstijlen. Zie
  [Sjabloon-CSS en paginaopmaak](template-css.md).

## Bewerken

Tekstblokken en stijlen hebben een eenvoudige teksteditor; het effect van een stijl zie je in het
voorbeeld van de sjablonen die hem gebruiken. Tab voegt een tab in. Een broncode-editor met kleuren
komt later.
