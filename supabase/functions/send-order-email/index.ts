import { createClient } from "npm:@supabase/supabase-js@2";

const SALES_EMAIL = "vendasfestisland@gmail.com";
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

function escapeHtml(value: unknown) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: CORS_HEADERS });
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const authorization = request.headers.get("Authorization");
  if (!authorization) return json({ error: "unauthorized" }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const resendApiKey = Deno.env.get("RESEND_API_KEY");
  if (!supabaseUrl || !supabaseAnonKey) return json({ error: "supabase_not_configured" }, 500);
  if (!resendApiKey) return json({ error: "email_not_configured" }, 503);

  let orderId = "";
  try {
    const body = await request.json();
    orderId = String(body?.order_id ?? "");
  } catch {
    return json({ error: "invalid_json" }, 400);
  }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(orderId)) {
    return json({ error: "invalid_order_id" }, 400);
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) return json({ error: "unauthorized" }, 401);

  const [{ data: order, error: orderError }, { data: profile }] = await Promise.all([
    supabase.from("orders").select("id,customer_name,customer_cnpj,notes,submitted_at").eq("id", orderId).single(),
    supabase.from("profiles").select("full_name,email,phone,company_name,requested_account_type").eq("id", userData.user.id).maybeSingle(),
  ]);
  if (orderError || !order) return json({ error: "order_not_found" }, 404);

  const { data: items, error: itemsError } = await supabase
    .from("order_items")
    .select("product_name,product_code,size,quantity")
    .eq("order_id", orderId)
    .order("id");
  if (itemsError || !items?.length) return json({ error: "order_items_not_found" }, 404);

  const orderCode = order.id.slice(0, 8).toUpperCase();
  const submittedAt = new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(order.submitted_at));
  const itemRows = items.map((item) => `
    <tr>
      <td style="padding:10px;border-bottom:1px solid #e7ebe8">${escapeHtml(item.product_code || "—")}</td>
      <td style="padding:10px;border-bottom:1px solid #e7ebe8">${escapeHtml(item.product_name)}</td>
      <td style="padding:10px;border-bottom:1px solid #e7ebe8">${escapeHtml(item.size || "—")}</td>
      <td style="padding:10px;border-bottom:1px solid #e7ebe8;text-align:center">${escapeHtml(item.quantity)}</td>
    </tr>`).join("");
  const totalPieces = items.reduce((total, item) => total + Number(item.quantity || 0), 0);
  const textItems = items.map((item) => `${item.product_code || "—"} | ${item.product_name} | Tam.: ${item.size || "—"} | Qtd.: ${item.quantity}`).join("\n");
  const from = Deno.env.get("ORDER_EMAIL_FROM") || "Fest Island <onboarding@resend.dev>";

  const resendResponse = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${resendApiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `festisland-order/${order.id}`,
    },
    body: JSON.stringify({
      from,
      to: [SALES_EMAIL],
      reply_to: profile?.email || userData.user.email,
      subject: `Novo pedido Fest Island ${orderCode} — ${order.customer_name || "Cliente"}`,
      text: `NOVO PEDIDO FEST ISLAND ${orderCode}\nEnviado em: ${submittedAt}\nCliente: ${order.customer_name || "—"}\nCNPJ: ${order.customer_cnpj || "—"}\nRepresentante/lojista: ${profile?.full_name || "—"}\nEmpresa: ${profile?.company_name || "—"}\nContato: ${profile?.phone || "—"}\n\nITENS (${totalPieces} peças)\n${textItems}\n\nObservações: ${order.notes || "—"}`,
      html: `<div style="font-family:Arial,sans-serif;color:#17221c;max-width:760px;margin:auto">
        <div style="padding:22px;border-radius:18px 18px 0 0;background:linear-gradient(90deg,#007c47,#00b968);color:#fff">
          <h1 style="margin:0;font-size:24px">Novo pedido Fest Island ${escapeHtml(orderCode)}</h1>
          <p style="margin:7px 0 0">Enviado em ${escapeHtml(submittedAt)}</p>
        </div>
        <div style="padding:22px;border:1px solid #e7ebe8;border-top:0">
          <h2 style="font-size:18px">Cliente</h2>
          <p><b>Razão social:</b> ${escapeHtml(order.customer_name || "—")}<br><b>CNPJ:</b> ${escapeHtml(order.customer_cnpj || "—")}</p>
          <h2 style="font-size:18px">Responsável pelo pedido</h2>
          <p><b>Nome:</b> ${escapeHtml(profile?.full_name || "—")}<br><b>Empresa:</b> ${escapeHtml(profile?.company_name || "—")}<br><b>Perfil:</b> ${escapeHtml(profile?.requested_account_type || "—")}<br><b>Contato:</b> ${escapeHtml(profile?.phone || "—")} / ${escapeHtml(profile?.email || userData.user.email || "—")}</p>
          <h2 style="font-size:18px">Itens — ${escapeHtml(totalPieces)} peças</h2>
          <table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr style="background:#fff4bb"><th style="padding:10px;text-align:left">Código</th><th style="padding:10px;text-align:left">Produto</th><th style="padding:10px;text-align:left">Tamanho</th><th style="padding:10px">Qtd.</th></tr></thead><tbody>${itemRows}</tbody></table>
          <h2 style="font-size:18px">Observações</h2><p style="white-space:pre-wrap">${escapeHtml(order.notes || "—")}</p>
        </div>
      </div>`,
    }),
  });

  if (!resendResponse.ok) {
    const resendError = await resendResponse.text();
    console.error("Resend error", resendResponse.status, resendError.slice(0, 300));
    return json({ error: "email_delivery_failed" }, 502);
  }
  return json({ ok: true, recipient: SALES_EMAIL });
});

