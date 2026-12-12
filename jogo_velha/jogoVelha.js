var jogador1 = true;
var jogador2 = false;
var jogoEncerrado = false;
var placar = { X: 0, O: 0, velha: 0 };
var modoContraComputador = false;
var dificuldadeCPU = 'medio';
var bloqueadoCPU = false;
var timerCPU = null;

var COMBINACOES_VITORIA = [
    ["txt1", "txt2", "txt3"],
    ["txt4", "txt5", "txt6"],
    ["txt7", "txt8", "txt9"],
    ["txt1", "txt5", "txt9"],
    ["txt3", "txt5", "txt7"],
    ["txt1", "txt4", "txt7"],
    ["txt2", "txt5", "txt8"],
    ["txt3", "txt6", "txt9"]
];

function selecionarModo(contraCPU) {
    modoContraComputador = !!contraCPU;

    var btn2P = document.getElementById("btnModo2P");
    var btnCPU = document.getElementById("btnModoCPU");
    var painelDiff = document.getElementById("painelDificuldade");
    var nomeJ2 = document.getElementById("nomeJogador2");

    if (btn2P) btn2P.classList.toggle("active", !modoContraComputador);
    if (btnCPU) btnCPU.classList.toggle("active", modoContraComputador);
    if (painelDiff) painelDiff.classList.toggle("hidden", !modoContraComputador);
    if (nomeJ2) nomeJ2.textContent = modoContraComputador ? "Computador" : "Jogador 2";

    zerarPlacar();
}

function selecionarDificuldade(nivel) {
    dificuldadeCPU = nivel;
    var botoes = document.querySelectorAll(".diff-btn");
    botoes.forEach(function (btn) {
        btn.classList.toggle("active", btn.getAttribute("data-diff") === nivel);
    });
    reiniciarPartida();
}

function jogarCasa(idCasa) {
    if (jogoEncerrado || bloqueadoCPU) {
        return;
    }

    var campo = document.getElementById(idCasa);
    if (!campo) return;

    if (campo.value === '-') {
        var simboloAtual = jogador1 ? "X" : "0";
        campo.value = simboloAtual;
        campo.setAttribute("value", simboloAtual);

        jogador1 = !jogador1;
        jogador2 = !jogador2;

        atualizarIndicadorTurno();
        verificar(simboloAtual);

        if (!jogoEncerrado && modoContraComputador && !jogador1) {
            bloqueadoCPU = true;
            var elJogador = document.getElementById('jogador');
            if (elJogador) elJogador.innerHTML = "Computador (0) pensando...";
            timerCPU = setTimeout(jogadaComputador, 420);
        }
    } else {
        window.alert("Não pode jogar nesta casa!");
    }
}

function obterTabuleiro() {
    var tab = [];
    for (var n = 1; n <= 9; n++) {
        tab.push(document.getElementById("txt" + n).value);
    }
    return tab;
}

function verificarVencedorTabuleiro(tab, simbolo) {
    var indices = [
        [0, 1, 2], [3, 4, 5], [6, 7, 8],
        [0, 3, 6], [1, 4, 7], [2, 5, 8],
        [0, 4, 8], [2, 4, 6]
    ];
    for (var i = 0; i < indices.length; i++) {
        var a = indices[i][0], b = indices[i][1], c = indices[i][2];
        if (tab[a] === simbolo && tab[b] === simbolo && tab[c] === simbolo) {
            return true;
        }
    }
    return false;
}

function casasVazias(tab) {
    var vazias = [];
    for (var i = 0; i < tab.length; i++) {
        if (tab[i] === "-") vazias.push(i);
    }
    return vazias;
}

function encontrarJogadaVencedora(tab, simbolo) {
    var vazias = casasVazias(tab);
    for (var i = 0; i < vazias.length; i++) {
        var idx = vazias[i];
        tab[idx] = simbolo;
        var ganhou = verificarVencedorTabuleiro(tab, simbolo);
        tab[idx] = "-";
        if (ganhou) return idx;
    }
    return -1;
}

function minimax(tab, profundidade, maximizando) {
    if (verificarVencedorTabuleiro(tab, "0")) return 10 - profundidade;
    if (verificarVencedorTabuleiro(tab, "X")) return profundidade - 10;

    var vazias = casasVazias(tab);
    if (vazias.length === 0) return 0;

    if (maximizando) {
        var melhor = -Infinity;
        for (var i = 0; i < vazias.length; i++) {
            var idx = vazias[i];
            tab[idx] = "0";
            var pontos = minimax(tab, profundidade + 1, false);
            tab[idx] = "-";
            if (pontos > melhor) melhor = pontos;
        }
        return melhor;
    } else {
        var pior = Infinity;
        for (var j = 0; j < vazias.length; j++) {
            var idxJ = vazias[j];
            tab[idxJ] = "X";
            var pontosJ = minimax(tab, profundidade + 1, true);
            tab[idxJ] = "-";
            if (pontosJ < pior) pior = pontosJ;
        }
        return pior;
    }
}

function melhorJogadaMinimax(tab) {
    var melhorPontuacao = -Infinity;
    var melhorIndice = -1;
    var vazias = casasVazias(tab);

    for (var i = 0; i < vazias.length; i++) {
        var idx = vazias[i];
        tab[idx] = "0";
        var pontos = minimax(tab, 0, false);
        tab[idx] = "-";
        if (pontos > melhorPontuacao) {
            melhorPontuacao = pontos;
            melhorIndice = idx;
        }
    }
    return melhorIndice;
}

function escolherIndiceCPU() {
    var tab = obterTabuleiro();
    var vazias = casasVazias(tab);
    if (vazias.length === 0) return -1;

    if (dificuldadeCPU === 'facil') {
        return vazias[Math.floor(Math.random() * vazias.length)];
    }

    if (dificuldadeCPU === 'medio') {
        var ganhar = encontrarJogadaVencedora(tab, "0");
        if (ganhar !== -1) return ganhar;

        var bloquear = encontrarJogadaVencedora(tab, "X");
        if (bloquear !== -1 && Math.random() < 0.8) return bloquear;

        if (tab[4] === "-" && Math.random() < 0.5) return 4;
        return vazias[Math.floor(Math.random() * vazias.length)];
    }

    return melhorJogadaMinimax(tab);
}

function jogadaComputador() {
    timerCPU = null;
    if (jogoEncerrado || !modoContraComputador || jogador1) {
        bloqueadoCPU = false;
        return;
    }

    var indice = escolherIndiceCPU();
    bloqueadoCPU = false;

    if (indice === -1) return;

    var campo = document.getElementById("txt" + (indice + 1));
    if (!campo || campo.value !== "-") return;

    campo.value = "0";
    campo.setAttribute("value", "0");

    jogador1 = true;
    jogador2 = false;

    atualizarIndicadorTurno();
    verificar("0");
}

function atualizarIndicadorTurno() {
    if (jogoEncerrado) return;

    var elJogador = document.getElementById('jogador');
    var banner = document.getElementById('statusBanner');
    var card1 = document.getElementById('card-j1');
    var card2 = document.getElementById('card-j2');

    if (jogador1) {
        if (elJogador) elJogador.innerHTML = "Vez do Jogador 1 (X)";
        if (banner) banner.className = "status-banner";
        if (card1) card1.classList.add("active-turn");
        if (card2) card2.classList.remove("active-turn");
    } else {
        if (elJogador) elJogador.innerHTML = modoContraComputador ? "Vez do Computador (0)" : "Vez do Jogador 2 (0)";
        if (banner) banner.className = "status-banner turn-o";
        if (card1) card1.classList.remove("active-turn");
        if (card2) card2.classList.add("active-turn");
    }
}

function btn1() { jogarCasa("txt1"); }
function btn2() { jogarCasa("txt2"); }
function btn3() { jogarCasa("txt3"); }
function btn4() { jogarCasa("txt4"); }
function btn5() { jogarCasa("txt5"); }
function btn6() { jogarCasa("txt6"); }
function btn7() { jogarCasa("txt7"); }
function btn8() { jogarCasa("txt8"); }
function btn9() { jogarCasa("txt9"); }

function verificar(jog) {
    var nome = (jog === "X") ? "Jogador 1" : (modoContraComputador ? "Computador" : "Jogador 2");

    for (var i = 0; i < COMBINACOES_VITORIA.length; i++) {
        var c1 = document.getElementById(COMBINACOES_VITORIA[i][0]);
        var c2 = document.getElementById(COMBINACOES_VITORIA[i][1]);
        var c3 = document.getElementById(COMBINACOES_VITORIA[i][2]);

        if (c1.value === jog && c2.value === jog && c3.value === jog) {
            jogoEncerrado = true;
            c1.classList.add("vencedor");
            c2.classList.add("vencedor");
            c3.classList.add("vencedor");

            if (jog === "X") {
                placar.X++;
                var elX = document.getElementById("placarX");
                if (elX) elX.textContent = placar.X;
            } else {
                placar.O++;
                var elO = document.getElementById("placarO");
                if (elO) elO.textContent = placar.O;
            }

            var elJogador = document.getElementById('jogador');
            var banner = document.getElementById('statusBanner');
            if (elJogador) elJogador.innerHTML = "🏆 " + nome + " (" + jog + ") Ganhou!!";
            if (banner) banner.className = "status-banner win-banner";
            return;
        }
    }

    // Verifica empate (Velha)
    var todasPreenchidas = true;
    for (var n = 1; n <= 9; n++) {
        if (document.getElementById("txt" + n).value === "-") {
            todasPreenchidas = false;
            break;
        }
    }

    if (todasPreenchidas) {
        jogoEncerrado = true;
        placar.velha++;
        var elVelha = document.getElementById("placarVelha");
        if (elVelha) elVelha.textContent = placar.velha;

        var elJog = document.getElementById('jogador');
        var ban = document.getElementById('statusBanner');
        if (elJog) elJog.innerHTML = "🤝 Deu Velha! (Empate)";
        if (ban) ban.className = "status-banner tie-banner";
    }
}

function reiniciarPartida() {
    if (timerCPU) {
        clearTimeout(timerCPU);
        timerCPU = null;
    }
    bloqueadoCPU = false;

    for (var n = 1; n <= 9; n++) {
        var campo = document.getElementById("txt" + n);
        if (campo) {
            campo.value = "-";
            campo.setAttribute("value", "-");
            campo.classList.remove("vencedor");
            campo.style.color = "";
        }
    }
    jogador1 = true;
    jogador2 = false;
    jogoEncerrado = false;
    atualizarIndicadorTurno();
}

function zerarPlacar() {
    placar = { X: 0, O: 0, velha: 0 };
    var elX = document.getElementById("placarX");
    var elO = document.getElementById("placarO");
    var elV = document.getElementById("placarVelha");
    if (elX) elX.textContent = "0";
    if (elO) elO.textContent = "0";
    if (elV) elV.textContent = "0";
    reiniciarPartida();
}
