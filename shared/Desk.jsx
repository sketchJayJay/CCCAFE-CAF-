"use client";
import React, { useCallback, useEffect, useRef, useState, useMemo } from "react";
import {
  LayoutDashboard,
  ShoppingBasket,
  ShoppingBag,
  Warehouse,
  Wallet,
  UsersRound,
  History,
  Menu,
  X,
  CircleHelp,
  LogOut,
  RefreshCw,
  TriangleAlert,
  UserRound,
  ChevronDown,
  CheckCircle2,
  Bell,
  Scale,
  Leaf,
  LockKeyhole,
} from "lucide-react";
import { ledger, today, lotCode, code } from "./domain.mjs";
import { Brand, IconBtn, Btn, Modal, Empty } from "./ui";
import { Dashboard, ListPage } from "./Pages";
import { Trade, Settlement, Partner, Cancel } from "./Forms";
import { DealDetail, LotDetail, Printable, Guide, Credits } from "./Details";
const routeNames = {
  painel: ["Visão geral", LayoutDashboard],
  compras: ["Compras", ShoppingBasket],
  vendas: ["Vendas", ShoppingBag],
  estoque: ["Estoque", Warehouse],
  historico: ["Movimentações", History],
  financeiro: ["Financeiro", Wallet],
  parceiros: ["Parceiros", UsersRound],
};
const modals = {
  buy: Trade,
  sell: Trade,
  partner: Partner,
  pay: Settlement,
  cancel: Cancel,
  deal: DealDetail,
  lot: LotDetail,
  guide: Guide,
  credits: Credits,
};
const hashPage = () => {
  const key = window.location.hash.slice(1);
  return Object.hasOwn(routeNames, key) ? key : "painel";
};
async function request(path = "/api/mesa", payload) {
  const settings = { credentials: "same-origin", cache: "no-store" };
  if (payload)
    Object.assign(settings, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  let response;
  try {
    response = await fetch(path, settings);
  } catch {
    throw new Error("Falha na conexão. Confira a internet e tente de novo.");
  }
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("O servidor não respondeu como esperado. Recarregue o sistema.");
  }
  if (!response.ok && !result.session)
    throw new Error(result.error || "Não foi possível completar a solicitação.");
  return result;
}
function Access({ session, refresh }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function login(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await request("/api/login", { password: new FormData(e.currentTarget).get("password") });
      await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="login-view">
      <div className="login-field">
        <div>Centro Comercial Café SJ</div>
        <a
          href="https://commons.wikimedia.org/wiki/File:Coffee_Plantation.jpg"
          target="_blank"
          rel="noopener noreferrer"
        >
          Fernando Rebêlo · CC BY-SA 3.0
        </a>
      </div>
      <section className="access">
        <Brand />
        <div className="access-body">
          <h1>Entrar no sistema</h1>
          <p>Gestão de compra e venda de café</p>
          {session.mode === "sites" ? (
            <a className="btn primary" href={session.signin} target="_top">
              Entrar com ChatGPT
            </a>
          ) : (
            <form onSubmit={login}>
              <label className="field">
                Senha de acesso
                <input required name="password" type="password" autoComplete="current-password" />
              </label>
              {error && (
                <div role="alert" className="error">
                  {error}
                </div>
              )}
              <Btn type="submit" variant="primary" disabled={busy} icon={LockKeyhole}>
                {busy ? "Entrando…" : "Entrar"}
              </Btn>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}

export default function Desk() {
  const [state, setState] = useState(null);
  const [page, setPage] = useState("painel");
  const [preset, setPreset] = useState({});
  const [month, setMonth] = useState("");
  const [menu, setMenu] = useState(false);
  const [dialog, setDialog] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [problem, setProblem] = useState("");
  const [notice, setNotice] = useState("");
  const [printId, setPrintId] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const seq = useRef(0);
  const saving = useRef(false);
  const updates = useRef(null);
  const model = useMemo(() => (state?.data ? ledger(state.data) : null), [state]);
  const refresh = useCallback(async () => {
    const current = ++seq.current;
    setSyncing(true);
    try {
      const result = await request();
      if (current !== seq.current) return;
      if (!result.session?.authenticated) {
        setDialog(null);
        setMenu(false);
        setPrintId(null);
      }
      setState(result);
      setProblem("");
    } catch (e) {
      if (current === seq.current) setProblem(e.message);
    } finally {
      if (current === seq.current) setSyncing(false);
    }
  }, []);
  useEffect(() => {
    setPage(hashPage());
    setMonth(today().slice(0, 7));
    refresh();
    function navigate() {
      setMenu(false);
      setDialog(null);
      setPreset({});
      setPage(hashPage());
      window.scrollTo(0, 0);
    }
    window.addEventListener("popstate", navigate);
    if (typeof BroadcastChannel === "function") updates.current = new BroadcastChannel("cccafe-updates");
    return () => {
      window.removeEventListener("popstate", navigate);
      updates.current?.close();
    };
  }, [refresh]);
  useEffect(() => {
    if (!state?.session?.authenticated) return;
    const update = () => {
      if (!saving.current && !dialog && !document.hidden) refresh();
    };
    const channel = updates.current;
    if (channel)
      channel.onmessage = (e) => {
        if (e.data === "signout") refresh();
        else update();
      };
    function onKey(e) {
      if (e.key === "Escape") setMenu(false);
    }
    window.addEventListener("focus", update);
    window.addEventListener("keydown", onKey);
    const timer = setInterval(update, 60000);
    return () => {
      window.removeEventListener("focus", update);
      window.removeEventListener("keydown", onKey);
      clearInterval(timer);
      if (channel) channel.onmessage = null;
    };
  }, [refresh, state?.session?.authenticated, dialog]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 5000);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (!printId) return;
    const timer = setTimeout(() => window.print(), 80);
    const end = () => setPrintId(null);
    window.addEventListener("afterprint", end);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("afterprint", end);
    };
  }, [printId]);
  function go(name, filter = {}) {
    if (saving.current) return;
    if (hashPage() !== name) window.history.pushState({}, "", "#" + name);
    setPage(name);
    setPreset(filter);
    setMenu(false);
    setDialog(null);
    window.scrollTo(0, 0);
  }
  function open(kind, id) {
    if (saving.current) return;
    setError("");
    setMenu(false);
    setDialog({ kind, id });
  }
  function close() {
    if (!saving.current) {
      setDialog(null);
      setError("");
    }
  }
  async function send(body) {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await request("/api/mesa", body);
      if (result.session && !result.session.authenticated) {
        setState(result);
        setDialog(null);
        return;
      }
      let success = {
        partner: "Parceiro salvo.",
        cancel: "Operação cancelada. Saldos atualizados.",
        pay: "Baixa registrada.",
      }[body.action];
      if (body.action === "trade") {
        setMonth(body.day.slice(0, 7));
        success =
          body.kind === "buy"
            ? "Compra registrada. Lote " + lotCode(result.id) + " criado."
            : "Venda " + code({ kind: body.kind, id: result.id }) + " registrada.";
      }
      setDialog(null);
      updates.current?.postMessage("change");
      await refresh();
      setNotice(success);
    } catch (e) {
      setError(e.message);
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  async function signout() {
    try {
      await request("/api/logout", {});
      updates.current?.postMessage("signout");
      await refresh();
    } catch (e) {
      setError(e.message);
    }
  }
  if (!state)
    return (
      <div className="initial">
        <Brand />
        {problem ? (
          <Empty icon={TriangleAlert} title="Não foi possível abrir o sistema" text={problem}>
            <Btn onClick={refresh} icon={RefreshCw}>
              Tentar novamente
            </Btn>
          </Empty>
        ) : (
          <p>Carregando o sistema…</p>
        )}
      </div>
    );
  if (!state.session.authenticated) return <Access session={state.session} refresh={refresh} />;
  const overdue = model.pending.filter((d) => d.due < today()).length;
  function link(key) {
    const [label, Icon] = routeNames[key];
    return (
      <a
        key={key}
        className={"nav-item" + (key === page ? " selected" : "")}
        href={"#" + key}
        aria-current={key === page ? "page" : undefined}
        onClick={(e) => {
          e.preventDefault();
          go(key);
        }}
      >
        <Icon size={20} />
        {label}
      </a>
    );
  }
  const DialogBody = modals[dialog?.kind];
  const print = (id) => {
    setDialog(null);
    setPrintId(id);
  };
  return (
    <>
      <div className={"layout" + (menu ? " menu-open" : "")}>
        {menu && <button className="shade" aria-label="Fechar navegação" onClick={() => setMenu(false)} />}
        <aside className="side" id="navigation">
          <div className="brand-row">
            <a
              href="#painel"
              onClick={(e) => {
                e.preventDefault();
                go("painel");
              }}
            >
              <Brand />
            </a>
            <IconBtn icon={X} label="Fechar menu" onClick={() => setMenu(false)} />
          </div>
          <nav aria-label="Navegação">
            <div className="nav-caption">Operações</div>
            {["painel", "compras", "vendas", "estoque"].map(link)}
            <div className="nav-caption">Gestão</div>
            {["financeiro", "parceiros", "historico"].map(link)}
          </nav>
          <div className="side-bottom">
            <button className="nav-item" onClick={() => open("guide")}>
              <CircleHelp size={20} />
              Como usar
            </button>
            <button className="identity" onClick={() => open("account")}>
              <span className="avatar">CC</span>
              <span>
                <b>CCCAFE</b>
                <small>Administrador</small>
              </span>
              <ChevronDown size={16} />
            </button>
          </div>
        </aside>
        <div className="workspace">
          <header className="top-bar">
            <IconBtn
              label="Abrir menu"
              icon={Menu}
              aria-expanded={menu}
              aria-controls="navigation"
              onClick={() => setMenu(true)}
            />
            <div className="brand-mobile">
              <Brand />
            </div>
            <div className="workspace-name">
              <Leaf size={18} />
              <span>Gestão de café</span>
            </div>
            <div className="top-actions">
              <span className="unit">
                <Scale size={17} />1 saca = 60 kg
              </span>
              <IconBtn label="Atualizar dados" icon={RefreshCw} onClick={refresh} disabled={syncing} />
              <button
                className="icon-button alert"
                aria-label={overdue ? overdue + " contas vencidas" : "Ver vencimentos"}
                title={overdue ? "Ver contas vencidas" : "Ver contas em aberto"}
                onClick={() => go("financeiro", overdue ? { status: "late" } : {})}
              >
                <Bell size={19} />
                {overdue > 0 && <span>{overdue}</span>}
              </button>
            </div>
          </header>
          <main className="content">
            {problem && (
              <div className="problem" role="alert">
                <span>{problem} Os saldos podem estar desatualizados.</span>
                <button className="link" onClick={refresh}>
                  Atualizar
                </button>
              </div>
            )}
            {page === "painel" ? (
              <Dashboard
                model={model}
                month={month || today().slice(0, 7)}
                setMonth={setMonth}
                open={open}
                go={go}
              />
            ) : (
              <ListPage
                key={page + JSON.stringify(preset)}
                page={page}
                model={model}
                open={open}
                preset={preset}
              />
            )}
          </main>
        </div>
      </div>
      {DialogBody && (
        <DialogBody
          key={dialog.kind + String(dialog.id)}
          {...dialog}
          model={model}
          open={open}
          close={close}
          send={send}
          error={error}
          busy={busy}
          print={print}
        />
      )}
      {dialog?.kind === "account" && (
        <Modal title="Acesso ao sistema" icon={UserRound} close={close}>
          <div className="modal-body">
            <Brand />
            <p className="body-text">
              {state.session.mode === "sites"
                ? "Acesso privado pela sua conta do ChatGPT."
                : "Acesso de administrador da CCCAFE."}
            </p>
            {error && <div className="error">{error}</div>}
          </div>
          <div className="modal-footer">
            <div className="footer-row">
              {state.session.mode === "sites" ? (
                <a className="btn" target="_top" href={state.session.signout}>
                  <LogOut size={17} />
                  Sair
                </a>
              ) : (
                <Btn onClick={signout} icon={LogOut}>
                  Sair da conta
                </Btn>
              )}
              <Btn onClick={close} variant="primary">
                Fechar
              </Btn>
            </div>
          </div>
        </Modal>
      )}
      {notice && (
        <div className="toast" role="status">
          <CheckCircle2 size={20} />
          {notice}
        </div>
      )}
      {printId && model.byId.has(printId) && <Printable deal={model.byId.get(printId)} model={model} />}
    </>
  );
}
