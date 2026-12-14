// Cena da pista, desenhada como ilustracao: formas chapadas, contorno de
// tinta que engrossa perto e afina longe, e a luz do farol em faixas de cor
// com borda nitida (sombreamento de desenho animado), nunca degrade de jogo.
// Unidades em metros; camera no banco do motorista, faixa da direita.
// Projecao: tela_y = horizonte + fy * (altura_camera - Y) / z.
// Usada pela entrada (tela inteira) e pela abertura da landing (o canvas
// ocupa a secao); o tamanho vem do proprio canvas. Fora da tela, para.
(function () {
  var tela = document.querySelector("canvas[data-cena]");
  if (!tela || !tela.getContext || !window.Path2D) return;
  var ctx = tela.getContext("2d");
  var animado = document.documentElement.getAttribute("data-anim") === "on";

  var CAM_H = 1.25, CAM_X = 1.8;
  var BORDA = 3.6, ACOSTAMENTO = 4.7;
  var LAMPADAS = [CAM_X - 0.78, CAM_X + 0.78];
  var Z_PERTO = 3.2, Z_LONGE = 420;

  // Paleta. A noite e azul-tinta; a luz e o ambar do Farol em quatro faixas.
  var TINTA = "#060a13";
  var NIVEIS = [0.14, 0.34, 0.6, 0.92];
  var TOM = {
    pista: ["#232733", "#3b3834", "#66583e", "#a38a5a"],
    acost: ["#25262d", "#3b3732", "#5f5240", "#937c58"],
    mato:  ["#141e1e", "#202a20", "#343e27", "#4f5732"],
  };
  var BASE = { pista: "#141b29", acost: "#171c26", mato: "#0c1419" };
  var AMBAR = ["#4a3c1f", "#9c7a30", "#e8b746", "#ffd77a"];
  var BRANCO = ["#2b3140", "#6d6c68", "#c9c3b5", "#f6f0e2"];

  var W, H, dpr, y0, cx, fy, fx, topoCapo;
  var FOCO = Math.min(0.8, Math.max(0.2, parseFloat(tela.getAttribute("data-foco")) || 0.5));
  var fundo, poca = {}, pocaAlta = {}, recortes = {}, estrelas = [], poeira = [];
  var luzBaixaPronta, luzAltaPronta, nuvens = [];

  function px(X, z) { return cx + fx * (X - CAM_X) / z; }
  function py(Y, z) { return y0 + fy * (CAM_H - Y) / z; }
  function grossura(z, metros, min, max) { return Math.max(min, Math.min(max, fx * metros / z)); }

  function luzBaixa(X, z) {
    if (z < 0.6) return 0;
    var t = 0;
    for (var i = 0; i < 2; i++) {
      var ang = Math.atan2(X - LAMPADAS[i], z);
      var abre = ang < 0 ? Math.exp(-Math.pow(ang / 0.27, 2)) : Math.exp(-Math.pow(ang / 0.42, 2));
      var alcance = 30 + 48 * Math.min(1, Math.max(0, ang * 2.6 + 0.25));
      var sobe = Math.pow(Math.min(1, z / 11), 1.9);
      var queda = Math.exp(-Math.pow(z / alcance, 2.4));
      t += abre * sobe * queda / (1 + z / 55);
    }
    return t;
  }
  function luzAlta(X, z) {
    if (z < 0.6) return 0;
    var t = 0;
    for (var i = 0; i < 2; i++) {
      var ang = Math.atan2(X - LAMPADAS[i], z);
      t += Math.exp(-Math.pow(ang / 0.2, 2)) * Math.exp(-Math.pow(z / 170, 2.4)) / (1 + z / 70);
    }
    return t * 0.55;
  }
  function faixaDe(I) { var n = -1; for (var i = 0; i < NIVEIS.length; i++) if (I >= NIVEIS[i]) n = i; return n; }
  function sorteio(s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

  // Contorno de cada nivel de luz no chao: em cada direcao a partir do
  // motorista, onde a luz entra e sai daquele nivel (com bisseccao, para a
  // borda ficar lisa). Vira um Path2D por nivel, desenhado chapado.
  function contornos(campo) {
    var saida = [];
    for (var n = 0; n < NIVEIS.length; n++) {
      var nivel = NIVEIS[n], trechos = [], atual = null;
      for (var th = -1.15; th <= 1.15; th += 0.006) {
        var tg = Math.tan(th), zin = -1, zout = -1, anterior = 1.2;
        for (var z = 1.2; z < 300; z *= 1.035) {
          var dentro = campo(CAM_X + z * tg, z) >= nivel;
          if (dentro && zin < 0) zin = refinar(campo, tg, nivel, anterior, z, true);
          if (!dentro && zin >= 0) { zout = refinar(campo, tg, nivel, anterior, z, false); break; }
          anterior = z;
        }
        if (zin >= 0 && zout < 0) zout = 300;
        if (zin >= 0) { if (!atual) { atual = []; trechos.push(atual); } atual.push([th, zin, zout]); }
        else atual = null;
      }
      var p = new Path2D();
      trechos.forEach(function (t) {
        if (t.length < 2) return;
        var i, a;
        for (i = 0; i < t.length; i++) { a = t[i]; ponto(p, CAM_X + a[2] * Math.tan(a[0]), a[2], i === 0); }
        for (i = t.length - 1; i >= 0; i--) { a = t[i]; ponto(p, CAM_X + Math.max(a[1], 1.3) * Math.tan(a[0]), Math.max(a[1], 1.3), false); }
        p.closePath();
      });
      saida.push(p);
    }
    return saida;
  }
  function refinar(campo, tg, nivel, a, b, entrando) {
    for (var k = 0; k < 7; k++) {
      var m = (a + b) / 2, d = campo(CAM_X + m * tg, m) >= nivel;
      if (d === entrando) b = m; else a = m;
    }
    return (a + b) / 2;
  }
  function ponto(p, X, z, primeiro) {
    var x = px(X, z), y = py(0, z);
    if (primeiro) p.moveTo(x, y); else p.lineTo(x, y);
  }
  function faixaDoChao(X1, X2) {
    var p = new Path2D();
    p.moveTo(px(X1, Z_PERTO * 0.5), py(0, Z_PERTO * 0.5)); p.lineTo(px(X2, Z_PERTO * 0.5), py(0, Z_PERTO * 0.5));
    p.lineTo(px(X2, 5000), py(0, 5000)); p.lineTo(px(X1, 5000), py(0, 5000)); p.closePath();
    return p;
  }

  function nova(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }

  function preparar() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = tela.clientWidth || window.innerWidth; H = tela.clientHeight || window.innerHeight;
    tela.width = Math.round(W * dpr); tela.height = Math.round(H * dpr);
    y0 = Math.round(H * 0.47);
    // data-foco tira o ponto de fuga do meio em tela larga (a landing poe a
    // pista do lado do painel e deixa o titulo sobre o acostamento escuro).
    cx = W >= 900 ? W * FOCO : W / 2;
    fy = (H - y0) * Z_PERTO / CAM_H;
    fx = fy * Math.max(0.62, Math.min(1, W / (H * 1.5)));
    topoCapo = H - Math.max(46, H * 0.085);

    var todoChao = new Path2D(); todoChao.rect(-50, y0, W + 100, H - y0 + 10);
    recortes.pista = faixaDoChao(-BORDA, BORDA);
    recortes.acost = new Path2D(); recortes.acost.addPath(faixaDoChao(-ACOSTAMENTO, -BORDA)); recortes.acost.addPath(faixaDoChao(BORDA, ACOSTAMENTO));
    recortes.mato = todoChao;
    poca = contornos(luzBaixa);
    pocaAlta = contornos(function (X, z) { return luzBaixa(X, z) + luzAlta(X, z); });
    luzBaixaPronta = luzMacia(poca);
    luzAltaPronta = luzMacia(pocaAlta);
    desenharFundo();
    nuvens = [
      { img: nuvemMacia(W * 0.36, 7), x: W * 0.08, y: y0 * 0.3, v: 4.2 },
      { img: nuvemMacia(W * 0.28, 5), x: W * 0.56, y: y0 * 0.52, v: 6.5 },
      { img: nuvemMacia(W * 0.2, 13), x: W * 0.3, y: y0 * 0.68, v: 9, a: 0.7 },
    ];
    var r = sorteio(7); poeira = [];
    for (var i = 0; i < 30; i++) poeira.push({ X: CAM_X + (r() - 0.5) * 6, Y: 0.2 + r() * 1.3, z: r() * 36, f: r() * 6.28 });
  }

  // Desfoque que funciona em todo navegador: com filtro quando existe; sem
  // ele, reduz e amplia de volta (a ampliacao suave faz o borrado).
  var TEM_FILTRO = typeof ctx.filter === "string";
  function borrar(origem, raio) {
    var dst = nova(origem.width, origem.height), g = dst.getContext("2d");
    if (TEM_FILTRO) { g.filter = "blur(" + raio + "px)"; g.drawImage(origem, 0, 0); g.filter = "none"; return dst; }
    var f = Math.max(2, Math.round(raio / 2)), p = nova(Math.ceil(origem.width / f), Math.ceil(origem.height / f));
    var gp = p.getContext("2d"); gp.imageSmoothingQuality = "high"; gp.drawImage(origem, 0, 0, p.width, p.height);
    g.imageSmoothingQuality = "high"; g.drawImage(p, 0, 0, dst.width, dst.height);
    return dst;
  }
  // A luz do farol: as faixas ainda dao a forma, mas se fundem umas nas
  // outras como luz de verdade, sem degrau.
  function luzMacia(niveis) {
    var nitida = nova(tela.width, tela.height), c = nitida.getContext("2d");
    c.scale(dpr, dpr);
    ["mato", "acost", "pista"].forEach(function (sup) {
      c.save(); c.clip(recortes[sup]);
      for (var n = 0; n < niveis.length; n++) { c.fillStyle = TOM[sup][n]; c.fill(niveis[n]); }
      c.restore();
    });
    var macia = borrar(nitida, Math.max(8, H * 0.022) * dpr);
    var g = macia.getContext("2d");
    g.globalAlpha = 0.22; g.drawImage(nitida, 0, 0);
    return macia;
  }
  // Nuvem de tufos redondos, iluminada por cima pela lua, com borda macia.
  function nuvemMacia(larg, sem) {
    var r = sorteio(sem), alt = larg * 0.3, m = larg * 0.12;
    var cv = nova(Math.ceil((larg + m * 2) * dpr), Math.ceil((alt + m * 2) * dpr)), c = cv.getContext("2d");
    c.scale(dpr, dpr);
    var base = m + alt * 0.78, tufos = 9 + Math.round(r() * 4);
    var luz = c.createLinearGradient(0, m, 0, base + alt * 0.1);
    luz.addColorStop(0, "rgba(92,110,152,.62)"); luz.addColorStop(0.55, "rgba(38,52,86,.6)"); luz.addColorStop(1, "rgba(20,30,54,.5)");
    c.fillStyle = luz;
    for (var i = 0; i < tufos; i++) {
      var u = i / (tufos - 1), x = m + larg * (0.06 + u * 0.88);
      var raio = alt * (0.22 + 0.32 * Math.sin(Math.PI * u) * (0.7 + r() * 0.5));
      c.beginPath(); c.arc(x, base - raio * 0.55, raio, 0, 6.29); c.fill();
    }
    c.beginPath(); c.ellipse(m + larg / 2, base, larg * 0.5, alt * 0.14, 0, 0, 6.29); c.fill();
    var macia = borrar(cv, Math.max(3, larg * 0.018) * dpr);
    return { cv: macia, w: larg + m * 2, h: alt + m * 2 };
  }

  // Ceu, lua, serras e o chao apagado: nada disso muda com o tempo.
  function desenharFundo() {
    fundo = nova(tela.width, tela.height);
    var c = fundo.getContext("2d");
    c.scale(dpr, dpr); c.lineJoin = "round"; c.lineCap = "round";
    var ceu = c.createLinearGradient(0, 0, 0, y0);
    ceu.addColorStop(0, "#070d1c"); ceu.addColorStop(0.55, "#0d1830"); ceu.addColorStop(1, "#1c2a47");
    c.fillStyle = ceu; c.fillRect(0, 0, W, y0 + 1);

    var r = sorteio(11); estrelas = [];
    var n = Math.round(W * y0 / 6500);
    for (var i = 0; i < n; i++) {
      var e = { x: r() * W, y: Math.pow(r(), 1.5) * (y0 - 40), t: 0.5 + r() * 1.1, a: 0.35 + r() * 0.6, cruz: r() < 0.09, f: r() * 6.28 };
      if (!e.cruz) { c.fillStyle = "rgba(226,232,255," + e.a + ")"; c.beginPath(); c.arc(e.x, e.y, e.t * 0.7, 0, 6.29); c.fill(); }
      estrelas.push(e);
    }
    lua(c, W * 0.8, H * 0.13, Math.max(16, Math.min(W, H) * 0.028));

    // Brilho da cidade no fim da estrada, em duas faixas chapadas.
    c.fillStyle = "rgba(245,199,107,.07)";
    c.beginPath(); c.ellipse(cx + W * 0.05, y0, W * 0.3, 22, 0, Math.PI, 0); c.fill();
    c.fillStyle = "rgba(245,199,107,.08)";
    c.beginPath(); c.ellipse(cx + W * 0.05, y0, W * 0.14, 10, 0, Math.PI, 0); c.fill();

    serra(c, 78, 0.005, 3, "#1a2641", "#2c3c60", false);
    serra(c, 48, 0.010, 5, "#121c32", "#25345a", false);
    serra(c, 22, 0.022, 9, "#0a1120", TINTA, true);

    // Chao sem luz: mato, acostamento e asfalto chapados.
    c.fillStyle = BASE.mato; c.fill(recortes.mato);
    c.fillStyle = BASE.acost; c.fill(recortes.acost);
    c.fillStyle = BASE.pista; c.fill(recortes.pista);
  }
  // Lua crescente: halo continuo, sombra macia no crescente e mares de leve.
  function lua(c, x, y, r) {
    var halo = c.createRadialGradient(x, y, r * 0.8, x, y, r * 5.5);
    halo.addColorStop(0, "rgba(243,230,196,.16)"); halo.addColorStop(0.35, "rgba(243,230,196,.05)"); halo.addColorStop(1, "rgba(243,230,196,0)");
    c.fillStyle = halo; c.beginPath(); c.arc(x, y, r * 5.5, 0, 6.29); c.fill();
    var m = Math.ceil(r * 1.6), lado = m * 2;
    var cv = nova(Math.ceil(lado * dpr), Math.ceil(lado * dpr)), g = cv.getContext("2d");
    g.scale(dpr, dpr);
    var disco = g.createRadialGradient(m - r * 0.35, m - r * 0.3, r * 0.1, m, m, r);
    disco.addColorStop(0, "#fbf1d6"); disco.addColorStop(1, "#e6d4a8");
    g.fillStyle = disco; g.beginPath(); g.arc(m, m, r, 0, 6.29); g.fill();
    g.fillStyle = "rgba(170,150,110,.18)";
    [[-0.35, -0.2, 0.22], [-0.1, 0.32, 0.16], [-0.5, 0.25, 0.12]].forEach(function (k) {
      g.beginPath(); g.arc(m + k[0] * r, m + k[1] * r, k[2] * r, 0, 6.29); g.fill();
    });
    // A sombra do crescente, com a borda macia (o terminador nao e uma linha).
    var sombra = nova(cv.width, cv.height), gs = sombra.getContext("2d");
    gs.scale(dpr, dpr); gs.fillStyle = "#000"; gs.beginPath(); gs.arc(m + r * 0.46, m - r * 0.16, r * 0.9, 0, 6.29); gs.fill();
    sombra = borrar(sombra, Math.max(1.5, r * 0.09) * dpr);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "destination-out"; g.drawImage(sombra, 0, 0);
    g.globalCompositeOperation = "source-over";
    c.drawImage(cv, x - m, y - m, lado, lado);
  }
  function serra(c, alt, freq, sem, cor, aro, arvores) {
    var r = sorteio(sem), f1 = r() * 6, f2 = r() * 6, f3 = r() * 6;
    var p = new Path2D(); p.moveTo(-4, y0 + 2);
    for (var x = -4; x <= W + 4; x += 3) {
      var h = alt * (0.55 + 0.28 * Math.sin(x * freq + f1) + 0.12 * Math.sin(x * freq * 2.7 + f2) + 0.05 * Math.sin(x * freq * 7 + f3));
      if (arvores) h += 5 * Math.max(0, Math.sin(x * 0.21 + f3)) * (0.4 + 0.6 * Math.sin(x * 0.029 + f1));
      // A estrada passa num vale suave, nunca num corte em V.
      var d = Math.abs(x - cx) / Math.max(W * 0.09, 110);
      h *= Math.min(1, 0.55 + d * d * 0.45);
      p.lineTo(x, y0 - h);
    }
    p.lineTo(W + 4, y0 + 2); p.closePath();
    c.fillStyle = cor; c.fill(p);
    c.strokeStyle = aro; c.lineWidth = arvores ? 1.6 : 1.2; c.stroke(p);
  }

  // ---------- o que muda a cada quadro ----------
  function luzNo(X, z, L, A) { return luzBaixa(X, z) * L + luzAlta(X, z) * A; }

  function pocas(c, L, A) {
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    if (L > 0.01) { c.globalAlpha = Math.min(1, L); c.drawImage(luzBaixaPronta, 0, 0); }
    if (A > 0.01) { c.globalAlpha = Math.min(1, A); c.drawImage(luzAltaPronta, 0, 0); }
    c.restore();
  }

  // Nuvens andando devagar da esquerda para a direita, cada uma no seu passo.
  function nuvensNoCeu(c, t) {
    for (var i = 0; i < nuvens.length; i++) {
      var n = nuvens[i], vao = W + n.img.w;
      var x = ((n.x + t * n.v) % vao + vao) % vao - n.img.w;
      c.globalAlpha = n.a || 1;
      c.drawImage(n.img.cv, x, n.y - n.img.h / 2, n.img.w, n.img.h);
    }
    c.globalAlpha = 1;
  }

  function quad(c, X, w, z1, z2) {
    c.beginPath();
    c.moveTo(px(X - w / 2, z1), py(0, z1)); c.lineTo(px(X + w / 2, z1), py(0, z1));
    c.lineTo(px(X + w / 2, z2), py(0, z2)); c.lineTo(px(X - w / 2, z2), py(0, z2)); c.closePath();
  }

  // Borda do asfalto: um traco de tinta, e a faixa branca pintada por dentro.
  function bordas(c, L, A) {
    for (var lado = -1; lado <= 1; lado += 2) {
      for (var z = Z_PERTO * 0.85; z < Z_LONGE; z *= 1.08) {
        var z2 = z * 1.08, zm = (z + z2) / 2;
        var b = faixaDe(luzNo(lado * BORDA, zm, L, A));
        quad(c, lado * BORDA, Math.max(0.05, 0.05), z, z2);
        c.fillStyle = TINTA; c.fill();
        quad(c, lado * (BORDA - 0.2), 0.16, z, z2);
        c.fillStyle = BRANCO[b + 1 > 3 ? 3 : b + 1 < 0 ? 0 : b + 1]; c.fill();
      }
    }
  }

  function objetos(c, s, L, A, t) {
    var lista = [], off = s % 12, z;
    for (z = 12 - off; z < Z_LONGE; z += 12) lista.push({ t: "traco", z: z });
    for (z = 18 - off; z < Z_LONGE * 0.6; z += 12) if (z > Z_PERTO) lista.push({ t: "tacha", z: z });
    var ob = s % 25;
    for (z = 25 - ob; z < 330; z += 25) { lista.push({ t: "baliza", z: z, X: -ACOSTAMENTO - 0.5 }); lista.push({ t: "baliza", z: z, X: ACOSTAMENTO + 0.5 }); }
    var zp = 300 - (s + 120) % 300;
    if (zp > Z_PERTO) lista.push({ t: "placa", z: zp, X: ACOSTAMENTO + 1.4 });
    lista.sort(function (a, b) { return b.z - a.z; });
    for (var i = 0; i < lista.length; i++) {
      var o = lista[i];
      if (o.t === "traco") traco(c, o.z, L, A);
      else if (o.t === "tacha") tacha(c, o.z, L, A);
      else if (o.t === "baliza") baliza(c, o, L, A);
      else placa(c, o, L, A);
    }
  }
  function traco(c, z2, L, A) {
    if (z2 < Z_PERTO * 0.85) return;
    var z1 = Math.max(z2 - 4, Z_PERTO * 0.85);
    var b = faixaDe(luzNo(0, (z1 + z2) / 2, L, A));
    quad(c, 0, 0.14, z1, z2);
    c.fillStyle = AMBAR[Math.max(0, b)]; c.fill();
    var lw = grossura((z1 + z2) / 2, 0.025, 0.4, 2.6);
    if (lw > 0.6) { c.lineWidth = lw; c.strokeStyle = TINTA; c.stroke(); }
  }
  // Brilho em aneis chapados, como num cartaz: nada de degrade.
  function aneis(c, x, y, r, cor, a) {
    if (a < 0.03 || r < 0.8) return;
    var passos = [[1, 0.12], [0.62, 0.22], [0.34, 0.5]];
    for (var k = 0; k < 3; k++) {
      c.fillStyle = "rgba(" + cor + "," + (passos[k][1] * a) + ")";
      c.beginPath(); c.arc(x, y, r * passos[k][0], 0, 6.29); c.fill();
    }
  }
  function tacha(c, z, L, A) {
    var I = luzNo(0, z, L, A), b = faixaDe(I * 2.2);
    var x = px(0, z), y = py(0.02, z), r = Math.max(0.8, fx * 0.05 / z);
    var longe = Math.min(1, Math.max(0, (z - 6) / 14));
    if (b >= 1) aneis(c, x, y, Math.min(18, r * 5.5), "255,200,90", longe * Math.min(1, I * 1.6));
    c.fillStyle = b >= 2 ? "#ffe39a" : b >= 0 ? "#d79b2e" : "#4a3c1f";
    c.beginPath(); c.ellipse(x, y, r, r * 0.55, 0, 0, 6.29); c.fill();
    if (r > 2.5) { c.lineWidth = 1; c.strokeStyle = TINTA; c.stroke(); }
  }
  function baliza(c, o, L, A) {
    var I = luzNo(o.X, o.z, L, A) * (o.X > 0 ? 1.25 : 0.8), b = faixaDe(I);
    var x = px(o.X, o.z), yc = py(0, o.z), yt = py(1.05, o.z);
    var lw = Math.max(1, fx * 0.12 / o.z);
    var corpo = ["#2a3040", "#6b6a66", "#bdb7aa", "#ece6d7"][Math.max(0, Math.min(3, b + 1))];
    var hf = Math.max(1.2, fy * 0.22 / o.z);
    c.fillStyle = corpo; c.fillRect(x - lw / 2, yt, lw, yc - yt);
    c.fillStyle = TINTA; c.fillRect(x - lw / 2, yt, lw, hf);
    var hr = Math.max(1, hf * 0.62), rw = lw > 3 ? lw * 0.6 : lw;
    var claro = b >= 1;
    var cor = o.X > 0 ? (claro ? "#fff6e2" : "#5a5d66") : (claro ? "#ffb347" : "#5a4426");
    c.fillStyle = cor; c.fillRect(x - rw / 2, yt + hf * 0.2, rw, hr);
    if (lw > 2.2) { c.lineWidth = Math.min(2.2, lw * 0.18); c.strokeStyle = TINTA; c.strokeRect(x - lw / 2, yt, lw, yc - yt); }
    if (claro) aneis(c, x, yt + hf * 0.5, Math.min(28, Math.max(5, hr * 3.4)), o.X > 0 ? "255,246,226" : "255,179,71",
      Math.min(1, I * 1.5) * Math.min(1, Math.max(0, (o.z - 5) / 12)));
  }
  function placa(c, o, L, A) {
    var I = luzNo(o.X - 0.6, o.z, L, A) * 1.5, b = faixaDe(I);
    var x = px(o.X, o.z), yc = py(0, o.z), ym = py(2.05, o.z), r = fy * 0.42 / o.z;
    var lw = Math.max(1, fx * 0.08 / o.z);
    c.fillStyle = b >= 1 ? "#8f8c86" : "#2a3040"; c.fillRect(x - lw / 2, ym, lw, yc - ym);
    if (r < 1.4) return;
    var aro = ["#3b1a22", "#7a2630", "#c8323e", "#e4414b"][Math.max(0, Math.min(3, b + 1))];
    var miolo = ["#2c303a", "#7d7a74", "#d9d3c6", "#fbf6ea"][Math.max(0, Math.min(3, b + 1))];
    c.fillStyle = aro; c.beginPath(); c.arc(x, ym, r, 0, 6.29); c.fill();
    c.fillStyle = miolo; c.beginPath(); c.arc(x, ym, r * 0.76, 0, 6.29); c.fill();
    if (r > 3) { c.lineWidth = Math.min(2.4, Math.max(0.8, r * 0.07)); c.strokeStyle = TINTA; c.beginPath(); c.arc(x, ym, r, 0, 6.29); c.stroke(); }
    if (r > 5) {
      c.fillStyle = b >= 1 ? "#11141b" : "#1d212b";
      c.font = "700 " + (r * 0.78).toFixed(1) + "px 'Google Sans', system-ui, sans-serif";
      c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("80", x, ym + r * 0.04);
    }
    if (b >= 2) aneis(c, x, ym, r * 2.3, "255,236,200", 0.35);
  }

  // Facho no ar: dois cones de luz chapados, quase transparentes, com borda nitida.
  function cones(c, L, A) {
    var a = 0.045 * L + 0.05 * A;
    if (a < 0.004) return;
    for (var i = 0; i < 2; i++) {
      var Xl = LAMPADAS[i], x0 = px(Xl, 2.6), yb = py(0.62, 2.6);
      var alcance = 26 + i * 14 + A * 40;
      var camadas = [[0.36, 1], [0.2, 1.4]];
      for (var k = 0; k < 2; k++) {
        var ab = camadas[k][0];
        c.fillStyle = "rgba(255,226,170," + (a * camadas[k][1]) + ")";
        c.beginPath(); c.moveTo(x0, yb);
        c.lineTo(px(Xl + alcance * Math.tan(-ab * 0.75), alcance), py(0.05, alcance));
        c.lineTo(px(Xl + alcance * Math.tan(ab), alcance), py(0.85, alcance));
        c.closePath(); c.fill();
      }
    }
  }

  function poeiraNoFacho(c, s, L, A, t) {
    for (var i = 0; i < poeira.length; i++) {
      var p = poeira[i];
      var z = 2.4 + (((p.z - s * 0.9) % 36) + 36) % 36;
      var X = p.X + Math.sin(t * 0.7 + p.f) * 0.15, Y = p.Y + Math.sin(t * 0.9 + i) * 0.08;
      var b = faixaDe(luzNo(X, z, L, A) * Math.exp(-Y * 0.6));
      if (b < 1) continue;
      var r = Math.max(0.7, fy * 0.012 / z);
      c.fillStyle = b >= 3 ? "rgba(255,240,205,.8)" : "rgba(255,226,170,.45)";
      c.beginPath(); c.arc(px(X, z), py(Y, z), r, 0, 6.29); c.fill();
    }
  }

  function estrelasQuePiscam(c, t) {
    for (var i = 0; i < estrelas.length; i++) {
      var e = estrelas[i]; if (!e.cruz) continue;
      var a = e.a * (0.6 + 0.4 * Math.sin(t * 1.2 + e.f)), r = e.t * 3.2;
      c.strokeStyle = "rgba(236,240,255," + a + ")"; c.lineWidth = 1;
      c.beginPath(); c.moveTo(e.x - r, e.y); c.lineTo(e.x + r, e.y); c.moveTo(e.x, e.y - r); c.lineTo(e.x, e.y + r); c.stroke();
      c.fillStyle = "rgba(236,240,255," + a + ")"; c.beginPath(); c.arc(e.x, e.y, e.t * 0.8, 0, 6.29); c.fill();
    }
  }

  function capo(c, L) {
    var curva = new Path2D();
    curva.moveTo(-10, topoCapo + H * 0.05);
    curva.bezierCurveTo(cx * 0.44, topoCapo + 4, cx * 0.72, topoCapo, cx, topoCapo);
    curva.bezierCurveTo(cx + (W - cx) * 0.28, topoCapo, cx + (W - cx) * 0.56, topoCapo + 4, W + 10, topoCapo + H * 0.05);
    var corpo = new Path2D(curva); corpo.lineTo(W + 10, H + 4); corpo.lineTo(-10, H + 4); corpo.closePath();
    c.fillStyle = "#070b12"; c.fill(corpo);
    // Reflexo da pista no capo: uma faixa chapada logo abaixo do vinco.
    c.save(); c.translate(0, 5); c.strokeStyle = "rgba(255,214,150," + (0.05 + 0.13 * L) + ")"; c.lineWidth = 4; c.stroke(curva); c.restore();
    c.strokeStyle = TINTA; c.lineWidth = 3.2; c.stroke(curva);
    c.strokeStyle = "rgba(255,226,176," + (0.12 + 0.3 * L) + ")"; c.lineWidth = 1; c.stroke(curva);
  }

  var inicio = 0, percorrido = 0, ultimo = 0, alvoAlto = 0, alto = 0, rodando = false;
  function luzDaIgnicao(t) {
    if (!animado) return 1;
    if (t < 0.25) return 0;
    if (t < 0.36) return 0.35;
    if (t < 0.44) return 0.06;
    var u = Math.min(1, (t - 0.44) / 0.75);
    return 1 - Math.pow(1 - u, 3);
  }
  function velocidade(t) {
    if (!animado) return 0;
    var u = Math.min(1, Math.max(0, (t - 1.1) / 3.2));
    return 13 * u * u * (3 - 2 * u);
  }

  function quadro(agora) {
    if (!inicio) { inicio = agora; ultimo = agora; }
    var t = (agora - inicio) / 1000, dt = Math.min(0.05, (agora - ultimo) / 1000); ultimo = agora;
    var L = luzDaIgnicao(t), v = velocidade(t);
    alto += (alvoAlto - alto) * Math.min(1, dt * 14);
    percorrido += v * dt;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(fundo, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    estrelasQuePiscam(ctx, t);
    nuvensNoCeu(ctx, animado ? t : 0);
    pocas(ctx, L, alto);
    bordas(ctx, L, alto);
    objetos(ctx, percorrido, L, alto, t);
    if (animado) poeiraNoFacho(ctx, percorrido, L, alto, t);
    capo(ctx, Math.min(1, L + alto));

    if (animado && !document.hidden && visivel) requestAnimationFrame(quadro); else rodando = false;
  }
  function comecar() { if (rodando) return; rodando = true; ultimo = performance.now(); requestAnimationFrame(quadro); }

  var visivel = true;
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (es) {
      visivel = es[0].isIntersecting;
      if (visivel && animado) comecar();
    }).observe(tela);
  }

  preparar();
  if (animado) comecar(); else requestAnimationFrame(quadro);
  var espera;
  // Refaz quando o proprio canvas muda de tamanho (a secao da landing cresce
  // quando a fonte chega); diferenca de poucos pixels nao vale o recalculo.
  function refazer() {
    if (Math.abs(tela.clientWidth - W) < 2 && Math.abs(tela.clientHeight - H) < 2) return;
    clearTimeout(espera);
    espera = setTimeout(function () { preparar(); if (!animado) requestAnimationFrame(quadro); }, 150);
  }
  if ("ResizeObserver" in window) new ResizeObserver(refazer).observe(tela);
  else window.addEventListener("resize", refazer);
  document.addEventListener("visibilitychange", function () { if (!document.hidden && animado && visivel) comecar(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!animado) requestAnimationFrame(quadro); });

  // Lampejo do farol alto: a entrada deu certo, pode prosseguir.
  window.farolCena = {
    lampejo: function (feito) {
      if (!animado) { feito(); return; }
      alvoAlto = 1;
      setTimeout(function () { alvoAlto = 0; }, 260);
      setTimeout(function () { alvoAlto = 1; }, 400);
      setTimeout(feito, 620);
    },
  };
})();
