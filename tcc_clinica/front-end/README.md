# Sistema de Agendamento Médico - Clínica Saúde Total

Sistema completo para agendamento de consultas médicas com diferentes tipos de usuários.

## 🚀 Funcionalidades

### Para Pacientes
- Login seguro
- Agendamento de consultas
- Visualização de consultas agendadas
- Remarcação de consultas
- Cancelamento de consultas

### Para Médicos
- Login específico
- Dashboard médico (em desenvolvimento)

### Para Administrativos
- Login administrativo
- Painel de administração (em desenvolvimento)

## 📋 Pré-requisitos

- Servidor web (Apache, Nginx)
- PHP 7.4 ou superior
- MySQL 5.7 ou superior
- Navegador moderno com JavaScript habilitado

## 🛠️ Instalação

### 1. Configuração do Banco de Dados

```sql
-- Execute o arquivo database/schema.sql no seu MySQL
-- Isso criará o banco 'clinica' com as tabelas necessárias