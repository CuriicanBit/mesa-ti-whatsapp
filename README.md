# MesaTI Campus — Mesa de Servicios TI Universitaria

Aplicación web full-stack para la gestión de incidencias tecnológicas en salas académicas universitarias, conectada a **PostgreSQL (Neon)** mediante **Prisma ORM**.

## Funcionalidades incluidas

- **`/` (Dashboard principal)**: Resumen operativo de tickets, filtros por estado (`Activos`, `Abiertos`, `En proceso`, `Cerrados`, `Todos`), sala y carrera, buscador en vivo, tabla con Folio correlativo, Sala, Profesor, Carrera, Categoría, Estado, Tiempo transcurrido y acciones para **Tomar Ticket**, **Cerrar Ticket** e inspeccionar la bitácora de mensajes.
- **`/nuevo` (Formulario de reporte)**: Selector de salas activas desde Neon PostgreSQL, registro automático del profesor por correo electrónico si no existe, generación de folio correlativo `TI-AAAA-XXXX` y redirección al dashboard.
- **`/estadisticas`**: Vista base reservada para métricas futuras (*En construcción*).

## Ejecución local

```bash
npm install
npx prisma db push
npx prisma generate
npx tsx prisma/seed.ts
npm run dev
```

## Cómo conectar este proyecto a GitHub

1. Inicializa el repositorio local y guarda los cambios:
   ```bash
   git init
   git add .
   git commit -m "feat: mesa de servicios TI con Prisma y Neon"
   ```
2. Crea un nuevo repositorio vacío en [GitHub](https://github.com/new) (por ejemplo, `mesa-ti-campus`).
3. Conecta el remoto y sube la rama principal:
   ```bash
   git branch -M main
   git remote add origin https://github.com/<tu-usuario>/mesa-ti-campus.git
   git push -u origin main
   ```

## Cómo desplegar en Vercel

1. Inicia sesión en [Vercel](https://vercel.com) y selecciona **Add New → Project**.
2. Importa tu repositorio `mesa-ti-campus` desde GitHub.
3. En **Project Settings → Environment Variables**, agrega:
   - `DATABASE_URL`: Tu cadena de conexión de PostgreSQL en Neon (`postgresql://...?sslmode=require`).
   - `APP_URL`: La URL asignada por Vercel.
4. En **Build & Output Settings**, verifica:
   - **Install Command**: `npm install`
   - **Build Command**: `npx prisma generate && npm run build`
5. Haz clic en **Deploy**. Cada `git push` a `main` actualizará el despliegue automáticamente.
