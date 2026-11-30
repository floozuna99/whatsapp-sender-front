# WhatsApp Sender · Altamira (front)

Front en React + Vite. Se conecta al proyecto de Supabase `whatsapp-sender`. **No contiene claves secretas**: el token de Meta vive solo en los secretos de las Edge Functions de Supabase.

## Qué incluye
- Ingreso con correo y contraseña (Supabase Auth)
- Tablero: enviados, con error, recibidos, leídos, respondidos y tasa de apertura
- Campañas: crear (archivo o contactos del área), enviar con confirmación, ver el estado de cada mensaje
- Contactos: importar .xlsx/.csv con registro del consentimiento
- Plantillas aprobadas por Meta (alta solo para administradores)
- Usuarios (solo administradores) y Mi cuenta (cambio de contraseña)
- Centro de costos por área, con tarifas editables

## Desplegar en Vercel
1. Subí esta carpeta a un repositorio de GitHub (sin `node_modules`, `dist` ni `.env`).
2. En vercel.com: **Add New → Project** → importá el repositorio. Vercel detecta Vite solo.
3. En **Environment Variables** agregá estas dos (valores en `.env.example`):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. **Deploy**.

Alternativa sin GitHub: desde esta carpeta, `npx vercel` (pide iniciar sesión) y después `npx vercel --prod`.

## Crear usuarios
Una vez que existe el primer administrador, el resto se gestiona desde la pestaña **Usuarios** de la app (crear, editar rol y área, desactivar, cambiar contraseña, eliminar). Cada persona puede cambiar su contraseña en **Mi cuenta**.

El primer administrador se crea a mano:

1. Supabase → **Authentication → Users → Add user** (correo y contraseña).
2. Asignale un rol y un área en el **SQL Editor**:

```sql
-- Administrador (ve todas las áreas)
insert into public.profiles (user_id, nombre, role)
select id, 'Nombre Apellido', 'admin' from auth.users where email = 'correo@altamira...';

-- Usuario de un área: comercial | cobranzas | rrhh | consorcios
insert into public.profiles (user_id, nombre, role, area_id)
select id, 'Nombre Apellido', 'area', 'cobranzas' from auth.users where email = 'correo@altamira...';
```

Un usuario sin fila en `profiles` entra pero no ve datos.

## Recuperar contraseña
En la pantalla de ingreso, **Olvidé mi contraseña** envía un enlace por correo. Para que funcione, en Supabase → **Authentication → URL Configuration** agregá la dirección del sitio en Vercel (por ejemplo `https://tu-sitio.vercel.app`) como **Redirect URL**. Para uso real conviene configurar un servidor de correo propio (SMTP) en Authentication, porque el que trae Supabase por defecto tiene un límite muy bajo de envíos.

## Simulador de costos
En **Centro de costos** hay una calculadora (cantidad de mensajes × tarifa del tipo de envío, por país y centro de costos). Lee las tarifas vigentes de la tabla `rate_card`, así que al editar las tarifas el simulador se actualiza solo.

## Desarrollo local
```
cp .env.example .env
npm install
npm run dev
```

## Pendiente para enviar de verdad
Cargar los secretos de las Edge Functions en Supabase (Edge Functions → Secrets): `WHATSAPP_TOKEN`, `WA_PHONE_NUMBER_ID`, `WA_VERIFY_TOKEN`, `WA_APP_SECRET`, y registrar el webhook en Meta con la URL de la función `wa-webhook`.
