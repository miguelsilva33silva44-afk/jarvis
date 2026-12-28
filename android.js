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
