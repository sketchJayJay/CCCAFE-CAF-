import React, { useState } from "react";
import {
  Plus,
  ShoppingBasket,
  ShoppingBag,
  Warehouse,
  ArrowDownLeft,
  ArrowUpRight,
  Layers3,
  TrendingUp,
  CalendarClock,
  ClipboardList,
  Wallet,
  PackageOpen,
  Search,
  SlidersHorizontal,
  Download,
  UsersRound,
  Pencil,
  Check,
  History,
  Boxes,
  Coins,
  Eye,
  EyeOff,
} from "lucide-react";
import { Stat, Status, Empty, IconBtn, Btn, TradeButtons, Month, Qty, Select, extractCSV } from "./ui";
import { kg, sacks, money, today, code, lotCode, shortDay, normalized, sum } from "./domain.mjs";

const titleMap = {
  compras: "Compras",
  vendas: "Vendas",
  estoque: "Estoque por lote",
  financeiro: "Financeiro",
  parceiros: "Parceiros",
  historico: "Movimentações",
};
const actionTitle = { compras: "Nova compra", vendas: "Nova venda", parceiros: "Novo parceiro" };
const searchMap = {
  compras: "Buscar produtor, lote ou referência",
  vendas: "Buscar comprador, venda ou lote",
  estoque: "Buscar lote, produtor ou armazém",
  financeiro: "Buscar parceiro ou operação",
  parceiros: "Buscar nome, documento ou cidade",
  historico: "Buscar parceiro, lote ou operação",
};

export function Dashboard({ model: m, open, go, month, setMonth }) {
  const [visible, setVisible] = useState(true);
  const show = (val) => (visible ? money(val) : "R$ •••••");
  const inMonth = m.active.filter((d) => d.day.startsWith(month));
  const buys = inMonth.filter((d) => d.kind === "buy"),
    sales = inMonth.filter((d) => d.kind === "sell");
  const recent = m.deals.filter((d) => d.day.startsWith(month)).slice(0, 5);
  const grams = sum(m.available, "balance");
  const dateLabel = new Date(today() + "T12:00:00Z").toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Visão geral</h1>
          <p className="day-label">{dateLabel}</p>
        </div>
        <TradeButtons open={open} />
      </div>
      <section className="stock-banner">
        <div className="stock-text">
          <div className="stock-heading">
            <Warehouse size={21} />
            Estoque disponível
          </div>
          <div className="stock-count">
            {sacks(grams)} <span>{grams === 60000 ? "saca" : "sacas"}</span>
          </div>
          <div className="stock-detail">
            {kg(grams)} kg <i /> {m.available.length}{" "}
            {m.available.length === 1 ? "lote com saldo" : "lotes com saldo"}
          </div>
        </div>
        <button className="stock-link" onClick={() => go("estoque")}>
          <Layers3 size={17} />
          Ver estoque
        </button>
        <button
          className="credit"
          onClick={() => open("credits")}
          title="Créditos da fotografia"
          aria-label="Créditos da fotografia"
        >
          i
        </button>
      </section>
      <div className="section-heading">
        <h2>Resumo mensal</h2>
        <div className="actions compact">
          <IconBtn
            label={visible ? "Ocultar valores" : "Mostrar valores"}
            icon={visible ? Eye : EyeOff}
            onClick={() => setVisible(!visible)}
          />
          <Month model={m} month={month} change={setMonth} />
        </div>
      </div>
      <section className="stats">
        <Stat
          icon={ShoppingBasket}
          tone="green"
          label="Compras"
          value={show(sum(buys, "amount"))}
          sub={sacks(sum(buys, "grams")) + " sc compradas"}
        />
        <Stat
          icon={ShoppingBag}
          tone="blue"
          label="Vendas"
          value={show(sum(sales, "amount"))}
          sub={sacks(sum(sales, "grams")) + " sc vendidas"}
        />
        <Stat
          icon={TrendingUp}
          tone="amber"
          label="Margem bruta"
          value={show(sum(sales, "amount") - sum(sales, "cost"))}
          sub="Vendas menos o custo do café vendido"
        />
      </section>
      <div className="lower-grid">
        <section className="panel">
          <div className="panel-head">
            <h2>Últimas movimentações</h2>
            <button className="link" onClick={() => go("historico", { month })}>
              Ver todas
            </button>
          </div>
          {!recent.length ? (
            <Empty
              icon={ClipboardList}
              title="Nenhuma movimentação no mês"
              text="As compras e vendas registradas aparecem aqui."
            />
          ) : (
            <div className="recents">
              {recent.map((d) => {
                const buy = d.kind === "buy";
                return (
                  <button className="recent" key={d.id} onClick={() => open("deal", d.id)}>
                    <span className={"symbol " + (buy ? "green" : "blue")}>
                      {buy ? <ArrowDownLeft size={20} /> : <ArrowUpRight size={20} />}
                    </span>
                    <div>
                      <b>{d.name}</b>
                      <small>
                        {buy ? "Compra" : "Venda"} · {shortDay(d.day)}
                      </small>
                    </div>
                    <div className="recent-sum">
                      <b>{show(d.amount)}</b>
                      <small>{d.cancelled ? "Cancelada" : sacks(d.grams) + " sc"}</small>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
        <section className="panel">
          <div className="panel-head">
            <h2>Financeiro em aberto</h2>
            <Wallet size={19} />
          </div>
          <div className="open-totals">
            {["sell", "buy"].map((kind) => {
              const list = m.pending.filter((d) => d.kind === kind),
                buy = kind === "buy";
              return (
                <button className="recent" key={kind} onClick={() => go("financeiro", { kind })}>
                  <span className={"symbol " + (buy ? "red" : "green")}>
                    {buy ? <ArrowUpRight size={19} /> : <ArrowDownLeft size={19} />}
                  </span>
                  <div>
                    <b>{buy ? "A pagar" : "A receber"}</b>
                    <small>
                      {list.length} {list.length === 1 ? "título" : "títulos"}
                    </small>
                  </div>
                  <b className="recent-sum">{show(sum(list, "open"))}</b>
                </button>
              );
            })}
          </div>
          <button className="panel-foot" onClick={() => go("financeiro")}>
            Ver financeiro
          </button>
        </section>
      </div>
    </>
  );
}

function matchRows(page, m, f) {
  const query = normalized(f.search);
  const match = (...fields) => !query || normalized(fields.join(" ")).includes(query);
  if (page === "parceiros")
    return m.partners.filter(
      (p) =>
        (f.kind === "all" || (f.kind === "buy" ? p.supplier : p.buyer)) &&
        match(p.name, p.phone, p.document, p.city),
    );
  if (page === "estoque")
    return m.lots.filter(
      (l) =>
        (f.status === "all" || (f.status === "available" ? l.balance > 0 : l.balance === 0)) &&
        match(lotCode(l.id), l.name, l.coffee, l.location, l.reference, l.crop, l.drink),
    );
  const kind = page === "compras" ? "buy" : page === "vendas" ? "sell" : f.kind;
  const rows = (page === "financeiro" ? m.active : m.deals).filter((d) => {
    if (kind !== "all" && d.kind !== kind) return false;
    if (f.month && !d.day.startsWith(f.month)) return false;
    if (f.status === "cancelled" && !d.cancelled) return false;
    if (f.status === "open" && (!d.open || d.cancelled)) return false;
    if (f.status === "paid" && (d.open || d.cancelled)) return false;
    if (f.status === "late" && (!d.open || d.due >= today() || d.cancelled)) return false;
    return match(
      d.name,
      code(d),
      d.kind === "buy" ? lotCode(d.id) : d.lines.map((i) => lotCode(i.lot)).join(" "),
      d.reference,
      d.coffee,
    );
  });
  if (page === "financeiro") rows.sort((a, b) => a.due.localeCompare(b.due) || a.id - b.id);
  return rows;
}
function ListStats({ page, m, rows }) {
  const pending = m.pending;
  if (page === "financeiro")
    return (
      <div className="stats">
        <Stat
          icon={ArrowDownLeft}
          tone="green"
          label="A receber"
          value={money(
            sum(
              pending.filter((d) => d.kind === "sell"),
              "open",
            ),
          )}
          sub="Saldo das vendas em aberto"
        />
        <Stat
          icon={ArrowUpRight}
          tone="red"
          label="A pagar"
          value={money(
            sum(
              pending.filter((d) => d.kind === "buy"),
              "open",
            ),
          )}
          sub="Saldo das compras em aberto"
        />
        <Stat
          icon={CalendarClock}
          tone="amber"
          label="Em atraso"
          value={money(
            sum(
              pending.filter((d) => d.due < today()),
              "open",
            ),
          )}
          sub="Contas vencidas a pagar e receber"
        />
      </div>
    );
  if (page === "estoque")
    return (
      <div className="stats">
        <Stat
          icon={Warehouse}
          tone="green"
          label="Estoque disponível"
          value={sacks(sum(m.available, "balance")) + " sc"}
          sub={kg(sum(m.available, "balance")) + " kg"}
        />
        <Stat
          icon={Boxes}
          tone="blue"
          label="Lotes com saldo"
          value={m.available.length}
          sub="Disponíveis para venda"
        />
        <Stat
          icon={Coins}
          tone="amber"
          label="Custo do estoque"
          value={money(sum(m.available, "value"))}
          sub="Custo de compra do saldo disponível"
        />
      </div>
    );
  if (["compras", "vendas"].includes(page) && rows.length) {
    const active = rows.filter((x) => !x.cancelled);
    return (
      <div className="list-totals">
        <span>
          {active.length} {active.length === 1 ? "operação ativa" : "operações ativas"}
        </span>
        <b>{sacks(sum(active, "grams"))} sc</b>
        <b>{money(sum(active, "amount"))}</b>
      </div>
    );
  }
  return null;
}
function ListTable({ page, rows, open }) {
  const detail = (d) => (
    <button className="link" onClick={() => open("deal", d.id)}>
      {code(d)}
    </button>
  );
  let labels, cells;
  if (page === "parceiros") {
    labels = ["Nome", "Perfil", "Cidade", "Telefone", "Cadastro"];
    cells = (p) => [
      <b>{p.name}</b>,
      p.supplier && p.buyer ? "Fornecedor e comprador" : p.supplier ? "Produtor / fornecedor" : "Comprador",
      p.city || "—",
      p.phone || "—",
      <button className="link" onClick={() => open("partner", p.id)}>
        <Pencil size={15} />
        Editar
      </button>,
    ];
  } else if (page === "estoque") {
    labels = ["Lote", "Fornecedor", "Café", "Saldo", "Custo / sc", "Ação"];
    cells = (l) => [
      <button className="link" onClick={() => open("lot", l.id)}>
        {lotCode(l.id)}
      </button>,
      l.name,
      <>
        {l.coffee}
        <small className="sub">{l.location || l.crop}</small>
      </>,
      <Qty value={l.balance} />,
      money(l.price),
      l.balance ? (
        <button className="link" onClick={() => open("sell", l.id)}>
          Vender
        </button>
      ) : (
        <span className="pill muted">Esgotado</span>
      ),
    ];
  } else if (page === "financeiro") {
    labels = ["Operação", "Parceiro", "Vencimento", "Saldo / total", "Situação", "Ação"];
    cells = (d) => [
      <>
        {detail(d)}
        <small className="sub">{d.kind === "buy" ? "Compra" : "Venda"}</small>
      </>,
      d.name,
      shortDay(d.due),
      <>
        <b>{money(d.open)}</b>
        <small className="sub">{money(d.amount)}</small>
      </>,
      <Status deal={d} />,
      d.open ? (
        <button className="link" onClick={() => open("pay", d.id)}>
          <Check size={16} />
          Dar baixa
        </button>
      ) : (
        <button className="link" onClick={() => open("deal", d.id)}>
          Ver baixas
        </button>
      ),
    ];
  } else {
    labels = [
      "Operação",
      "Data",
      page === "compras" ? "Fornecedor" : page === "vendas" ? "Comprador" : "Parceiro",
      "Peso",
      "Total",
      "Situação",
    ];
    cells = (d) => [
      <>
        {detail(d)}
        <small className="sub">
          {d.kind === "buy" ? lotCode(d.id) : d.lines.map((i) => lotCode(i.lot)).join(", ")}
        </small>
      </>,
      shortDay(d.day),
      d.name,
      <Qty value={d.grams} />,
      <b>{money(d.amount)}</b>,
      <Status deal={d} />,
    ];
  }
  return (
    <div className="list-wrap">
      <table>
        <thead>
          <tr>
            {labels.map((l) => (
              <th key={l}>{l}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((d) => (
            <tr key={d.id}>
              {cells(d).map((cell, i) => (
                <td key={labels[i]} data-label={labels[i]}>
                  <div>{cell}</div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="row-count">
        {rows.length} {rows.length === 1 ? "registro" : "registros"}
      </div>
    </div>
  );
}
export function ListPage({ page, model: m, open, preset }) {
  const finance = page === "financeiro",
    stock = page === "estoque",
    people = page === "parceiros",
    history = page === "historico";
  const base = { kind: "all", month: "", search: "", status: finance ? "open" : stock ? "available" : "all" };
  const [f, setF] = useState({ ...base, ...preset });
  const change = (k, v) => setF({ ...f, [k]: v });
  const rows = matchRows(page, m, f);
  const filtered = Object.keys(base).some((k) => f[k] !== base[k]);
  const newForm = page === "compras" ? "buy" : page === "vendas" ? "sell" : "partner";
  const blanks = {
    compras: [ShoppingBasket, "Nenhuma compra registrada", "Use Nova compra para dar entrada em um lote."],
    vendas: [
      ShoppingBag,
      "Nenhuma venda registrada",
      "As vendas mostrarão o comprador e o café de cada lote.",
    ],
    parceiros: [
      UsersRound,
      "Nenhum parceiro cadastrado",
      "Adicione um parceiro aqui ou ao registrar uma operação.",
    ],
    estoque: [PackageOpen, "Estoque sem saldo", "Uma compra abre o primeiro lote de café."],
    financeiro: [Wallet, "Tudo em dia", "As contas em aberto aparecem aqui."],
    historico: [History, "Nenhuma movimentação", "O histórico é preenchido a cada compra ou venda."],
  };
  const [icon, title, text] = filtered
    ? [Search, "Nenhum resultado", "Tente outro termo ou ajuste os filtros."]
    : blanks[page];
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>{titleMap[page]}</h1>
        </div>
        {actionTitle[page] ? (
          <Btn icon={Plus} variant="primary" onClick={() => open(newForm)}>
            {actionTitle[page]}
          </Btn>
        ) : stock || history ? (
          <TradeButtons open={open} />
        ) : null}
      </div>
      <ListStats page={page} m={m} rows={rows} />
      <section className="panel list-panel">
        <div className="toolbar">
          <label className="search">
            <Search size={18} />
            <input
              type="search"
              value={f.search}
              aria-label={searchMap[page]}
              placeholder={searchMap[page]}
              onChange={(e) => change("search", e.target.value)}
            />
          </label>
          {!stock && !people && !finance && (
            <Month model={m} month={f.month} change={(v) => change("month", v)} all />
          )}
          {(people || finance || history) && (
            <Select aria-label="Tipo" value={f.kind} onChange={(e) => change("kind", e.target.value)}>
              <option value="all">
                {people ? "Todos os perfis" : finance ? "Pagar e receber" : "Todos os tipos"}
              </option>
              <option value="buy">{people ? "Fornecedores" : finance ? "A pagar" : "Compras"}</option>
              <option value="sell">{people ? "Compradores" : finance ? "A receber" : "Vendas"}</option>
            </Select>
          )}
          {!people && (
            <Select
              icon={SlidersHorizontal}
              aria-label="Situação"
              value={f.status}
              onChange={(e) => change("status", e.target.value)}
            >
              <option value="all">{stock ? "Todos os lotes" : "Todas as situações"}</option>
              {stock ? (
                <>
                  <option value="available">Com saldo</option>
                  <option value="empty">Esgotados</option>
                </>
              ) : (
                <>
                  <option value="open">Em aberto</option>
                  <option value="late">Vencidos</option>
                  <option value="paid">Quitados</option>
                  {!finance && <option value="cancelled">Cancelados</option>}
                </>
              )}
            </Select>
          )}
          <IconBtn
            label="Exportar lista em CSV"
            icon={Download}
            disabled={!rows.length}
            onClick={() => extractCSV(page, rows)}
          />
        </div>
        {rows.length ? (
          <ListTable page={page} rows={rows} open={open} />
        ) : (
          <Empty icon={icon} title={title} text={text}>
            {filtered ? (
              <Btn onClick={() => setF(base)}>Limpar filtros</Btn>
            ) : stock ? (
              <Btn icon={Plus} variant="primary" onClick={() => open("buy")}>
                Nova compra
              </Btn>
            ) : null}
          </Empty>
        )}
      </section>
    </>
  );
}
