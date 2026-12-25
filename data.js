const GAME_DATA = {
    notes: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'Soupir'],
    rythmes: [
        { id: '16',  nom: 'Ronde',          temps: 4,    symbole: '𝅝' },
        { id: '8',  nom: 'Blanche',        temps: 2,    symbole: '𝅗𝅥' },
        { id: '6', nom: 'Noire pointée',  temps: 1.5,  symbole: '♩.' },
        { id: '4',  nom: 'Noire',          temps: 1,    symbole: '♩' },
        { id: '3', nom: 'Croche pointée', temps: 0.75, symbole: '♪.' },
        { id: '2',  nom: 'Croche',         temps: 0.5,  symbole: '♪' },
        { id: '1', nom: 'Double croche',  temps: 0.25, symbole: '𝅘𝅥𝅯' }
    ],
    accords: [
        { nom: 'C (Do Majeur)',     notes: ['C', 'E', 'G'], quatrieme: 'F', septieme: 'B' },
        { nom: 'G (Sol Majeur)',    notes: ['G', 'B', 'D'], quatrieme: 'C', septieme: 'F' },
        { nom: 'F (Fa Majeur)',     notes: ['F', 'A', 'C'], quatrieme: 'B', septieme: 'E' },
        { nom: 'Am (La mineur)',    notes: ['A', 'C', 'E'], quatrieme: 'D', septieme: 'G' },
        { nom: 'Dm (Ré mineur)',    notes: ['D', 'F', 'A'], quatrieme: 'G', septieme: 'C' },
        { nom: 'Em (Mi mineur)',    notes: ['E', 'G', 'B'], quatrieme: 'A', septieme: 'D' },
        { nom: 'Bdim (Si diminué)', notes: ['B', 'D', 'F'], quatrieme: 'E', septieme: 'A' }
    ]
};