// The teams and their heroes. Positions are for the bottom team; the top team is mirrored.
globalThis.Game ??= {}
;(() => {
  'use strict'

  const TEAMS = [
    {
      name: 'Kométy',
      color: '#ff5a3c',
      heroes: [
        { id: 'majak', name: 'Maják', role: 'keeper', cost: 3, power: 'Svetelný múr', instant: true, info: 'Postaví múr pred bránou. Vydrží jeden ťah súpera alebo jeden zásah loptou.' },
        { id: 'pruzina', name: 'Pružina', role: 'attacker', cost: 2, power: 'Výskok', instant: false, info: 'V tomto ťahu preskočí všetkých hrdinov a trafí iba loptu.' },
        { id: 'magneta', name: 'Magneta', role: 'attacker', cost: 2, power: 'Príťah', instant: false, info: 'Počas strely priťahuje loptu k sebe.' },
      ],
    },
    {
      name: 'Búrka',
      color: '#5b4bff',
      heroes: [
        { id: 'kaktus', name: 'Kaktus', role: 'keeper', cost: 3, power: 'Rozkvet', instant: true, info: 'Narastie a na jeden ťah súpera zakryje veľkú časť brány.' },
        { id: 'vichrica', name: 'Víchrica', role: 'attacker', cost: 2, power: 'Odfúknutie', instant: false, info: 'Pri štarte odfúkne blízkych súperov aj loptu.' },
        { id: 'kryha', name: 'Kryha', role: 'attacker', cost: 2, power: 'Zmrazenie', instant: true, info: 'Najbližší súper nemôže v ďalšom ťahu strieľať.' },
      ],
    },
  ]

  Object.assign(Game, { TEAMS })
})()
