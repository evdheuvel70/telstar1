# Datamodellen

Een datamodel bevat de velden die een sjabloon kan gebruiken, onder **Beheer > Datamodellen**.
Mappen en versies werken zoals in de andere onderdelen, zie
[Mappen en versies](folders-and-versions.md).

## Twee soorten velden

De editor heeft twee tabbladen:

- **Databasevelden**: ontvangergegevens, één waarde per ontvanger, uit het CSV-bestand dat bij een
  nieuwe communicatie wordt geüpload (later ook uit datacollecties en integraties). Bijvoorbeeld
  voornaam, adres, polisnummer.
- **Invoervelden**: één keer per communicatie ingevuld door de gebruiker in de stap Inhoud,
  hetzelfde voor elke ontvanger. Bijvoorbeeld het onderwerp of de datum van de brief.

Sjablonen gebruiken beide op dezelfde manier, met de naam: `{{firstName}}`, `{{subject}}`.

## Velden toevoegen en bewerken

**Veld toevoegen** opent het zijpaneel:

- **Veldnaam**: hoe sjablonen het veld gebruiken, zoals `firstName`. Letters en cijfers, beginnend
  met een letter, uniek binnen het model.
- **Label**: wat gebruikers zien, per taal. Lege vertalingen gebruiken de standaardtaal van de
  organisatie.
- **Type**: Tekst, Getal, Datum, Ja/nee, E-mailadres of Keuzelijst. Een keuzelijst heeft waarden
  (gebruikt in gegevens en sjablonen) met labels (getoond aan gebruikers).
- **Verplicht**: moet een waarde hebben.

Invoervelden hebben ook **Formulieropties**: het **Invoertype** (één regel, meerdere regels,
opgemaakte tekst, getal, datumkiezer, selectievakje, e-mailadres, keuzelijst of keuzerondjes),
een **Helptekst**, een **Standaardwaarde** (voor datums is `today` de dag waarop de communicatie
wordt gemaakt) en **Validatie**: minimale en maximale lengte of waarde, of een patroon met een
eigen melding.

Sleep aan de greep om de volgorde te wijzigen. Op het tabblad Invoervelden maakt **Groep
toevoegen** een blok velden met een titel, in het formulier getoond als tussenkop.
**Formuliervoorbeeld** toont het formulier zoals gebruikers het zien.

## Voorbeelddata

**Voorbeelddata downloaden** op het tabblad Databasevelden geeft een CSV met de databasevelden als
kolommen en twee voorbeeldregels, gescheiden door komma's of puntkomma's (voor Nederlandse
Excel). De download gebruikt de laatst opgeslagen versie.

## Een model wijzigen dat in gebruik is

Sjablonen gebruiken de nieuwste versie van hun datamodel. Als je een veld verwijdert of hernoemt
dat een sjabloon gebruikt, waarschuwt Telstar1 eerst: die sjablonen tonen een lege waarde tot ze
zijn bijgewerkt.

## Importeren en exporteren

Het menu heeft **JSON importeren** en **JSON exporteren**, om een model tussen omgevingen te
kopiëren. Exporteren gebruikt de laatst opgeslagen versie. Importeren vervangt de velden in de
editor; er wordt niets opgeslagen tot je op **Versie opslaan** klikt, dus je kunt de wijzigingen
nog bekijken of weggooien.
