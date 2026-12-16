# Mediabibliotheek

Logo's, handtekeningen en briefpapier voor sjablonen, onder **Beheer > Media**. Mappen werken zoals
in de andere onderdelen, zie [Mappen en versies](folders-and-versions.md).

## Uploaden

Klik op **Uploaden**, sleep een bestand erheen of kies er een, en geef het een naam (de
bestandsnaam wordt voorgesteld). Toegestaan: PNG, JPEG, WebP, GIF, SVG en PDF (niet met een
wachtwoord beveiligd), maximaal 10 MB. Namen zijn uniek binnen je organisatie.

## De detailpagina

De detailpagina toont een voorbeeld en de **Bestandsgegevens**: bestandsnaam, type, grootte, versie
en uploaddatum, plus de afmetingen van een afbeelding, of het aantal pagina's en het paginaformaat
van een PDF.

- **Bestand vervangen** uploadt een nieuwe versie. Sjablonen die het bestand gebruiken tonen het
  nieuwe; eerdere versies blijven bewaard.
- **Downloaden** geeft je het bestand.
- Het potlood bewerkt de naam en omschrijving; het menu verplaatst of verwijdert het bestand.
  Verwijderen haalt alle versies weg, en sjablonen die het gebruiken tonen het niet meer.

## Briefpapier-PDF's

Een PDF kan als pagina-achtergrond (virtueel briefpapier) achter PDF-uitvoer worden gebruikt, met
`--page-background: media("Naam")` in de CSS van een sjabloon. De detailpagina toont het
**Eindformaat** naast het volledige paginaformaat: afloop en snijtekens buiten het eindformaat
worden afgesneden als de PDF een pagina-achtergrond is. Zie
[Pagina-achtergronden](page-backgrounds.md).

## Nog niet

Afbeeldingen in de HTML van een sjabloon zetten, en een versiegeschiedenis voor media.
