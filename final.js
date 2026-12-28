// JARVIS MOBILE, versão 1.0
$('ajustes').insertAdjacentHTML('beforeend',
  '<p style="margin-top:16px"><button type="button" id="limpar">Apagar todos os dados deste aparelho</button></p><small>JARVIS Mobile 1.0</small>');
$('limpar').onclick = () => {
  if (!confirm('Apagar senha, conversa, memória, rotinas, tarefas e ajustes deste aparelho?')) return;
  try {
    Object.keys(localStorage).filter(k => k.startsWith('jarvis.')).forEach(k => localStorage.removeItem(k));
  } catch {}
  location.reload();
};
