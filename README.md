# Estante — PWA de Biblioteca Personal, Progreso de Lectura y Préstamos

**Asignatura:** Aplicaciones Web Progresivas  
**Carrera:** Ingeniería en Desarrollo y Gestión de Software  
**Docente:** Prof. Yeivi Jara Ruiz

---

## ¿Qué problema real resuelve?

Muchos estudiantes y lectores olvidan en qué página se quedaron, qué libros técnicos o novelas tienen pendientes, qué frases quisieron guardar y —muy común— **a qué amigo o compañero le prestaron un libro físico**. Además, suele leerse en transporte público, aviones, aulas o cafeterías **sin conexión estable a internet**.

**Estante** es una **Aplicación Web Progresiva (PWA) offline-first** clara y ligera que permite:
1. Llevar el control de tu **meta de lectura anual** y el avance por páginas (`+10 pág.` en un clic).
2. Buscar millones de libros reales con portada, autor, año y páginas gracias a la **API pública de Open Library** y agregarlos a tu estante con un botón.
3. Registrar **a quién le prestaste tus libros** (`Prestados`), calificación en estrellas y citas/notas personales.
4. **Funcionar 100% sin conexión** (Service Worker + caché de portadas + IndexedDB) y sincronizar automáticamente con **Supabase PostgreSQL** al recuperar señal.
5. Instalarse en teléfonos Android, iPhone y computadoras mediante HTTPS.

---

## Arquitectura simple y fácil de explicar

Solo usa **2 tablas en Supabase** (`User` y `Book`) y **3 pestañas principales** (`Biblioteca`, `Explorar`, `Ajustes`):

| Capa | Archivos principales | Función |
| --- | --- | --- |
| Base de datos | `prisma/schema.prisma`, `prisma/seed.ts` | 2 modelos en Supabase PostgreSQL conectados por el **Transaction Pooler (`:6543`)** para no perder conexiones y `:5432` para migraciones. |
| Backend & API externa | `src/app/api/books/*`, `src/app/api/goal`, `src/app/api/search`, `src/app/api/auth/*`, `src/app/api/health` | CRUD completo de libros, meta anual, autenticación segura (`scrypt` + cookie `HttpOnly`) y consumo en vivo de **Open Library API**. |
| PWA y Offline | `public/manifest.json`, `public/sw.js`, `public/offline.html`, `src/lib/offline-store.ts`, `src/lib/books-client.ts` | Manifiesto instalable, Service Worker con caché de App Shell + portadas + búsquedas, IndexedDB y sincronización automática con deduplicación por `clientId`. |
| Interfaz | `src/components/EstanteApp.tsx`, `BookModal.tsx`, `ExploreTab.tsx`, `SettingsTab.tsx`, `BookCover.tsx` | Diseño editorial cálido, adaptable a móvil y escritorio, exportación a CSV y panel de estado PWA. |

---

## Cómo ejecutar localmente

1. Instalar dependencias y sincronizar base de datos:
   ```bash
   npm install
   npm run db:generate
   npm run db:push
   npm run db:seed
   ```
2. Compilar e iniciar en modo producción (recomendado para probar Service Worker e instalación):
   ```bash
   npm run build
   npm run start
   ```
3. Abrir `http://localhost:3000`.
   - Inicia de inmediato con la biblioteca demo (`demo@estante.app` / `Estante2026!`) y permite crear cuentas propias en **Ajustes → Usar mi cuenta**.

---

## Cómo demostrar el funcionamiento offline

1. Abre **Chrome DevTools → Network → Offline**.
2. En cualquier libro en **Leyendo ahora**, presiona **+10 pág.** o agrega un libro nuevo / registra un préstamo.
3. Verás la etiqueta **Offline** y el contador de pendientes; recarga la página sin internet y la biblioteca (incluidas sus portadas en caché) sigue funcionando.
4. Vuelve a **No throttling**: Estante sincroniza automáticamente la cola con Supabase PostgreSQL.

---

## Pruebas automatizadas

```bash
npm test
```

---

## Publicación en servidor online con HTTPS (Vercel)

1. Sube este repositorio a GitHub (`.env` está excluido en `.gitignore`).
2. Importa el repositorio en [Vercel](https://vercel.com/new).
3. En **Environment Variables**, añade las variables indicadas en `.env.example`:
   - `DATABASE_URL` (Supabase Transaction Pooler puerto **6543** con `?pgbouncer=true&sslmode=require`)
   - `DIRECT_URL` (Supabase Session Pooler puerto **5432** con `?sslmode=require`)
   - `AUTH_SECRET` (clave aleatoria de 32+ caracteres)
4. Despliega para obtener tu URL pública con **HTTPS** lista para instalar como PWA.
