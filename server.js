'use strict';
/* ============================================================
   MAZZINI EXECUTIVE — servidor local (modo local)
   Site estático + API do painel de solicitações.
   Sem dependências:  node server.js  →  http://localhost:8090
   Painel:            http://localhost:8090/painel
   ============================================================ */

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 8090;
const CONFIG_PATH = path.join(ROOT, 'painel-config.json');
const DATA_DIR = path.join(ROOT, 'data');
const DATA_PATH = path.join(DATA_DIR, 'solicitacoes.json');
const COOKIE_NAME = 'mz_painel';
const SESSION_MS = 30 * 24 * 60 * 60 * 1000; // 30 dias
const STATUS_VALIDOS = ['novo', 'contatado', 'atendido', 'cancelado'];

/* ---------------- configuração / senha ---------------- */

function entradaSenha(senha) {
  const salt = crypto.randomBytes(16);
  return {
    salt: salt.toString('base64'),
    hash: crypto.scryptSync(String(senha), salt, 64).toString('base64')
  };
}

function conferirSenha(senha, entrada) {
  try {
    const salt = Buffer.from(entrada.salt, 'base64');
    const esperado = Buffer.from(entrada.hash, 'base64');
    const teste = crypto.scryptSync(String(senha), salt, 64);
    return crypto.timingSafeEqual(esperado, teste);
  } catch {
    return false;
  }
}

function carregarConfig() {
  if (fs.existsSync(CONFIG_PATH)) {
    return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  }
  const senhaInicial = process.env.PAINEL_SENHA || 'mazzini2026';
  const cfg = {
    secret: crypto.randomBytes(32).toString('hex'),
    senha: entradaSenha(senhaInicial),
    criadoEm: new Date().toISOString()
  };
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2));
  console.log(`[painel] primeira execução — senha inicial: ${senhaInicial}`);
  console.log('[painel] troque em: http://localhost:' + PORT + '/painel → "Alterar senha"');
  return cfg;
}

const CONFIG = carregarConfig();

function salvarConfig(cfg) {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2));
}

/* ---------------- sessão (cookie assinado) ---------------- */

function assinar(exp, secret) {
  return crypto.createHmac('sha256', secret).update(String(exp)).digest('base64url');
}

function novoToken() {
  const exp = Date.now() + SESSION_MS;
  return `${exp}.${assinar(exp, CONFIG.secret)}`;
}

function tokenValido(token) {
  if (!token || typeof token !== 'string') return false;
  const [expStr, sig] = token.split('.');
  const exp = Number(expStr);
  if (!expStr || !sig || !Number.isFinite(exp) || Date.now() > exp) return false;
  const esperado = assinar(expStr, CONFIG.secret);
  try {
    return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(esperado));
  } catch {
    return false;
  }
}

function parseCookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach((p) => {
    const i = p.indexOf('=');
    if (i > -1) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}

function autenticado(req) {
  return tokenValido(parseCookies(req)[COOKIE_NAME]);
}

function cookieSessao() {
  const partes = [
    `${COOKIE_NAME}=${encodeURIComponent(novoToken())}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(SESSION_MS / 1000)}`
  ];
  return partes.join('; ');
}

/* ---------------- dados ---------------- */

function lerSolicitacoes() {
  try {
    const lista = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}

function salvarSolicitacoes(lista) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DATA_PATH, JSON.stringify(lista, null, 2));
}

/* ---------------- utilitários HTTP ---------------- */

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8'
};

function enviarJSON(res, status, obj, headers) {
  const buf = Buffer.from(JSON.stringify(obj));
  res.writeHead(status, Object.assign({
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': buf.length,
    'Cache-Control': 'no-store'
  }, headers || {}));
  res.end(buf);
}

function lerCorpo(req, limite = 100 * 1024) {
  return new Promise((resolve, reject) => {
    let tamanho = 0;
    const partes = [];
    req.on('data', (c) => {
      tamanho += c.length;
      if (tamanho > limite) {
        reject(new Error('payload grande demais'));
        req.destroy();
        return;
      }
      partes.push(c);
    });
    req.on('end', () => {
      try {
        resolve(Buffer.concat(partes).toString('utf8'));
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

async function lerJSON(req) {
  const bruto = await lerCorpo(req);
  if (!bruto.trim()) return {};
  try {
    return JSON.parse(bruto);
  } catch {
    return null;
  }
}

/* limite simples por IP: janela deslizante de 1 minuto */
const janelas = new Map();
function limitado(chave, max) {
  const agora = Date.now();
  const arr = (janelas.get(chave) || []).filter((t) => agora - t < 60000);
  if (arr.length >= max) {
    janelas.set(chave, arr);
    return true;
  }
  arr.push(agora);
  janelas.set(chave, arr);
  return false;
}

function ipDe(req) {
  return (req.socket && req.socket.remoteAddress) || 'local';
}

/* ---------------- validação da solicitação ---------------- */

function texto(v, min, max) {
  if (typeof v !== 'string') return null;
  const t = v.trim().replace(/\s+/g, ' ');
  if (t.length < min || t.length > max) return null;
  return t;
}

function inteiro(v, min, max) {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) return null;
  return n;
}

function validarSolicitacao(b) {
  const erros = [];
  const limpar = (campo, min, max, rotulo) => {
    const t = texto(b[campo], min, max);
    if (t === null) erros.push(rotulo);
    return t || '';
  };

  const nome = limpar('nome', 2, 80, 'nome');
  const servico = limpar('servico', 2, 60, 'servico');
  const veiculo = limpar('veiculo', 2, 60, 'veiculo');
  const origem = limpar('origem', 2, 120, 'origem');
  const destino = limpar('destino', 2, 120, 'destino');

  const telefone = typeof b.telefone === 'string' ? b.telefone.replace(/\D/g, '') : '';
  if (telefone.length < 10 || telefone.length > 15) erros.push('telefone');

  const data = typeof b.data === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.data) ? b.data : null;
  if (!data) erros.push('data');

  const horario = typeof b.horario === 'string' && /^\d{2}:\d{2}$/.test(b.horario) ? b.horario : null;
  if (!horario) erros.push('horario');

  const passageiros = inteiro(b.passageiros, 1, 50);
  if (passageiros === null) erros.push('passageiros');

  const malas = b.malas === undefined || b.malas === '' ? 0 : inteiro(b.malas, 0, 50);
  if (malas === null) erros.push('malas');

  const voo = texto(b.voo || '', 0, 20) || '';
  const obs = texto(b.obs || '', 0, 1000) || '';

  if (erros.length) return { erros };
  return {
    valor: { nome, telefone, servico, veiculo, origem, destino, data, horario, passageiros, malas, voo, obs }
  };
}

/* ---------------- API ---------------- */

async function api(req, res, rota) {
  const metodo = req.method;
  const partes = rota.split('/').filter(Boolean); // ['api', ...]

  /* ---- auth ---- */
  if (rota === '/api/auth/login' && metodo === 'POST') {
    if (limitado('login:' + ipDe(req), 5)) {
      return enviarJSON(res, 429, { ok: false, erro: 'Muitas tentativas. Aguarde um minuto.' });
    }
    const b = await lerJSON(req);
    if (!b || typeof b.senha !== 'string' || !conferirSenha(b.senha, CONFIG.senha)) {
      return enviarJSON(res, 401, { ok: false, erro: 'Senha incorreta.' });
    }
    return enviarJSON(res, 200, { ok: true }, { 'Set-Cookie': cookieSessao() });
  }

  if (rota === '/api/auth/logout' && metodo === 'POST') {
    return enviarJSON(res, 200, { ok: true }, {
      'Set-Cookie': `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
    });
  }

  if (rota === '/api/auth/check' && metodo === 'GET') {
    return enviarJSON(res, 200, { ok: autenticado(req) });
  }

  if (rota === '/api/auth/senha' && metodo === 'POST') {
    if (!autenticado(req)) return enviarJSON(res, 401, { ok: false, erro: 'Não autenticado.' });
    const b = await lerJSON(req);
    if (!b || typeof b.atual !== 'string' || !conferirSenha(b.atual, CONFIG.senha)) {
      return enviarJSON(res, 400, { ok: false, erro: 'Senha atual incorreta.' });
    }
    if (typeof b.nova !== 'string' || b.nova.length < 6 || b.nova.length > 72) {
      return enviarJSON(res, 400, { ok: false, erro: 'A nova senha precisa de 6 a 72 caracteres.' });
    }
    CONFIG.senha = entradaSenha(b.nova);
    salvarConfig(CONFIG);
    return enviarJSON(res, 200, { ok: true });
  }

  /* ---- solicitações ---- */
  if (rota === '/api/solicitacoes' && metodo === 'POST') {
    if (limitado('sol:' + ipDe(req), 10)) {
      return enviarJSON(res, 429, { ok: false, erro: 'Muitas solicitações. Tente em instantes.' });
    }
    const b = await lerJSON(req);
    if (!b) return enviarJSON(res, 400, { ok: false, erro: 'JSON inválido.' });
    const r = validarSolicitacao(b);
    if (r.erros) return enviarJSON(res, 400, { ok: false, erro: 'Campos inválidos.', campos: r.erros });

    const agora = new Date().toISOString();
    const item = Object.assign({
      id: crypto.randomUUID(),
      criadoEm: agora,
      atualizadoEm: agora,
      status: 'novo',
      nota: ''
    }, r.valor);

    const lista = lerSolicitacoes();
    lista.unshift(item);
    salvarSolicitacoes(lista);
    return enviarJSON(res, 201, { ok: true, id: item.id });
  }

  if (rota === '/api/solicitacoes' && metodo === 'GET') {
    if (!autenticado(req)) return enviarJSON(res, 401, { ok: false, erro: 'Não autenticado.' });
    const lista = lerSolicitacoes().sort((a, b) => (b.criadoEm || '').localeCompare(a.criadoEm || ''));
    return enviarJSON(res, 200, { ok: true, itens: lista });
  }

  const m = rota.match(/^\/api\/solicitacoes\/([0-9a-fA-F-]{36})$/);
  if (m && (metodo === 'PATCH' || metodo === 'DELETE')) {
    if (!autenticado(req)) return enviarJSON(res, 401, { ok: false, erro: 'Não autenticado.' });
    const lista = lerSolicitacoes();
    const idx = lista.findIndex((i) => i.id === m[1]);
    if (idx === -1) return enviarJSON(res, 404, { ok: false, erro: 'Solicitação não encontrada.' });

    if (metodo === 'DELETE') {
      lista.splice(idx, 1);
      salvarSolicitacoes(lista);
      return enviarJSON(res, 200, { ok: true });
    }

    const b = await lerJSON(req);
    if (!b) return enviarJSON(res, 400, { ok: false, erro: 'JSON inválido.' });
    if (b.status !== undefined) {
      if (!STATUS_VALIDOS.includes(b.status)) {
        return enviarJSON(res, 400, { ok: false, erro: 'Status inválido.' });
      }
      lista[idx].status = b.status;
    }
    if (b.nota !== undefined) {
      const nota = texto(String(b.nota), 0, 500);
      if (nota === null) return enviarJSON(res, 400, { ok: false, erro: 'Nota longa demais.' });
      lista[idx].nota = nota;
    }
    lista[idx].atualizadoEm = new Date().toISOString();
    salvarSolicitacoes(lista);
    return enviarJSON(res, 200, { ok: true, item: lista[idx] });
  }

  return enviarJSON(res, 404, { ok: false, erro: 'Rota não encontrada.' });
}

/* ---------------- arquivos estáticos ---------------- */

function resolverArquivo(pathname) {
  let p = pathname;
  if (p === '/') p = '/index.html';
  if (p === '/favicon.ico') p = '/assets/svg/logo-circular-vinho.svg';
  const completo = path.normalize(path.join(ROOT, p));
  if (completo !== ROOT && !completo.startsWith(ROOT + path.sep)) return null;
  try {
    if (fs.statSync(completo).isDirectory()) {
      const idx = path.join(completo, 'index.html');
      return fs.existsSync(idx) ? idx : null;
    }
  } catch {
    return null;
  }
  return fs.existsSync(completo) ? completo : null;
}

function servirArquivo(res, arquivo) {
  const ext = path.extname(arquivo).toLowerCase();
  const buf = fs.readFileSync(arquivo);
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Content-Length': buf.length,
    'Cache-Control': 'no-cache'
  });
  res.end(buf);
}

/* ---------------- servidor ---------------- */

const servidor = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  try {
    const url = new URL(req.url, 'http://localhost');
    const rota = decodeURIComponent(url.pathname);

    if (rota.startsWith('/api/')) {
      return await api(req, res, rota);
    }

    if (rota === '/painel' || rota === '/painel/') {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      const arquivo = path.join(ROOT, 'painel.html');
      if (fs.existsSync(arquivo)) return servirArquivo(res, arquivo);
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('painel.html não encontrado');
    }

    const arquivo = resolverArquivo(rota);
    if (!arquivo) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('404 — não encontrado');
    }
    return servirArquivo(res, arquivo);
  } catch (e) {
    console.error('[erro]', e);
    if (!res.headersSent) {
      enviarJSON(res, 500, { ok: false, erro: 'Erro interno do servidor.' });
    } else {
      res.end();
    }
  }
});

servidor.listen(PORT, () => {
  console.log('──────────────────────────────────────────────');
  console.log('  Mazzini Executive — servidor local');
  console.log('  Site:   http://localhost:' + PORT);
  console.log('  Painel: http://localhost:' + PORT + '/painel');
  console.log('──────────────────────────────────────────────');
});
