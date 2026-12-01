# MesaTI Campus — Mesa de Servicios TI Universitaria

Aplicación web full-stack para la gestión de incidencias tecnológicas en salas académicas universitarias.

## Funcionalidades incluidas

- **`/` (Dashboard principal)**: Resumen operativo de tickets, filtros por estado (`Activos`, `Abiertos`, `En proceso`, `Cerrados`, `Todos`), sala y carrera, buscador en vivo, tabla con Folio correlativo, Sala, Profesor, Carrera, Categoría, Estado, Tiempo transcurrido y acciones para **Tomar Ticket**, **Cerrar Ticket** e inspeccionar la bitácora de mensajes.
- **`/nuevo` (Formulario de reporte)**: Selector de salas activas desde PostgreSQL, registro automático del profesor por correo electrónico si no existe, generación de folio correlativo `TI-AAAA-XXXX` y redirección al dashboard.
- **`/estadisticas`**: Vista base reservada para métricas y reportes futuros.

## Arquitectura técnica

- **Frontend**: React 19, TypeScript, Tailwind CSS v4 y componentes accesibles estilo shadcn/ui (Radix UI + Lucide Icons + Sonner).
- **Backend**: Express + TypeScript con verificación de sesión mediante Firebase Authentication.
- **Base de datos**: PostgreSQL (Cloud SQL en AI Studio) mediante Drizzle ORM (`src/db/schema.ts`), con tablas `salas`, `profesores`, `tickets`, `mensajes` y `users`.

## Cómo conectar este proyecto a GitHub

1. Inicializa un repositorio local si aún no existe y confirma los archivos:
   ```bash
   git init
   git add .
   git commit -m "feat: mesa de servicios TI universitaria"
   ```
2. Crea un nuevo repositorio vacío en [GitHub](https://github.com/new) (por ejemplo, `mesa-ti-campus`).
3. Conecta tu repositorio local y sube la rama principal:
   ```bash
   git branch -M main
   git remote add origin https://github.com/<tu-usuario>/mesa-ti-campus.git
   git push -u origin main
   ```

## Cómo desplegar en Vercel

1. Inicia sesión en [Vercel](https://vercel.com) y haz clic en **Add New → Project**.
2. Importa el repositorio `mesa-ti-campus` desde tu cuenta de GitHub.
3. Configura las variables de entorno en **Project Settings → Environment Variables**:
   - `SQL_HOST`, `SQL_DB_NAME`, `SQL_USER`, `SQL_PASSWORD` (o las credenciales de tu instancia PostgreSQL).
   - `APP_URL` con la URL asignada por Vercel.
4. En **Build & Output Settings**, configura:
   - **Build Command**: `npm run build`
   - **Install Command**: `npm install`
5. Haz clic en **Deploy**. Cada `git push` posterior a `main` desplegará automáticamente una nueva versión en Vercel.

## Ejecución local

```bash
npm install
npm run dev
```
