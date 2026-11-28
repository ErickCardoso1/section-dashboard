// Hierarquia de postos e graduações, usada para ordenar o efetivo (servidores civis ao fim).
const RANK_ORDER = [
  "gen ex",
  "gen div",
  "gen bda",
  "gen",
  "cel",
  "ten cel",
  "maj",
  "cap",
  "1 ten",
  "2 ten",
  "asp of",
  "asp",
  "s ten",
  "st",
  "1 sgt",
  "2 sgt",
  "3 sgt",
  "cb",
  "sd",
];

export const normalizeRank = (rank: string) =>
  rank
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[º°ª.]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Posição do posto na hierarquia; desconhecidos e civis (SC) vão para o fim. */
export function rankOrder(rank: string): number {
  const i = RANK_ORDER.indexOf(normalizeRank(rank));
  return i === -1 ? RANK_ORDER.length : i;
}

/** Ordena por posto (do mais antigo ao mais moderno) e depois por nome. */
export function compareMembers(a: { rank: string; name: string }, b: { rank: string; name: string }): number {
  return rankOrder(a.rank) - rankOrder(b.rank) || a.rank.localeCompare(b.rank) || a.name.localeCompare(b.name, "pt-BR");
}

/** Texto sem acento e em minúsculas, para busca. */
export function toSearchKey(text: string): string {
  return normalizeRank(text);
}

const STANDARD_RANKS: Record<string, string> = {
  "gen ex": "Gen Ex",
  "gen div": "Gen Div",
  "gen bda": "Gen Bda",
  cel: "Cel",
  "ten cel": "Ten Cel",
  maj: "Maj",
  cap: "Cap",
  "1 ten": "1º Ten",
  "2 ten": "2º Ten",
  asp: "Asp Of",
  "asp of": "Asp Of",
  "s ten": "S Ten",
  st: "S Ten",
  "1 sgt": "1º Sgt",
  "2 sgt": "2º Sgt",
  "3 sgt": "3º Sgt",
  cb: "Cb",
  sd: "Sd",
  sc: "SC",
  "svd civ": "SC",
};

/** Escrita padrão do posto/graduação ("1º TEN" e "1o Ten" viram "1º Ten"); desconhecidos só têm os espaços ajustados. */
export function standardRank(rank: string): string {
  const clean = rank.replace(/\s+/g, " ").trim();
  return STANDARD_RANKS[normalizeRank(clean).replace(/(\d)o /, "$1 ")] ?? clean;
}

/** Nome como é guardado no cadastro: sem acento, para o mesmo militar não aparecer de dois jeitos. */
export function stripAccents(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
