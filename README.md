# VidaMayor: Portal de Comercio Electrónico Accesible para Personas Mayores

**Manual técnico**

[ALEXANDER RIVERO PARDO]

[TECNOLOGÍA EN DESARROLLO DE SOFTWARE FICHA 3013187, SENA]

[TECNOLOGÍA EN DESARROLLO DE SOFTWARE]

[MILCON MONTENEGRO GAMBA]

noviembre de 2026

---

## Resumen

VidaMayor es una aplicación web de comercio electrónico orientada a personas mayores de 60 años. Ofrece un catálogo de productos adaptados, pedidos con pago contra reembolso, solicitud de asesoría telefónica gratuita y un panel de administración. La aplicación se compone de un frontend en React y Vite, un backend en Node.js con Express y una base de datos MySQL. Este documento describe su arquitectura, instalación, base de datos, API y limitaciones conocidas.

*Palabras clave:* comercio electrónico, adultos mayores, usabilidad, Express, MySQL

---

## Tabla de contenido

1. [Introducción](#1-introducción)
2. [Arquitectura](#2-arquitectura)
3. [Estructura del proyecto](#3-estructura-del-proyecto)
4. [Requisitos e instalación](#4-requisitos-e-instalación)
5. [Base de datos](#5-base-de-datos)
6. [API REST](#6-api-rest)
7. [Limitaciones conocidas y mejoras](#7-limitaciones-conocidas-y-mejoras)
8. [Referencias](#referencias)

---

## 1. Introducción

### 1.1 Objetivo

Facilitar la compra en línea a personas mayores mediante una interfaz sencilla, pago al recibir el producto y acompañamiento humano por teléfono.

### 1.2 Alcance

El sistema permite explorar el catálogo, registrar pedidos, solicitar una llamada de asesoría y administrar productos, pedidos y solicitudes. No incluye pasarela de pagos en línea.

### 1.3 Usuarios

**Tabla 1**

*Tipos de usuario del sistema*

| Usuario | Descripción | Acciones principales |
|---|---|---|
| Persona mayor | Cliente final de la tienda | Consultar productos, hacer pedidos, pedir asesoría |
| Administrador | Responsable de la tienda | Gestionar productos, consultar pedidos y llamadas |

*Nota.* Elaboración propia.

---

## 2. Arquitectura

El sistema sigue una arquitectura cliente-servidor en tres capas: frontend, backend y base de datos (ver Figura 1).

**Figura 1**

*Arquitectura de primer nivel de VidaMayor*

```mermaid
flowchart TD
  U1[Persona mayor] --> F
  U2[Administrador] --> F
  subgraph F[Frontend: React + Vite]
    F1[Catálogo y carrito]
    F2[Pedido y asesoría]
    F3[Panel de administración]
  end
  F -->|Peticiones REST JSON| B
  subgraph B[Backend: Node.js + Express]
    B1[Rutas /api]
    B2[Validaciones]
    B3[Capa de datos db.ts]
  end
  B -->|Consultas SQL| D[(MySQL vidamayor_db)]
```

*Nota.* Elaboración propia.

**Tabla 2**

*Componentes y responsabilidades*

| Componente | Capa | Responsabilidades | Archivo o tecnología |
|---|---|---|---|
| Catálogo y carrito | Frontend | Mostrar productos, filtros y avisos de stock | React y Vite (`src/main.tsx`) |
| Pedido y asesoría | Frontend | Recoger datos de entrega y solicitudes de llamada | React y Vite |
| Panel de administración | Frontend | Iniciar sesión y gestionar productos | React y Vite |
| Rutas REST | Backend | Exponer los puntos de acceso `/api` | `server.ts` |
| Validaciones | Backend | Verificar datos y responder con códigos HTTP | `server.ts` |
| Capa de datos | Backend | Acceder a MySQL y controlar el stock | `src/server/db.ts` |
| Base de datos | Datos | Almacenar productos, pedidos, usuarios y solicitudes | MySQL (`vidamayor_db`) |

*Nota.* Elaboración propia.

En desarrollo, el servidor Express integra Vite como middleware. En producción (`NODE_ENV=production`), sirve los archivos compilados de la carpeta `dist`.

---

## 3. Estructura del proyecto

```text
.
├── index.html          # Documento base del frontend
├── server.ts           # Servidor Express y rutas de la API
├── schema.sql          # Esquema MySQL y datos iniciales
└── src/
    ├── main.tsx        # Punto de entrada del frontend
    └── server/
        └── db.ts       # Capa de acceso a MySQL
```

---

## 4. Requisitos e instalación

### 4.1 Requisitos

- Node.js (versión LTS recomendada)
- MySQL 8.0 o superior (el esquema usa el tipo `JSON`)
- Un cliente SQL, como MySQL Workbench o la línea de comandos

### 4.2 Pasos

1. Clonar el repositorio e instalar dependencias:

   ```bash
   git clone [URL-del-repositorio]
   cd [nombre-del-repositorio]
   npm install
   ```

2. Crear la base de datos y cargar los datos iniciales:

   ```bash
   mysql -u root -p < schema.sql
   ```

3. Crear un archivo `.env` en la raíz con la configuración (ver Tabla 3).

4. Iniciar la aplicación en modo desarrollo:

   ```bash
   npm run dev
   ```

5. Abrir `http://localhost:3000` en el navegador.

**Tabla 3**

*Variables de entorno*

| Variable | Descripción | Valor por defecto |
|---|---|---|
| `PORT` | Puerto del servidor | `3000` |
| `NODE_ENV` | Entorno (`production` sirve `dist`) | No definido |
| `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Conexión a MySQL | [Confirmar nombres en `src/server/db.ts`] |

*Nota.* Los nombres de las variables de conexión a MySQL deben confirmarse en `src/server/db.ts`. El comando `npm run dev` debe coincidir con los scripts definidos en `package.json`.

---

## 5. Base de datos

La base `vidamayor_db` usa el motor InnoDB y la codificación `utf8mb4`. Contiene cinco tablas (ver Figura 2 y Tabla 4).

**Figura 2**

*Modelo entidad-relación de VidaMayor*

```mermaid
erDiagram
  ORDERS ||--o{ ORDER_ITEMS : contiene
  PRODUCTS ||..o{ ORDER_ITEMS : "referencia logica"
  PRODUCTS {
    varchar id PK
    varchar title
    decimal price
    int stock
    enum category
    json bullets
    text carmen_advice
  }
  ORDERS {
    varchar id PK
    varchar customer_name
    varchar phone
    varchar address
    varchar city
    enum payment_method
    decimal total_amount
    enum status
  }
  ORDER_ITEMS {
    int id PK
    varchar order_id FK
    varchar product_id
    varchar product_title
    decimal unit_price
    int quantity
  }
  ADMIN_USERS {
    int id PK
    varchar username UK
    varchar password
    varchar full_name
    varchar role
  }
  ADVISORY_REQUESTS {
    int id PK
    varchar phone_number
    varchar client_name
    varchar preferred_time
    enum status
  }
```

*Nota.* Se muestran los campos principales; el esquema completo está en `schema.sql`. La relación entre `PRODUCTS` y `ORDER_ITEMS` es lógica, sin llave foránea en el esquema original. Elaboración propia.

**Tabla 4**

*Tablas de la base de datos*

| Tabla | Propósito | Valores de estado |
|---|---|---|
| `products` | Catálogo de productos con precio, stock y consejo de Carmen | Categorías: salud, hogar, movilidad, tecnología |
| `orders` | Pedidos de los clientes | pendiente, confirmado, enviado, entregado, cancelado |
| `order_items` | Líneas de cada pedido (producto, cantidad, precio unitario) | No aplica |
| `admin_users` | Cuentas de administración | No aplica |
| `advisory_requests` | Solicitudes de llamada de asesoría | pendiente, contactado, resuelto |

*Nota.* Elaboración propia a partir de `schema.sql`.

Al cargar `schema.sql` se crea un administrador inicial (usuario `admin`, contraseña `admin123`) y siete productos de ejemplo. **Cambie estas credenciales antes de cualquier uso real.**

---

## 6. API REST

Todas las rutas devuelven JSON. El tamaño máximo del cuerpo de las peticiones es de 10 MB.

**Tabla 5**

*Puntos de acceso de la API*

| Método | Ruta | Descripción | Respuestas |
|---|---|---|---|
| GET | `/api/health` | Estado del servicio | 200 |
| GET | `/api/mysql/status` | Estado de la conexión MySQL | 200, 500 |
| GET | `/api/mysql/schema.sql` | Descarga el esquema SQL | 200, 404 |
| GET | `/api/products` | Lista los productos | 200, 500 |
| POST | `/api/products` | Crea un producto (requiere `id`, `title`, `price` > 0, `stock` ≥ 0) | 201, 400, 409, 500 |
| PUT | `/api/products/:id` | Actualiza un producto | 200, 404, 500 |
| PATCH | `/api/products/:id/stock` | Actualiza el stock (entero ≥ 0) | 200, 400, 404, 500 |
| DELETE | `/api/products/:id` | Elimina un producto | 200, 404, 500 |
| GET | `/api/orders` | Lista los pedidos | 200, 500 |
| POST | `/api/orders` | Crea un pedido con sus artículos | 201, 400, 409, 500 |
| GET | `/api/advisory-requests` | Lista las solicitudes de llamada | 200, 500 |
| POST | `/api/advisory-requests` | Registra una solicitud (requiere `phone_number` y `client_name`) | 201, 400, 500 |
| POST | `/api/admin/login` | Inicia sesión como administrador | 200, 400, 401, 500 |
| POST | `/api/admin/register` | Crea un administrador | 201, 400, 409, 500 |

*Nota.* Elaboración propia a partir de `server.ts`.

**Ejemplo de pedido** (`POST /api/orders`):

```json
{
  "order": {
    "customer_name": "María Gómez",
    "phone": "300 123 4567",
    "address": "Calle 45 # 12-30",
    "city": "Bogotá",
    "payment_method": "reembolso",
    "total_amount": 189000
  },
  "items": [
    {
      "product_id": "prod-telefono-sos",
      "product_title": "Teléfono móvil con teclas gigantes y botón SOS",
      "unit_price": 189000,
      "quantity": 1
    }
  ]
}
```

El servidor genera el identificador del pedido con el formato `VM-` seguido de un UUID. Si un producto no tiene existencias, responde con el código 409 y no registra el pedido.

---

## 7. Limitaciones conocidas y mejoras

**Tabla 6**

*Limitaciones de seguridad y mejoras recomendadas*

| Limitación | Riesgo | Mejora recomendada |
|---|---|---|
| Contraseñas de administrador guardadas en texto plano | Exposición de credenciales si se filtra la base | Almacenar hashes con bcrypt o Argon2 |
| Las rutas de administración no verifican sesión ni token | Cualquiera puede crear, editar o borrar productos | Autenticación con JWT o sesiones y middleware de autorización |
| `GET /api/orders` y `/api/advisory-requests` son públicas | Exposición de datos personales de clientes | Restringirlas al administrador autenticado |
| `POST /api/admin/register` está abierta | Creación de administradores no autorizados | Restringirla a administradores existentes |
| `order_items.product_id` sin llave foránea | Pedidos con productos inexistentes | Agregar `FOREIGN KEY` hacia `products(id)` |

*Nota.* Elaboración propia a partir de `schema.sql` y `server.ts`.

---

## Referencias

American Psychological Association. (2020). *Publication manual of the American Psychological Association* (7.ª ed.). https://doi.org/10.1037/0000165-000

Meta Platforms. (s. f.). *React*. https://react.dev/

OpenJS Foundation. (s. f.). *Express: Fast, unopinionated, minimalist web framework for Node.js*. https://expressjs.com/

OpenJS Foundation. (s. f.). *Node.js*. https://nodejs.org/

Oracle Corporation. (s. f.). *MySQL*. https://www.mysql.com/

Vite. (s. f.). *Vite: Next generation frontend tooling*. https://vite.dev/
