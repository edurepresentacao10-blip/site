"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { getSupabaseBrowserClient } from "./lib/supabase";

type Product = {
  id: string; name: string; collection: string; collectionLabel: string;
  codes: string; sizes: string; details: string; image: string; sourcePage: number;
};
type CartItem = Product & { quantity: number; size: string };
type Profile = { full_name: string; status: string; access_role: string; requested_account_type: string };
type AccountType = "lojista" | "representante";

const SALES_EMAIL = "vendasfestisland@gmail.com";
const AUTH_REDIRECT_URL = "https://festisland.com.br/";
const WHATSAPP_URL = "https://wa.me/5511945156313?text=Ol%C3%A1%2C%20gostaria%20de%20falar%20com%20a%20Fest%20Island.";

const collections = [
  { id: "todos", label: "Todos", note: "Catálogo completo", tone: "green" },
  { id: "dia-a-dia", label: "Dia a dia", note: "Clássicos o ano inteiro", tone: "blue" },
  { id: "junino", label: "Festas juninas", note: "O melhor do arraiá", tone: "yellow" },
  { id: "halloween", label: "Halloween", note: "Sustos e personagens", tone: "purple" },
  { id: "natal", label: "Natal", note: "Magia para celebrar", tone: "red" },
];

function codeSummary(value: string) {
  return value.replace(/^C[ÓO]D(?:\.\s*ADT)?\.?\s*:?\s*/i, "").replace(/\s+/g, " ").trim();
}
function sizeSummary(value: string) {
  return value.replace(/^TAMANHOS?\s*:\s*/i, "").replace(/\s+/g, " ").trim() || "Grade sob consulta";
}
function cnpjDigits(value: string) { return value.replace(/\D/g, "").slice(0, 14); }
function formatCnpj(value: string) {
  return cnpjDigits(value).replace(/^(\d{2})(\d)/, "$1.$2").replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d)/, ".$1/$2").replace(/(\d{4})(\d)/, "$1-$2");
}

export default function CatalogApp({ products }: { products: Product[] }) {
  const [query, setQuery] = useState("");
  const [collection, setCollection] = useState("todos");
  const [visibleCount, setVisibleCount] = useState(24);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [preferredAccountType, setPreferredAccountType] = useState<AccountType | undefined>();
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [sessionEmail, setSessionEmail] = useState("");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [toast, setToast] = useState("");

  useEffect(() => {
    const stored = window.localStorage.getItem("festisland-cart");
    if (stored) { try { setCart(JSON.parse(stored)); } catch { /* invalid local draft */ } }
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSessionEmail(data.session?.user.email || "");
      if (data.session?.user.id) loadProfile(data.session.user.id);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setSessionEmail(session?.user.email || "");
      if (session?.user.id) loadProfile(session.user.id); else setProfile(null);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => { window.localStorage.setItem("festisland-cart", JSON.stringify(cart)); }, [cart]);
  useEffect(() => { setVisibleCount(24); }, [query, collection]);

  async function loadProfile(userId: string) {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    const { data } = await supabase.from("profiles").select("full_name,status,access_role,requested_account_type").eq("id", userId).maybeSingle();
    setProfile(data as Profile | null);
  }

  const filtered = useMemo(() => {
    const needle = query.toLocaleLowerCase("pt-BR").trim();
    return products.filter((product) => {
      const matchesCollection = collection === "todos" || product.collection === collection;
      const haystack = [product.name, product.codes, product.collectionLabel].join(" ").toLocaleLowerCase("pt-BR");
      return matchesCollection && (!needle || haystack.includes(needle));
    });
  }, [products, query, collection]);
  const counts = useMemo(() => {
    const result: Record<string, number> = { todos: products.length };
    for (const product of products) result[product.collection] = (result[product.collection] || 0) + 1;
    return result;
  }, [products]);
  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);

  function addProduct(product: Product) {
    setCart((current) => {
      const matchIndex = current.findIndex((item) => item.id === product.id && item.size === "");
      return matchIndex >= 0
        ? current.map((item, index) => index === matchIndex ? { ...item, quantity: item.quantity + 1 } : item)
        : [...current, { ...product, quantity: 1, size: "" }];
    });
    setToast(product.name + " foi adicionado ao pedido.");
    window.setTimeout(() => setToast(""), 2600);
  }
  function updateItem(index: number, patch: Partial<CartItem>) {
    setCart((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item));
  }
  function startCheckout() {
    if (!sessionEmail) { setCartOpen(false); openAuth(); setToast("Entre para enviar o pedido à fábrica."); return; }
    if (profile?.status !== "approved") { setCartOpen(false); openAuth(); setToast("Seu cadastro precisa ser aprovado antes do primeiro pedido."); return; }
    setCartOpen(false); setCheckoutOpen(true);
  }
  function openAuth(accountType?: AccountType) {
    setPreferredAccountType(accountType);
    setAuthOpen(true);
  }
  async function signOut() {
    await getSupabaseBrowserClient()?.auth.signOut();
    setToast("Você saiu da sua conta.");
  }

  return (
    <main>
      {toast && <div className="toast" role="status">{toast}</div>}
      <div className="access-strip"><span>Catálogo público sem preços.</span><span className="access-strip__detail">Valores e pedidos disponíveis após identificação.</span></div>
      <header className="site-header shell">
        <a className="brand" href="#inicio" aria-label="Fest Island - início"><img src="/logo-festisland.png" alt="Fest Island Fantasias" /></a>
        <nav aria-label="Navegação principal"><a href="#catalogo">Catálogo</a><a href="#colecoes">Coleções</a><a href="#como-funciona">Como funciona</a></nav>
        <div className="header-actions">
          {sessionEmail ? <button className="account-button" onClick={signOut} type="button"><span>{profile?.full_name?.charAt(0) || sessionEmail.charAt(0)}</span><b>{profile?.full_name || "Minha conta"}</b></button> : <button className="button button--ghost" onClick={() => openAuth()} type="button">Entrar</button>}
          <button className="button button--dark cart-button" onClick={() => setCartOpen(true)} type="button">Pedido <span>{totalItems}</span></button>
        </div>
      </header>

      <section className="hero shell" id="inicio">
        <div className="hero-copy">
          <div className="eyebrow"><span /> Catálogo 2026</div><h1>Fantasias que fazem a festa acontecer.</h1>
          <p>Encontre modelos para o ano inteiro, organize sua seleção e envie o pedido diretamente à Fest Island.</p>
          <div className="hero-actions"><a className="button button--yellow" href="#catalogo">Explorar catálogo <span>→</span></a><div className="commercial-access"><button className="text-link text-link--representative" onClick={() => openAuth("representante")} type="button">Sou representante <span>↗</span></button><button className="text-link text-link--retailer" onClick={() => openAuth("lojista")} type="button">Sou lojista <span>↗</span></button></div></div>
          <div className="hero-proof"><strong>{products.length}</strong><span>itens organizados em quatro coleções sazonais</span></div>
        </div>
        <div className="hero-visual" aria-label="Seleção de fantasias Fest Island">
          <div className="hero-orbit hero-orbit--one" /><div className="hero-orbit hero-orbit--two" />
          <div className="hero-product hero-product--main"><span className="hero-product__tag">Destaque</span><img src={products[0].image} alt={products[0].name} /></div>
          <div className="hero-product hero-product--small hero-product--top"><img src={products[26].image} alt={products[26].name} /></div>
          <div className="hero-product hero-product--small hero-product--bottom"><img src={products[180].image} alt={products[180].name} /></div>
          <div className="spark spark--pink">✦</div><div className="spark spark--green">✦</div>
        </div>
      </section>

      <section className="collection-section" id="colecoes"><div className="shell">
        <div className="section-heading section-heading--compact"><div><div className="eyebrow eyebrow--dark"><span /> Navegue por ocasião</div><h2>Uma coleção para cada festa</h2></div></div>
        <div className="collection-grid">
          {collections.slice(1).map((item, index) => {
            const samples = products.filter((product) => product.collection === item.id).slice(index, index + 2);
            return <button className={"collection-card collection-card--" + item.tone} key={item.id} onClick={() => { setCollection(item.id); document.querySelector("#catalogo")?.scrollIntoView(); }} type="button">
              <span className="collection-card__count">{counts[item.id]} itens</span><span className="collection-card__copy"><b>{item.label}</b><small>{item.note}</small></span>
              <span className="collection-card__images">{samples.map((sample) => <img src={sample.image} alt="" key={sample.id} />)}</span><span className="collection-card__arrow">↗</span>
            </button>;
          })}
        </div>
      </div></section>

      <section className="catalog-section" id="catalogo"><div className="shell">
        <div className="section-heading"><div><div className="eyebrow eyebrow--dark"><span /> Catálogo completo</div><h2>Escolha sua próxima fantasia</h2></div><p className="catalog-note">Fotos e informações atualizadas dos catálogos de 2026. Os valores são exibidos somente para cadastros aprovados.</p></div>
        <div className="catalog-toolbar">
          <label className="search-field"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Busque por nome ou código" aria-label="Buscar no catálogo" /></label>
          <div className="filter-pills" aria-label="Filtrar coleção">{collections.map((item) => <button className={collection === item.id ? "active" : ""} onClick={() => setCollection(item.id)} type="button" key={item.id}>{item.label}<span>{counts[item.id]}</span></button>)}</div>
        </div>
        <p className="results-count">{filtered.length} produtos encontrados</p>
        <div className="product-grid">{filtered.slice(0, visibleCount).map((product) => <article className="product-card" key={product.id}>
          <div className="product-card__image"><img src={product.image} alt={product.name} loading="lazy" /><button type="button" onClick={() => addProduct(product)} aria-label={"Adicionar " + product.name + " ao pedido"}>+</button></div>
          <div className="product-card__content"><span>{product.collectionLabel}</span><h3>{product.name}</h3><p className="product-code">Cód. {codeSummary(product.codes) || "sob consulta"}</p><p>{sizeSummary(product.sizes)}</p></div>
        </article>)}</div>
        {visibleCount < filtered.length && <button className="button button--outline load-more" onClick={() => setVisibleCount((count) => count + 24)} type="button">Carregar mais produtos</button>}
        {!filtered.length && <div className="empty-state"><b>Nenhum produto encontrado</b><p>Tente outro nome, código ou coleção.</p></div>}
      </div></section>

      <section className="how-section" id="como-funciona"><div className="shell how-grid">
        <div><div className="eyebrow"><span /> Pedido simples</div><h2>Da escolha até a fábrica em poucos passos.</h2><p>O catálogo fica aberto para consulta. O envio de pedidos e os valores são reservados a cadastros comerciais aprovados.</p></div>
        <ol><li><span>01</span><div><b>Explore o catálogo</b><p>Pesquise modelos, códigos e coleções sem precisar entrar.</p></div></li><li><span>02</span><div><b>Monte sua seleção</b><p>Adicione itens, informe tamanhos e quantidades.</p></div></li><li><span>03</span><div><b>Identifique sua empresa</b><p>Entre como representante ou cadastre seu CNPJ de lojista.</p></div></li><li><span>04</span><div><b>Envie à Fest Island</b><p>O pedido chega organizado para conferência da fábrica.</p></div></li></ol>
      </div></section>
      <section className="business-cta"><div className="shell"><div><span>Venda com a Fest Island</span><h2>Representante ou lojista?</h2><p>Acesse seu canal exclusivo para consultar condições comerciais e enviar pedidos.</p></div><button className="button button--yellow" onClick={() => openAuth()} type="button">Acessar área comercial <span>→</span></button></div></section>
      <footer><div className="shell footer-grid"><div className="footer-brand"><img src="/logo-festisland.png" alt="Fest Island Fantasias" /><p>Catálogo de fantasias para lojistas e representantes.</p></div><address><b>Fest Island Fantasias</b><span>Rua José Félix Alves Pacheco, 323</span><span>Vila Serralheiro</span></address><div className="footer-contact"><a href={"mailto:" + SALES_EMAIL}>{SALES_EMAIL}</a><a href="tel:+5511945156313">(11) 94515-6313</a><a className="footer-whatsapp" href={WHATSAPP_URL} target="_blank" rel="noreferrer">Conversar pelo WhatsApp <span>↗</span></a></div><span className="footer-copyright">© 2026 Fest Island Fantasias</span></div></footer>
      <a className="whatsapp-float" href={WHATSAPP_URL} target="_blank" rel="noreferrer" aria-label="Conversar com a Fest Island pelo WhatsApp"><span aria-hidden="true">WA</span><b>WhatsApp</b></a>

      {cartOpen && <CartDrawer cart={cart} onClose={() => setCartOpen(false)} onChange={updateItem} onRemove={(index) => setCart((current) => current.filter((_item, itemIndex) => itemIndex !== index))} onCheckout={startCheckout} />}
      {authOpen && <AuthModal email={sessionEmail} profile={profile} initialAccountType={preferredAccountType} onClose={() => setAuthOpen(false)} onAuthenticated={(message) => { setToast(message); setAuthOpen(false); }} />}
      {checkoutOpen && <CheckoutModal cart={cart} onClose={() => setCheckoutOpen(false)} onSuccess={(message) => { setCart([]); setCheckoutOpen(false); setToast(message); }} />}
    </main>
  );
}

function ModalShell({ title, subtitle, onClose, children }: { title: string; subtitle?: string; onClose: () => void; children: React.ReactNode }) {
  return <div className="modal-backdrop" onMouseDown={onClose}><section className="modal-card" onMouseDown={(event) => event.stopPropagation()} role="dialog" aria-modal="true" aria-label={title}><button className="modal-close" onClick={onClose} type="button">×</button><div className="modal-heading"><img src="/logo-festisland.png" alt="" /><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{children}</section></div>;
}

function AuthModal({ email, profile, initialAccountType, onClose, onAuthenticated }: { email: string; profile: Profile | null; initialAccountType?: AccountType; onClose: () => void; onAuthenticated: (message: string) => void }) {
  const [mode, setMode] = useState<"login" | "register">(initialAccountType ? "register" : "login");
  const [accountType, setAccountType] = useState<AccountType>(initialAccountType || "lojista");
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  if (email) return <ModalShell title="Sua área comercial" subtitle={email} onClose={onClose}><div className={"approval-status approval-status--" + (profile?.status || "pending")}><span>{profile?.status === "approved" ? "✓" : "⌛"}</span><div><b>{profile?.status === "approved" ? "Cadastro aprovado" : "Cadastro em análise"}</b><p>{profile?.status === "approved" ? "Você já pode enviar pedidos à fábrica." : "A Fest Island irá validar seus dados antes de liberar valores e pedidos."}</p></div></div><button className="button button--dark button--wide" onClick={onClose} type="button">Voltar ao catálogo</button></ModalShell>;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setBusy(true);
    const form = new FormData(event.currentTarget); const supabase = getSupabaseBrowserClient();
    if (!supabase) { setError("A conexão comercial ainda não está configurada."); setBusy(false); return; }
    if (mode === "login") {
      const { error: authError } = await supabase.auth.signInWithPassword({ email: String(form.get("email")), password: String(form.get("password")) });
      if (authError) setError("E-mail ou senha não conferem."); else onAuthenticated("Login realizado com sucesso.");
    } else {
      const cnpj = cnpjDigits(String(form.get("cnpj")));
      if (cnpj.length !== 14) { setError("Informe um CNPJ com 14 números."); setBusy(false); return; }
      const { error: authError } = await supabase.auth.signUp({ email: String(form.get("email")), password: String(form.get("password")), options: { emailRedirectTo: AUTH_REDIRECT_URL, data: {
        full_name: String(form.get("full_name")), phone: String(form.get("phone")), company_name: String(form.get("company_name")), trade_name: String(form.get("trade_name")),
        cnpj, state_registration: String(form.get("state_registration")), city: String(form.get("city")), state: String(form.get("state")), requested_account_type: accountType,
      } } });
      if (authError) setError(authError.message.includes("registered") ? "Este e-mail já possui cadastro." : "Não foi possível concluir o cadastro. Revise os dados.");
      else onAuthenticated("Cadastro recebido. Confira seu e-mail para confirmar o acesso.");
    }
    setBusy(false);
  }
  return <ModalShell title={mode === "login" ? "Bem-vindo de volta" : "Solicite acesso comercial"} subtitle={mode === "login" ? "Entre para consultar seu cadastro e enviar pedidos." : "Seus dados serão validados pela equipe Fest Island."} onClose={onClose}>
    <div className="auth-tabs"><button className={mode === "login" ? "active" : ""} onClick={() => setMode("login")} type="button">Entrar</button><button className={mode === "register" ? "active" : ""} onClick={() => setMode("register")} type="button">Novo cadastro</button></div>
    <form className="auth-form" onSubmit={submit}>{mode === "register" && <><div className="account-type"><button className={accountType === "lojista" ? "active" : ""} onClick={() => setAccountType("lojista")} type="button"><b>Lojista</b><span>Empresa com CNPJ</span></button><button className={accountType === "representante" ? "active" : ""} onClick={() => setAccountType("representante")} type="button"><b>Representante</b><span>Canal de vendas</span></button></div><div className="form-grid"><label><span>Nome completo</span><input name="full_name" required /></label><label><span>Telefone</span><input name="phone" required /></label><label className="field-wide"><span>Razão social</span><input name="company_name" required /></label><label><span>Nome fantasia</span><input name="trade_name" /></label><label><span>CNPJ</span><input name="cnpj" required onChange={(event) => event.currentTarget.value = formatCnpj(event.currentTarget.value)} /></label><label><span>Inscrição estadual</span><input name="state_registration" required /></label><label><span>Cidade</span><input name="city" required /></label><label><span>UF</span><input name="state" maxLength={2} required /></label></div></>}
      <label><span>E-mail</span><input type="email" name="email" required /></label><label><span>Senha</span><input type="password" name="password" minLength={8} required /></label>{error && <p className="form-error">{error}</p>}<button className="button button--dark button--wide" disabled={busy} type="submit">{busy ? "Aguarde..." : mode === "login" ? "Entrar na área comercial" : "Enviar cadastro para análise"}</button>
    </form>
  </ModalShell>;
}

function CartDrawer({ cart, onClose, onChange, onRemove, onCheckout }: { cart: CartItem[]; onClose: () => void; onChange: (index: number, patch: Partial<CartItem>) => void; onRemove: (index: number) => void; onCheckout: () => void }) {
  return <div className="drawer-backdrop" onMouseDown={onClose}><aside className="cart-drawer" onMouseDown={(event) => event.stopPropagation()} aria-label="Pedido"><header><div><span>Seu pedido</span><h2>{cart.length ? cart.length + " modelos selecionados" : "Comece sua seleção"}</h2></div><button onClick={onClose} type="button">×</button></header><div className="cart-list">
    {!cart.length && <div className="cart-empty"><span>＋</span><b>Seu pedido está vazio</b><p>Adicione produtos do catálogo para informar tamanhos e quantidades.</p><button className="button button--outline" onClick={onClose} type="button">Explorar catálogo</button></div>}
    {cart.map((item, index) => <article className="cart-item" key={item.id + "-" + index}><img src={item.image} alt="" /><div><span>{item.collectionLabel}</span><h3>{item.name}</h3><p>Cód. {codeSummary(item.codes)}</p><label>Tamanho<input value={item.size} onChange={(event) => onChange(index, { size: event.target.value })} placeholder="Ex.: M" /></label><div className="quantity"><button onClick={() => item.quantity === 1 ? onRemove(index) : onChange(index, { quantity: item.quantity - 1 })} type="button">−</button><b>{item.quantity}</b><button onClick={() => onChange(index, { quantity: item.quantity + 1 })} type="button">+</button></div></div><button className="remove-item" onClick={() => onRemove(index)} type="button">Remover</button></article>)}
  </div>{cart.length > 0 && <footer><p><span>Total de peças</span><b>{cart.reduce((sum, item) => sum + item.quantity, 0)}</b></p><small>Os valores não são exibidos no catálogo público.</small><button className="button button--yellow button--wide" onClick={onCheckout} type="button">Identificar e enviar pedido <span>→</span></button></footer>}</aside></div>;
}

function CheckoutModal({ cart, onClose, onSuccess }: { cart: CartItem[]; onClose: () => void; onSuccess: (message: string) => void }) {
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    const supabase = getSupabaseBrowserClient(); const authResult = await supabase?.auth.getUser(); const user = authResult?.data.user;
    if (!supabase || !user) { setError("Sua sessão expirou. Entre novamente."); setBusy(false); return; }
    const form = new FormData(event.currentTarget);
    const { data: order, error: orderError } = await supabase.from("orders").insert({ user_id: user.id, customer_name: String(form.get("customer_name") || ""), customer_cnpj: cnpjDigits(String(form.get("customer_cnpj") || "")) || null, notes: String(form.get("notes") || ""), status: "submitted" }).select("id").single();
    if (orderError || !order) { setError("Não foi possível enviar. Confirme se seu cadastro já foi aprovado."); setBusy(false); return; }
    const { error: itemError } = await supabase.from("order_items").insert(cart.map((item) => ({ order_id: order.id, product_id: item.id, product_name: item.name, product_code: codeSummary(item.codes), size: item.size || null, quantity: item.quantity })));
    if (itemError) { setError("O pedido foi aberto, mas os itens precisam ser reenviados. Fale com a Fest Island."); setBusy(false); return; }
    const orderCode = order.id.slice(0, 8).toUpperCase();
    const { error: emailError } = await supabase.functions.invoke("send-order-email", { body: { order_id: order.id } });
    onSuccess(emailError
      ? "Pedido " + orderCode + " enviado à fábrica. A cópia por e-mail está pendente de configuração."
      : "Pedido " + orderCode + " enviado à fábrica e copiado para " + SALES_EMAIL + ".");
  }
  return <ModalShell title="Confirmar envio do pedido" subtitle="Revise a identificação do cliente antes de enviar à fábrica." onClose={onClose}><div className="checkout-summary"><span>{cart.length} modelos</span><b>{cart.reduce((sum, item) => sum + item.quantity, 0)} peças</b></div><form className="auth-form" onSubmit={submit}><label><span>Cliente / razão social</span><input name="customer_name" required /></label><label><span>CNPJ do cliente</span><input name="customer_cnpj" onChange={(event) => event.currentTarget.value = formatCnpj(event.currentTarget.value)} /></label><label><span>Observações</span><textarea name="notes" rows={4} placeholder="Condições, prazo, endereço ou observações do pedido" /></label>{error && <p className="form-error">{error}</p>}<button className="button button--yellow button--wide" disabled={busy} type="submit">{busy ? "Enviando..." : "Enviar pedido à Fest Island"}</button></form></ModalShell>;
}
