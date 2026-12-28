// JARVIS MOBILE, Fase 3: ouvir e falar. Usa o que o Chrome e o Android já oferecem.
const VoiceManager = {
  Reconhecimento: window.SpeechRecognition || window.webkitSpeechRecognition,
  ouvindo: null,

  vozes() {
    return speechSynthesis.getVoices().filter(v => v.lang.toLowerCase().startsWith('pt'));
  },
  falar(texto) {
    if (!('speechSynthesis' in window) || !$('falar').checked) return;
    speechSynthesis.cancel();
    const limpo = texto.replace(/[*#_`]/g, '');
    // Frases separadas evitam que o Chrome corte respostas longas.
    for (const frase of limpo.match(/[^.!?\n]+[.!?]*/g) || [limpo]) {
      if (!frase.trim()) continue;
      const fala = new SpeechSynthesisUtterance(frase.trim());
      fala.lang = 'pt-BR';
      const voz = this.vozes().find(v => v.voiceURI === $('voz').value);
      if (voz) { fala.voice = voz; fala.lang = voz.lang; }
      fala.rate = Number($('velocidade').value);
      fala.pitch = Number($('tom').value);
      speechSynthesis.speak(fala);
    }
  },
  calar() { if ('speechSynthesis' in window) speechSynthesis.cancel(); },

  ouvir() {
    if (this.ouvindo) { this.ouvindo.stop(); return; }
    if (ocupado) return;
    if (!this.Reconhecimento) {
      MessageManager.mostrar('Este navegador não reconhece voz, senhor. Abra no Chrome.', 'model');
      return;
    }
    this.calar(); // para o Jarvis não ouvir a si mesmo
    const r = new this.Reconhecimento();
    r.lang = 'pt-BR';
    r.interimResults = true;
    let final = '';
    r.onresult = e => {
      const texto = Array.from(e.results).map(x => x[0].transcript).join('');
      $('msg').value = texto;
      if (e.results[e.results.length - 1].isFinal) final = texto;
    };
    r.onerror = e => {
      const motivos = {
        'not-allowed': 'Preciso da permissão do microfone, senhor.',
        'no-speech': 'Não ouvi nada, senhor.',
        'network': 'O reconhecimento de voz precisa de internet, senhor.',
        'audio-capture': 'Não encontrei o microfone, senhor.'
      };
      if (e.error !== 'aborted') MessageManager.mostrar(motivos[e.error] || 'Falha ao ouvir: ' + e.error, 'model');
    };
    r.onend = () => {
      this.ouvindo = null;
      $('mic').textContent = '🎤';
      $('core').classList.remove('busy');
      $('estado').textContent = 'Sistemas em espera';
      if (final.trim()) $('form').requestSubmit();
    };
    this.ouvindo = r;
    $('mic').textContent = '■';
    $('core').classList.add('busy');
    $('estado').textContent = 'Ouvindo, senhor';
    r.start();
  }
};

// ---------- Botão e ajustes ----------
$('enviar').insertAdjacentHTML('beforebegin', '<button type="button" id="mic" aria-label="Falar">🎤</button>');
$('ajustes').insertAdjacentHTML('beforeend', `
  <p><label><input type="checkbox" id="falar"> Responder em voz alta</label></p>
  <p><label>Voz<br><select id="voz" style="width:100%;background:#000;color:#d8f6fc;padding:8px"></select></label></p>
  <p><label>Velocidade<br><input type="range" id="velocidade" min="0.6" max="1.6" step="0.1" style="width:100%"></label></p>
  <p><label>Tom (menor é mais grave)<br><input type="range" id="tom" min="0.5" max="1.5" step="0.1" style="width:100%"></label></p>
  <p><button type="button" id="testar">Testar voz</button> <button type="button" id="calar">Parar fala</button></p>`);

function listarVozes() {
  if (!('speechSynthesis' in window)) return;
  $('voz').textContent = '';
  $('voz').add(new Option('Padrão do aparelho', ''));
  VoiceManager.vozes().forEach((v, i) => $('voz').add(new Option((i + 1) + '. ' + v.name + ' (' + v.lang + ')', v.voiceURI)));
  $('voz').value = MemoryManager.ler('voz') || '';
}
listarVozes();
if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = listarVozes;

$('falar').checked = MemoryManager.ler('falar') !== 'nao';
$('velocidade').value = MemoryManager.ler('velocidade') || 1;
$('tom').value = MemoryManager.ler('tom') || 0.8;
$('falar').onchange = () => { MemoryManager.gravar('falar', $('falar').checked ? 'sim' : 'nao'); VoiceManager.calar(); };
for (const id of ['voz', 'velocidade', 'tom']) $(id).onchange = () => MemoryManager.gravar(id, $(id).value);

$('mic').onclick = () => VoiceManager.ouvir();
$('testar').onclick = () => VoiceManager.falar('Às suas ordens, senhor. Sistemas de voz operacionais.');
$('calar').onclick = () => VoiceManager.calar();
$('nova').addEventListener('click', () => VoiceManager.calar());

// Fala cada nova resposta do Jarvis.
const adicionarOriginal = ConversationManager.adicionar.bind(ConversationManager);
ConversationManager.adicionar = (role, text) => {
  adicionarOriginal(role, text);
  if (role === 'model') VoiceManager.falar(text);
};
