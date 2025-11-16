from flask import Flask, request, jsonify, session
from flask_cors import CORS
from database import get_connection
from werkzeug.security import generate_password_hash, check_password_hash

app = Flask(__name__, static_folder=None)
app.secret_key = "troque-esta-chave-por-uma-segura"
CORS(app, supports_credentials=True)  # permite cookies de sessão

# -------------------------
# Cadastro
# -------------------------
@app.post("/cadastro")
def cadastro():
    data = request.json
    nome = data.get("nome")
    email = data.get("email")
    senha = data.get("senha")
    tipo = data.get("tipo")

    if not all([nome, email, senha, tipo]):
        return jsonify({"status": "erro", "msg": "Campos incompletos"}), 400

    hashed = generate_password_hash(senha)

    conn = get_connection()
    cur = conn.cursor()
    try:
        cur.execute(
            "INSERT INTO usuarios (nome, email, senha, tipo) VALUES (?, ?, ?, ?)",
            (nome, email, hashed, tipo)
        )
        conn.commit()
        return jsonify({"status": "ok", "msg": "Usuário cadastrado com sucesso!"})
    except Exception as e:
        return jsonify({"status": "erro", "msg": "Email já cadastrado ou erro."}), 400
    finally:
        conn.close()

# -------------------------
# Login
# -------------------------
@app.post("/login")
def login():
    data = request.json
    email = data.get("email")
    senha = data.get("senha")
    tipo = data.get("tipo")

    if not all([email, senha, tipo]):
        return jsonify({"status": "erro", "msg": "Campos incompletos"}), 400

    conn = get_connection()
    cur = conn.cursor()
    cur.execute("SELECT * FROM usuarios WHERE email = ? AND tipo = ?", (email, tipo))
    user = cur.fetchone()
    conn.close()

    if not user:
        return jsonify({"status": "erro", "msg": "Usuário não encontrado"}), 404

    if check_password_hash(user["senha"], senha):
        session["user_id"] = user["id"]
        session["nome"] = user["nome"]
        session["tipo"] = user["tipo"]
        return jsonify({"status": "ok", "nome": user["nome"], "tipo": user["tipo"]})
    else:
        return jsonify({"status": "erro", "msg": "Senha incorreta"}), 401

# -------------------------
# Listar consultas do usuário logado
# -------------------------
@app.get("/consultas")
def listar_consultas():
    if "user_id" not in session:
        return jsonify({"status": "erro", "msg": "Não logado"}), 401

    conn = get_connection()
    cur = conn.cursor()
    cur.execute("SELECT * FROM consultas WHERE usuario_id = ? ORDER BY data ASC", (session["user_id"],))
    rows = cur.fetchall()
    conn.close()
    consultas = [dict(row) for row in rows]
    return jsonify(consultas)

# -------------------------
# Agendar
# -------------------------
@app.post("/agendar")
def agendar():
    if "user_id" not in session:
        return jsonify({"status": "erro", "msg": "Não logado"}), 401

    data = request.json
    medico = data.get("medico")
    especialidade = data.get("especialidade")
    data_ag = data.get("data")
    horario = data.get("horario")

    if not all([medico, especialidade, data_ag, horario]):
        return jsonify({"status": "erro", "msg": "Campos incompletos"}), 400

    conn = get_connection()
    cur = conn.cursor()
    cur.execute("""
        INSERT INTO consultas (usuario_id, medico, especialidade, data, horario)
        VALUES (?, ?, ?, ?, ?)
    """, (session["user_id"], medico, especialidade, data_ag, horario))
    conn.commit()
    conn.close()
    return jsonify({"status": "ok", "msg": "Consulta agendada!"})

# -------------------------
# Cancelar
# -------------------------
@app.post("/cancelar")
def cancelar():
    if "user_id" not in session:
        return jsonify({"status": "erro", "msg": "Não logado"}), 401

    data = request.json
    consulta_id = data.get("id")
    if not consulta_id:
        return jsonify({"status": "erro", "msg": "ID ausente"}), 400

    conn = get_connection()
    cur = conn.cursor()
    cur.execute("UPDATE consultas SET status='Cancelada' WHERE id = ? AND usuario_id = ?", (consulta_id, session["user_id"]))
    conn.commit()
    conn.close()
    return jsonify({"status": "ok", "msg": "Consulta cancelada"})

# -------------------------
# Logout
# -------------------------
@app.get("/logout")
def logout():
    session.clear()
    return jsonify({"status": "ok"})

# -------------------------
if __name__ == "__main__":
    app.run(debug=True)
