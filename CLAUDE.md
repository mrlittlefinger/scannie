# Afspraken voor Scannie

## Stijl

Houd de CSS en de vormgeving zo veel mogelijk gelijk. Iets nieuws moet eruitzien alsof het er altijd al bij hoorde.

- Hergebruik eerst wat er al in `style.css` staat, zoals `.hoofd`, `.rond`, `.tekst`, `.klein`, `.tip` en `.knoppen`. Maak pas een nieuwe stijl als niets past.
- Gebruik de kleuren uit `:root` in `style.css`, zoals `var(--zacht)` en `var(--blauw)`. Voeg geen nieuwe losse kleuren toe.
- Houd het lettertype, de ronde hoeken (14px voor knoppen en velden) en de knophoogte (minstens 44px) gelijk.
- Geef ook standaardonderdelen van de browser de stijl van de app, zoals de knop om een bestand te kiezen.
- De app is altijd donker, ook als de telefoon op licht staat. Er is geen lichte modus.
- De code zelf staat altijd in een wit vlak met een ruime witte rand. Anders kunnen scanners hem niet lezen.
- Zet alle vormgeving in `style.css`. Stijlen in de HTML en externe lettertypen worden geblokkeerd door de beveiligingsregel in `index.html`.
- Verander de bestaande stijl alleen als daarom wordt gevraagd.

Bekijk een wijziging altijd op telefoonbreedte.

## Techniek en veiligheid

- Gebruik geen externe packages.
- Houd de bestaande beveiliging in stand, zoals de beveiligingsregel (Content-Security-Policy) in `index.html`.
- Stuur niets naar een server. Codes blijven op het toestel van de gebruiker.

## Overig

Lees ook "Veiligheid" en "Bij wijzigingen" in `README.md`.
