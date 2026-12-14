// Catalogo das vozes que rodam sem rede nesta maquina. Uma variavel so, VOZ,
// escolhe pelo nome curto: VOZ=alex npm start. Todas sao locais: o Piper roda
// num processo Python (ferramentas/voz-piper.py), o Kokoro pelo Voicebox
// aberto na maquina e o Supertonic pelo servidor local dele. VOZ_PROVEDOR, PIPER_MODELO e VOICEBOX_VOZ continuam
// valendo quando VOZ nao e dada.

export const CATALOGO = {
  // Kokoro pelo Voicebox, 24 kHz.
  dora: { provedor: "voicebox", voz: "pf_dora", genero: "feminina", motor: "Kokoro" },
  alex: { provedor: "voicebox", voz: "pm_alex", genero: "masculina", motor: "Kokoro" },
  santa: { provedor: "voicebox", voz: "pm_santa", genero: "masculina", motor: "Kokoro" },
  // Piper (VITS). Modelos em ferramentas/voz/, fora do git.
  faber: { provedor: "piper", modelo: "ferramentas/voz/pt_BR-faber-medium.onnx", genero: "masculina", motor: "Piper" },
  cadu: { provedor: "piper", modelo: "ferramentas/voz/pt_BR-cadu-medium.onnx", genero: "masculina", motor: "Piper" },
  jeff: { provedor: "piper", modelo: "ferramentas/voz/pt_BR-jeff-medium.onnx", genero: "masculina", motor: "Piper" },
  // Supertonic 3 pelo servidor local dele (supertonic serve), 44,1 kHz.
  f1: { provedor: "supertonic", voz: "F1", genero: "feminina", motor: "Supertonic" },
  f2: { provedor: "supertonic", voz: "F2", genero: "feminina", motor: "Supertonic" },
  f3: { provedor: "supertonic", voz: "F3", genero: "feminina", motor: "Supertonic" },
  f4: { provedor: "supertonic", voz: "F4", genero: "feminina", motor: "Supertonic" },
  f5: { provedor: "supertonic", voz: "F5", genero: "feminina", motor: "Supertonic" },
  m1: { provedor: "supertonic", voz: "M1", genero: "masculina", motor: "Supertonic" },
  m2: { provedor: "supertonic", voz: "M2", genero: "masculina", motor: "Supertonic" },
  m3: { provedor: "supertonic", voz: "M3", genero: "masculina", motor: "Supertonic" },
  m4: { provedor: "supertonic", voz: "M4", genero: "masculina", motor: "Supertonic" },
  m5: { provedor: "supertonic", voz: "M5", genero: "masculina", motor: "Supertonic" },
  // pt_BR-edresson-low ficou de fora: o modelo nao tem o fonema do til (aviso
  // "Missing phoneme from id map" em toda frase com vogal nasal) e sai a 16 kHz.
};

/**
 * Resolve o nome curto da voz. Nome vazio devolve nulo (vale a configuracao
 * por provedor). Nome desconhecido lanca, com a lista: voz errada em silencio
 * faria o servidor subir mudo sem dizer por que.
 * @returns {{nome:string, provedor:"piper"|"voicebox"|"supertonic", voz?:string, modelo?:string, genero:string, motor:string}|null}
 */
export function resolverVoz(nome) {
  const limpo = String(nome ?? "").trim().toLowerCase();
  if (!limpo) return null;
  const v = CATALOGO[limpo];
  if (!v) throw new Error(`voz desconhecida: "${nome}". Vozes: ${Object.keys(CATALOGO).join(", ")}.`);
  return { nome: limpo, ...v };
}
