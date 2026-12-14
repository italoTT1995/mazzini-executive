/* ============================================================
   MAZZINI EXECUTIVE — painel.js
   Login, lista de solicitações, status, notas e senha.
   ============================================================ */
(function () {
  'use strict';

  var STATUS = {
    novo: 'Novo',
    contatado: 'Contatado',
    atendido: 'Atendido',
    cancelado: 'Cancelado'
  };

  var estado = { itens: [], filtro: 'todos', busca: '' };

  var $ = function (id) { return document.getElementById(id); };
  var telaLogin = $('telaLogin');
  var telaApp = $('telaApp');
  var listaEl = $('lista');
  var vazioEl = $('vazio');
  var erroGeral = $('erroGeral');

  /* ---------------- helpers ---------------- */

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function api(rota, opcoes) {
    return fetch(rota, opcoes).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (b) {
        if (!r.ok) {
          var err = new Error(b.erro || ('Erro ' + r.status));
          err.status = r.status;
          throw err;
        }
        return b;
      });
    });
  }

  var toastTimer = null;
  function toast(msg, éErro) {
    var el = $('toast');
    el.textContent = msg;
    el.classList.toggle('erro-toast', !!éErro);
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2800);
  }

  function dataBR(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (isNaN(d)) return '—';
    return d.toLocaleString('pt-BR', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  }

  function funcaoMensagem(item) {
    var d = (item.data || '').split('-');
    var dataBonita = d.length === 3 ? d[2] + '/' + d[1] : item.data;
    return 'Olá, ' + item.nome + '! Aqui é a Mazzini Executive. Recebemos sua solicitação de ' +
      item.servico + ' (' + dataBonita + ' às ' + item.horario + '): ' +
      item.origem + ' → ' + item.destino + '. Podemos seguir com o orçamento?';
  }

  function numeroZap(bruto) {
    var d = String(bruto || '').replace(/\D/g, '');
    if (!d) return '';
    if (d.length <= 11) d = '55' + d;       // DDD + número
    return d;
  }

  /* ---------------- autenticação ---------------- */

  function mostrarLogin() {
    telaApp.hidden = true;
    telaLogin.hidden = false;
    setTimeout(function () { $('senhaLogin').focus(); }, 50);
  }

  function mostrarApp() {
    telaLogin.hidden = true;
    telaApp.hidden = false;
    carregar();
  }

  $('formLogin').addEventListener('submit', function (e) {
    e.preventDefault();
    var senha = $('senhaLogin').value;
    var erro = $('loginErro');
    erro.textContent = '';
    if (!senha) { erro.textContent = 'Digite a senha.'; return; }
    api('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senha: senha })
    }).then(function () {
      $('senhaLogin').value = '';
      mostrarApp();
    }).catch(function (err) {
      erro.textContent = err.message || 'Falha no login.';
    });
  });

  $('btnSair').addEventListener('click', function () {
    api('/api/auth/logout', { method: 'POST' }).catch(function () {}).then(function () {
      mostrarLogin();
    });
  });

  /* ---------------- carregar / renderizar ---------------- */

  function carregar() {
    api('/api/solicitacoes').then(function (b) {
      estado.itens = b.itens || [];
      erroGeral.hidden = true;
      render();
    }).catch(function (err) {
      if (err.status === 401) {
        mostrarLogin();
      } else {
        erroGeral.textContent = 'Não foi possível carregar as solicitações: ' + err.message;
        erroGeral.hidden = false;
      }
    });
  }

  function visiveis() {
    var q = estado.busca.toLowerCase();
    return estado.itens.filter(function (i) {
      if (estado.filtro !== 'todos' && i.status !== estado.filtro) return false;
      if (!q) return true;
      return [i.nome, i.origem, i.destino, i.servico, i.veiculo, i.voo, i.telefone]
        .join(' ').toLowerCase().indexOf(q) !== -1;
    });
  }

  function render() {
    /* resumo */
    var hoje = new Date().toDateString();
    var seteDias = Date.now() - 7 * 24 * 60 * 60 * 1000;
    var total = estado.itens.length;
    var novos = 0, hojeQtd = 0, semana = 0;
    estado.itens.forEach(function (i) {
      if (i.status === 'novo') novos++;
      var t = new Date(i.criadoEm).getTime();
      if (new Date(i.criadoEm).toDateString() === hoje) hojeQtd++;
      if (t >= seteDias) semana++;
    });
    $('stTotal').textContent = total;
    $('stNovos').textContent = novos;
    $('stHoje').textContent = hojeQtd;
    $('stSemana').textContent = semana;

    /* lista */
    var itens = visiveis();
    listaEl.innerHTML = itens.map(cardHTML).join('');
    vazioEl.hidden = itens.length > 0;
    if (itens.length === 0 && total > 0) {
      vazioEl.innerHTML = 'Nenhuma solicitação corresponde ao filtro.<br><span>Ajuste os filtros ou a busca.</span>';
    } else if (itens.length === 0) {
      vazioEl.innerHTML = 'Nenhuma solicitação por aqui ainda.<br><span>As solicitações enviadas pelo formulário do site aparecem nesta lista.</span>';
    }
  }

  function cardHTML(i) {
    var zap = numeroZap(i.telefone);
    var detalhes = [];
    if (i.passageiros) detalhes.push(i.passageiros + (i.passageiros > 1 ? ' passageiros' : ' passageiro'));
    if (i.malas) detalhes.push(i.malas + (i.malas > 1 ? ' malas' : ' mala'));
    if (i.voo) detalhes.push('voo ' + i.voo);

    var opcoes = Object.keys(STATUS).map(function (k) {
      return '<option value="' + k + '"' + (i.status === k ? ' selected' : '') + '>' + STATUS[k] + '</option>';
    }).join('');

    return '' +
      '<article class="card s-' + esc(i.status) + '" data-id="' + esc(i.id) + '">' +
        '<div class="card-topo">' +
          '<span class="card-data">Recebida em ' + esc(dataBR(i.criadoEm)) + '</span>' +
          '<span class="badge s-' + esc(i.status) + '">' + esc(STATUS[i.status] || i.status) + '</span>' +
        '</div>' +
        '<div class="card-cliente">' +
          '<span class="card-nome">' + esc(i.nome) + '</span>' +
          '<span class="card-fone">' + esc(i.telefone) + '</span>' +
          (zap ? '<a class="btn-zap" href="https://wa.me/' + esc(zap) + '?text=' +
            encodeURIComponent(funcaoMensagem(i)) + '" target="_blank" rel="noopener">' +
            '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3C9.4 3 4 8.3 4 14.9c0 2.3.7 4.5 1.9 6.4L4 29l7-1.8c1.9 1 4 1.6 6.2 1.6h.1c6.6 0 12-5.3 12-11.9C29.3 8.3 22.6 3 16 3zm0 21.8c-1.9 0-3.8-.5-5.4-1.5l-.4-.2-4.1 1.1 1.1-4-.3-.4c-1.1-1.7-1.7-3.7-1.7-5.7 0-5.5 4.5-9.9 10.1-9.9s10.1 4.5 10.1 9.9-4.6 10.7-9.4 10.7zm5.6-7.4c-.3-.2-1.8-.9-2.1-1-.3-.1-.5-.2-.7.2-.2.3-.8 1-.9 1.2-.2.2-.4.2-.7.1-.3-.2-1.3-.5-2.5-1.5-.9-.8-1.6-1.8-1.8-2.1-.2-.3 0-.5.1-.7.1-.1.3-.4.5-.6.1-.2.2-.3.3-.5.1-.2 0-.4 0-.6-.1-.2-.7-1.7-1-2.3-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.1-1.2 2.8s1.2 3.2 1.4 3.4c.2.2 2.4 3.7 5.9 5.2.8.4 1.5.6 2 .7.8.3 1.6.2 2.2.1.7-.1 1.8-.7 2.1-1.5.3-.7.3-1.4.2-1.5-.1-.2-.3-.3-.6-.4z"/></svg>' +
            'Responder no WhatsApp</a>' : '') +
        '</div>' +
        '<p class="card-rota"><strong>' + esc(i.servico) + '</strong> · ' + esc(i.veiculo) + '</p>' +
        '<p class="card-rota">' + esc(i.origem) + ' → <strong>' + esc(i.destino) + '</strong></p>' +
        '<p class="card-detalhes">Viagem em ' + esc(i.data.split('-').reverse().join('/')) + ' às ' + esc(i.horario) +
          (detalhes.length ? ' · ' + esc(detalhes.join(' · ')) : '') + '</p>' +
        (i.obs ? '<p class="card-obs">' + esc(i.obs) + '</p>' : '') +
        '<div class="card-rodape">' +
          '<label class="card-status">Status: ' +
            '<select data-acao="status" aria-label="Alterar status">' + opcoes + '</select>' +
          '</label>' +
          '<label class="card-nota">' +
            '<input type="text" data-acao="nota" value="' + esc(i.nota || '') + '" ' +
              'placeholder="Nota interna…" maxlength="500" aria-label="Nota interna">' +
          '</label>' +
          '<button type="button" class="btn-excluir" data-acao="excluir">Excluir</button>' +
        '</div>' +
      '</article>';
  }

  /* ---------------- ações na lista ---------------- */

  listaEl.addEventListener('change', function (e) {
    var sel = e.target.closest('[data-acao="status"]');
    if (!sel) return;
    var card = sel.closest('.card');
    atualizar(card.dataset.id, { status: sel.value }, 'Status atualizado.');
  });

  listaEl.addEventListener('focusout', function (e) {
    var inp = e.target.closest('[data-acao="nota"]');
    if (!inp) return;
    var card = inp.closest('.card');
    var item = estado.itens.filter(function (i) { return i.id === card.dataset.id; })[0];
    if (item && (item.nota || '') === inp.value) return;
    atualizar(card.dataset.id, { nota: inp.value }, 'Nota salva.');
  });

  listaEl.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.closest('[data-acao="nota"]')) e.target.blur();
  });

  listaEl.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-acao="excluir"]');
    if (!btn) return;
    var card = btn.closest('.card');
    var item = estado.itens.filter(function (i) { return i.id === card.dataset.id; })[0];
    if (!item) return;
    if (!confirm('Excluir a solicitação de ' + item.nome + '? Essa ação não pode ser desfeita.')) return;
    api('/api/solicitacoes/' + card.dataset.id, { method: 'DELETE' }).then(function () {
      toast('Solicitação excluída.');
      carregar();
    }).catch(function (err) { toast(err.message, true); });
  });

  function atualizar(id, corpo, msgOk) {
    api('/api/solicitacoes/' + id, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo)
    }).then(function (b) {
      if (b.item) {
        estado.itens = estado.itens.map(function (i) { return i.id === id ? b.item : i; });
        render();
      }
      toast(msgOk);
    }).catch(function (err) { toast(err.message, true); carregar(); });
  }

  /* ---------------- filtros ---------------- */

  $('chips').addEventListener('click', function (e) {
    var chip = e.target.closest('.chip');
    if (!chip) return;
    estado.filtro = chip.dataset.filtro;
    $('chips').querySelectorAll('.chip').forEach(function (c) {
      c.classList.toggle('ativo', c === chip);
    });
    render();
  });

  $('busca').addEventListener('input', function (e) {
    estado.busca = e.target.value.trim();
    render();
  });

  $('btnAtualizar').addEventListener('click', function () {
    carregar();
    toast('Lista atualizada.');
  });

  /* atualização automática a cada 60s (se a aba estiver visível) */
  setInterval(function () {
    if (!telaApp.hidden && document.visibilityState === 'visible') carregar();
  }, 60000);

  /* ---------------- modal de senha ---------------- */

  var modal = $('modalSenha');

  $('btnSenha').addEventListener('click', function () {
    $('formSenha').reset();
    $('senhaErro').textContent = '';
    modal.hidden = false;
    setTimeout(function () { $('senhaAtual').focus(); }, 50);
  });

  $('btnFecharModal').addEventListener('click', function () { modal.hidden = true; });

  modal.addEventListener('click', function (e) {
    if (e.target === modal) modal.hidden = true;
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !modal.hidden) modal.hidden = true;
  });

  $('formSenha').addEventListener('submit', function (e) {
    e.preventDefault();
    var atual = $('senhaAtual').value;
    var nova = $('senhaNova').value;
    var conf = $('senhaConf').value;
    var erro = $('senhaErro');
    erro.textContent = '';
    if (!atual || !nova) { erro.textContent = 'Preencha todos os campos.'; return; }
    if (nova.length < 6) { erro.textContent = 'A nova senha precisa de ao menos 6 caracteres.'; return; }
    if (nova !== conf) { erro.textContent = 'As senhas não conferem.'; return; }
    api('/api/auth/senha', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ atual: atual, nova: nova })
    }).then(function () {
      modal.hidden = true;
      toast('Senha alterada com sucesso.');
    }).catch(function (err) {
      erro.textContent = err.message;
    });
  });

  /* ---------------- início ---------------- */

  api('/api/auth/check').then(function (b) {
    if (b.ok) mostrarApp();
    else mostrarLogin();
  }).catch(mostrarLogin);
})();
