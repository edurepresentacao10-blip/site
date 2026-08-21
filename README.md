# Fest Island Fantasias

Catálogo comercial 2026 da Fest Island, criado a partir das linhas Dia a Dia,
Halloween, Natal e Festas Juninas.

## O que já funciona

- vitrine pública com 269 produtos e sem preços;
- busca por nome ou código e filtros por coleção;
- montagem de pedido com tamanho e quantidade;
- cadastro de lojista ou representante com CNPJ e inscrição estadual;
- login por e-mail e senha;
- envio do pedido para o Supabase após aprovação comercial;
- regras de acesso que isolam os dados de cada usuário.

## Serviços

- Supabase: autenticação, perfis, aprovação e pedidos;
- Vercel: publicação principal do projeto Next.js;
- OpenAI Sites: prévia privada e publicação alternativa;
- GitHub: versionamento e ligação com a Vercel.

## Configuração

Copie `.env.example` para `.env.local` e preencha a URL e a chave publicável
do Supabase. Nunca use uma chave `service_role` no navegador.

## Comandos

- `pnpm dev`: desenvolvimento com Next.js;
- `pnpm build`: build para Vercel;
- `pnpm build:sites`: build para OpenAI Sites;
- `pnpm test:sites`: valida o HTML publicado e o catálogo.

O esquema aplicado no Supabase está documentado em `supabase/schema.sql`.
