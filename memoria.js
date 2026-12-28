// JARVIS MOBILE, Fase 6: memória autorizada. Só guarda o que o senhor pedir.
const Preferencias = {
  lista() { try { return JSON.parse(MemoryManager.ler('fatos')) || []; } catch { return []; } },
  salvar(l) { MemoryManager.gravar('fatos', JSON.stringify(l)); this.desenhar(); },
  desenhar() {
    const caixa = $('fatos');
    caixa.textContent = this.lista().length ? '' : 'Nada memorizado ainda.';
    this.lista().forEach((fato, i) => {
      const p = document.createElement('p'), b = document.createElement('button');
      p.textContent = fato + ' ';
      b.type = 'button';
      b.textContent = 'Apagar';
      b.onclick = () => this.salvar(this.lista().filter((_, j) => j !== i));
      p.appendChild(b);
      caixa.appendChild(p);
    });
  }
};

$('ajustes').insertAdjacentHTML('beforeend',
  '<h2 style="margin-top:16px">O que sei sobre o senhor</h2><small>Enviado à IA junto com as perguntas.</small><div id="fatos"></div>');
Preferencias.desenhar();

// Os fatos vão junto de cada pergunta (20 mensagens no máximo).
ContextManager.montar = (mensagens, texto) => {
  const fatos = Preferencias.lista();
  const memoria = fatos.length ? [
    { role: 'user', text: 'Informações que autorizei você a lembrar sobre mim (use só quando for útil):\n- ' + fatos.join('\n- ') },
    { role: 'model', text: 'Entendido, senhor.' }
  ] : [];
  return [...memoria, ...mensagens.slice(-16), { role: 'user', text: texto }];
};

function comandoMemoria(texto) {
  const t = texto.trim().replace(/^jarvis[, ]*/i, '').replace(/[.!?]+$/, '');
  let m;
  if ((m = t.match(/^(?:lembre(?:-se)?(?: de)? que|memorize que|guarde que|me chame de)\s+(.+)/i))) {
    const fato = /^me chame/i.test(t) ? 'Quero ser chamado de ' + m[1] : m[1];
    if (/senha|cart[aã]o|cpf|chave/i.test(fato)) return 'Por segurança, não memorizo senhas, documentos ou cartões, senhor.';
    if (Preferencias.lista().length >= 40) return 'Minha memória está cheia, senhor. Apague algo nos ajustes.';
    Preferencias.salvar([...Preferencias.lista(), fato.slice(0, 200)]);
    return 'Memorizado, senhor.';
  }
  if (/^o que (voc[eê] )?(sabe|lembra) (sobre|de) mim$/i.test(t)) {
    const l = Preferencias.lista();
    return l.length ? 'Eis o que memorizei:\n• ' + l.join('\n• ') : 'Ainda não memorizei nada, senhor.';
  }
  if (/^(esque[cç]a|apague) (tudo( sobre mim)?|(a )?(sua )?mem[oó]ria)$/i.test(t)) {
    if (!confirm('Apagar tudo o que o Jarvis memorizou?')) return 'Mantive a memória, senhor.';
    Preferencias.salvar([]);
    return 'Memória apagada, senhor.';
  }
  return null;
}

const envioAnterior = $('form').onsubmit;
$('form').onsubmit = e => {
  e.preventDefault();
  const texto = $('msg').value;
  const resposta = ocupado ? null : comandoMemoria(texto);
  if (!resposta) return envioAnterior(e);
  $('msg').value = '';
  MessageManager.mostrar(texto.trim(), 'user');
  MessageManager.mostrar(resposta, 'model');
  VoiceManager.calar();
  if ($('falar').checked) VoiceManager.falarAparelho(resposta);
};
