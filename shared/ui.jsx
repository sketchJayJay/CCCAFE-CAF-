import React, { useRef, useEffect } from "react";
import { ChevronDown, CalendarDays, Plus, X } from "lucide-react";
import { status, today, kg, sacks, shortDay, money, code, lotCode } from "./domain.mjs";
export function Brand() {
  return (
    <div className="brand">
      <span className="mark" aria-hidden="true" />
      <div>
        <strong>CCCAFE</strong>
        <small>Centro Comercial Café SJ</small>
      </div>
    </div>
  );
}
export function IconBtn({ label, icon: Icon, ...props }) {
  return (
    <button className="icon-button" type="button" aria-label={label} title={label} {...props}>
      <Icon size={19} />
    </button>
  );
}
export function Btn({ children, variant = "", icon: Icon, ...props }) {
  return (
    <button type="button" className={"btn " + variant} {...props}>
      {Icon && <Icon size={18} />} {children}
    </button>
  );
}
export function TradeButtons({ open }) {
  return (
    <div className="actions">
      <Btn icon={Plus} variant="primary" onClick={() => open("buy")}>
        Nova compra
      </Btn>
      <Btn icon={Plus} onClick={() => open("sell")}>
        Nova venda
      </Btn>
    </div>
  );
}
export function Select({ icon: Icon, children, ...props }) {
  return (
    <span className={"select" + (Icon ? " has-icon" : "")}>
      {Icon && <Icon size={17} />}
      <select {...props}>{children}</select>
      <ChevronDown size={16} />
    </span>
  );
}
const monthName = (m) => {
  const label = new Date(m + "-10T12:00:00Z").toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  return label.charAt(0).toUpperCase() + label.slice(1);
};
export function Month({ model, month, change, all = false }) {
  const available = new Set([today().slice(0, 7), ...model.deals.map((d) => d.day.slice(0, 7))]);
  if (month) available.add(month);
  return (
    <Select icon={CalendarDays} aria-label="Período" value={month} onChange={(e) => change(e.target.value)}>
      {all && <option value="">Todos os meses</option>}
      {[...available]
        .sort()
        .reverse()
        .map((m) => (
          <option value={m} key={m}>
            {monthName(m)}
          </option>
        ))}
    </Select>
  );
}
export function Empty({ icon: Icon, title, text, children }) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <Icon size={25} />
      </span>
      <strong>{title}</strong>
      <p>{text}</p>
      {children}
    </div>
  );
}
export function Status({ deal }) {
  const text = status(deal);
  const tone = deal.cancelled ? "muted" : !deal.open ? "green" : text === "Vencido" ? "red" : "amber";
  return <span className={"pill " + tone}>{text}</span>;
}
export function Stat({ icon: Icon, tone, label, value, sub }) {
  return (
    <div className="stat">
      <div className="stat-head">
        <span className={"symbol " + tone}>
          <Icon size={20} />
        </span>
        {label}
      </div>
      <strong className="stat-number">{value}</strong>
      <span className="stat-note">{sub}</span>
    </div>
  );
}
export function Qty({ value }) {
  return (
    <>
      <b>{sacks(value)} sc</b>
      <small className="sub">{kg(value)} kg</small>
    </>
  );
}
export function Modal({ title, subtitle, icon: Icon, children, close, busy }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.body.style.overflow = old;
    };
  }, []);
  return (
    <dialog
      aria-labelledby="modal-title"
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      onClick={(e) => {
        if (e.target === ref.current && !busy) {
          const box = ref.current.getBoundingClientRect();
          if (e.clientX < box.left || e.clientY < box.top || e.clientX > box.right || e.clientY > box.bottom)
            close();
        }
      }}
    >
      <div className="modal-head">
        <span className="symbol green">
          <Icon size={22} />
        </span>
        <div>
          <h2 id="modal-title">{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        <IconBtn label="Fechar" icon={X} onClick={close} disabled={busy} />
      </div>
      {children}
    </dialog>
  );
}
export function extractCSV(page, list) {
  let columns, rows;
  if (page === "parceiros") {
    columns = ["Nome", "Fornecedor", "Comprador", "Telefone", "Cidade", "Documento"];
    rows = list.map((p) => [
      p.name,
      p.supplier ? "Sim" : "Não",
      p.buyer ? "Sim" : "Não",
      p.phone,
      p.city,
      p.document,
    ]);
  } else if (page === "estoque") {
    columns = [
      "Lote",
      "Data",
      "Produtor",
      "Café",
      "Bebida",
      "Safra",
      "Armazém",
      "Entrada kg",
      "Saldo kg",
      "Sacas",
      "Custo por saca",
      "Valor do saldo",
    ];
    rows = list.map((l) => [
      lotCode(l.id),
      shortDay(l.day),
      l.name,
      l.coffee,
      l.drink,
      l.crop,
      l.location,
      kg(l.grams),
      kg(l.balance),
      sacks(l.balance),
      money(l.price),
      money(l.value),
    ]);
  } else {
    columns = [
      "Operação",
      "Tipo",
      "Data",
      "Parceiro",
      "Lote(s)",
      "Quilos",
      "Sacas",
      "Valor",
      "Situação",
      "Vencimento",
      "Pago ou recebido",
      "Em aberto",
      "Referência",
    ];
    rows = list.map((d) => [
      code(d),
      d.kind === "buy" ? "Compra" : "Venda",
      shortDay(d.day),
      d.name,
      d.kind === "buy" ? lotCode(d.id) : d.lines.map((i) => lotCode(i.lot)).join(", "),
      kg(d.grams),
      sacks(d.grams),
      money(d.amount),
      status(d),
      shortDay(d.due),
      money(d.paid),
      money(d.cancelled ? 0 : d.open),
      d.reference,
    ]);
  }
  const quote = (x) => {
    let text = String(x ?? "");
    if (/^\s*[=+\-@\t\r]/.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  };
  const csv = [columns, ...rows].map((r) => r.map(quote).join(";")).join("\r\n");
  const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "CCCAFE_" + page + "_" + today() + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
}
