# B&C Go China

Chinees leren en zinnenboek voor onderweg in China. Werkt offline als app op je beginscherm.

Live: https://ogbobbysmalls.github.io/ch/

## Opbouw

| Bestand | Wat |
|---|---|
| `src/app.html` | De bron: alle inhoud, opmaak en code van de app. Ook gebruikt voor de versie op claude.ai. |
| `tools/build.py` | Bouwt `index.html` uit `src/app.html` (voegt app-icoon, manifest en offline-registratie toe). |
| `index.html` | De gebouwde website. Niet met de hand aanpassen. |
| `sw.js` | Service worker: bewaart de app en lettertypen voor offline gebruik. Verhoog `CACHE` bij elke release. |
| `manifest.json`, `*.png` | App-naam, kleuren en iconen voor het beginscherm. |
| `tests/smoke.js` | Rooktest: doorloopt alle schermen, controleert fouten, schermbreedtes, snelheid en contrast. |

## Wijzigen

```sh
# 1. pas src/app.html aan
python3 tools/build.py          # 2. bouw index.html
# 3. verhoog de CACHE-versie in sw.js
python3 -m http.server 8765 &   # 4. test
node tests/smoke.js
```

Voortgang en favorieten staan alleen in de browser van de gebruiker (localStorage); er is geen server of database.
