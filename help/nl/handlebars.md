# Velden en Handlebars

Sjablonen worden gepersonaliseerd met Handlebars: `{{firstName}}` in de HTML van het sjabloon
wordt vervangen door de voornaam van de ontvanger. De velden die een sjabloon kan gebruiken komen
uit het [datamodel](data-models.md), gekoppeld op het tabblad **Koppelingen** van het sjabloon.

## Een veld invoegen

```html
<p>Beste {{firstName}} {{lastName}},</p>
<p>Uw polis {{policyNumber}} gaat in op {{startDate}}.</p>
```

- Gebruik de **naam** van het veld (zoals in het datamodel, bijvoorbeeld `firstName`), niet het
  label.
- Databasevelden (één waarde per ontvanger) en invoervelden (één keer per communicatie
  ingevuld, zoals `{{subject}}`) gebruik je op dezelfde manier. Veldnamen zijn uniek binnen een
  datamodel, dus er is geen voorvoegsel.
- Waarden worden HTML-veilig gemaakt: een `<` in de gegevens wordt als `<` afgedrukt, nooit als
  HTML. Gebruik drie accolades, `{{{veld}}}`, alleen voor een veld dat bewust HTML bevat.
- Een veld zonder waarde drukt niets af.
- Velden werken in de HTML van het sjabloon en in tekstgebieden, niet in CSS.

## Hoe waarden worden afgedrukt

| Veldtype      | Afgedrukt als                                               |
| ------------- | ----------------------------------------------------------- |
| Tekst, e-mail | De tekst                                                    |
| Getal         | Het getal, bijvoorbeeld `1250.5`                            |
| Datum         | `JJJJ-MM-DD`, bijvoorbeeld `2026-12-16`                     |
| Ja/nee        | `true` of `false` (gebruik het in `{{#if}}`, zie hieronder) |
| Keuzelijst    | De opgeslagen waarde, niet het label                        |

Ontvangergegevens uit een CSV-bestand worden afgedrukt zoals ze in het bestand staan.
Opmaakhulpjes (datums voluit, bedragen met valuta) zijn er nog niet.

## Voorwaarden

Toon tekst alleen als een veld een waarde heeft, of ja is:

```html
{{#if companyName}}
<p>{{companyName}}<br />t.a.v. {{firstName}} {{lastName}}</p>
{{else}}
<p>{{firstName}} {{lastName}}</p>
{{/if}} {{#unless hasPaidInFull}}
<p>Het resterende bedrag wordt volgende maand geïncasseerd.</p>
{{/unless}}
```

`{{#if}}` is onwaar bij een lege waarde, `false`, `0` en een ontbrekend veld. Er is nog geen
vergelijkingshulpje (zoals "is gelijk aan"), dus een voorwaarde kan alleen testen of een veld een
waarde heeft. Gebruik voor een keuze tussen teksten een Ja/nee-veld, of een
[tekstgebied](content-areas.md) waarin de gebruiker kiest.

## Opmerkingen

`{{!-- Notitie voor andere ontwerpers --}}` komt niet in de uitvoer.

## Waar het misgaat

- **Onbekend veld**: in de HTML van het sjabloon drukt het niets af. Binnen een tekstgebied is
  het een fout, zodat het probleem opvalt voordat een brief de deur uitgaat.
- **Verkeerde naam**: namen zijn hoofdlettergevoelig: `{{firstname}}` is niet `{{firstName}}`.
- **HTML downloaden / PDF downloaden** op het tabblad Ontwerp tonen een Handlebars-foutmelding
  als het sjabloon niet kan worden gepersonaliseerd, zoals een `{{#if}}` zonder `{{/if}}`.

## Testgegevens

Het tabblad **Voorbeeldgegevens** van het sjabloon bevat voorbeeldwaarden: `userInput` voor de
velden die één keer per communicatie worden ingevuld en `recipients` met één object per
ontvanger. **Genereren uit datamodel** maakt een voorbeeld; het tabblad waarschuwt voor
onbekende velden, ontbrekende verplichte velden en verkeerde typen. HTML downloaden en PDF
downloaden gebruiken de eerste ontvanger. Zie [Sjablonen](templates.md#voorbeeldgegevens).

## Zie ook

- [Datamodellen](data-models.md)
- [Tekstgebieden](content-areas.md)
- [Sjabloon-CSS en paginaopmaak](template-css.md)
