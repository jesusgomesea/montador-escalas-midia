// Arquivo de agenda (.ics, iCalendar) com as escalas do voluntário. Funções puras (testadas).
// Abre no Google Agenda, no calendário do iPhone e no Outlook sem precisar de conta extra.

export type ItemAgenda = {
  uid: string; // estável: o mesmo culto/vaga atualiza o compromisso em vez de duplicar
  titulo: string;
  descricao: string;
  data: string; // AAAA-MM-DD
  turno: string; // texto livre do culto ("19h", "1º turno - 8h30"...): a hora é lida daqui, se houver
};

/** Lê a hora do turno: "19h", "8h30", "19:30", "às 9 h". Sem hora reconhecível → null (compromisso do dia todo). */
export function horaDoTurno(turno: string): { h: number; m: number } | null {
  const t = turno.toLowerCase();
  const casou = t.match(/(\d{1,2})\s*(?:h|:)\s*(\d{2})?/);
  if (!casou) return null;
  const h = Number(casou[1]);
  const m = casou[2] ? Number(casou[2]) : 0;
  if (h > 23 || m > 59) return null;
  return { h, m };
}

// Texto do iCalendar: escapar \ ; , e quebras de linha; dobrar linhas longas (75 octetos).
const escapar = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
function dobrar(linha: string): string {
  const partes: string[] = [];
  let atual = "";
  for (const ch of linha) {
    if (new TextEncoder().encode(atual + ch).length > 73) {
      partes.push(atual);
      atual = " " + ch;
    } else atual += ch;
  }
  partes.push(atual);
  return partes.join("\r\n");
}

const doisDigitos = (n: number) => String(n).padStart(2, "0");
const compacta = (iso: string) => iso.replace(/-/g, "");

/** Monta o .ics. A hora fica "flutuante" (sem fuso): o celular mostra no horário local, que é o da igreja. */
export function gerarIcs(itens: ItemAgenda[], agora = new Date()): string {
  const carimbo = agora.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const linhas = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Midia IBN Teresina//Escala//PT-BR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:Minha escala - Mídia IBN"];
  for (const it of itens) {
    const hora = horaDoTurno(it.turno);
    linhas.push("BEGIN:VEVENT", `UID:${it.uid}@midia-ibn`, `DTSTAMP:${carimbo}`);
    if (hora) {
      const inicio = `${compacta(it.data)}T${doisDigitos(hora.h)}${doisDigitos(hora.m)}00`;
      const fimH = Math.min(hora.h + 2, 23);
      linhas.push(`DTSTART:${inicio}`, `DTEND:${compacta(it.data)}T${doisDigitos(fimH)}${doisDigitos(hora.m)}00`);
      // Lembrete 2 horas antes.
      linhas.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${escapar(it.titulo)}`, "TRIGGER:-PT2H", "END:VALARM");
    } else {
      const [a, m, d] = it.data.split("-").map(Number);
      const seguinte = new Date(Date.UTC(a, m - 1, d + 1)).toISOString().slice(0, 10);
      linhas.push(`DTSTART;VALUE=DATE:${compacta(it.data)}`, `DTEND;VALUE=DATE:${compacta(seguinte)}`);
    }
    linhas.push(`SUMMARY:${escapar(it.titulo)}`, `DESCRIPTION:${escapar(it.descricao)}`, "END:VEVENT");
  }
  linhas.push("END:VCALENDAR");
  return linhas.map(dobrar).join("\r\n") + "\r\n";
}
