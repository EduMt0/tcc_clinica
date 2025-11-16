// Variável global para saber quem está logando
let currentUserType = 'paciente';

// Função para trocar as abas de login
function switchTab(tipo) {
    currentUserType = tipo;
    // Atualiza visualmente o botão ativo
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelector(`.tab-btn[onclick="switchTab('${tipo}')"]`).classList.add('active');
    
    // Atualiza o título (Paciente, Médico, etc.)
    const titulo = tipo.charAt(0).toUpperCase() + tipo.slice(1);
    document.getElementById('loginTitle').textContent = `Login do ${titulo}`;
}

// Função que faz o login (chamada pelo onsubmit do index.html)
function handleLogin(event) {
    event.preventDefault(); // Impede o recarregamento da página
    const form = event.target;
    
    const email = form.email.value; // Pega 'email'
    const senha = form.password.value;
    const tipo = currentUserType; // Pega da aba selecionada

    fetch("http://localhost:5000/login", {
        method: "POST",
        credentials: "include", // ESSENCIAL para a sessão funcionar
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, senha, tipo })
    })
    .then(r => r.json())
    .then(d => {
        if (d.status === "ok") {
            // 1. Salva no localStorage para o front-end saber quem é
            localStorage.setItem("userName", d.nome);
            localStorage.setItem("userType", d.tipo);

            // 2. Atualiza o "Bem-vindo"
            document.getElementById("userName").textContent = d.nome;

            // 3. Troca as telas
            document.getElementById("loginScreen").style.display = "none";
            document.getElementById("mainApp").style.display = "block";
            
            // 4. Carrega os dados do usuário
            fetchConsultas();
            generateCalendar();
        } else {
            alert(d.msg || "Erro no login.");
        }
    })
    .catch(err => {
        console.error(err);
        alert("Erro ao conectar ao servidor.");
    });
}


// script principal do front-end integrado ao backend Flask
let appointments = []; // local view

document.addEventListener("DOMContentLoaded", () => {
  checkLoginStatus();
  if (localStorage.getItem("userType")) {
    const userName = localStorage.getItem("userName");
    if (userName && document.getElementById("userName")) {
      document.getElementById("userName").textContent = userName;
    }
    fetchConsultas();
    generateCalendar();
  }
});

function checkLoginStatus() {
  const userType = localStorage.getItem("userType");
  const loginScreen = document.getElementById("loginScreen");
  const mainApp = document.getElementById("mainApp");

  if (userType) {
    if (loginScreen) loginScreen.style.display = "none";
    if (mainApp) mainApp.style.display = "block";
  } else {
    // CORRIGIDO: Era 'block' duas vezes, agora é 'block' e 'none'
    if (loginScreen) loginScreen.style.display = "flex"; // login screen usa flex
    if (mainApp) mainApp.style.display = "none";
  }
}

function fetchConsultas() {
  fetch("http://localhost:5000/consultas", { credentials: "include" })
    .then(r => r.json())
    .then(data => {
      if (data && Array.isArray(data)) {
        appointments = data;
        renderAppointments();
      } else {
        console.warn(data);
      }
    })
    .catch(err => console.error(err));
}

function renderAppointments() {
  const tbody = document.getElementById("appointmentsTableBody");
  if (!tbody) return;
  tbody.innerHTML = "";

  if (!appointments || appointments.length === 0) {
    const row = document.createElement("tr");
    row.innerHTML = `<td colspan="6" style="text-align:center; padding:2rem; color:#666">Nenhuma consulta agendada</td>`;
    tbody.appendChild(row);
    return;
  }

  appointments.forEach(appointment => {
    const row = document.createElement("tr");
    // Ajuste para lidar com fuso horário (mostra a data local e não UTC)
    const dataObj = new Date(appointment.data + 'T00:00:00-03:00'); // Assume -03:00 (BRT)
    const formattedDate = dataObj.toLocaleDateString("pt-BR", {timeZone: 'America/Sao_Paulo'});

    row.innerHTML = `
      <td>${formattedDate}</td>
      <td>${appointment.horario}</td>
      <td>${appointment.especialidade}</td>
      <td>${appointment.medico}</td>
      <td><span class="status-badge status-${appointment.status.toLowerCase()}">${appointment.status}</span></td>
      <td>
        ${appointment.status === "Agendada" ? `
          <div class="action-buttons">
            <button class="btn-small btn-reschedule" onclick="startRemarcar(${appointment.id})">Remarcar</button>
            <button class="btn-small btn-cancel" onclick="cancelAppointment(${appointment.id})">Cancelar</button>
          </div>
        ` : "-"}
      </td>
    `;
    tbody.appendChild(row);
  });
}

// ---------------- Scheduler (mantive lógica do seu front, integrando confirm)
let currentStep = 1;
let selectedDoctor = null;
let selectedSpecialty = null;
let selectedDate = null;
let selectedTime = null;
let editingAppointmentId = null;
const currentDate = new Date();

function openScheduler() {
  editingAppointmentId = null;
  document.getElementById("modalTitle").textContent = "Agendar Nova Consulta";
  resetScheduler();
  document.getElementById("schedulerModal").style.display = "block";
}

function closeScheduler() {
  document.getElementById("schedulerModal").style.display = "none";
  resetScheduler();
}

function resetScheduler() {
  currentStep = 1;
  selectedDoctor = null;
  selectedSpecialty = null;
  selectedDate = null;
  selectedTime = null;
  document.querySelectorAll(".step").forEach(s => s.classList.remove("active"));
  const s1 = document.getElementById("step1");
  if (s1) s1.classList.add("active");
  document.querySelectorAll(".doctor-card").forEach(c => c.classList.remove("selected"));
  document.querySelectorAll(".calendar-day").forEach(d => d.classList.remove("selected"));
  document.querySelectorAll(".time-slot").forEach(t => t.classList.remove("selected"));
  updateButtons();
}

function updateButtons() {
  const prevBtn = document.getElementById("prevBtn");
  const nextBtn = document.getElementById("nextBtn");
  const confirmBtn = document.getElementById("confirmBtn");
  if (prevBtn) prevBtn.style.display = currentStep > 1 ? "block" : "none";
  if (nextBtn) nextBtn.style.display = currentStep < 4 ? "block" : "none";
  if (confirmBtn) confirmBtn.style.display = currentStep === 4 ? "block" : "none";

  if (nextBtn) {
    nextBtn.disabled = true;
    if (currentStep === 1) nextBtn.disabled = !selectedDoctor;
    if (currentStep === 2) nextBtn.disabled = !selectedDate;
    if (currentStep === 3) nextBtn.disabled = !selectedTime;
  }
}

function selectDoctor(doctor, specialty, element) {
  selectedDoctor = doctor;
  selectedSpecialty = specialty;
  document.querySelectorAll(".doctor-card").forEach(c => c.classList.remove("selected"));
  if (element) element.classList.add("selected");
  updateButtons();
}

function nextStep() {
  if (currentStep < 4) {
    document.getElementById(`step${currentStep}`).classList.remove("active");
    currentStep++;
    document.getElementById(`step${currentStep}`).classList.add("active");
    if (currentStep === 4) updateConfirmation();
    updateButtons();
  }
}

function previousStep() {
  if (currentStep > 1) {
    document.getElementById(`step${currentStep}`).classList.remove("active");
    currentStep--;
    document.getElementById(`step${currentStep}`).classList.add("active");
    updateButtons();
  }
}

// Calendar generation (simplificada, igual à sua)
function generateCalendar() {
  const calendarGrid = document.getElementById("calendarGrid");
  const currentMonthElement = document.getElementById("currentMonth");
  if (!calendarGrid || !currentMonthElement) return;

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  currentMonthElement.textContent = new Date(year, month).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

  calendarGrid.innerHTML = "";
  const dayHeaders = ["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"];
  dayHeaders.forEach(day => {
    const dh = document.createElement("div");
    dh.textContent = day;
    dh.style.fontWeight = "bold";
    dh.style.textAlign = "center";
    dh.style.padding = "0.5rem";
    dh.style.backgroundColor = "#f8f9fa";
    calendarGrid.appendChild(dh);
  });

  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const today = new Date(); today.setHours(0,0,0,0);

  for (let i = 0; i < firstDay.getDay(); i++) {
    const empty = document.createElement("div");
    empty.className = "calendar-day disabled other-month";
    calendarGrid.appendChild(empty);
  }

  for (let d = 1; d <= lastDay.getDate(); d++) {
    const dayEl = document.createElement("div");
    dayEl.className = "calendar-day";
    dayEl.textContent = d;
    const dayDate = new Date(year, month, d);
    const dayOfWeek = dayDate.getDay();
    if (dayDate < today || dayOfWeek === 0 || dayOfWeek === 6) {
      dayEl.classList.add("disabled");
    } else {
      dayEl.onclick = () => {
        selectedDate = dayDate;
        document.querySelectorAll(".calendar-day").forEach(c => c.classList.remove("selected"));
        dayEl.classList.add("selected");
        updateButtons();
      };
    }
    calendarGrid.appendChild(dayEl);
  }
}

function previousMonth() {
  currentDate.setMonth(currentDate.getMonth() - 1);
  generateCalendar();
}
function nextMonth() {
  currentDate.setMonth(currentDate.getMonth() + 1);
  generateCalendar();
}

function selectTime(time, el) {
  selectedTime = time;
  document.querySelectorAll(".time-slot").forEach(s => s.classList.remove("selected"));
  if (el) el.classList.add("selected");
  updateButtons();
}

function updateConfirmation() {
  document.getElementById("confirmDoctor").textContent = selectedDoctor || "Não selecionado";
  document.getElementById("confirmSpecialty").textContent = selectedSpecialty || "Não selecionada";
  document.getElementById("confirmDate").textContent = selectedDate ? selectedDate.toLocaleDateString("pt-BR") : "Não selecionada";
  document.getElementById("confirmTime").textContent = selectedTime || "Não selecionado";
}

// Confirm appointment -> chama backend
function confirmAppointment() {
  if (!selectedDoctor || !selectedDate || !selectedTime) {
    alert("Complete todas as informações antes de confirmar.");
    return;
  }

  const payload = {
    medico: selectedDoctor,
    especialidade: selectedSpecialty,
    data: selectedDate.toISOString().split("T")[0],
    horario: selectedTime
  };

  fetch("http://localhost:5000/agendar", {
    method: "POST",
    credentials: "include",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify(payload)
  })
  .then(r => r.json())
  .then(d => {
    if (d.status === "ok") {
      showToast(d.msg || "Consulta agendada!");
      fetchConsultas();
      closeScheduler();
    } else {
      alert(d.msg || "Erro ao agendar");
    }
  })
  .catch(err => {
    console.error(err);
    alert("Erro ao conectar com servidor");
  });
}

function startRemarcar(id) {
  // Simplificado: vamos abrir modal para remarcar (carrega a consulta e popula)
  const apt = appointments.find(a => a.id === id);
  if (!apt) return;
  editingAppointmentId = id;
  selectedDoctor = apt.medico;
  selectedSpecialty = apt.especialidade;
  selectedDate = new Date(apt.data + "T00:00:00-03:00"); // Assume BRT
  selectedTime = apt.horario;

  document.getElementById("modalTitle").textContent = "Remarcar Consulta";
  document.getElementById("schedulerModal").style.display = "block";
  // marca visualmente o médico que bate com o nome
  document.querySelectorAll(".doctor-card").forEach(card => {
    if (card.querySelector("h5").textContent === selectedDoctor) card.classList.add("selected");
  });
  generateCalendar();
  updateButtons();
}

function cancelAppointment(id) {
  if (!confirm("Tem certeza que deseja cancelar esta consulta?")) return;
  fetch("http://localhost:5000/cancelar", {
    method: "POST",
    credentials: "include",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify({ id })
  })
  .then(r => r.json())
  .then(d => {
    if (d.status === "ok") {
      showToast(d.msg || "Consulta cancelada");
      fetchConsultas();
    } else {
      alert(d.msg || "Erro");
    }
  })
  .catch(err => {
    console.error(err);
    alert("Erro na conexão");
  });
}

function showToast(message) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 3000);
}

window.onclick = (event) => {
  const modal = document.getElementById("schedulerModal");
  if (event.target === modal) closeScheduler();
};

function logout() {
  if (!confirm("Deseja sair?")) return;
  
  fetch("http://localhost:5000/logout", { credentials: "include" })
    .then(() => {
        localStorage.removeItem("userType");
        localStorage.removeItem("userName");
        // Recarrega a página para voltar à tela de login
        window.location.reload(); 
    })
    .catch(err => console.error(err));
}