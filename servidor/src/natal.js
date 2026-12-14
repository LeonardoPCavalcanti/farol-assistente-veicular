// Hora de Natal para carimbos e arquivos de pesquisa. Mora em src/ porque o
// console (api.js) tambem carimba: o julgamento humano do modo congelado leva
// a mesma hora dos juizes. ferramentas/comum.mjs reexporta daqui.

const p2 = (n) => String(n).padStart(2, "0");
// Natal e UTC-3 o ano todo (sem horario de verao); independe do fuso da maquina.
const natal = (d) => new Date(d.getTime() - 3 * 3600 * 1000);
export function carimboNatal(d = new Date()) {
  const n = natal(d);
  return `${n.getUTCFullYear()}-${p2(n.getUTCMonth() + 1)}-${p2(n.getUTCDate())}-${p2(n.getUTCHours())}${p2(n.getUTCMinutes())}${p2(n.getUTCSeconds())}`;
}
// Instante com o fuso escrito, para o arquivo de pesquisa se ler sem saber em
// que maquina foi gerado.
export function isoNatal(d = new Date()) {
  const n = natal(d);
  return `${n.getUTCFullYear()}-${p2(n.getUTCMonth() + 1)}-${p2(n.getUTCDate())}T${p2(n.getUTCHours())}:${p2(n.getUTCMinutes())}:${p2(n.getUTCSeconds())}-03:00`;
}
export function dataNatal(d = new Date()) {
  const n = natal(d);
  return `${n.getUTCFullYear()}-${p2(n.getUTCMonth() + 1)}-${p2(n.getUTCDate())} ${p2(n.getUTCHours())}:${p2(n.getUTCMinutes())} (hora de Natal)`;
}
