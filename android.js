// JARVIS MOBILE, Fase 4: só age dentro do aplicativo.
if (window.Android) {
  window.aoOuvir = t => { $('msg').value = t; $('form').requestSubmit(); };
  VoiceManager.ouvir = () => { VoiceManager.calar(); Android.ouvir(); };
  VoiceManager.falarAparelho = t => Android.falar(t, Number($('velocidade').value), Number($('tom').value));
  const calar = VoiceManager.calar.bind(VoiceManager);
  VoiceManager.calar = () => { calar(); Android.calar(); };
  const painel = () => $('bat').textContent = Android.bateria() + '%';
  painel(); setInterval(painel, 60000);

  const anterior = respostaLocal;
  respostaLocal = texto => {
    const t = texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/^jarvis[, ]*/, '').replace(/[?.! ]+$/, '');
    let m;
    if ((m = t.match(/^(?:abra|abre|abrir) (?:as )?(?:configuracoes)(?: d[eo] (wifi|wi-fi|bluetooth|som|tela))?$/))) {
      Android.configuracoes((m[1] || '').replace('-', ''));
      return 'Abrindo as configurações, senhor.';
    }
    if ((m = t.match(/^(?:abra|abre|abrir) (?:o |a )?(?:aplicativo )?(.+)$/))) {
      const nome = Android.abrir(m[1]);
      return nome ? 'Abrindo ' + nome + ', senhor.' : 'Não encontrei o aplicativo ' + m[1] + ', senhor.';
    }
    if ((m = t.match(/^(aumente|aumenta|abaixe|abaixa|diminua|diminui) o volume$/))) {
      Android.volume(m[1].startsWith('aum') ? 1 : -1);
      return 'Volume ajustado, senhor.';
    }
    if ((m = t.match(/^(ligue|liga|acenda|acende|desligue|desliga|apague|apaga) a lanterna$/))) {
      const ligar = !/^(desli|apag)/.test(m[1]);
      return Android.lanterna(ligar) ? 'Lanterna ' + (ligar ? 'ligada' : 'desligada') + ', senhor.' : 'Não consegui usar a lanterna, senhor.';
    }
    if (/^(como esta|quanto de) (a )?bateria$/.test(t)) return 'A bateria está em ' + Android.bateria() + '%, senhor.';
    if (/^quais (sao os )?(meus )?aplicativos( instalados)?$/.test(t)) return 'Aplicativos instalados: ' + Android.apps();
    return anterior(texto);
  };
}

// ---------- Fase 5: agenda, alarmes e notificações ----------
// Estes dados são privados: não entram no histórico nem vão para a IA.
if (window.Android && Android.agenda) {
  const h = ms => new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const dia = mais => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + mais); return d; };
  const eventos = (de, ate) => JSON.parse(Android.agenda(de, ate));
  // Eventos de dia inteiro são gravados em UTC: fica só o que é mesmo daquele dia.
  const doDia = mais => {
    const lista = eventos(dia(mais).getTime(), dia(mais + 1).getTime() - 1);
    return lista && lista.filter(e => !e.d || new Date(e.i).getUTCDate() === dia(mais).getDate());
  };
  const semAcesso = 'Preciso de acesso à agenda, senhor. Permita e repita o pedido.';

  function agendaTexto(mais) {
    const l = doDia(mais), quando = mais ? 'amanhã' : 'hoje';
    if (!l) return semAcesso;
    if (!l.length) return 'Não há compromissos ' + quando + ', senhor.';
    return 'Compromissos de ' + quando + ':' + l.map(e => '\n• ' + (e.d ? 'Dia todo' : h(e.i)) + ': ' + e.t).join('.');
  }
  function livres(mais) {
    const l = doDia(mais);
    if (!l) return semAcesso;
    let cursor = Math.max(dia(mais).setHours(8), Date.now());
    const fim = dia(mais).setHours(22), vagos = [];
    for (const e of l.filter(e => !e.d).concat({ i: fim, f: fim })) {
      const ate = Math.min(e.i, fim);
      if (ate - cursor >= 1800000) vagos.push('das ' + h(cursor) + ' às ' + h(ate));
      cursor = Math.max(cursor, e.f);
    }
    return vagos.length ? 'Horários livres: ' + vagos.join(', ') + '.' : 'Não encontrei horários livres, senhor.';
  }
  function horario(t) {
    const m = t.match(/(?:\bas |\ba |\bpara |\balarme |\bacorde )(\d{1,2})(?:(?::|h| e )\s?(\d{2}|meia))?/);
    if (!m) return null;
    let hh = Number(m[1]);
    const mm = m[2] === 'meia' ? 30 : Number(m[2] || 0);
    if (hh < 12 && /da (tarde|noite)/.test(t)) hh += 12;
    return hh < 24 && mm < 60 ? [hh, mm] : null;
  }
  function privado(texto) {
    const t = texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/^jarvis[, ]*/, '').replace(/[?.!]+$/, '');
    const mais = /amanha/.test(t) ? 1 : 0;
    let m;
    if (/notificac/.test(t)) {
      const n = Android.notificacoes();
      if (n === 'SEM_PERMISSAO') return 'Ative o acesso às notificações para o JARVIS e repita o pedido, senhor.';
      return n ? 'Notificações:' + n : 'Nenhuma notificação, senhor.';
    }
    if (/horarios? livres?/.test(t)) return livres(mais);
    if (/organize (minha|meu) (manha|dia|tarde)/.test(t)) return agendaTexto(mais) + '\n' + livres(mais);
    if (/(alarme|me acorde)/.test(t)) {
      const x = horario(t);
      if (!x) return 'Para que horas, senhor? Diga, por exemplo: alarme para as 7:30.';
      Android.alarme(x[0], x[1]);
      return 'Pedi ao relógio um alarme para as ' + x[0] + ':' + String(x[1]).padStart(2, '0') + ', senhor.';
    }
    if ((m = t.match(/(?:timer|temporizador|cronometro) de (\d+) (segundo|minuto|hora)/))) {
      Android.timer(m[1] * { segundo: 1, minuto: 60, hora: 3600 }[m[2]]);
      return 'Temporizador solicitado, senhor.';
    }
    if ((m = t.match(/^(?:me lembre de|crie um lembrete(?: de| para)?|marque|agende) (.+)/))) {
      const x = horario(t);
      const titulo = m[1].replace(/\b(hoje|amanha|da (manha|tarde|noite))\b/g, '').replace(/\b(as|a) \d.*$/, '').trim();
      Android.evento(titulo, x ? dia(mais).setHours(x[0], x[1]) : 0);
      return 'Abri o evento na agenda, senhor. Confira a data e toque em Salvar.';
    }
    if (/(compromisso|minha agenda|tarefas? (pendentes?|de hoje))/.test(t)) return agendaTexto(mais);
    return null;
  }

  const enviarIA = $('form').onsubmit;
  $('form').onsubmit = e => {
    e.preventDefault();
    const texto = $('msg').value.trim();
    const resposta = texto && !ocupado ? privado(texto) : null;
    if (!resposta) return enviarIA(e);
    $('msg').value = '';
    MessageManager.mostrar(texto, 'user');
    MessageManager.mostrar(resposta, 'model');
    VoiceManager.calar();
    if ($('falar').checked) VoiceManager.falarAparelho(resposta);
  };

  // Painel e aviso de 30 minutos (só com o app aberto e a agenda já permitida).
  const avisados = new Set();
  const painelAgenda = $('ajustes').closest('section').previousElementSibling.querySelector('small');
  function vigiar() {
    const l = eventos(Date.now(), dia(2).getTime());
    if (!l) { painelAgenda.textContent = 'Permita o acesso à agenda.'; return; }
    painelAgenda.style.whiteSpace = 'pre-line';
    painelAgenda.textContent = l.slice(0, 3).map(e => new Date(e.i).toLocaleDateString('pt-BR', { weekday: 'short' }) + ' ' + (e.d ? '' : h(e.i)) + ' · ' + e.t).join('\n') || 'Nenhum compromisso próximo.';
    for (const e of l) {
      const falta = e.i - Date.now();
      if (!e.d && falta > 0 && falta <= 1800000 && !avisados.has(e.i + e.t)) {
        avisados.add(e.i + e.t);
        const aviso = 'Senhor, há um compromisso às ' + h(e.i) + ': ' + e.t + '.';
        MessageManager.mostrar(aviso, 'model');
        if ($('falar').checked) VoiceManager.falarAparelho(aviso);
      }
    }
  }
  vigiar(); setInterval(vigiar, 60000);
}
