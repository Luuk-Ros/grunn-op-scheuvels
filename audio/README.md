# Geluid

Alles wordt in de browser uitgerekend uit ruis en sinusgolven (Web Audio). Er zijn geen opnames of samples van anderen
gebruikt, dus er valt niets te licenseren of te vermelden. Ook de klokkenmelodie is zelf bedacht; het is niet de echte
beiaardmuziek van de Martinitoren. Geen extra pakketten.

- Schaatsen: glijden, afzetten, schaats neerzetten, bochten, remmen.
- Lopen: voetstappen in de sneeuw, op de planken van een kluunplek, springen en de kade op of af.
- Omgeving: wind in vlagen, rijwind, onder bruggen een echo en doffer geluid van buiten.
- Stad: zacht stadsgeruis, af en toe een fietsbel, geroezemoes op Grote Markt en Vismarkt, kroegen (Drie Gezusters,
  Poelestraat, Peperstraat, Pintelier) met af en toe een glas.
- Martinitoren: beiaard op elk kwartier van de echte klok, op het hele uur met uurslagen, en één keer kort na de start.
- Groninger Museum: in elke zaal een eigen stuk (`museum.ts`), bij het podium met publiek dat harder juicht als je springt. Alles zelf
  bedacht, geen muziek van Bowie; buiten is dan stil.

## Aan, uit, volume (voor het menu)

```ts
import { sound } from '../../audio';
sound.toggle();              // of sound.on() / sound.off()
sound.setVolume(0.5);        // 0..1
sound.enabled; sound.volume;
sound.onChange(({ enabled, volume }) => { /* knop bijwerken */ });
```

De keuze wordt onthouden. Op een iPhone speelt het geluid ook in de stille modus (`navigator.audioSession`, iOS 16.4
en later); muziek uit andere apps pauzeert dan. Staat het geluid in het spel uit, dan niet. Er gebeurt niets met geluid totdat de speler het spel in gaat (`sound.enter()` vanuit die tik; `sound.leave()` op het
startscherm): tot dan wordt ook muziek uit andere apps niet gepauzeerd. De browser staat geluid pas toe na een klik, toets of tik. Het komt in ongeveer zes seconden op zodra
`sound.update` een tijdje soepel wordt aangeroepen, en zakt weg als dat stopt (startscherm).

## Inbouwen in het spel

Eén keer per beeld tijdens het spelen (niet op het startscherm), na `character.update`:

```ts
const floor = collision.floor(shown.x, shown.z, shown.y);
sound.update(dt, { ...player.state, position: shown, camera, feet: character.feet, ground: floor.kind, covered: floor.ceiling < Infinity });
```

De plekken van de toren en de kroegen staan bovenin `engine.ts`. `node audio/tools/demo.mjs uit.wav` (na `npm install` in
`game/`) rekent zonder scherm een luisterfragment uit en controleert dat elk onderdeel hoorbaar is en niets vastloopt.
