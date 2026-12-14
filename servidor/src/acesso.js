// Quem pode falar com o servidor.
//
// O servidor escuta em todas as interfaces porque o aplicativo do telefone o
// alcanca pela rede. Ate 29/10 nenhuma rota pedia nada: em Wi-Fi compartilhado
// qualquer aparelho podia sobrescrever julgamentos (POST /api/julgamentos),
// gastar a cota do LLM (/perguntar, /ws/dialogo) e ler conversas gravadas.
//
// A regra: o proprio computador (loopback) passa, que e o console e as
// ferramentas; de fora, so com `Authorization: Bearer <API_TOKEN>`. Sem
// API_TOKEN definido, de fora nada passa: fechado por padrao.
//
// Loopback sozinho nao basta, por dois caminhos que partem do navegador do
// proprio Leo:
//   - pagina maliciosa que manda POST para localhost:8787. O navegador poe o
//     cabecalho Origin; origem diferente do proprio servidor e recusada.
//   - DNS rebinding: um dominio de fora que passa a resolver para 127.0.0.1.
//     A conexao chega pelo loopback, mas o Host e o dominio de fora; por isso
//     o loopback so vale com Host local.
// Atras de um proxy reverso na mesma maquina tudo chegaria pelo loopback; nao
// ha proxy neste projeto, e quem puser um precisa rever esta regra.
//
// Sessao do navegador (05/11): o navegador nao manda Bearer ao navegar, entao
// o monitor aberto de outro computador recebia 401 mesmo com o token certo. A
// pagina /entrar troca o token por um cookie `farol_sessao` = validade + HMAC
// do token sobre a validade. Nao ha estado no servidor: trocar o API_TOKEN
// derruba todas as sessoes, e mexer na validade quebra a assinatura. HttpOnly
// (o JS da pagina nao le) e SameSite=Strict (navegacao vinda de outro site
// nao leva o cookie); o teste de Origin acima continua valendo para tudo.
// So a landing (/) e a propria /entrar sao publicas, e nao mostram nada do
// servidor.

import { timingSafeEqual, createHash, createHmac } from "node:crypto";

const LOOPBACK = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);
const HOST_LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;

export const ehLoopback = (endereco) => LOOPBACK.has(String(endereco ?? ""));

// Compara resumos de tamanho fixo: timingSafeEqual exige tamanhos iguais, e
// comparar o tamanho antes vazaria o tamanho do token.
const resumo = (s) => createHash("sha256").update(String(s)).digest();

export function tokenConfere(cabecalho, token) {
  if (!token) return false;
  const m = /^Bearer\s+(.+)$/i.exec(String(cabecalho ?? "").trim());
  if (!m) return false;
  return timingSafeEqual(resumo(m[1].trim()), resumo(token));
}

// Origin "null" (iframe isolado, arquivo local) nao e o servidor: recusa.
function mesmaOrigem(origem, host) {
  try {
    return new URL(origem).host === String(host ?? "").toLowerCase();
  } catch {
    return false;
  }
}

export const COOKIE_SESSAO = "farol_sessao";
export const VALIDADE_DA_SESSAO_S = 12 * 3600;

const assinar = (token, validade) => createHmac("sha256", String(token)).update(`farol-sessao|${validade}`).digest("base64url");

/** Valor do cookie para o token, valido por 12 h a partir de agora. */
export function emitirSessao(token, agoraMs = Date.now()) {
  const validade = Math.floor(agoraMs / 1000) + VALIDADE_DA_SESSAO_S;
  return `${validade}.${assinar(token, validade)}`;
}

function lerCookie(cabecalho, nome) {
  for (const parte of String(cabecalho ?? "").split(";")) {
    const i = parte.indexOf("=");
    if (i > 0 && parte.slice(0, i).trim() === nome) return parte.slice(i + 1).trim();
  }
  return null;
}

export function sessaoConfere(cabecalhoCookie, token, agoraMs = Date.now()) {
  if (!token) return false;
  const m = /^(\d{1,12})\.([A-Za-z0-9_-]{43})$/.exec(lerCookie(cabecalhoCookie, COOKIE_SESSAO) ?? "");
  if (!m) return false;
  if (Number(m[1]) * 1000 <= agoraMs) return false;
  return timingSafeEqual(resumo(m[2]), resumo(assinar(token, m[1])));
}

/** Origin ausente (navegacao, aplicativo) ou igual ao proprio servidor. */
export function origemAceita(req) {
  const h = req.headers ?? {};
  return h.origin === undefined || mesmaOrigem(h.origin, h.host);
}

/** A landing e a entrada abrem sem credencial; o resto passa por permitido. */
const ESTATICOS_ABERTOS = new Set(["/guia", "/telas/alerta.webp", "/telas/luz-do-pneu.webp", "/telas/pergunta-de-volta.webp", "/telas/recusa.webp"]);

export function rotaPublica(metodo, caminho) {
  // farol.css e o sistema visual e cena.js desenha a pista da abertura e da
  // entrada: as duas paginas precisam deles antes de haver sessao, e nenhum
  // dos dois tem nada do servidor.
  if (caminho === "/farol.css" || caminho === "/cena.js") return metodo === "GET" || metodo === "HEAD";
  // 14/12: o guia da API e as quatro telas do app que a landing mostra. Lista
  // fechada: outro nome em /telas/ continua pedindo credencial.
  if (ESTATICOS_ABERTOS.has(caminho)) return metodo === "GET" || metodo === "HEAD";
  if (caminho === "/" || caminho === "/entrar") return metodo === "GET" || metodo === "HEAD" || (caminho === "/entrar" && metodo === "POST");
  return caminho === "/sair" && metodo === "POST";
}

/** true quando a requisicao (HTTP ou o handshake do WebSocket) pode seguir. */
export function permitido(req, token, agoraMs = Date.now()) {
  const h = req.headers ?? {};
  if (!origemAceita(req)) return false;
  if (ehLoopback(req.socket?.remoteAddress) && HOST_LOCAL.test(String(h.host ?? ""))) return true;
  return tokenConfere(h.authorization, token) || sessaoConfere(h.cookie, token, agoraMs);
}

// Tentativas erradas de entrar, por endereco: 8 em 15 minutos, depois 429 ate
// a janela passar. Sem isto, /entrar seria um oraculo do token a toda
// velocidade. Memoria do processo: reiniciar zera, o que basta aqui.
export function criarLimiteDeEntrada({ maximo = 8, janelaMs = 15 * 60 * 1000 } = {}) {
  const erros = new Map();
  const vivos = (ip, agora) => (erros.get(ip) ?? []).filter((t) => agora - t < janelaMs);
  return {
    bloqueado(ip, agora = Date.now()) { return vivos(ip, agora).length >= maximo; },
    errou(ip, agora = Date.now()) { erros.set(ip, [...vivos(ip, agora), agora]); },
    acertou(ip) { erros.delete(ip); },
  };
}
