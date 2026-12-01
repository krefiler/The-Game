"""Contas de usuário do Duelo de Artilharia: cadastro, login, sessões e perfil (XP + arsenal).

Armazenamento: SQLite em data/contas.db (fora de public/ e fora do git).
Senhas: PBKDF2-SHA256 com salt aleatório por usuário; nunca são guardadas em texto.
Sessões: token aleatório entregue num cookie HttpOnly; no banco fica só o hash do token.
Perfil: XP, arsenal (até 3 armas) e visual do personagem, validados contra o nível da conta.

Só biblioteca padrão. As funções aqui são síncronas e rápidas, exceto o hash de senha
(propositalmente lento), que o servidor roda fora do laço principal.
"""
import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
import time

ROOT = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(ROOT, "data", "contas.db")

PBKDF2_ITER = 200_000
SESSION_DAYS = 30
USERNAME_RE = re.compile(r"^[A-Za-z0-9_]{3,16}$")
PASSWORD_MIN, PASSWORD_MAX = 6, 128

# --- regras de progressão: manter em sincronia com public/js/config.js (WEAPONS, XP, MAX_LEVEL, MAX_EQUIP) ---
WEAPON_LEVEL = {"triple": 1, "double": 1, "grenade": 2, "fire": 2, "drill": 4, "ice": 5,
                "frag": 7, "lightning": 8, "tele": 10, "bomb": 12}
MAX_LEVEL, MAX_EQUIP = 12, 3
XP_FIRST, XP_PER_LEVEL = 150, 50
# visual do personagem: nível que libera cada opção (manter em sincronia com LOOK em public/js/config.js)
LOOK_LEVEL = {
    "skin": {"pale": 1, "light": 1, "tan": 1, "brown": 1, "dark": 1, "deep": 1, "green": 4, "purple": 4, "grey": 4},
    "hairStyle": {"short": 1, "spiky": 1, "mohawk": 2, "long": 2, "ponytail": 9, "elemental": 11},
    "hairColor": {"black": 1, "brown": 1, "blond": 1, "red": 1, "white": 1, "blue": 2, "pink": 2, "green": 2, "violet": 2,
                  "fire": 11, "ice": 11, "shock": 11},
    "armor": {"none": 1, "leather": 3, "iron": 5, "gold": 7, "arcane": 10, "legend": 12},
    "cape": {"none": 1, "cape": 4},
    "wings": {"none": 1, "feathers": 6, "bat": 9, "flame": 12},
    "aura": {"none": 1, "simple": 5, "fire": 8, "ice": 8, "shock": 8, "rainbow": 12},
    "trail": {"none": 1, "sparkle": 10},
}
DEFAULT_LOOK = {"skin": "light", "hairStyle": "short", "hairColor": "brown", "armor": "none",
                "cape": "none", "wings": "none", "aura": "none", "trail": "none"}
# limite de XP aceito por partida: o máximo possível é (20+50+50+25*1+10*n) * 1,5 — com folga para várias combinações
MAX_XP_PER_MATCH = 400


class AccountError(Exception):
    """Erro com mensagem que pode ser mostrada ao jogador."""


def level_from_xp(xp):
    lv = 1
    while lv < MAX_LEVEL and xp >= XP_FIRST + XP_PER_LEVEL * (lv - 1):
        xp -= XP_FIRST + XP_PER_LEVEL * (lv - 1)
        lv += 1
    return lv


def _db():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    con = sqlite3.connect(DB_PATH)
    con.row_factory = sqlite3.Row
    return con


def init_db():
    with _db() as con:
        con.executescript("""
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY,
                username TEXT NOT NULL,
                username_key TEXT NOT NULL UNIQUE,     -- minúsculo: 'Ana' e 'ana' são a mesma conta
                pass_hash BLOB NOT NULL,
                salt BLOB NOT NULL,
                xp INTEGER NOT NULL DEFAULT 0,
                loadout TEXT NOT NULL DEFAULT '[]',
                appearance TEXT NOT NULL DEFAULT '{}',
                created REAL NOT NULL
            );
            CREATE TABLE IF NOT EXISTS sessions (
                token_hash TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                expires REAL NOT NULL
            );
        """)
        con.execute("DELETE FROM sessions WHERE expires < ?", (time.time(),))
        # bancos criados antes do visual do personagem ganham a coluna nova
        cols = [r["name"] for r in con.execute("PRAGMA table_info(users)")]
        if "appearance" not in cols:
            con.execute("ALTER TABLE users ADD COLUMN appearance TEXT NOT NULL DEFAULT '{}'")


def hash_password(password, salt):
    """Lento de propósito (PBKDF2). Chamado pelo servidor numa thread separada."""
    return hashlib.pbkdf2_hmac("sha256", password.encode(), salt, PBKDF2_ITER)


def clean_look(look, lv):
    """Visual válido para o nível: opção bloqueada ou desconhecida volta ao padrão."""
    look = look if isinstance(look, dict) else {}
    return {cat: (look.get(cat) if LOOK_LEVEL[cat].get(look.get(cat), 99) <= lv else DEFAULT_LOOK[cat]) for cat in LOOK_LEVEL}


def _profile(row):
    try:
        look = json.loads(row["appearance"])
    except (ValueError, TypeError):
        look = {}
    return {"username": row["username"], "xp": row["xp"], "loadout": json.loads(row["loadout"]),
            "appearance": clean_look(look, level_from_xp(row["xp"]))}


def validate_new(username, password):
    if not isinstance(username, str) or not USERNAME_RE.match(username):
        raise AccountError("usuário: 3 a 16 letras, números ou _")
    if not isinstance(password, str) or not PASSWORD_MIN <= len(password) <= PASSWORD_MAX:
        raise AccountError(f"senha: {PASSWORD_MIN} a {PASSWORD_MAX} caracteres")


def create_user(username, pass_hash, salt):
    try:
        with _db() as con:
            con.execute(
                "INSERT INTO users (username, username_key, pass_hash, salt, created) VALUES (?, ?, ?, ?, ?)",
                (username, username.lower(), pass_hash, salt, time.time()),
            )
    except sqlite3.IntegrityError:
        raise AccountError("esse usuário já existe")


def get_credentials(username):
    """(id, pass_hash, salt) ou None."""
    if not isinstance(username, str):
        return None
    with _db() as con:
        row = con.execute("SELECT id, pass_hash, salt FROM users WHERE username_key = ?", (username.lower(),)).fetchone()
    return (row["id"], row["pass_hash"], row["salt"]) if row else None


def check_hash(expected, given):
    return hmac.compare_digest(expected, given)


def _token_hash(token):
    return hashlib.sha256(token.encode()).hexdigest()


def new_session(user_id):
    token = secrets.token_urlsafe(32)
    with _db() as con:
        con.execute("INSERT INTO sessions VALUES (?, ?, ?)", (_token_hash(token), user_id, time.time() + SESSION_DAYS * 86400))
    return token


def end_session(token):
    if token:
        with _db() as con:
            con.execute("DELETE FROM sessions WHERE token_hash = ?", (_token_hash(token),))


def user_by_token(token):
    """Perfil + id do usuário dono do token (ou None se inválido/expirado)."""
    if not token:
        return None
    with _db() as con:
        row = con.execute(
            "SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires > ?",
            (_token_hash(token), time.time()),
        ).fetchone()
    return {"id": row["id"], **_profile(row)} if row else None


def save_profile(user_id, loadout=None, appearance=None):
    """Guarda arsenal e/ou visual. Arsenal: ids válidos, sem repetição, liberados no nível, até MAX_EQUIP.
    Visual: cada opção precisa estar liberada no nível (senão volta ao padrão)."""
    with _db() as con:
        row = con.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        lv = level_from_xp(row["xp"])
        if loadout is not None:
            clean = []
            for w in loadout if isinstance(loadout, list) else []:
                if isinstance(w, str) and WEAPON_LEVEL.get(w, 99) <= lv and w not in clean:
                    clean.append(w)
            con.execute("UPDATE users SET loadout = ? WHERE id = ?", (json.dumps(clean[:MAX_EQUIP]), user_id))
        if appearance is not None:
            con.execute("UPDATE users SET appearance = ? WHERE id = ?", (json.dumps(clean_look(appearance, lv)), user_id))
        row = con.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    return _profile(row)


def clean_for_match(username, loadout, look):
    """Arsenal e visual que o jogador quer usar no online, validados pelo nível da conta dele."""
    with _db() as con:
        row = con.execute("SELECT xp FROM users WHERE username_key = ?", (str(username).lower(),)).fetchone()
    lv = level_from_xp(row["xp"]) if row else 1
    clean = []
    for w in loadout if isinstance(loadout, list) else []:
        if isinstance(w, str) and WEAPON_LEVEL.get(w, 99) <= lv and w not in clean:
            clean.append(w)
    return clean[:MAX_EQUIP], clean_look(look, lv)


def add_xp(user_id, gain):
    """Soma o XP de uma partida (limitado a MAX_XP_PER_MATCH)."""
    if not isinstance(gain, (int, float)) or gain != gain:
        raise AccountError("XP inválido")
    gain = int(max(0, min(MAX_XP_PER_MATCH, gain)))
    with _db() as con:
        con.execute("UPDATE users SET xp = xp + ? WHERE id = ?", (gain, user_id))
        row = con.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    return _profile(row)
