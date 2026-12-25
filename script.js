const noteY = {
    'C': 125,
    'D': 117.5,
    'E': 110,
    'F': 102.5,
    'G': 95,
    'A': 87.5,
    'B': 80
};

let accords = [];
let currentChord = null;
let numPlayers = 2;
let currentPlayer = 1;
let scores = {};
let currentBeat = 0;

let selectedNote = null;
let selectedRhythmId = null;
let selectedBeats = 0;
let selectedSymbol = '';

let moveHistory = [];

let melodySequence = [];
let currentAudioCtx = null;
let stopTimeoutId = null;
let activeOscillators = [];

// Chargement des données sans serveur
function initGame() {
    accords = GAME_DATA.accords;
    renderCards(GAME_DATA.notes, GAME_DATA.rythmes);
    
    // Initialise par défaut avec la valeur du menu déroulant (2 joueurs)
    const countSelect = document.getElementById('player-count');
    numPlayers = countSelect ? Number(countSelect.value) : 2;
    scores = {};
    for (let i = 1; i <= numPlayers; i++) {
        scores[i] = 0;
    }
    renderScoreBoxes();
    nextMeasure(false);
}

function newGame() {
    if (!confirm('Recommencer une nouvelle partie ?')) return;

    // 1. Récupère le nombre de joueurs choisi
    const countSelect = document.getElementById('player-count');
    numPlayers = countSelect ? Number(countSelect.value) : 2;

    // 2. Remise à zéro des variables de jeu
    scores = {};
    for (let i = 1; i <= numPlayers; i++) {
        scores[i] = 0;
    }
    currentPlayer = 1;
    currentBeat = 0;
    currentChord = null;
    moveHistory = [];
    melodySequence = [];
    if (typeof measureCount !== 'undefined') measureCount = 0;

    // 3. Regénère les boîtes de score et met à jour le joueur actif
    renderScoreBoxes();
    updateActivePlayerUI();

    // 4. Désélection des cartes
    selectedNote = null;
    selectedRhythmId = null;
    selectedBeats = 0;
    selectedSymbol = '';
    document.querySelectorAll('.card.selected').forEach(card => {
        card.classList.remove('selected');
    });

    // 5. Mise à jour des scores et du joueur actif
    document.getElementById('score1').textContent = '0';
    document.getElementById('score2').textContent = '0';
    document.getElementById('turn-display').textContent = 'Tour : Joueur 1';
    document.getElementById('p1-box').classList.add('active');
    document.getElementById('p2-box').classList.remove('active');

    // 6. Nettoyage de la portée centrale et de l'accord
    document.getElementById('played-notes-layer').innerHTML = '';
    const chordLayer = document.getElementById('chord-notes-layer');
    if (chordLayer) chordLayer.innerHTML = '';
    const chordDisplay = document.getElementById('chord-display');
    if (chordDisplay) chordDisplay.textContent = 'Accord : (défini par la 1ère note)';

    // 7. Nettoyage de la portée générale en bas de page
    const generalStaff = document.getElementById('general-staff');
    if (generalStaff) {
        generalStaff.innerHTML = '<p class="empty-msg">Aucune mesure terminée pour le moment.</p>';
    }

    updateBeatDisplay();
    setMessage('Nouvelle partie démarrée ! Joueur 1, posez la première note.', '#2980b9');
}

// Génère dynamiquement les boîtes de score selon numPlayers
function renderScoreBoxes() {
    const container = document.getElementById('players-container');
    if (!container) return;

    let html = '';
    for (let i = 1; i <= numPlayers; i++) {
        const activeClass = (i === currentPlayer) ? 'active' : '';
        html += `
            <div id="p${i}-box" class="player-box ${activeClass}">
                Joueur ${i} : <span id="score${i}">${scores[i] || 0}</span> pts
            </div>
        `;
    }
    container.innerHTML = html;
}

// Met à jour la surbrillance du joueur actif et le texte du tour
function updateActivePlayerUI() {
    document.getElementById('turn-display').textContent = 'Tour : Joueur ' + currentPlayer;
    for (let i = 1; i <= numPlayers; i++) {
        const box = document.getElementById(`p${i}-box`);
        if (box) box.classList.toggle('active', i === currentPlayer);
    }
}

function renderCards(notes, rythmes) {
    const noteContainer = document.getElementById('note-cards');
    noteContainer.innerHTML = notes.map(n => `
        <div class="card" data-note="${n}" onclick="selectNote('${n}', this)" title="${n === 'Soupir' ? 'Soupir (silence)' : n}">
            ${n === 'Soupir' ? '<span style="font-size: 1.5em; line-height: 1;">𝄽</span>' : n}
        </div>
    `).join('');

    const rhythmContainer = document.getElementById('rhythm-cards');
    rhythmContainer.innerHTML = rythmes.map(r => `
        <div class="card" data-rhythm="${r.id}" data-beats="${r.temps}" onclick="selectRhythm('${r.id}', ${r.temps}, '${r.symbole}', this)">
            <span>${r.symbole}</span>
            <small>${r.id}</small>
        </div>
    `).join('');
}

function nextMeasure(clearMsg = true) {
    currentChord = null; // Plus d'accord tiré au sort au départ
    currentBeat = 0;
    document.getElementById('chord-display').textContent = 'Accord : En attente de la 1ère note...';
    document.getElementById('chord-notes-layer').innerHTML = '';
    document.getElementById('played-notes-layer').innerHTML = '';
    updateBeatDisplay();
    if (clearMsg) setMessage('Posez la 1ère note pour définir l\'accord de la mesure !', '#2980b9');
}

function drawChordAtStart() {
    const layer = document.getElementById('chord-notes-layer');
    layer.innerHTML = '';
    const xPos = 115;

    // 1. Fondamentale (rouge) + Tierce et Quinte (bleu)
    currentChord.notes.forEach((n, index) => {
        const y = noteY[n];
        const color = (index === 0) ? '#e74c3c' : '#2980b9';
        drawChordNote(layer, n, xPos, y, color);
    });

    // 2. Quatrième et Septième (vert)
    const extraNotes = [currentChord.quatrieme, currentChord.septieme];
    extraNotes.forEach(n => {
        if (n && noteY[n] !== undefined) {
            const y = noteY[n];
            // Léger décalage à droite si besoin pour éviter la superposition visuelle
            drawChordNote(layer, n, xPos + 18, y, '#27ae60');
        }
    });
}

function drawChordNote(layer, note, x, y, color) {
    if (note === 'C') {
        layer.innerHTML += `<line x1="${x - 10}" y1="125" x2="${x + 10}" y2="125" stroke="${color}" stroke-width="2"/>`;
    }
    layer.innerHTML += `<ellipse cx="${x}" cy="${y}" rx="7" ry="5" fill="${color}" />`;
}

function selectNote(note, el) {
    document.querySelectorAll('#note-cards .card').forEach(c => c.classList.remove('selected'));
    el.classList.add('selected');
    selectedNote = note;
}

function selectRhythm(id, beats, symbol, el) {
    document.querySelectorAll('#rhythm-cards .card').forEach(c => c.classList.remove('selected'));
    el.classList.add('selected');
    selectedRhythmId = id;
    selectedBeats = Number(beats); // Force la conversion en nombre
    selectedSymbol = symbol;
}

function playTurn() {
    if (!selectedNote || !selectedRhythmId) {
        setMessage('Veuillez sélectionner une carte Note ET une carte Rythme.', '#e67e22');
        return;
    }

    const isRest = (selectedNote === 'Soupir');

    // 1. Sauvegarde AVANT toute modification (archivage, dessin, score, beat)
    //    pour que "Annuler" retire toujours exactement la dernière note posée.
    const stateBeforeTurn = {
        playedLayerHTML: document.getElementById('played-notes-layer').innerHTML,
        chordLayerHTML: document.getElementById('chord-notes-layer')?.innerHTML || '',
        chordDisplay: document.getElementById('chord-display')?.textContent || '',
        generalStaffHTML: document.getElementById('general-staff')?.innerHTML || '',
        currentChord: currentChord ? JSON.parse(JSON.stringify(currentChord)) : null,
        melodySequence: JSON.parse(JSON.stringify(melodySequence)),
        currentPlayer: currentPlayer,
        scores: { ...scores },
        currentBeat: currentBeat,
        measureCount: typeof measureCount !== 'undefined' ? measureCount : 0
    };

    // Regle de notes autorisées pour la mesure suivante (si deja definie)
    if (currentBeat === 4 && !isRest) {
        if (currentChord && !currentChord.notes.includes(selectedNote)) {
            setMessage(
                `Règle non respectée : la 1ère note doit être la fondamentale, la tierce ou la quinte (${currentChord.notes.join(', ')}).`,
                '#e74c3c'
            );
            return; // Coup refusé : on ne sauvegarde pas
        }
    }

    // Regles de rythme
    const beatInMeasure = (currentBeat === 4) ? 0 : currentBeat;
    const endBeat = beatInMeasure + selectedBeats;

    if (endBeat > 4) {
        setMessage(`Impossible : ce rythme dépasse la mesure (${endBeat} > 4 temps).`, '#e74c3c');
        return; // Coup refusé : on ne sauvegarde pas
    }
    if (beatInMeasure < 2 && endBeat > 2 && endBeat !== 4) {
        setMessage("Règle non respectée : arrêtez-vous pile ou avant le temps 3, ou finissez pile sur le temps 1 suivant !", '#e74c3c');
        return; // Coup refusé : on ne sauvegarde pas
    }
    // Interdire de débuter une mesure par un soupir (silence)
    if (beatInMeasure === 0 && isRest) {
        setMessage("Règle non respectée : vous ne pouvez pas débuter une mesure par un soupir !", '#e74c3c');
        return; // Coup refusé : on ne sauvegarde pas
    }

    // Le coup est VALIDE : on enregistre l'état précédent dans l'historique
    moveHistory.push(stateBeforeTurn);

    // On applique le coup (archivage si besoin, puis dessin de la note)
    if (currentBeat === 4) {
        archiveMeasure();
        currentBeat = 0;
        document.getElementById('played-notes-layer').innerHTML = '';
        currentChord = null;
    }

    // Définition de l'accord par la 1ère note posée
    if (currentBeat === 0 && !currentChord && !isRest) {
        currentChord = accords.find(a => a.notes[0] === selectedNote);
        if (!currentChord) {
            setMessage(`Aucun accord défini pour la fondamentale ${selectedNote} dans data.js.`, '#e74c3c');
            return;
        }
        document.getElementById('chord-display').textContent = 'Accord : ' + currentChord.nom;
        drawChordAtStart();
    }

    // Calcul des points de base selon la note
    let basePts = 0;
    let label = 'Note hors accord';

    if (isRest) {
        basePts = 0;
        label = 'Silence (Soupir)';
    } else if (currentChord) {
        if (selectedNote === currentChord.notes[0]) {
            basePts = 5; label = 'Fondamentale';
        } else if (selectedNote === currentChord.notes[1] || selectedNote === currentChord.notes[2]) {
            basePts = 3; label = 'Tierce/Quinte';
        } else if (selectedNote === currentChord.quatrieme || selectedNote === currentChord.septieme) {
            basePts = 2; label = 'Quatrième/Septième';
        }
    }

    // Multiplicateur selon le rythme
    const rhythmMultiplier = {
        '1': 1,  // double croche
        '2':  2,  // croche
        '3': 3,  // croche pointée
        '4':  4,  // noire
        '6': 6,  // noire pointée
        '8':  8,  // blanche
        '16':  16  // ronde
    };

    const mult = rhythmMultiplier[String(selectedRhythmId).trim()] || 1;
    const pts = basePts * mult;

    scores[currentPlayer] += pts;
    document.getElementById('score' + currentPlayer).textContent = scores[currentPlayer];

    // drawPlayedNote(selectedNote, selectedSymbol, currentBeat, pts);
    drawPlayedNote(selectedNote, selectedSymbol, currentBeat, selectedRhythmId);

    // enregistrer la note joué
    melodySequence.push({
        note: selectedNote,              // 'C', 'D', ..., ou 'Soupir'
        beats: selectedBeats,            // durée en temps (0.25 à 4)
        chordNotes: currentChord ? [...currentChord.notes] : [] // accord de la mesure
    });

    currentBeat = endBeat;
    updateBeatDisplay();
    setMessage(`Joueur ${currentPlayer} joue ${selectedNote} (${label}) → +${pts} points !`, '#27ae60');

    currentPlayer = (currentPlayer % numPlayers) + 1;
    updateActivePlayerUI();

}

function drawPlayedNote(note, symbol, beatPos, rhythmId) {
    const layer = document.getElementById('played-notes-layer');
    // const x = 160 + (beatPos * 140);
    const x = (beatPos < 4)
    ? 160 + (beatPos * 140)
    : 780 + ((beatPos - 4) * 140);
    const y = noteY[note];
    const color = '#2c3e50';

    // Cas spécial : Silences (adaptés au rythme choisi)
    if (note === 'Soupir') {
        const id = String(rhythmId).trim();
        let restSVG = '';
        let restLabel = 'Silence';

        if (id === '16') {
            // Pause (ronde) : rectangle suspendu sous la 4e ligne (y=65)
            restSVG = `<rect class="rest-symbol" x="${x - 10}" y="65" width="20" height="8" fill="#2c3e50"/>`;
            restLabel = 'Pause';
        } else if (id === '8') {
            // Demi-pause (blanche) : rectangle posé sur la 3e ligne (y=80)
            restSVG = `<rect class="rest-symbol" x="${x - 10}" y="72" width="20" height="8" fill="#2c3e50"/>`;
            restLabel = 'Demi-pause';
        } else if (id === '6') {
            // Soupir pointé (noire pointée)
            restSVG = `
                <text class="rest-symbol" x="${x}" y="94" font-size="42" text-anchor="middle" fill="#2c3e50">𝄽</text>
                <circle class="rest-symbol" cx="${x + 14}" cy="75" r="3" fill="#2c3e50"/>
            `;
            restLabel = 'Soupir p.';
        } else if (id === '4') {
            // Soupir (noire)
            restSVG = `<text class="rest-symbol" x="${x}" y="94" font-size="42" text-anchor="middle" fill="#2c3e50">𝄽</text>`;
            restLabel = 'Soupir';
        } else if (id === '3') {
            // Demi-soupir pointé (croche pointée)
            restSVG = `
                <text class="rest-symbol" x="${x}" y="91" font-size="38" text-anchor="middle" fill="#2c3e50">𝄾</text>
                <circle class="rest-symbol" cx="${x + 14}" cy="75" r="3" fill="#2c3e50"/>
            `;
            restLabel = 'Demi-soupir p.';
        } else if (id === '2') {
            // Demi-soupir (croche)
            restSVG = `<text class="rest-symbol" x="${x}" y="91" font-size="38" text-anchor="middle" fill="#2c3e50">𝄾</text>`;
            restLabel = 'Demi-soupir';
        } else if (id === '1') {
            // Quart de soupir (double croche)
            restSVG = `<text class="rest-symbol" x="${x}" y="95" font-size="38" text-anchor="middle" fill="#2c3e50">𝄿</text>`;
            restLabel = 'Quart de soupir';
        }

        layer.innerHTML += `
            ${restSVG}
            <text x="${x}" y="35" font-size="11" text-anchor="middle" fill="#7f8c8d">${restLabel}</text>
        `;
        return;
    }

    // Ligne supplémentaire pour le Do (C)
    if (note === 'C') {
        layer.innerHTML += `<line x1="${x - 12}" y1="125" x2="${x + 12}" y2="125" stroke="${color}" stroke-width="2"/>`;
    }

    // 1. Tête de note : vide (blanche) pour ronde ('16') et blanche ('8'), pleine pour les autres
    const isHollow = (rhythmId === '16' || rhythmId === '8');
    const fill = isHollow ? 'white' : color;
    const tilt = (rhythmId === '16') ? '' : `transform="rotate(-18 ${x} ${y})"`;

    layer.innerHTML += `<ellipse cx="${x}" cy="${y}" rx="7.5" ry="5.5" fill="${fill}" stroke="${color}" stroke-width="2" ${tilt} />`;

    // 2. Point pour noire pointée ('6') et croche pointée ('3')
    if (rhythmId === '6' || rhythmId === '3') {
        layer.innerHTML += `<circle cx="${x + 14}" cy="${y - 2}" r="2.2" fill="${color}" />`;
    }

    // 3. Hampe (queue) : pour tous les rythmes sauf la ronde ('16')
    if (rhythmId !== '16') {
        // Si la note est en dessous de la ligne centrale (B = 80), queue vers le haut à droite
        const stemUp = y > 80;
        const stemX = stemUp ? x + 6.5 : x - 6.5;
        const stemEndY = stemUp ? y - 38 : y + 38;

        layer.innerHTML += `<line x1="${stemX}" y1="${y}" x2="${stemX}" y2="${stemEndY}" stroke="${color}" stroke-width="2" />`;

        // 4. Crochets (drapeaux) pour croche ('2'), croche pointée ('3') et double croche ('1')
        if (rhythmId === '2' || rhythmId === '3' || rhythmId === '1') {
            if (stemUp) {
                layer.innerHTML += `<path d="M ${stemX} ${stemEndY} Q ${stemX + 14} ${stemEndY + 10} ${stemX + 10} ${stemEndY + 22}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round"/>`;
            } else {
                layer.innerHTML += `<path d="M ${stemX} ${stemEndY} Q ${stemX + 14} ${stemEndY - 10} ${stemX + 10} ${stemEndY - 22}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round"/>`;
            }
        }

        // Deuxième crochet pour la double croche ('1')
        if (rhythmId === '1') {
            const offset = stemUp ? 8 : -8;
            if (stemUp) {
                layer.innerHTML += `<path d="M ${stemX} ${stemEndY + offset} Q ${stemX + 14} ${stemEndY + offset + 10} ${stemX + 10} ${stemEndY + offset + 22}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round"/>`;
            } else {
                layer.innerHTML += `<path d="M ${stemX} ${stemEndY + offset} Q ${stemX + 14} ${stemEndY + offset - 10} ${stemX + 10} ${stemEndY + offset - 22}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round"/>`;
            }
        }
    }

    // Nom de la note affiché au-dessus de la portée
    layer.innerHTML += `<text x="${x}" y="30" font-size="14" font-weight="bold" text-anchor="middle" fill="${color}">${note}</text>`;
}

function updateBeatDisplay() {
    document.getElementById('beat-display').textContent = `Position dans la mesure : ${currentBeat} / 4 temps`;
}

function saveState() {
    moveHistory.push({
        playedLayerHTML: document.getElementById('played-notes-layer').innerHTML,
        chordLayerHTML: document.getElementById('chord-notes-layer')?.innerHTML || '',
        chordDisplay: document.getElementById('chord-display')?.textContent || '',
        generalStaffHTML: document.getElementById('general-staff')?.innerHTML || '',
        currentChord: currentChord ? JSON.parse(JSON.stringify(currentChord)) : null,
        currentPlayer: currentPlayer,
        scores: { ...scores },
        currentBeat: currentBeat,
        measureCount: typeof measureCount !== 'undefined' ? measureCount : 0
    });
}

function undoLastMove() {
    if (moveHistory.length === 0) {
        setMessage('Aucune note à annuler.', '#e67e22');
        return;
    }

    const last = moveHistory.pop();

    // Restaure la séquence audio
    if (last.melodySequence) {
        melodySequence = JSON.parse(JSON.stringify(last.melodySequence));
    }

    // Restaure la portée centrale (retire la dernière note posée)
    document.getElementById('played-notes-layer').innerHTML = last.playedLayerHTML;

    const chordLayer = document.getElementById('chord-notes-layer');
    if (chordLayer) chordLayer.innerHTML = last.chordLayerHTML;

    const chordDisplay = document.getElementById('chord-display');
    if (chordDisplay) chordDisplay.textContent = last.chordDisplay;

    const generalStaff = document.getElementById('general-staff');
    if (generalStaff && last.generalStaffHTML) generalStaff.innerHTML = last.generalStaffHTML;

    // Restaure les variables du jeu
    currentChord = last.currentChord;
    currentPlayer = last.currentPlayer;
    scores = { ...last.scores };
    currentBeat = last.currentBeat;
    if (typeof measureCount !== 'undefined') measureCount = last.measureCount;

    // Met à jour l'affichage (scores, tour, position)
    document.getElementById('score1').textContent = scores[1];
    document.getElementById('score2').textContent = scores[2];
    document.getElementById('turn-display').textContent = 'Tour : Joueur ' + currentPlayer;
    document.getElementById('p1-box').classList.toggle('active', currentPlayer === 1);
    document.getElementById('p2-box').classList.toggle('active', currentPlayer === 2);

    updateBeatDisplay();
    setMessage('Dernière note annulée.', '#2980b9');
}

function setMessage(txt, color) {
    const el = document.getElementById('message');
    el.textContent = txt;
    el.style.color = color;
}

let measureCount = 0;

function archiveMeasure() {
    const container = document.getElementById('general-staff');
    const emptyMsg = container.querySelector('.empty-msg');
    if (emptyMsg) emptyMsg.remove();

    measureCount++;

    // 1. Récupère uniquement les notes dessinées sur la portée de jeu
    const sourceNotes = document.getElementById('played-notes-layer').cloneNode(true);
    // Supprime les noms de notes écrits au-dessus uniquement si ce n'est pas un soupir
    // sourceNotes.querySelectorAll('text').forEach(txt => txt.remove());
    sourceNotes.querySelectorAll('text:not(.rest-symbol)').forEach(txt => txt.remove());

    // 2. Crée une nouvelle portée SVG vierge
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.classList.add('measure-copy');

    const isFirst = (measureCount === 1);
    const startX = isFirst ? 0 : 140;
    const width = isFirst ? 740 : 600;

    // On élargit le haut du viewBox (y=10 au lieu de 30) pour afficher l'accord
    svg.setAttribute('viewBox', `${startX} 10 ${width} 130`);
    svg.style.width = isFirst ? '370px' : '300px';

    let content = '';

    // Affichage du nom de l'accord au début de la mesure ---
    if (currentChord && currentChord.nom) {
        // Extrait uniquement le symbole court (ex: "C" au lieu de "C (Do Majeur)")
        const shortChord = currentChord.nom.split(' ')[0];
        content += `<text x="160" y="34" font-size="20" font-weight="bold" fill="#2c3e50">${shortChord}</text>`;
    }

    // Les 5 lignes classiques de la portée
    [50, 65, 80, 95, 110].forEach(y => {
        content += `<line x1="${startX}" y1="${y}" x2="740" y2="${y}" stroke="#222" stroke-width="1.5"/>`;
    });

    // Barre de début (1ère mesure uniquement), clé de sol et 4/4
    if (isFirst) {
        content += `<line x1="20" y1="50" x2="20" y2="110" stroke="#222" stroke-width="2"/>`;
        content += `<text x="26" y="102" font-size="72" fill="#222">𝄞</text>`;
        content += `<text x="72" y="76" font-size="28" font-weight="bold" fill="#222">4</text>`;
        content += `<text x="72" y="104" font-size="28" font-weight="bold" fill="#222">4</text>`;
    }

    // Transforme l'ancienne double barre de fin en barre simple
    const previousEndBar = container.querySelector('.end-bar-group');
    if (previousEndBar) {
        previousEndBar.innerHTML = `<line x1="740" y1="50" x2="740" y2="110" stroke="#222" stroke-width="2"/>`;
        previousEndBar.classList.remove('end-bar-group');
    }

    // Double barre de fin de portée générale (trait fin à x=731 + trait épais à x=738)
    content += `
        <g class="end-bar-group">
            <line x1="731" y1="50" x2="731" y2="110" stroke="#222" stroke-width="1.5"/>
            <line x1="738" y1="50" x2="738" y2="110" stroke="#222" stroke-width="4.5"/>
        </g>
    `;

    svg.innerHTML = content;

    // 3. Importe les notes de la mesure
    svg.appendChild(sourceNotes);

    container.appendChild(svg);
}

// Fréquences des notes (en Hz) : octave 3 pour les accords, octave 4 pour la mélodie
const NOTE_FREQS = {
    'C': 261.63,
    'D': 293.66,
    'E': 329.63,
    'F': 349.23,
    'G': 392.00,
    'A': 440.00,
    'B': 493.88
};

// Joue une note unique (douce, avec fondu de sortie)
function playTone(audioCtx, freq, startTime, duration, volume, type = 'triangle') {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration);

    // Mémorise l'oscillateur pour pouvoir le couper instantanément
    activeOscillators.push(osc);
}

// Bouton "Play song" : archive la mesure en cours (si complète) et joue tout
function playSong() {
    // Si la dernière mesure est complète (4 temps) mais pas encore archivée, on l'envoie en bas
    if (currentBeat === 4 && document.getElementById('played-notes-layer').innerHTML.trim() !== '') {
        archiveMeasure();
        currentBeat = 0;
        currentChord = null;
        document.getElementById('played-notes-layer').innerHTML = '';
    }

    // Si une lecture est déjà en cours, un second clic l'arrête immédiatement
    if (currentAudioCtx) {
        stopSong();
        setMessage('Lecture arrêtée.', '#e67e22');
        return;
    }

    if (melodySequence.length === 0) {
        setMessage('Aucune note à jouer pour le moment !', '#e67e22');
        return;
    }

    // Crée le contexte audio du navigateur
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    currentAudioCtx = new AudioContext();
    //const audioCtx = new AudioContext();

    // Met à jour le texte du bouton
    const playBtn = document.querySelector('.play-btn');
    if (playBtn) playBtn.textContent = '⏹ Arrêter';

    // Tempo
    // const tempoBPM = 100; // Vitesse de lecture (100 battements par minute)
    const tempoInput = document.getElementById('tempo-input');
    let tempoBPM = tempoInput ? Number(tempoInput.value) : 100;

    if (isNaN(tempoBPM) || tempoBPM < 40) tempoBPM = 40;
    if (tempoBPM > 240) tempoBPM = 240;

    const secPerBeat = 60 / tempoBPM;
    let time = currentAudioCtx.currentTime + 0.1;
    let measureBeat = 0;

    setMessage('Lecture de la mélodie et des accords en cours...', '#27ae60');

    melodySequence.forEach(item => {
        const duration = item.beats * secPerBeat;

        // 1. Joue l'accord au début de chaque mesure (en fond, plus grave et plus doux)
        if (measureBeat === 0 && item.chordNotes && item.chordNotes.length > 0) {
            const chordDuration = 4 * secPerBeat;
            item.chordNotes.forEach(chordNote => {
                const freq = NOTE_FREQS[chordNote];
                if (freq) {
                    // freq / 2 = une octave en dessous pour accompagner proprement la mélodie
                    playTone(currentAudioCtx, freq / 2, time, chordDuration, 0.08, 'sine');
                }
            });
        }

        // 2. Joue la note de mélodie (sauf si c'est un Soupir)
        if (item.note !== 'Soupir') {
            const freq = NOTE_FREQS[item.note];
            if (freq) {
                playTone(currentAudioCtx, freq, time, duration * 0.95, 0.22, 'triangle');
            }
        }

        time += duration;
        measureBeat += item.beats;
        if (measureBeat >= 4) {
            measureBeat = 0;
        }
    });

    // Remet le bouton en mode "Ecouter" automatiquement à la fin de la mélodie
    const totalMs = (time - currentAudioCtx.currentTime) * 1000;
    stopTimeoutId = setTimeout(() => {
        stopSong();
        setMessage('Lecture terminée.', '#2980b9');
    }, totalMs);

    // // Affiche le vainqueur à la fin de la lecture
    // const totalMs = (time - currentAudioCtx.currentTime) * 1000;
    // setTimeout(() => {
    //     let resultMsg = `Fin de partie ! Scores — Joueur 1 : ${scores[1]} pts | Joueur 2 : ${scores[2]} pts. `;
    //     if (scores[1] > scores[2]) resultMsg += '🏆 Victoire du Joueur 1 !';
    //     else if (scores[2] > scores[1]) resultMsg += '🏆 Victoire du Joueur 2 !';
    //     else resultMsg += '🤝 Égalité !';

    //     setMessage(resultMsg, '#2980b9');
    // }, totalMs);
}

function stopSong() {
    // 1. Coupe net toutes les notes programmées ou en cours
    activeOscillators.forEach(osc => {
        try {
            osc.stop();
            osc.disconnect();
        } catch (e) {
            // Ignore si la note est déjà terminée
        }
    });
    activeOscillators = [];

    // 2. Ferme le contexte audio
    if (currentAudioCtx) {
        currentAudioCtx.close().catch(() => {});
        currentAudioCtx = null;
    }

    // 3. Annule le minuteur de fin
    if (stopTimeoutId) {
        clearTimeout(stopTimeoutId);
        stopTimeoutId = null;
    }

    const playBtn = document.querySelector('.play-btn');
    if (playBtn) playBtn.textContent = '▶ Ecouter Melodie';
}

initGame();