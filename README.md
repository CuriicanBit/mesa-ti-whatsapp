# MesaTI Campus — Mesa de Servicios TI Universitaria

Aplicación web full-stack para la gestión de incidencias tecnológicas en salas académicas universitarias, conectada a **PostgreSQL (Neon)** mediante **Prisma ORM** y autenticación local con **bcrypt**.

## Rutas y permisos

- **`/login`** *(pública)*: Inicio de sesión con correo electrónico y contraseña contra la tabla `Usuario` de Neon.
- **`/nuevo`** *(pública)*: Formulario para reportar fallas en salas (soporta `?sala=CODIGO` para preseleccionar y bloquear la sala desde códigos QR).
- **`/`** *(protegida)*: Dashboard principal de tickets con filtros por estado, sala y carrera, acciones **Tomar Ticket** y **Cerrar Ticket**, y bitácora de mensajes.
- **`/admin/salas`** *(protegida)*: Gestión de salas en Neon, generación/descarga de códigos QR (`https://mesa-ti-whatsapp.vercel.app/nuevo?sala=...`) y copia de enlace directo de WhatsApp.
- **`/estadisticas`** *(protegida)*: Vista reservada (*En construcción*).

## Ejecución local

```bash
npm install
npx prisma db push
npx prisma generate
npx tsx prisma/seed.ts
npm run dev
```

Al ejecutar el seed o iniciar el servidor por primera vez, se crea automáticamente el usuario administrador inicial si no existe (`admin@autonoma.cl` con rol `ADMIN` y contraseña encriptada con bcrypt).

## Cómo conectar este proyecto a GitHub

1. Inicializa el repositorio local y guarda los cambios:
   ```bash
   git init
   git add .
   git commit -m "feat: autenticacion local con Prisma, Neon y QR por sala"
   ```
2. Crea un nuevo repositorio vacío en [GitHub](https://github.com/new) (por ejemplo, `mesa-ti-whatsapp`).
3. Conecta el remoto y sube la rama principal:
   ```bash
   git branch -M main
   git remote add origin https://github.com/<tu-usuario>/mesa-ti-whatsapp.git
   git push -u origin main
   ```

## Cómo desplegar en Vercel

1. Inicia sesión en [Vercel](https://vercel.com) y selecciona **Add New → Project**.
2. Importa tu repositorio desde GitHub.
3. En **Project Settings → Environment Variables**, agrega:
   - `DATABASE_URL`: Cadena de conexión de PostgreSQL en Neon (`postgresql://...?sslmode=require`).
   - `SESSION_SECRET`: Clave secreta aleatoria de al menos 32 caracteres para firmar los tokens de sesión.
   - `APP_URL`: La URL asignada por Vercel.
4. En **Build & Output Settings**, configura:
   - **Install Command**: `npm install`
   - **Build Command**: `npx prisma generate && npm run build`
5. Haz clic en **Deploy**.
