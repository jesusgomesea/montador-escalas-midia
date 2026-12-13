import { test } from "node:test";
import assert from "node:assert/strict";
import { acoes, normalizarPermissoes, permissoesDe, pode } from "./permissoes.ts";

test("padrão: voluntário só vê a própria escala; líder não gerencia contas", () => {
  assert.equal(pode("voluntario", "pessoal", "disponibilidade"), true);
  assert.equal(pode("voluntario", "pessoal", "troca"), true);
  assert.equal(pode("voluntario", "escala", "ver"), false);
  assert.equal(pode("voluntario", "usuario", "ver"), false);
  assert.equal(pode("lider", "escala", "trocar"), true);
  assert.equal(pode("lider", "usuario", "ver"), false);
});

test("ajustes do Admin: podem dar Contas, sempre incluem 'ver' e ignoram ações inventadas", () => {
  const p = normalizarPermissoes({
    usuario: ["ver", "criar", "editar"],
    escala: ["publicar", "voar"],
    pessoal: "tudo",
    inventado: ["ver"],
  });
  assert.deepEqual(p, { usuario: ["ver", "criar", "editar"], escala: ["ver", "publicar"] });
  assert.equal(pode({ permissoes: p }, "usuario", "criar"), true);
  assert.equal(pode({ permissoes: p }, "usuario", "bloquear"), false);
  assert.equal(pode({ permissoes: p }, "escala", "ver"), true);
  assert.deepEqual(normalizarPermissoes(null), {});
});

test("permissoesDe: Admin tem tudo mesmo com ajuste; sem ajuste vale o padrão", () => {
  const config = { lider: { escala: ["ver"] }, voluntario: {} } as never;
  assert.equal(permissoesDe("admin", config), acoes);
  assert.deepEqual(permissoesDe("lider", config), { escala: ["ver"] });
  assert.equal(pode({ permissoes: permissoesDe("lider", config) }, "escala", "editar"), false);
  // voluntário com tudo desmarcado fica sem nada
  assert.deepEqual(permissoesDe("voluntario", config), {});
  // sem arquivo de ajuste: padrão
  assert.equal(pode({ permissoes: permissoesDe("lider", null) }, "escala", "fechar"), true);
});
