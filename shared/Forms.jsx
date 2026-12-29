import React, { useState } from "react";
import {
  Ban,
  Check,
  CircleMinus,
  PackageOpen,
  Plus,
  ShoppingBag,
  ShoppingBasket,
  UsersRound,
  Wallet,
} from "lucide-react";
import { Modal, Btn, IconBtn, Select, Empty } from "./ui";
import {
  today,
  grams,
  amount,
  units,
  kg,
  sacks,
  numeric,
  money,
  lotCode,
  code,
  coffees,
  methods,
  MAX_PRICE,
  normalized,
} from "./domain.mjs";

function Field({ label, children, wide = false }) {
  return (
    <label className={"field" + (wide ? " wide" : "")}>
      <span>{label}</span>
      {children}
    </label>
  );
}
function Decimal({ value, change, ...props }) {
  return (
    <input
      type="text"
      inputMode="decimal"
      autoComplete="off"
      placeholder="0,00"
      maxLength={20}
      required
      value={value}
      onChange={(e) => change(e.target.value)}
      {...props}
    />
  );
}
function Method() {
  return (
    <Field label="Forma de pagamento">
      <Select name="method" required>
        {methods.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </Select>
    </Field>
  );
}
function Form({ children, submit, busy, close, error, action, destructive = false }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit(Object.fromEntries(new FormData(e.currentTarget)));
      }}
    >
      <div className="modal-body">{children}</div>
      <footer className="modal-footer">
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        <div className="footer-row">
          <Btn disabled={busy} onClick={close}>
            Voltar
          </Btn>
          <Btn
            type="submit"
            disabled={busy}
            icon={destructive ? Ban : Check}
            variant={destructive ? "danger" : "primary"}
          >
            {busy ? "Salvando…" : action}
          </Btn>
        </div>
      </footer>
    </form>
  );
}
function emptyLine(lot = "") {
  return { uid: crypto.randomUUID(), lot: String(lot), weight: "", unit: "sc", price: "" };
}
function lineModel(row) {
  const price = units(row.price);
  const weight = grams(row.weight, row.unit);
  return { grams: weight, price, lot: Number(row.lot), total: amount(weight, price) };
}
function LineInputs({ row, edit }) {
  return (
    <div className="quantity-row">
      <Field label="Quantidade">
        <Decimal value={row.weight} change={(v) => edit({ weight: v })} />
      </Field>
      <Field label="Unidade">
        <Select value={row.unit} onChange={(e) => edit({ unit: e.target.value })}>
          <option value="sc">Sacas (60 kg)</option>
          <option value="kg">Quilos (kg)</option>
        </Select>
      </Field>
      <Field label="Preço por saca (R$)">
        <Decimal value={row.price} change={(v) => edit({ price: v })} />
      </Field>
    </div>
  );
}
export function Trade({ kind, id, model: m, open, send, close, error, busy }) {
  const buy = kind === "buy";
  const [rows, setRows] = useState(() => [
    emptyLine(id || (!buy && m.available.length === 1 ? m.available[0].id : "")),
  ]);
  const [day, setDay] = useState(today);
  const [due, setDue] = useState(day);
  const [paid, setPaid] = useState("open");
  const [warning, setWarning] = useState("");
  const [name, setName] = useState("");
  const [op] = useState(() => crypto.randomUUID());
  const values = rows.map(lineModel);
  const weight = values.reduce((s, l) => s + l.grams, 0);
  const total = values.reduce((s, l) => s + l.total, 0);
  const existing = m.partners.find((p) => normalized(p.name) === normalized(name));
  function edit(uid, patch) {
    setWarning("");
    setRows((prev) => prev.map((r) => (r.uid === uid ? { ...r, ...patch } : r)));
  }
  function save(fields) {
    if (!name.trim()) return setWarning("Informe o nome do parceiro.");
    if (values.some((i) => !i.grams || i.price < 1 || i.price > MAX_PRICE || !i.total))
      return setWarning("Confira o peso e o preço por saca. Use vírgula para decimais.");
    if (!buy) {
      if (new Set(values.map((i) => i.lot)).size !== rows.length)
        return setWarning("Use uma só linha para cada lote.");
      for (const i of values) {
        const lot = m.byId.get(i.lot);
        if (!lot || i.grams > lot.balance)
          return setWarning("Confira a quantidade disponível no lote selecionado.");
        if (day < lot.day) return setWarning("A data da venda é anterior à entrada do lote.");
      }
    }
    const payload = { ...fields, action: "trade", op, kind, name, paid: paid === "paid", day, due };
    if (buy) {
      payload.grams = weight;
      payload.price = values[0].price;
    } else payload.lines = values.map(({ lot, grams, price }) => ({ lot, grams, price }));
    send(payload);
  }
  const title = buy ? "Nova compra" : "Nova venda";
  const modal = { title, icon: buy ? ShoppingBasket : ShoppingBag, close, busy };
  if (!buy && !m.available.length)
    return (
      <Modal {...modal}>
        <Empty
          icon={PackageOpen}
          title="Nenhum lote com saldo"
          text="Registre uma compra para liberar o café para venda."
        >
          <Btn variant="primary" icon={Plus} onClick={() => open("buy")}>
            Registrar compra
          </Btn>
        </Empty>
      </Modal>
    );
  return (
    <Modal
      {...modal}
      subtitle={
        buy ? "A compra cria um lote no estoque." : "Venda o saldo total ou parcial de um ou mais lotes."
      }
    >
      <Form
        submit={save}
        busy={busy}
        close={close}
        error={warning || error}
        action={buy ? "Confirmar compra" : "Confirmar venda"}
      >
        <section className="form-grid">
          <Field label={buy ? "Produtor / fornecedor" : "Comprador"} wide>
            <input
              required
              maxLength={120}
              autoComplete="off"
              list="partner-list"
              placeholder="Buscar ou digitar um novo nome"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <datalist id="partner-list">
              {m.partners.map((p) => (
                <option value={p.name} key={p.id}>
                  {p.city}
                </option>
              ))}
            </datalist>
            {name.trim() && (
              <small className="hint">
                {existing
                  ? "Cadastro localizado · " + existing.name
                  : "O parceiro será cadastrado ao confirmar."}
              </small>
            )}
          </Field>
          <Field label={buy ? "Data da compra" : "Data da venda"}>
            <input
              type="date"
              required
              max={today()}
              value={day}
              onChange={(e) => {
                const v = e.target.value;
                if (due === day || due < v) setDue(v);
                setDay(v);
                setWarning("");
              }}
            />
          </Field>
          <Field label="Referência / NF (opcional)">
            <input name="reference" maxLength={100} placeholder="Nº do documento" />
          </Field>
        </section>
        {buy && (
          <section>
            <h3>Identificação do café</h3>
            <div className="form-grid">
              <Field label="Tipo de café">
                <Select name="coffee">
                  {coffees.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Safra (opcional)">
                <input name="crop" maxLength={24} placeholder="Ex. 2026/27" />
              </Field>
              <Field label="Bebida (opcional)">
                <input name="drink" maxLength={80} placeholder="Ex. Dura" />
              </Field>
              <Field label="Armazém (opcional)">
                <input name="location" maxLength={100} placeholder="Local de armazenamento" />
              </Field>
            </div>
          </section>
        )}
        <section>
          <h3>{buy ? "Peso e preço" : "Lotes da venda"}</h3>
          {rows.map((row, k) => {
            const lot = m.byId.get(Number(row.lot)),
              v = values[k];
            const warning =
              lot &&
              (v.grams > lot.balance
                ? "O peso ultrapassa o saldo do lote."
                : day < lot.day
                  ? "A venda é anterior à entrada do lote."
                  : "");
            return (
              <div className={buy ? "" : "sale-line"} key={row.uid}>
                {!buy && (
                  <>
                    <div className="lot-line-top">
                      <Field label="Lote de origem">
                        <Select
                          required
                          value={row.lot}
                          onChange={(e) => edit(row.uid, { lot: e.target.value })}
                        >
                          <option value="">Selecione um lote</option>
                          {m.available.map((l) => (
                            <option
                              key={l.id}
                              value={l.id}
                              disabled={rows.some((r) => r.uid !== row.uid && r.lot === String(l.id))}
                            >
                              {lotCode(l.id)} · {l.coffee} · {l.name}
                            </option>
                          ))}
                        </Select>
                      </Field>
                      {rows.length > 1 && (
                        <IconBtn
                          icon={CircleMinus}
                          label="Remover lote"
                          onClick={() => {
                            setRows(rows.filter((r) => r.uid !== row.uid));
                            setWarning("");
                          }}
                        />
                      )}
                    </div>
                    {lot && (
                      <div className="hint">
                        Disponível em {lotCode(lot.id)} · {sacks(lot.balance)} sc · {kg(lot.balance)} kg
                      </div>
                    )}
                  </>
                )}
                <LineInputs row={row} edit={(patch) => edit(row.uid, patch)} />
                {warning ? (
                  <p className="inline-error">{warning}</p>
                ) : (
                  <p className="hint">
                    {v.grams ? kg(v.grams) + " kg · " + sacks(v.grams) + " sc" : "1 saca = 60 kg"}
                    {!buy && " · Subtotal " + money(v.total)}
                  </p>
                )}
              </div>
            );
          })}
          {!buy && rows.length < Math.min(30, m.available.length) && (
            <button type="button" className="link add-line" onClick={() => setRows([...rows, emptyLine()])}>
              <Plus size={16} />
              Adicionar lote
            </button>
          )}
        </section>
        <section>
          <h3>Financeiro</h3>
          <div className="form-grid">
            <Field label="Situação">
              <Select value={paid} onChange={(e) => setPaid(e.target.value)}>
                <option value="open">{buy ? "A pagar" : "A receber"}</option>
                <option value="paid">{buy ? "Já pago" : "Já recebido"}</option>
              </Select>
            </Field>
            {paid === "paid" ? (
              <Method />
            ) : (
              <Field label="Vencimento">
                <input type="date" min={day} value={due} required onChange={(e) => setDue(e.target.value)} />
              </Field>
            )}
            <Field label="Observações (opcional)" wide>
              <textarea
                rows="2"
                name="notes"
                maxLength={1200}
                placeholder="Condições da negociação, qualidade ou outras informações"
              />
            </Field>
          </div>
        </section>
        <div className="trade-total">
          <div>
            <span>{buy ? "Total da compra" : "Total da venda"}</span>
            <strong>{money(total)}</strong>
          </div>
          <b>{kg(weight)} kg</b>
        </div>
      </Form>
    </Modal>
  );
}
export function Partner({ id, model, send, close, busy, error }) {
  const p = model.partners.find((row) => row.id === id);
  const role = p?.buyer ? (p.supplier ? "both" : "buyer") : "supplier";
  return (
    <Modal icon={UsersRound} title={p ? "Editar parceiro" : "Novo parceiro"} close={close} busy={busy}>
      <Form
        action="Salvar parceiro"
        submit={(v) => send({ ...v, action: "partner", id: p?.id, version: p?.version })}
        busy={busy}
        close={close}
        error={error}
      >
        <div className="form-grid">
          <Field label="Nome / razão social" wide>
            <input required name="name" maxLength={120} defaultValue={p?.name} />
          </Field>
          <Field label="Perfil" wide>
            <Select name="role" defaultValue={role}>
              <option value="supplier">Produtor / fornecedor</option>
              <option value="buyer">Comprador</option>
              <option value="both">Fornecedor e comprador</option>
            </Select>
          </Field>
          <Field label="Telefone (opcional)">
            <input type="tel" name="phone" maxLength={35} defaultValue={p?.phone} />
          </Field>
          <Field label="CPF / CNPJ (opcional)">
            <input name="document" maxLength={35} defaultValue={p?.document} />
          </Field>
          <Field label="Cidade (opcional)" wide>
            <input name="city" maxLength={120} defaultValue={p?.city} />
          </Field>
        </div>
      </Form>
    </Modal>
  );
}
export function Settlement({ id, model, send, close, busy, error }) {
  const d = model.byId.get(id);
  const [value, setValue] = useState(numeric(d.open));
  const [op] = useState(() => crypto.randomUUID());
  const [warning, setWarning] = useState("");
  const amount = units(value);
  const buy = d.kind === "buy";
  function pay(fields) {
    if (!amount || amount > d.open) return setWarning("Use um valor positivo até o saldo em aberto.");
    send({ ...fields, action: "pay", op, id, amount });
  }
  return (
    <Modal icon={Wallet} title="Dar baixa" subtitle={code(d) + " · " + d.name} close={close} busy={busy}>
      <Form action="Confirmar baixa" submit={pay} close={close} busy={busy} error={warning || error}>
        <div className="summary-line">
          <span>Saldo em aberto</span>
          <b>{money(d.open)}</b>
        </div>
        <div className="form-grid">
          <Field label={buy ? "Valor pago (R$)" : "Valor recebido (R$)"} wide>
            <Decimal
              value={value}
              change={(v) => {
                setValue(v);
                setWarning("");
              }}
            />
          </Field>
          <Field label="Data da baixa">
            <input name="day" type="date" required min={d.day} max={today()} defaultValue={today()} />
          </Field>
          <Method />
        </div>
        {amount <= d.open && (
          <div className="summary-line">
            <span>Saldo após a baixa</span>
            <b>{money(d.open - amount)}</b>
          </div>
        )}
      </Form>
    </Modal>
  );
}
export function Cancel({ id, model, send, close, busy, error, open }) {
  const d = model.byId.get(id);
  return (
    <Modal
      title={d.kind === "buy" ? "Cancelar compra" : "Cancelar venda"}
      subtitle={code(d) + " · " + d.name}
      close={close}
      busy={busy}
      icon={Ban}
    >
      <Form
        action="Confirmar cancelamento"
        destructive
        close={() => open("deal", id)}
        submit={() => send({ id, action: "cancel" })}
        busy={busy}
        error={error}
      >
        <p className="body-text">
          {d.kind === "buy"
            ? "O lote sairá do estoque. Só é possível cancelar a compra depois de cancelar as vendas vinculadas."
            : "O café voltará aos lotes de origem."}{" "}
          A operação de {money(d.amount)} sairá dos totais e ficará no histórico como cancelada.
        </p>
        {d.paid > 0 && (
          <p className="body-text">
            As baixas de {money(d.paid)} ficarão registradas no histórico. Confira a devolução do dinheiro com
            o parceiro.
          </p>
        )}
      </Form>
    </Modal>
  );
}
