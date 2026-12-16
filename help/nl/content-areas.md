# Tekstgebieden: bewerkbare en keuzealinea's

Een sjabloon is een vastgelegd document. Tekstgebieden zijn de delen die een gebruiker mag
aanpassen bij het maken van een communicatie: een alinea om te **bewerken**, of alinea's om te
**kiezen** uit goedgekeurde teksten. Al het andere blijft zoals de maker van het
sjabloon het schreef.

## Een gebied toevoegen

Klik op het tabblad **Tekstgebieden** van het sjabloon op **Gebied toevoegen** en vul het
zijpaneel in:

- **Naam**: letters en cijfers, beginnend met een letter. De naam moet verschillen van de
  veldnamen in het datamodel. De tekst van de gebruiker wordt onder het gebied opgeslagen, dus
  houd de naam aan als een sjabloon in gebruik is (hernoemen in een latere versie kan: het gebied
  houdt zijn verborgen id).
- **Label** en **Helptekst**: wat gebruikers in het formulier zien, per taal.
- **Soort**: **Bewerkbare tekst** of **Keuze**.
- **Verplicht**: bewerkbare tekst mag niet leeg zijn; bij een keuze moet minstens één optie
  gekozen zijn.

Een nieuw gebied komt aan het einde van het sjabloon. Verplaats het op het tabblad **Ontwerp**
naar de juiste plek. Klik in het paneel op **Opslaan** om het gebied in de HTML van het sjabloon
te zetten, en daarna op **Versie opslaan**.

## Bewerkbare tekst

De gebruiker bewerkt een alinea die begint met de **standaardtekst**:

- **In de template**: HTML die in het gebied zelf staat, met het sjabloon mee geversioneerd.
  Velden zoals `{{firstName}}` zijn toegestaan. Laat leeg om met een lege alinea te beginnen.
- **Snippet**: gedeelde tekst uit **Beheer > Tekstblokken**, de nieuwste versie of vastgezet op
  één versie.

Opties:

| Optie                    | Betekenis                                                                                                                                                |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Opmaak                   | **Eenvoudig**: alinea's en regeleinden. **Basis**: plus vet, cursief, onderstreept en lijsten. **Uitgebreid**: plus koppen, links en eenvoudige tabellen |
| Maximale lengte (tekens) | Aantal tekens; leeg voor geen limiet                                                                                                                     |
| Veld invoegen aanbieden  | Gebruikers kunnen velden uit het datamodel (zoals de voornaam) in de tekst zetten                                                                        |

Gebruikers kiezen nooit lettertypen, kleuren of groottes: de opmaak komt altijd uit de CSS van
het sjabloon. Tekst die uit Word wordt geplakt, wordt teruggebracht tot wat het opmaakniveau
toestaat.

## Keuze

De gebruiker kiest alinea's uit een set goedgekeurde teksten. **Gebruikers kiezen**:

- **Eén optie**: keuzerondjes.
- **Meerdere opties**: selectievakjes, met grenzen **Minimaal** en **Maximaal**. Eventueel mogen
  gebruikers de volgorde van de gekozen alinea's wijzigen.
- **Wel of niet opnemen**: één alinea met een schakelaar.

**Opties** zijn snippets (**Snippet toevoegen**) of tekst in het sjabloon (**Tekst toevoegen**,
met een eigen label). Markeer opties als **Vooraf gekozen** om ze geselecteerd te hebben als een
communicatie begint. **Ook elke snippet in een map aanbieden** voegt alle snippets uit een map
toe; snippets die later aan de map worden toegevoegd, verschijnen automatisch.

De instelling **Gebruikers mogen gekozen alinea's bewerken** (standaard uit, zodat goedgekeurde
teksten blijven zoals ze zijn) wordt bij het gebied opgeslagen, maar de stap Inhoud biedt het
bewerken van gekozen alinea's nog niet aan.

## Gebieden in HTML schrijven

Het tabblad leest en schrijft `data-*`-attributen in de HTML van het sjabloon, dus je kunt ze ook
op het tabblad Ontwerp typen. Het element en zijn classes blijven in de uitvoer (stijl het met de
CSS van het sjabloon); de `data-*`-attributen worden verwijderd.

```html
<div
	data-area="intro"
	data-type="editable"
	data-label="Introduction"
	data-label-nl="Inleiding"
	data-required
	data-formatting="basic"
	data-max-length="1500"
>
	<p>Bedankt voor uw aanvraag van {{applicationDate}}.</p>
</div>

<div
	data-area="clauses"
	data-type="choice"
	data-mode="multiple"
	data-max="3"
	data-label="Aanvullende bepalingen"
>
	<div data-option data-snippet="…" data-preselected></div>
	<div data-option data-label="No-claimkorting">
		<p>U behoudt uw no-claimkorting als …</p>
	</div>
</div>
```

| Attribuut                        | Op                | Betekenis                                                                  |
| -------------------------------- | ----------------- | -------------------------------------------------------------------------- |
| `data-area`                      | gebied            | Naam                                                                       |
| `data-type`                      | gebied            | `editable` of `choice`                                                     |
| `data-label`, `data-label-en`, … | gebied, optie     | Label in de standaardtaal van de organisatie, en per andere taal           |
| `data-help`, `data-help-en`, …   | gebied            | Helptekst                                                                  |
| `data-required`                  | gebied            | Moet worden ingevuld of gekozen                                            |
| `data-snippet`, `data-version`   | gebied, optie     | Standaardtekst uit een snippet; met `data-version` vastgezet op die versie |
| `data-formatting`                | bewerkbaar gebied | `plain`, `basic` (standaard) of `extended`                                 |
| `data-max-length`                | bewerkbaar gebied | Maximaal aantal tekens                                                     |
| `data-fields="off"`              | bewerkbaar gebied | Veld invoegen verbergen                                                    |
| `data-mode`                      | keuzegebied       | `single`, `multiple` of `optional`                                         |
| `data-min`, `data-max`           | keuzegebied       | Grenzen voor `multiple`                                                    |
| `data-folder`                    | keuzegebied       | Elke snippet in deze map aanbieden                                         |
| `data-reorder`                   | keuzegebied       | Gebruikers mogen gekozen alinea's herschikken (`multiple`)                 |
| `data-option`                    | optie             | Markeert een onderliggend element als optie                                |
| `data-preselected`               | optie             | Gekozen als de communicatie begint                                         |

Snippets en mappen worden opgeslagen met hun id; kies ze in het zijpaneel in plaats van id's te
typen. De editor voegt zelf `data-area-id` en `data-option-id` toe: laat die staan.

## Controles

Problemen blokkeren **Versie opslaan** en staan op het tabblad Tekstgebieden, bijvoorbeeld: een
ontbrekende of dubbele naam, een naam die ook een veld in het datamodel is, een onbekende soort,
een snippet of map die niet meer bestaat, een keuze zonder opties, een gebied binnen een ander
gebied, of een gebied binnen een `{{#each}}`-blok (een gebied heeft één tekst per communicatie).

## Wat de gebruiker ziet

In de stap **Inhoud** van een communicatie hebben gebieden in het voorbeeld een blauwe omlijning
met een badge: een potlood voor bewerkbare tekst, een vinkjeslijst voor meerdere opties, een
keuzerondje voor één optie en een schakelaar voor een optionele alinea. De gebruiker klikt op een
gebied (of kiest het uit de lijst **Tekstgebieden**) en bewerkt het in het paneel. Zie
[Nieuwe communicatie](new-communication.md#inhoud).

## Zie ook

- [Velden en Handlebars](handlebars.md)
- [Tekstblokken en stijlen](snippets-and-styles.md)
- [Sjablonen](templates.md)
