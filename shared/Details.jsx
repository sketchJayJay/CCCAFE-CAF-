import React from "react";
import { Layers3, ReceiptText, Printer, Ban, Wallet, Plus, Image, BookOpen } from "lucide-react";
import { Btn, Brand, Status, Modal } from "./ui";
import { shortDay, sacks, kg, money, code, lotCode } from "./domain.mjs";
function Pair({ name, children }) {
  return (
    <div>
      <dt>{name}</dt>
      <dd>{children}</dd>
    </div>
  );
}
function DealDoc({ deal: d, model: m }) {
  const buy = d.kind === "buy";
  const lines = buy ? [{ lot: d.id, grams: d.grams, price: d.price, amount: d.amount }] : d.lines;
  return (
    <>
      <div className="doc-top">
        <b>
          {buy ? "Compra" : "Venda"} · {code(d)}
        </b>
        <Status deal={d} />
      </div>
      <dl className="details">
        <Pair name={buy ? "Produtor / fornecedor" : "Comprador"}>{d.name}</Pair>
        <Pair name="Data da operação">{shortDay(d.day)}</Pair>
        {d.reference && <Pair name="Referência / NF">{d.reference}</Pair>}
        <Pair name="Vencimento">{shortDay(d.due)}</Pair>
        {d.cancelled && <Pair name="Cancelamento">{shortDay(d.cancelled)}</Pair>}
        {buy && d.crop && <Pair name="Safra">{d.crop}</Pair>}
        {buy && d.drink && <Pair name="Bebida">{d.drink}</Pair>}
        {buy && d.location && <Pair name="Armazém">{d.location}</Pair>}
      </dl>
      <div className="receipt-lines">
        {lines.map((i) => (
          <div className="receipt-row" key={i.lot}>
            <div>
              <b>
                {lotCode(i.lot)} · {m.byId.get(i.lot)?.coffee}
              </b>
              <small>
                {kg(i.grams)} kg · {sacks(i.grams)} sc
              </small>
            </div>
            <div>
              <b>{money(i.amount)}</b>
              <small>{money(i.price)} / sc</small>
            </div>
          </div>
        ))}
      </div>
      <div className="summary-line">
        <span>Total da operação</span>
        <b>{money(d.amount)}</b>
      </div>
      {!!d.payments.length && (
        <div>
          <h3>Histórico de baixas</h3>
          {d.payments.map((p) => (
            <div className="pay-line" key={p.id}>
              <span>
                {shortDay(p.day)} · {p.method}
              </span>
              <b>{money(p.amount)}</b>
            </div>
          ))}
        </div>
      )}
      {!d.cancelled && !!d.open && (
        <div className="pay-line">
          <span>{buy ? "Saldo a pagar" : "Saldo a receber"}</span>
          <b>{money(d.open)}</b>
        </div>
      )}
      {d.notes && (
        <div className="note">
          <h3>Observações</h3>
          <p>{d.notes}</p>
        </div>
      )}
    </>
  );
}
export function Printable({ deal, model }) {
  return (
    <article className="print-sheet">
      <div className="print-head">
        <Brand />
        Comprovante de {deal.kind === "buy" ? "compra" : "venda"}
      </div>
      <DealDoc deal={deal} model={model} />
      <p>CCCAFE · Centro Comercial Café SJ · 1 saca = 60 kg</p>
    </article>
  );
}
export function DealDetail({ id, model, open, close, print }) {
  const d = model.byId.get(id);
  return (
    <Modal title="Detalhes da operação" icon={ReceiptText} close={close}>
      <div className="modal-body">
        <DealDoc deal={d} model={model} />
        {d.kind === "sell" && !d.cancelled && (
          <div className="private-costs">
            <div className="pay-line">
              <span>Custo do café vendido</span>
              <b>{money(d.cost)}</b>
            </div>
            <div className="pay-line">
              <span>Margem bruta</span>
              <b>{money(d.amount - d.cost)}</b>
            </div>
          </div>
        )}
        <div className="actions wrap">
          {d.kind === "buy" && !d.cancelled && (
            <button className="link" onClick={() => open("lot", d.id)}>
              Ver lote
            </button>
          )}
          {!d.cancelled && (
            <button className="link danger-link" onClick={() => open("cancel", d.id)}>
              <Ban size={16} />
              Cancelar operação
            </button>
          )}
        </div>
      </div>
      <div className="modal-footer">
        <div className="footer-row">
          <Btn icon={Printer} onClick={() => print(id)}>
            Imprimir / PDF
          </Btn>
          {!d.cancelled && d.open > 0 && (
            <Btn variant="primary" icon={Wallet} onClick={() => open("pay", id)}>
              Dar baixa
            </Btn>
          )}
        </div>
      </div>
    </Modal>
  );
}
export function LotDetail({ id, model: m, open, close }) {
  const lot = m.byId.get(id);
  const sales = m.deals.filter((d) => d.lines.some((i) => i.lot === id));
  return (
    <Modal title={lotCode(id)} subtitle={lot.name + " · " + lot.coffee} icon={Layers3} close={close}>
      <div className="modal-body">
        <div className="trade-total">
          <div>
            <span>Saldo disponível</span>
            <strong>{sacks(lot.balance)} sc</strong>
          </div>
          <b>{kg(lot.balance)} kg</b>
        </div>
        <dl className="details">
          <Pair name="Entrada">{shortDay(lot.day)}</Pair>
          <Pair name="Peso comprado">{kg(lot.grams)} kg</Pair>
          <Pair name="Peso vendido">{kg(lot.used)} kg</Pair>
          <Pair name="Preço de compra">{money(lot.price)} / sc</Pair>
          <Pair name="Bebida">{lot.drink || "—"}</Pair>
          <Pair name="Safra">{lot.crop || "—"}</Pair>
          <Pair name="Armazém">{lot.location || "—"}</Pair>
          <Pair name="Custo do saldo">{money(lot.value)}</Pair>
        </dl>
        <div>
          <h3>Histórico do lote</h3>
          <div className="pay-line">
            <span>Entrada · {kg(lot.grams)} kg</span>
            <button className="link" onClick={() => open("deal", id)}>
              {code(lot)}
            </button>
          </div>
          {sales.map((d) => (
            <div className="pay-line" key={d.id}>
              <span>
                {d.cancelled ? "Venda cancelada" : "Venda"} · {kg(d.lines.find((i) => i.lot === id).grams)} kg
              </span>
              <button className="link" onClick={() => open("deal", d.id)}>
                {code(d)}
              </button>
            </div>
          ))}
        </div>
      </div>
      <div className="modal-footer">
        <div className="footer-row">
          <Btn onClick={close}>Fechar</Btn>
          {lot.balance > 0 && (
            <Btn variant="primary" icon={Plus} onClick={() => open("sell", id)}>
              Vender deste lote
            </Btn>
          )}
        </div>
      </div>
    </Modal>
  );
}
export function Credits({ close }) {
  return (
    <Modal title="Fotografia da lavoura" icon={Image} close={close}>
      <div className="modal-body">
        <p className="body-text">
          “Coffee Plantation”, de Fernando Rebêlo, em São João do Manhuaçu, Minas Gerais. A apresentação no
          painel usa recorte visual e sobreposição de cor.
        </p>
        <a
          className="link"
          href="https://commons.wikimedia.org/wiki/File:Coffee_Plantation.jpg"
          target="_blank"
          rel="noopener noreferrer"
        >
          Fotografia original no Wikimedia Commons
        </a>
        <a
          className="link"
          href="https://creativecommons.org/licenses/by-sa/3.0/"
          target="_blank"
          rel="noopener noreferrer"
        >
          Licença da fotografia · CC BY-SA 3.0
        </a>
      </div>
    </Modal>
  );
}
export function Guide({ close }) {
  return (
    <Modal title="Como usar" subtitle="CCCAFE · Gestão de café" icon={BookOpen} close={close}>
      <div className="modal-body">
        <div className="guide-block">
          <h3>Registrar uma entrada</h3>
          <p>
            Em Nova compra, busque o produtor ou digite um novo nome. Informe o peso e o preço por saca de 60
            kg. Para uma tonelada, digite 1000 em quilos. Use vírgula para as casas decimais.
          </p>
        </div>
        <div className="guide-block">
          <h3>Vender parte de um lote</h3>
          <p>
            Abra Estoque e clique em Vender no lote desejado. Informe o comprador, a quantidade e o preço por
            saca. Para reunir cafés de origens diferentes, use Adicionar lote.
          </p>
        </div>
        <div className="guide-block">
          <h3>Dar baixa</h3>
          <p>
            Em Financeiro, escolha a conta e clique em Dar baixa. Você pode alterar o valor para registrar
            apenas uma parte. O saldo continua em aberto.
          </p>
        </div>
        <div className="guide-block">
          <h3>Imprimir ou corrigir</h3>
          <p>
            Abra o código da operação para imprimir o comprovante ou salvá-lo como PDF no navegador. Para
            corrigir um lançamento, cancele a operação e registre os dados corretos. O histórico preserva os
            cancelamentos.
          </p>
        </div>
      </div>
    </Modal>
  );
}
