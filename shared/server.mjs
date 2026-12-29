import {
  today,
  validDay,
  normalized,
  coffees,
  methods,
  MAX_GRAMS,
  MAX_PRICE,
  sum,
  amount,
} from "./domain.mjs";

export class Invalid extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
function check(ok, message, status) {
  if (!ok) throw new Invalid(message, status);
}
function field(str, label, len, required = false) {
  check(str == null || typeof str === "string", label + " inválido.");
  const result = (str ?? "").trim();
  check(!required || result.length > 0, "Preencha o campo " + label + ".");
  check(result.length <= len, label + " excede " + len + " caracteres.");
  return result;
}
function validNumber(n, max, label) {
  check(Number.isSafeInteger(n) && n > 0 && n <= max, "Confira " + label + ".");
  return n;
}
function validId(v) {
  return validNumber(v, Number.MAX_SAFE_INTEGER, "o registro selecionado");
}
function validKey(s) {
  check(typeof s === "string" && /^[0-9a-z-]{16,70}$/i.test(s), "Código de envio inválido.");
}
function validateDate(day) {
  check(validDay(day) && day <= today(), "Use uma data válida, até hoje.");
}
function saleOrBuy(body) {
  validKey(body.op);
  validateDate(body.day);
  check(["buy", "sell"].includes(body.kind), "Selecione compra ou venda.");
  check(typeof body.paid === "boolean", "Informe a situação do pagamento.");
  if (body.paid) check(methods.includes(body.method), "Informe a forma de pagamento.");
  const due = body.paid ? body.day : body.due;
  check(validDay(due) && due >= body.day, "O vencimento deve ser igual ou posterior à operação.");
  const name = field(body.name, "Nome", 120, true).replace(/\s+/g, " ");
  const d = {
    op: body.op,
    kind: body.kind,
    name,
    day: body.day,
    due,
    method: body.paid ? body.method : null,
    reference: field(body.reference, "Referência", 100),
    notes: field(body.notes, "Observações", 1200),
  };
  function lineValues(item) {
    check(item && typeof item === "object", "Item inválido.");
    const grams = validNumber(item.grams, MAX_GRAMS, "a quantidade");
    const price = validNumber(item.price, MAX_PRICE, "o preço por saca");
    const total = amount(grams, price);
    check(total > 0, "O total de cada item deve chegar a um centavo.");
    return { grams, price, amount: total };
  }
  if (d.kind === "buy") {
    check(coffees.includes(body.coffee), "Selecione o tipo de café.");
    Object.assign(d, lineValues(body), {
      coffee: body.coffee,
      drink: field(body.drink, "Bebida", 80),
      crop: field(body.crop, "Safra", 24),
      location: field(body.location, "Armazém", 100),
    });
  } else {
    check(
      Array.isArray(body.lines) && body.lines.length >= 1 && body.lines.length <= 30,
      "Selecione de 1 a 30 lotes.",
    );
    d.lines = body.lines.map((item) => ({ ...lineValues(item), lot: validId(item.lot) }));
    check(
      new Set(d.lines.map((i) => i.lot)).size === d.lines.length,
      "Junte as quantidades do mesmo lote em uma única linha.",
    );
    d.grams = sum(d.lines, "grams");
    d.amount = sum(d.lines, "amount");
    check(Number.isSafeInteger(d.amount), "O valor da venda excede o limite.");
  }
  return d;
}
function message(error) {
  return [error?.message, error?.cause?.message].filter(Boolean).join(" ");
}
export async function readData(db) {
  const [partners, deals, lines, payments] = await db.batch([
    db.prepare(
      "SELECT id,name,supplier,buyer,phone,city,document,version FROM partners ORDER BY name COLLATE NOCASE",
    ),
    db.prepare(
      "SELECT id,kind,partner,name,day,due,cancelled,grams,amount,price,coffee,crop,drink,location,reference,notes FROM deals ORDER BY day DESC,id DESC",
    ),
    db.prepare("SELECT sale,lot,grams,price,amount FROM lines ORDER BY id"),
    db.prepare("SELECT id,deal,amount,day,method FROM payments ORDER BY day DESC,id DESC"),
  ]);
  return {
    partners: partners.results,
    deals: deals.results,
    lines: lines.results,
    payments: payments.results,
  };
}
export async function saveDeal(db, body) {
  const d = saleOrBuy(body);
  const key = normalized(d.name),
    supplier = Number(d.kind === "buy");
  const payload = JSON.stringify(d);
  async function existing() {
    const prior = await db.prepare("SELECT id,payload FROM deals WHERE op=?").bind(d.op).first();
    if (prior)
      check(
        prior.payload === payload,
        "Este envio já foi confirmado com outros valores. Consulte o histórico.",
        409,
      );
    return prior;
  }
  const prior = await existing();
  if (prior) return { id: prior.id };
  const queries = [
    db
      .prepare(
        `INSERT INTO partners(name,normalized,supplier,buyer) VALUES(?,?,?,?)
      ON CONFLICT(normalized) DO UPDATE SET supplier=max(supplier,excluded.supplier),
        buyer=max(buyer,excluded.buyer),version=version+1`,
      )
      .bind(d.name, key, supplier, 1 - supplier),
    db
      .prepare(
        `INSERT INTO deals(op,payload,kind,partner,name,day,due,grams,amount,price,coffee,crop,drink,location,reference,notes)
      SELECT ?,?,?,id,name,?,?,?,?,?,?,?,?,?,?,? FROM partners WHERE normalized=?`,
      )
      .bind(
        d.op,
        payload,
        d.kind,
        d.day,
        d.due,
        d.grams,
        d.amount,
        d.price ?? null,
        d.coffee ?? "",
        d.crop ?? "",
        d.drink ?? "",
        d.location ?? "",
        d.reference,
        d.notes,
        key,
      ),
  ];
  // O saldo é validado na gravação de cada item. Uma subconsulta sem linha
  // viola NOT NULL e reverte a transação inteira, inclusive os itens anteriores.
  for (const i of d.lines ?? []) {
    queries.push(
      db
        .prepare(
          `INSERT INTO lines (sale,lot,grams,price,amount) VALUES (
      (SELECT id FROM deals WHERE op=?),
      (SELECT b.id FROM deals b WHERE b.id=? AND b.kind='buy' AND b.cancelled IS NULL AND b.day<=?
      AND b.grams-COALESCE((SELECT SUM(l.grams) FROM lines l JOIN deals s ON s.id=l.sale
        WHERE l.lot=b.id AND s.cancelled IS NULL),0)>=?),?,?,?)`,
        )
        .bind(d.op, i.lot, d.day, i.grams, i.grams, i.price, i.amount),
    );
  }
  if (d.method) {
    queries.push(
      db
        .prepare(
          `INSERT INTO payments(op,deal,amount,day,method)
      SELECT ?,id,amount,day,? FROM deals WHERE op=?`,
        )
        .bind("instant-" + d.op, d.method, d.op),
    );
  }
  try {
    const results = await db.batch(queries);
    return { id: results[1].meta.last_row_id };
  } catch (error) {
    if (message(error).includes("deals.op")) {
      const retry = await existing();
      if (retry) return { id: retry.id };
    }
    if (message(error).includes("lines.lot"))
      throw new Invalid(
        "Saldo insuficiente ou lote indisponível para a data da venda. Confira o estoque.",
        409,
      );
    throw error;
  }
}
export async function savePartner(db, p) {
  const name = field(p.name, "Nome", 120, true).replace(/\s+/g, " ");
  check(["supplier", "buyer", "both"].includes(p.role), "Escolha o perfil do parceiro.");
  const values = [
    name,
    normalized(name),
    Number(p.role !== "buyer"),
    Number(p.role !== "supplier"),
    field(p.phone, "Telefone", 35),
    field(p.city, "Cidade", 120),
    field(p.document, "Documento", 35),
  ];
  try {
    if (p.id != null) {
      const res = await db
        .prepare(
          "UPDATE partners SET name=?,normalized=?,supplier=?,buyer=?,phone=?,city=?,document=?,version=version+1 WHERE id=? AND version=?",
        )
        .bind(...values, validId(p.id), validId(p.version))
        .run();
      check(res.meta.changes, "O cadastro mudou. Reabra o parceiro para atualizar os dados.", 409);
      return { id: p.id };
    }
    const res = await db
      .prepare(
        "INSERT INTO partners(name,normalized,supplier,buyer,phone,city,document) VALUES(?,?,?,?,?,?,?)",
      )
      .bind(...values)
      .run();
    return { id: res.meta.last_row_id };
  } catch (error) {
    if (message(error).includes("partners.normalized"))
      throw new Invalid("Já existe um parceiro com esse nome.", 409);
    throw error;
  }
}
export async function pay(db, body) {
  const id = validId(body.id);
  validKey(body.op);
  validateDate(body.day);
  check(methods.includes(body.method), "Escolha a forma de pagamento.");
  const value = validNumber(body.amount, Number.MAX_SAFE_INTEGER, "o valor da baixa");
  const result = await db
    .prepare(
      `INSERT INTO payments(op,deal,amount,day,method)
    SELECT ?,id,?,?,? FROM deals d WHERE d.id=? AND d.cancelled IS NULL AND d.day<=?
      AND d.amount-COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.deal=d.id),0)>=?
      ON CONFLICT(op) DO NOTHING`,
    )
    .bind(body.op, value, body.day, body.method, id, body.day, value)
    .run();
  if (!result.meta.changes) {
    const prior = await db
      .prepare("SELECT deal,amount,day,method FROM payments WHERE op=?")
      .bind(body.op)
      .first();
    check(
      prior &&
        prior.deal === id &&
        prior.amount === value &&
        prior.day === body.day &&
        prior.method === body.method,
      "Confira a data e o saldo em aberto. Outra baixa pode ter sido registrada.",
      409,
    );
  }
  return { id };
}
export async function cancel(db, body) {
  const id = validId(body.id);
  const res = await db
    .prepare(
      `UPDATE deals SET cancelled=COALESCE(cancelled,?) WHERE id=?
    AND NOT EXISTS(SELECT 1 FROM lines l JOIN deals s ON l.sale=s.id
      WHERE l.lot=deals.id AND s.cancelled IS NULL)`,
    )
    .bind(today(), id)
    .run();
  check(res.meta.changes, "Há uma venda ativa vinculada a esta compra ou a operação não existe.", 409);
  return { id };
}
const json = (body, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
export async function handle(request, db, session) {
  if (!session.authenticated) return json({ session }, 401);
  if (!db) return json({ error: "O banco de dados está indisponível." }, 503);
  try {
    if (request.method === "GET") return json({ session, data: await readData(db) });
    check(request.method === "POST", "Método inválido.", 405);
    check(
      (request.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json"),
      "Envie os dados em JSON.",
      415,
    );
    check(request.headers.get("sec-fetch-site") !== "cross-site", "Origem inválida.", 403);
    const raw = await request.text();
    check(raw.length < 50000, "Envio muito grande.", 413);
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      throw new Invalid("Dados inválidos.");
    }
    check(body && typeof body === "object", "Dados inválidos.");
    const actions = { trade: saveDeal, partner: savePartner, pay, cancel };
    check(Object.hasOwn(actions, body.action), "Ação inválida.");
    const result = await actions[body.action](db, body);
    return json(result);
  } catch (e) {
    if (e instanceof Invalid) return json({ error: e.message }, e.status);
    console.error("Falha ao acessar a mesa de café", e?.name);
    return json(
      { error: "Não foi possível concluir a operação. Verifique a conexão e tente novamente." },
      500,
    );
  }
}
