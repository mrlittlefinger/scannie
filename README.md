# Scannie

Een kleine web-app die barcodes en QR-codes op je eigen telefoon bewaart en groot in beeld zet. Werkt zonder internet, zonder account, zonder server en zonder externe packages.

## Online zetten

1. Zet alle bestanden los in een repository, dus niet in een map.
2. Ga naar **Settings > Pages**, kies de branch **main** en klik op **Save**.
3. Open de link op je telefoon en zet de app op je beginscherm.
4. Open de app via het icoon en voeg daarna pas je codes toe.

## Bestanden

| Bestand | Wat het doet |
|---|---|
| `index.html` | De drie schermen: lijst, code en formulier |
| `style.css` | De vormgeving |
| `app.js` | De werking |
| `sw.js` | Zorgt dat de app zonder internet werkt en zichzelf bijwerkt |
| `manifest.webmanifest` | Naam en icoon op het beginscherm |
| `icon-192.png`, `icon-512.png` | Het icoon |
| `CLAUDE.md` | Afspraken voor wijzigingen, vooral over de stijl |

## Veiligheid

- Codes staan alleen in de browseropslag van je toestel. Ze zijn **niet versleuteld**: je schermslot is de bescherming.
- De app is niet bedoeld voor bankpassen, identiteitsbewijzen of wachtwoorden.
- Een back-upbestand is leesbaar voor iedereen die het heeft.
- **Zet nooit echte codes, schermafbeeldingen of back-ups in deze repository.** Ze blijven in de geschiedenis staan, ook als je ze verwijdert.
- Andere sites onder dezelfde `gebruikersnaam.github.io` delen dezelfde browseropslag.

## Bij wijzigingen

- Verhoog bij elke wijziging het nummer achter `scannie-versie` bovenaan `index.html`, `style.css` en `app.js`. Het moet in alle drie **hetzelfde** zijn, anders wordt de update niet geïnstalleerd.
- Een nieuw bestand? Voeg het ook toe aan de lijst in `sw.js`, anders werkt het niet zonder internet.
- Verander de naam `scannie-codes` in `app.js` niet, anders vindt de app bestaande codes niet meer terug.
- Test met verzonnen codes, ook in vliegtuigstand.
