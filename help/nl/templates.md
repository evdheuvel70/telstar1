# Sjablonen

Een sjabloon is de opmaak van een brief of document: HTML met velden voor personalisatie, CSS
voor de stijl, en tekstgebieden die de gebruiker mag aanpassen. Beheer ze onder
**Beheer > Sjablonen**. Lijsten, mappen en versies werken zoals beschreven in
[Mappen en versies](folders-and-versions.md).

## De sjablooneditor

De editor heeft vijf tabbladen. **Versie opslaan** bewaart ze allemaal samen als één nieuwe
versie.

### Ontwerp

De HTML van het sjabloon. Schakel tussen **HTML-broncode** en **Voorbeeld**.

- Gebruik velden zoals `{{firstName}}`: zie [Velden en Handlebars](handlebars.md).
- Het voorbeeld toont het sjabloon met het gekoppelde stijlblad en de sjabloonstijlen, op een vel
  met het paginaformaat en de marges van de `@page`-regel. Velden staan er zoals getypt,
  tekstgebieden tonen hun standaardtekst met een label.
- Het voorbeeld is één lang vel: pagina-einden, paginanummers en pagina-achtergronden staan alleen
  in de PDF.
- **HTML downloaden** en **PDF downloaden** maken de gepersonaliseerde uitvoer voor de eerste
  ontvanger in de voorbeeldgegevens. Gebruik PDF downloaden om de paginaopmaak te controleren.

### Tekstgebieden

De delen die gebruikers mogen bewerken of kiezen als ze een communicatie maken. Zie
[Tekstgebieden](content-areas.md).

### Stijlen

De eigen CSS van het sjabloon: paginaformaat en marges (`@page`), paginanummers,
pagina-achtergronden en alles wat specifiek is voor dit sjabloon. Deze CSS komt na het gekoppelde
stijlblad en gaat dus voor als beide hetzelfde instellen. Zie
[Sjabloon-CSS en paginaopmaak](template-css.md) en [Pagina-achtergronden](page-backgrounds.md).

### Koppelingen

- **Stijlblad** (optioneel): een gedeelde stijl uit **Beheer > Stijlen**.
- **Datamodel**: de velden die dit sjabloon kan gebruiken. Zie [Datamodellen](data-models.md).

Het sjabloon gebruikt altijd de nieuwste versie van beide.

### Voorbeeldgegevens

Voorbeeldwaarden voor voorbeelden en testuitvoer, in JSON:

```json
{
	"userInput": { "subject": "Welkom" },
	"recipients": [{ "firstName": "Jan", "lastName": "Jansen" }]
}
```

`userInput` bevat de velden die één keer per communicatie worden ingevuld, `recipients` één
object per ontvanger. **Genereren uit datamodel** maakt een voorbeeld op basis van het gekoppelde
datamodel; **JSON opmaken** maakt het netjes. Het tabblad waarschuwt voor velden die niet in het
datamodel staan, velden in het verkeerde deel, ontbrekende verplichte velden, verkeerde typen en
waarden die niet in een keuzelijst staan. De voorbeeldgegevens worden met de sjabloonversie
opgeslagen.

## Wanneer een sjabloon te gebruiken is

Een sjabloon verschijnt in **Nieuwe communicatie** zodra het HTML heeft. Een sjabloon verwijderen
verwijdert alle versies.

## Zie ook

- [Sjabloon-CSS en paginaopmaak](template-css.md)
- [Velden en Handlebars](handlebars.md)
- [Tekstblokken en stijlen](snippets-and-styles.md)
