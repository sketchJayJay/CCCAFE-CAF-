export const coffees = ["Arábica", "Conilon", "Robusta", "Blend", "Outro"];
export const methods = ["Pix", "Dinheiro", "Transferência", "Cheque", "Boleto", "Cartão", "Outro"];
export const BAG = 60000;
export const MAX_GRAMS = 60_000_000_000;
export const MAX_PRICE = 10_000_000;
export const sum = (list, key) => list.reduce((v, row) => v + row[key], 0);
export const normalized = (str) =>
  str
    .trim()
    .replace(/\s+/g, " ")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
export function today(date = new Date()) {
  const fields = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(date);
  const part = (name) => fields.find((f) => f.type === name).value;
  return [part("year"), part("month"), part("day")].join("-");
}
export function validDay(s) {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s) || s < "1900-01-01") return false;
  const d = new Date(s + "T12:00:00Z");
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === s;
}
// Números brasileiros. Os pontos agrupam milhares, inclusive no peso.
export function units(input, digits = 2) {
  let s = String(input ?? "").trim();
  if (/^[1-9]\d{0,2}(?:\.\d{3})+(?:,\d+)?$/.test(s)) s = s.replaceAll(".", "");
  else if (s.includes(",") && s.includes(".")) return 0;
  const parts = s.replace(",", ".").split(".");
  const [whole, fraction = ""] = parts;
  if (!/^\d+$/.test(whole) || parts.length > 2 || !/^\d*$/.test(fraction) || fraction.length > digits)
    return 0;
  const result = Number(whole) * 10 ** digits + Number(fraction.padEnd(digits, "0"));
  return Number.isSafeInteger(result) ? result : 0;
}
export function grams(input, unit) {
  const n = units(input, 3) * (unit === "sc" ? 60 : 1);
  return n <= MAX_GRAMS ? n : 0;
}
export function amount(grams, price) {
  if (!grams || !price) return 0;
  return Number((BigInt(grams) * BigInt(price) + 30000n) / 60000n);
}
export const money = (c) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const numeric = (n) => (n / 100).toFixed(2).replace(".", ",");
export const kg = (g) => (g / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 3 });
export const sacks = (g) => (g / BAG).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
export const shortDay = (d) => (d ? d.split("-").reverse().join("/") : "—");
export const code = (d) => (d.kind === "buy" ? "C" : "V") + "-" + String(d.id).padStart(4, "0");
export const lotCode = (id) => "LT-" + String(id).padStart(4, "0");
export function status(d) {
  if (d.cancelled) return "Cancelada";
  if (!d.open) return d.kind === "buy" ? "Pago" : "Recebido";
  if (d.due < today()) return "Vencido";
  if (d.paid) return "Parcial";
  return d.kind === "buy" ? "A pagar" : "A receber";
}
export function ledger({ deals, partners, lines, payments }) {
  const transactions = deals.map((d) => ({
    ...d,
    lines: [],
    payments: [],
    paid: 0,
    open: d.amount,
    cost: 0,
    used: 0,
    balance: d.grams,
    value: d.amount,
  }));
  const byId = new Map(transactions.map((d) => [d.id, d]));
  for (const p of payments) {
    const d = byId.get(p.deal);
    d.payments.push(p);
    d.paid += p.amount;
    d.open = d.amount - d.paid;
  }
  for (const l of lines) byId.get(l.sale).lines.push(l);
  const active = transactions.filter((d) => !d.cancelled);
  const lots = active.filter((d) => d.kind === "buy");
  // O custo acumulado preserva até o último centavo ao vender o lote em partes.
  for (const d of [...active].reverse()) {
    for (const l of d.lines) {
      const lot = byId.get(l.lot);
      const previous = amount(lot.used, lot.price);
      lot.used += l.grams;
      lot.balance = lot.grams - lot.used;
      const cumulative = amount(lot.used, lot.price);
      lot.value = lot.amount - cumulative;
      d.cost += cumulative - previous;
    }
  }
  return {
    partners,
    deals: transactions,
    active,
    lots,
    byId,
    available: lots.filter((l) => l.balance > 0),
    pending: active.filter((d) => d.open > 0),
  };
}
