document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("loginForm");

  form.addEventListener("submit", function(e) {
    e.preventDefault();

    const email = document.getElementById("email").value;
    const senha = document.getElementById("senha").value;
    const tipo = document.getElementById("tipo").value;

    if (!email || !senha || !tipo) {
      alert("Preencha todos os campos!");
      return;
    }

    fetch("http://localhost:5000/login", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, senha, tipo })
    })
    .then(r => r.json())
    .then(d => {
      if (d.status === "ok") {
        // Guardar dados para o front usar
        localStorage.setItem("userName", d.nome);
        localStorage.setItem("userType", d.tipo);

        // Vai para a tela principal
        window.location.href = "index.html";
      } else {
        alert(d.msg || "Erro no login.");
      }
    })
    .catch(err => {
      console.error(err);
      alert("Erro ao conectar ao servidor.");
    });
  });
});
