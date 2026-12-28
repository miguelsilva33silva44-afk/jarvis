// JARVIS MOBILE, Fase 7: rotinas, tarefas e atalhos.
const Guardado = {
  ler(chave, vazio) { try { return JSON.parse(MemoryManager.ler(chave)) || vazio; } catch { return vazio; } },
  gravar(chave, valor) { MemoryManager.gravar(chave, JSON.stringify(valor)); }
};
const simples = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/^jarvis[, ]*/, '').replace(/[.!?]+$/, '').trim();

function dizer(texto, resposta) {
  MessageManager.mostrar(texto, 'user');
  MessageManager.mostrar(resposta, 'model');
  VoiceManager.calar();
  if ($('falar').checked) VoiceManager.falarAparelho(resposta);
}

let rodando = false;
const envioBase = $('form').onsubmit;

async function executarRotina(passos) {
  rodando = true;
  for (const passo of passos) {
    $('msg').value = passo;
    await $('form').onsubmit({ preventDefault() {} });
    await new Promise(r => setTimeout(r, 1500));
  }
  rodando = false;
}

function automacao(texto) {
  const t = simples(texto);
  const original = texto.trim().replace(/^jarvis[, ]*/i, '').replace(/[.!?]+$/, '');
  const rotinas = Guardado.ler('rotinas', {});
  const tarefas = Guardado.ler('tarefas', []);
  let m;

  // Rotinas
  if ((m = original.match(/^(?:crie|criar) (?:a |uma )?rotina (.+?)(?::| com )\s*(.+)$/i))) {
    const passos = m[2].split(/;|,? e depois |,? depois /i).map(p => p.trim()).filter(Boolean).slice(0, 8);
    rotinas[simples(m[1])] = passos;
    Guardado.gravar('rotinas', rotinas);
    return 'Rotina ' + m[1] + ' criada com ' + passos.length + ' passo(s). Para usar, diga: rotina ' + m[1] + '.';
  }
  if (/^(minhas|quais( sao)? (as )?minhas) rotinas$/.test(t)) {
    const l = Object.entries(rotinas).map(([n, p]) => '\n• ' + n + ': ' + p.join(', depois '));
    return l.length ? 'Rotinas:' + l.join('') : 'Nenhuma rotina criada, senhor.';
  }
  if ((m = t.match(/^apague a rotina (.+)$/)) && rotinas[m[1]]) {
    if (!confirm('Apagar a rotina ' + m[1] + '?')) return 'Rotina mantida, senhor.';
    delete rotinas[m[1]];
    Guardado.gravar('rotinas', rotinas);
    return 'Rotina apagada, senhor.';
  }
  const nome = t.replace(/^(execute |inicie )?(a )?rotina /, '');
  if (!rodando && Object.hasOwn(rotinas, nome)) {
    setTimeout(() => executarRotina(rotinas[nome]), 300);
    return 'Iniciando a rotina ' + nome + ', senhor.';
  }

  // Tarefas
  if ((m = original.match(/^(?:adicione|anote|nova) (?:a )?tarefa:? (.+)$/i))) {
    Guardado.gravar('tarefas', [...tarefas, m[1]]);
    return 'Tarefa anotada, senhor.';
  }
  if (/^(minhas tarefas|quais (sao )?(as )?minhas tarefas)( pendentes)?$|^tarefas pendentes$/.test(t))
    return tarefas.length ? 'Tarefas pendentes:' + tarefas.map((x, i) => '\n' + (i + 1) + '. ' + x).join('') : 'Nenhuma tarefa pendente, senhor.';
  if ((m = t.match(/^(?:conclui|concluir|apague) a tarefa (\d+)$/))) {
    const i = m[1] - 1;
    if (!tarefas[i]) return 'Não encontrei essa tarefa, senhor.';
    Guardado.gravar('tarefas', tarefas.filter((_, j) => j !== i));
    return 'Tarefa concluída: ' + tarefas[i] + '.';
  }

  // Atalhos. Mensagem: confirma aqui e o envio final é do senhor.
  if ((m = original.match(/^(?:mande|envie|escreva) (?:uma )?mensagem(?: no whatsapp)?(?: dizendo|:)? (.+)$/i))) {
    if (!confirm('Abrir o WhatsApp com esta mensagem?\n\n' + m[1])) return 'Cancelado, senhor.';
    setTimeout(() => location.href = 'https://wa.me/?text=' + encodeURIComponent(m[1]), 500);
    return 'Escolha o contato e toque em enviar, senhor.';
  }
  if ((m = original.match(/^(?:pesquise|procure)(?: por| sobre)? (.+)$/i))) {
    setTimeout(() => location.href = 'https://www.google.com/search?q=' + encodeURIComponent(m[1]), 500);
    return 'Pesquisando, senhor.';
  }
  if ((m = original.match(/^(?:navegue até|me leve (?:até|para)|rota para) (.+)$/i))) {
    setTimeout(() => location.href = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(m[1]), 500);
    return 'Abrindo a rota, senhor.';
  }
  return null;
}

$('form').onsubmit = e => {
  e.preventDefault();
  const texto = $('msg').value;
  const resposta = ocupado || !texto.trim() ? null : automacao(texto);
  if (!resposta) return envioBase(e);
  $('msg').value = '';
  dizer(texto.trim(), resposta);
};
