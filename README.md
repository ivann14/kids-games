# kids-games

Jednoduché hry pre deti. Čisté HTML/CSS/JS, bez závislostí a bez build kroku.

## Hry

- [Farebné sudoku](sudoku/) – 4×4 a 5×5, farby namiesto čísel
- [Preskakovaná](preskakovana/) – dosková hra pre dvoch na šachovnici 8×8
- [Piškvorky](piskvorky/) – krížiky a krúžky 3×3 pre dvoch
- [Pexeso](pexeso/) – 30 kartičiek pre dvoch, obrázky v rohoch ukazujú, kde je hore
- [Vláčik](vlacik/) – pridávanie a brzdenie podľa značiek, zastavovanie v stanici, kopce a krava na trati
- [Princezná a jednorožec](jednorozec/) – skákačka: preskakovanie prekážok, zbieranie mrkiev a hľadanie mačičky a psíka
- [Hrdinovia v šestnástke](futbal/) – ťahový futbal superhrdinov pre dvoch, každý hrdina má superschopnosť

## Štruktúra

```
index.html          rozcestník
sudoku/index.html   Farebné sudoku
preskakovana/       Preskakovaná
piskvorky/          Piškvorky
pexeso/             Pexeso
vlacik/             Vláčik
jednorozec/         Princezná a jednorožec
futbal/             Hrdinovia v šestnástke
```

Testy fyziky a pravidiel futbalu: `node --test futbal/tests/match.test.js`.

Každá ďalšia hra ide do vlastného priečinka (`<nazov>/index.html`) a pridá sa odkaz do `index.html`.

## GitHub Pages

https://ivann14.github.io/kids-games

## Inštalácia ako aplikácia (PWA)

Hry fungujú aj offline a dá sa pridať na plochu:

- **iPad / iPhone:** otvor hru v Safari → Zdieľať → *Pridať na plochu*.
- **Android / Chrome:** menu → *Inštalovať aplikáciu*.

Po prvom otvorení s internetom ide hra aj bez pripojenia. Pri zmene ikon alebo manifestu zvýš `VERSION` v `sw.js` danej hry.
