// Tarefa diária do Netlify: 12h UTC = 9h em Teresina. Só acorda o portal, que decide quem lembrar.
// A senha do dia é a mesma conta de autorizacaoLembretes() em src/lib/dados/notificacoes.ts.
import { createHmac } from "node:crypto";

export default async function lembretes() {
  const dia = new Date().toISOString().slice(0, 10);
  const senha = createHmac("sha256", process.env.SESSAO_SECRET).update(`lembretes:${dia}`).digest("base64url");
  const r = await fetch(`${process.env.URL}/api/lembretes`, { method: "POST", headers: { authorization: `Bearer ${senha}` } });
  const corpo = await r.text();
  if (!r.ok) throw new Error(`Lembretes: ${r.status} ${corpo.slice(0, 200)}`);
  console.log("Lembretes:", corpo);
}

export const config = { schedule: "0 12 * * *" };
