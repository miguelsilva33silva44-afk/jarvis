// JARVIS MOBILE, Fase 2. A chave do Google NÃO fica aqui.
const URL_CEREBRO = 'https://jarvis-cerebro.gokusama123samagoku.workers.dev/';
const $ = id => document.getElementById(id);

const MemoryManager = { // memória persistente (só com autorização)
  ler(chave) { try { return localStorage.getItem('jarvis.' + chave); } catch { return null; } },
  gravar(chave, valor) { try { localStorage.setItem('jarvis.' + chave, valor); } catch {} },
  apagar(chave) { try { localStorage.removeItem('jarvis.' + chave); } catch {} }
};

const ConversationManager = { // conversa atual (memória curta)
  mensagens: [],
  carregar() {
    try { this.mensagens = JSON.parse(MemoryManager.ler('historico')) || []; } catch { this.mensagens = []; }
  },
  salvar() {
    if ($('guardar').checked) MemoryManager.gravar('historico', JSON.stringify(this.mensagens.slice(-100)));
  },
  adicionar(role, text) { this.mensagens.push({ role, text }); this.salvar(); },
  nova() { this.mensagens = []; MemoryManager.apagar('historico'); }
};

const ContextManager = { // o que é enviado à IA
  montar(mensagens, texto) { return [...mensagens.slice(-20), { role: 'user', text: texto }]; }
};

const ErrorHandler = {
  texto(erro) {
    if (!navigator.onLine) return 'Estou sem conexão, senhor. Verifique a internet.';
    if (erro.name === 'AbortError') return 'A resposta demorou demais. Tente novamente, senhor.';
    if (erro.name === 'TypeError') return 'Não consegui alcançar o servidor, senhor.';
    return erro.message;
  }
};

const AIService = {
  async perguntar(historico, senha) {
    const controle = new AbortController();
    const prazo = setTimeout(() => controle.abort(), 60000);
    try {
      const res = await fetch(URL_CEREBRO, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Senha': senha },
        body: JSON.stringify({ historico }),
        signal: controle.signal
      });
      const dados = await res.json();
      if (!dados.resposta) throw new Error(dados.erro || 'Resposta vazia.');
      return dados.resposta;
    } finally { clearTimeout(prazo); }
  }
};

const MessageManager = {
  mostrar(texto, role) {
    const p = document.createElement('p');
    p.textContent = (role === 'user' ? 'Você: ' : 'Jarvis: ') + texto.replace(/\*/g, '');
    if (role === 'user') p.className = 'eu';
    $('chat').appendChild(p);
    p.scrollIntoView({ block: 'center', behavior: 'smooth' });
    return p;
  },
  redesenhar() {
    $('chat').textContent = '';
    ConversationManager.mensagens.forEach(m => this.mostrar(m.text, m.role));
  }
};

// ---------- Aparelho (Fase 1) ----------
const hora = () => new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const data = () => new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
for (let i = 0; i < 21; i++) {
  const b = document.createElement('b');
  b.style.animationDelay = (i % 7) * 0.09 + 's';
  $('ondas').appendChild(b);
}
function relogio() { $('hora').textContent = hora(); $('data').textContent = data(); }
relogio(); setInterval(relogio, 1000);

let bateria = null;
if (navigator.getBattery) navigator.getBattery().then(b => {
  const atualizar = () => {
    bateria = Math.round(b.level * 100);
    $('bat').textContent = bateria + '%';
    $('carga').textContent = b.charging ? 'Carregando' : 'Em uso';
  };
  atualizar();
  b.onlevelchange = b.onchargingchange = atualizar;
}).catch(() => {});
const rede = () => $('rede').textContent = navigator.onLine ? 'Online' : 'Offline';
rede(); addEventListener('online', rede); addEventListener('offline', rede);

// Perguntas curtas sobre o próprio aparelho: dados reais, sem gastar a IA.
function respostaLocal(texto) {
  const t = texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/^jarvis[, ]*/, '').replace(/[?.! ]+$/, '');
  if (t === 'que horas sao') return 'São ' + hora() + ', senhor.';
  if (t === 'que dia e hoje') return 'Hoje é ' + data() + ', senhor.';
  if (/^(como esta|quanto de) (a )?bateria$/.test(t) && bateria !== null) return 'A bateria está em ' + bateria + '%, senhor.';
  return null;
}

// ---------- Conversa ----------
let ocupado = false;
function processando(sim) {
  ocupado = sim;
  $('core').classList.toggle('busy', sim);
  $('estado').textContent = sim ? 'Processando' : 'Sistemas em espera';
  $('enviar').disabled = $('nova').disabled = sim;
}

$('form').onsubmit = async e => {
  e.preventDefault();
  const texto = $('msg').value.trim();
  if (!texto || ocupado) return;
  let resposta = respostaLocal(texto);
  const senha = $('senha').value;
  if (!resposta && !senha) { $('ajustes').open = true; $('senha').focus(); return; }
  $('msg').value = '';
  const pergunta = MessageManager.mostrar(texto, 'user');
  processando(true);
  try {
    if (!resposta) resposta = await AIService.perguntar(ContextManager.montar(ConversationManager.mensagens, texto), senha);
    ConversationManager.adicionar('user', texto);
    ConversationManager.adicionar('model', resposta);
    MessageManager.mostrar(resposta, 'model');
  } catch (erro) {
    MessageManager.mostrar(ErrorHandler.texto(erro), 'model');
    pergunta.style.opacity = 0.6;
    $('msg').value = texto; // permite reenviar
  }
  processando(false);
};

// ---------- Ajustes e memória ----------
$('lembrar').checked = !!MemoryManager.ler('senha');
$('senha').value = MemoryManager.ler('senha') || '';
function guardarSenha() {
  if ($('lembrar').checked) MemoryManager.gravar('senha', $('senha').value);
  else MemoryManager.apagar('senha');
}
$('lembrar').onchange = $('senha').oninput = guardarSenha;

$('guardar').checked = MemoryManager.ler('guardar') === 'sim';
$('guardar').onchange = () => {
  if ($('guardar').checked) { MemoryManager.gravar('guardar', 'sim'); ConversationManager.salvar(); }
  else { MemoryManager.apagar('guardar'); MemoryManager.apagar('historico'); }
};

$('nova').onclick = () => {
  if (!confirm('Apagar a conversa atual e começar outra?')) return;
  ConversationManager.nova();
  MessageManager.redesenhar();
};

if ($('guardar').checked) ConversationManager.carregar();
MessageManager.redesenhar();
if (!$('senha').value) $('ajustes').open = true;
