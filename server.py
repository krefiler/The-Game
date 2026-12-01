#!/usr/bin/env python3
"""Servidor do Duelo de Artilharia: serve o jogo por HTTP e cuida do online via WebSocket.

- Fila: quem manda {"t":"join", loadout, look} entra na fila; a cada 2 na fila nasce uma sessão com uuid.
  O arsenal e o visual são validados pelo nível da conta e vão para os dois jogadores no "start".
- Contador: todos os conectados recebem {"t":"count", online, queue, playing} quando algo muda.
- Dentro da sessão, as mensagens do jogo são repassadas aos outros jogadores dela.
- Contas (accounts.py): /api/register, /api/login, /api/logout, /api/me, /api/profile, /api/xp.
  A sessão fica num cookie HttpOnly; a fila online exige login.

Só usa a biblioteca padrão do Python (sem pip install).
Uso:  python3 server.py [porta]      (padrão: 8000)
Outras máquinas da rede abrem  http://<seu-ip>:<porta>/
"""
import asyncio
import base64
import hashlib
import json
import os
import socket
import struct
import sys
import time
import urllib.parse
import uuid

import accounts

ROOT = os.path.dirname(os.path.abspath(__file__))
# Só a pasta public/ é servida (evita expor .git, server.py e o resto do projeto na rede).
PUBLIC = os.path.join(ROOT, "public")
MIME = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
}


def static_file(path):
    """Caminho do arquivo em public/ para a URL, ou None (inexistente ou fora da pasta)."""
    rel = urllib.parse.unquote(path).lstrip("/") or "index.html"
    full = os.path.realpath(os.path.join(PUBLIC, rel))
    if not full.startswith(os.path.realpath(PUBLIC) + os.sep) or not os.path.isfile(full):
        return None
    return full


COOKIE = "sessao"
MAX_BODY = 10_000
LOGIN_FAILS = {}            # ip -> horários das tentativas de login erradas recentes
LOGIN_WINDOW, LOGIN_MAX_FAILS = 300, 10   # no máximo 10 erros em 5 min por IP


def get_cookie(headers, name):
    for part in headers.get("cookie", "").split(";"):
        k, _, v = part.strip().partition("=")
        if k == name:
            return v
    return None


def session_cookie(token):
    """Cookie da sessão: HttpOnly (o JS não lê) e SameSite=Strict (outros sites não usam)."""
    if token is None:
        return f"{COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0"
    return f"{COOKIE}={token}; Path=/; HttpOnly; SameSite=Strict; Max-Age={accounts.SESSION_DAYS * 86400}"


def too_many_fails(ip):
    now = time.time()
    LOGIN_FAILS[ip] = [t for t in LOGIN_FAILS.get(ip, []) if now - t < LOGIN_WINDOW]
    return len(LOGIN_FAILS[ip]) >= LOGIN_MAX_FAILS


async def hash_pw(password, salt):
    # PBKDF2 é lento de propósito: roda numa thread para não travar o jogo online dos outros
    return await asyncio.get_running_loop().run_in_executor(None, accounts.hash_password, password, salt)


def public(user):
    """Perfil sem o id interno do banco."""
    return {k: v for k, v in user.items() if k != "id"}


async def api(method, path, headers, body, ip):
    """Rotas de conta. Devolve (status, json, set_cookie ou None)."""
    if method != ("GET" if path == "/api/me" else "POST"):
        return 405, {"erro": "método não permitido"}, None
    try:
        data = json.loads(body or b"{}")
        if not isinstance(data, dict):
            raise ValueError
    except ValueError:
        return 400, {"erro": "pedido inválido"}, None
    token = get_cookie(headers, COOKIE)

    if path == "/api/register":
        user, pw = data.get("username"), data.get("password")
        try:
            accounts.validate_new(user, pw)
            if accounts.get_credentials(user):
                raise accounts.AccountError("esse usuário já existe")
            salt = os.urandom(16)
            accounts.create_user(user, await hash_pw(pw, salt), salt)
        except accounts.AccountError as e:
            return 400, {"erro": str(e)}, None
        uid = accounts.get_credentials(user)[0]
        token = accounts.new_session(uid)
        print(f"conta criada: {user}")
        return 200, public(accounts.user_by_token(token)), session_cookie(token)

    if path == "/api/login":
        if too_many_fails(ip):
            return 429, {"erro": "muitas tentativas; espere alguns minutos"}, None
        user, pw = data.get("username"), data.get("password")
        cred = accounts.get_credentials(user) if isinstance(pw, str) and len(pw) <= accounts.PASSWORD_MAX else None
        # usuário inexistente também calcula um hash, para o tempo de resposta não revelar quem existe
        given = await hash_pw(pw if isinstance(pw, str) else "", cred[2] if cred else b"\0" * 16)
        if not cred or not accounts.check_hash(cred[1], given):
            LOGIN_FAILS.setdefault(ip, []).append(time.time())
            return 401, {"erro": "usuário ou senha incorretos"}, None
        token = accounts.new_session(cred[0])
        return 200, public(accounts.user_by_token(token)), session_cookie(token)

    if path == "/api/logout":
        accounts.end_session(token)
        return 200, {"ok": True}, session_cookie(None)

    me = accounts.user_by_token(token)
    if not me:
        return 401, {"erro": "faça login"}, session_cookie(None) if token else None
    if path == "/api/me":
        return 200, public(me), None
    try:
        if path == "/api/profile":
            return 200, accounts.save_profile(me["id"], data.get("loadout"), data.get("appearance")), None
        if path == "/api/xp":
            return 200, accounts.add_xp(me["id"], data.get("gain")), None
    except accounts.AccountError as e:
        return 400, {"erro": str(e)}, None
    return 404, {"erro": "não encontrado"}, None


def same_origin(headers):
    """WebSocket leva o cookie junto: só aceita conexões vindas desta própria página."""
    origin = headers.get("origin")
    if not origin:
        return True   # clientes que não são navegador (sem cookie de outro site para roubar)
    return urllib.parse.urlparse(origin).netloc == headers.get("host", "")


WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
MAX_FRAME = 1 << 16

PLAYERS_PER_MATCH = 2  # no futuro: partidas em times (ex.: 4 = 2x2)

clients = set()   # todos conectados (contador "online")
queue = []        # fila de espera, em ordem de chegada
matches = {}      # id da sessão (uuid) -> Match


class Match:
    def __init__(self, players):
        self.id = str(uuid.uuid4())
        self.players = players  # índice na lista = número do jogador na partida


class Client:
    def __init__(self, reader, writer, user=None):
        self.reader, self.writer = reader, writer
        self.user = user   # nome da conta logada (ou None)
        self.loadout, self.look = [], None   # arsenal e visual validados ao entrar na fila
        self.match = None
        self.closed = False
        self.lock = asyncio.Lock()

    async def send_text(self, text):
        if self.closed:
            return
        data = text.encode()
        n = len(data)
        if n < 126:
            head = struct.pack("!BB", 0x81, n)
        elif n < 65536:
            head = struct.pack("!BBH", 0x81, 126, n)
        else:
            head = struct.pack("!BBQ", 0x81, 127, n)
        await self._write(head + data)

    async def send_json(self, obj):
        await self.send_text(json.dumps(obj))

    async def _write(self, raw):
        try:
            async with self.lock:
                self.writer.write(raw)
                await self.writer.drain()
        except (ConnectionError, RuntimeError):
            self.closed = True

    async def recv(self):
        """Retorna o texto da próxima mensagem, ou None quando a conexão fecha."""
        while True:
            b1, b2 = await self.reader.readexactly(2)
            op, n = b1 & 0x0F, b2 & 0x7F
            if n == 126:
                (n,) = struct.unpack("!H", await self.reader.readexactly(2))
            elif n == 127:
                (n,) = struct.unpack("!Q", await self.reader.readexactly(8))
            if n > MAX_FRAME:
                return None
            mask = await self.reader.readexactly(4) if b2 & 0x80 else b""
            data = await self.reader.readexactly(n)
            if mask:
                data = bytes(b ^ mask[i & 3] for i, b in enumerate(data))
            if op == 0x8:  # close
                return None
            if op == 0x9:  # ping -> pong
                await self._write(struct.pack("!BB", 0x8A, len(data)) + data)
                continue
            if op == 0x1:  # texto
                return data.decode("utf-8", "replace")
            # binário / pong / continuação: ignorados


async def broadcast_count():
    msg = json.dumps({
        "t": "count",
        "online": len(clients),
        "queue": len(queue),
        "playing": sum(len(m.players) for m in matches.values()),
    })
    await asyncio.gather(*(c.send_text(msg) for c in list(clients)))


async def try_match():
    """A cada PLAYERS_PER_MATCH pessoas na fila, cria uma sessão nova com uuid."""
    while len(queue) >= PLAYERS_PER_MATCH:
        group = [queue.pop(0) for _ in range(PLAYERS_PER_MATCH)]
        m = Match(group)
        matches[m.id] = m
        # nomes, arsenais e visuais já validados pelo nível de cada conta (ninguém usa o que não liberou)
        info = {"names": [c.user for c in group], "loadouts": [c.loadout for c in group], "looks": [c.look for c in group]}
        for i, c in enumerate(group):
            c.match = m
            await c.send_json({"t": "start", "you": i, "id": m.id, **info})
        print(f"sessão {m.id} iniciada ({len(matches)} em andamento)")


async def end_match(client):
    """Tira o cliente da partida; os outros jogadores são avisados e a sessão é encerrada."""
    m = client.match
    if m is None:
        return
    matches.pop(m.id, None)
    for c in m.players:
        c.match = None
    for c in m.players:
        if c is not client:
            await c.send_json({"t": "left"})
    print(f"sessão {m.id} encerrada")


async def on_message(client, text):
    try:
        msg = json.loads(text)
        kind = msg.get("t")
    except (ValueError, AttributeError):
        return
    if kind == "join":
        if not client.user:
            await client.send_json({"t": "error", "msg": "faça login para jogar online"})
        elif client.match is None and client not in queue:
            client.loadout, client.look = accounts.clean_for_match(client.user, msg.get("loadout"), msg.get("look"))
            queue.append(client)
            await client.send_json({"t": "wait"})
            await try_match()
            await broadcast_count()
    elif kind == "leave":
        if client in queue:
            queue.remove(client)
            await broadcast_count()
    elif kind == "quit":
        if client.match is not None:
            await end_match(client)
            await broadcast_count()
    elif client.match is not None:
        # relay para os demais jogadores da mesma sessão
        for c in client.match.players:
            if c is not client:
                await c.send_text(text)


async def ws_session(client):
    clients.add(client)
    await broadcast_count()
    try:
        while True:
            msg = await client.recv()
            if msg is None:
                break
            await on_message(client, msg)
    except (asyncio.IncompleteReadError, ConnectionError):
        pass
    finally:
        client.closed = True
        clients.discard(client)
        if client in queue:
            queue.remove(client)
        await end_match(client)
        await broadcast_count()


async def handle(reader, writer):
    try:
        head = await asyncio.wait_for(reader.readuntil(b"\r\n\r\n"), 10)
    except Exception:
        writer.close()
        return
    lines = head.decode("latin-1").split("\r\n")
    try:
        method, path, _ = lines[0].split(" ", 2)
    except ValueError:
        writer.close()
        return
    headers = {}
    for line in lines[1:]:
        if ":" in line:
            k, v = line.split(":", 1)
            headers[k.strip().lower()] = v.strip()
    path = path.split("?", 1)[0]
    ip = (writer.get_extra_info("peername") or ("?",))[0]

    if path == "/ws" and headers.get("upgrade", "").lower() == "websocket" and "sec-websocket-key" in headers:
        if not same_origin(headers):
            writer.write(b"HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
            await writer.drain(); writer.close()
            return
        accept = base64.b64encode(hashlib.sha1((headers["sec-websocket-key"] + WS_GUID).encode()).digest()).decode()
        writer.write(
            (
                "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
                f"Sec-WebSocket-Accept: {accept}\r\n\r\n"
            ).encode()
        )
        await writer.drain()
        me = accounts.user_by_token(get_cookie(headers, COOKIE))
        await ws_session(Client(reader, writer, me["username"] if me else None))
    elif path.startswith("/api/"):
        body = b""
        try:
            n = int(headers.get("content-length", "0"))
        except ValueError:
            n = -1
        if n < 0 or n > MAX_BODY:
            status, data, cookie = 413, {"erro": "pedido grande demais"}, None
        else:
            if n:
                body = await asyncio.wait_for(reader.readexactly(n), 10)
            try:
                status, data, cookie = await api(method, path, headers, body, ip)
            except Exception as e:   # erro inesperado: não derruba o servidor nem vaza detalhes
                print("erro na API:", repr(e))
                status, data, cookie = 500, {"erro": "erro no servidor"}, None
        out = json.dumps(data).encode()
        reason = {200: "OK", 400: "Bad Request", 401: "Unauthorized", 404: "Not Found", 405: "Method Not Allowed",
                  413: "Payload Too Large", 429: "Too Many Requests", 500: "Internal Server Error"}.get(status, "OK")
        writer.write(
            (
                f"HTTP/1.1 {status} {reason}\r\nContent-Type: application/json; charset=utf-8\r\n"
                f"Content-Length: {len(out)}\r\nCache-Control: no-store\r\nConnection: close\r\n"
                + (f"Set-Cookie: {cookie}\r\n" if cookie else "")
                + "\r\n"
            ).encode()
            + out
        )
    elif method in ("GET", "HEAD") and (file := static_file(path)):
        with open(file, "rb") as f:
            body = f.read()
        ctype = MIME.get(os.path.splitext(file)[1].lower(), "application/octet-stream")
        writer.write(
            (
                f"HTTP/1.1 200 OK\r\nContent-Type: {ctype}\r\n"
                f"Content-Length: {len(body)}\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n"
            ).encode()
            + (body if method == "GET" else b"")
        )
    else:
        writer.write(b"HTTP/1.1 404 Not Found\r\nContent-Length: 9\r\nConnection: close\r\n\r\nnot found")
    try:
        await writer.drain()
    except ConnectionError:
        pass
    writer.close()


def lan_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("10.255.255.255", 1))  # não envia nada; só descobre a interface de saída
        return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


async def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    accounts.init_db()
    server =await asyncio.start_server(handle, "0.0.0.0", port)
    print(f"Duelo de Artilharia rodando:\n  nesta máquina: http://127.0.0.1:{port}/\n  na rede:       http://{lan_ip()}:{port}/")
    async with server:
        await server.serve_forever()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass
