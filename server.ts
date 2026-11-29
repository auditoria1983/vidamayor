import 'dotenv/config';
import express from 'express';
import { randomUUID } from 'crypto';
import path from 'path';
import fs from 'fs';
import {
  initDb,
  getDbStatus,
  getAllProducts,
  createProduct,
  updateProduct,
  updateProductStock,
  deleteProduct,
  createOrder,
  getAllOrders,
  createAdvisoryRequest,
  getAllAdvisoryRequests,
  authenticateAdmin,
  registerAdmin,
} from './src/server/db';

const app = express();
const PORT = parseInt(process.env.PORT || '3000', 10);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// -------------------------------------------------------------
// REST API Routes connected to MySQL Database Layer
// -------------------------------------------------------------

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'vidamayor-backend', timestamp: new Date().toISOString() });
});

// MySQL Connection & Engine Status
app.get('/api/mysql/status', async (req, res) => {
  try {
    const status = await getDbStatus();
    res.json(status);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Download / View full SQL schema
app.get('/api/mysql/schema.sql', (req, res) => {
  const schemaPath = path.resolve(process.cwd(), 'schema.sql');
  if (fs.existsSync(schemaPath)) {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.sendFile(schemaPath);
  } else {
    res.status(404).json({ error: 'Archivo schema.sql no encontrado' });
  }
});

// PRODUCTS API
app.get('/api/products', async (req, res) => {
  try {
    const products = await getAllProducts();
    res.json(products);
  } catch (err: any) {
    res.status(500).json({ error: 'Error al obtener productos' });
  }
});

app.post('/api/products', async (req, res) => {
  try {
    const newProduct = req.body;
    if (
      !newProduct.id ||
      typeof newProduct.title !== 'string' ||
      !newProduct.title.trim() ||
      !Number.isFinite(Number(newProduct.price)) ||
      Number(newProduct.price) <= 0 ||
      !Number.isFinite(Number(newProduct.stock ?? 0)) ||
      Number(newProduct.stock ?? 0) < 0
    ) {
      return res.status(400).json({ error: 'Campos requeridos faltantes (id, title, price)' });
    }
    const created = await createProduct(newProduct);
    res.status(201).json(created);
  } catch (err: any) {
    if (err?.code === 'ER_DUP_ENTRY' || err?.message?.includes('Ya existe un producto')) {
      return res.status(409).json({ error: 'Ya existe un producto con ese identificador.' });
    }
    res.status(500).json({ error: err.message || 'Error al crear producto' });
  }
});

app.put('/api/products/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updated = await updateProduct(id, req.body);
    if (!updated) {
      return res.status(404).json({ error: 'Producto no encontrado' });
    }
    res.json(updated);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Error al actualizar producto' });
  }
});

app.patch('/api/products/:id/stock', async (req, res) => {
  try {
    const { id } = req.params;
    const { stock } = req.body;
    if (!Number.isInteger(stock) || stock < 0) {
      return res.status(400).json({ error: 'El stock debe ser un entero igual o mayor que cero.' });
    }
    const success = await updateProductStock(id, stock);
    if (!success) {
      return res.status(404).json({ error: 'Producto no encontrado' });
    }
    res.json({ success, id, stock });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Error al actualizar stock' });
  }
});

app.delete('/api/products/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const success = await deleteProduct(id);
    if (!success) {
      return res.status(404).json({ error: 'Producto no encontrado' });
    }
    res.json({ success, deletedId: id });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Error al eliminar producto' });
  }
});

// ORDERS API (MySQL table `orders` and `order_items`)
app.get('/api/orders', async (req, res) => {
  try {
    const orders = await getAllOrders();
    res.json(orders);
  } catch (err: any) {
    res.status(500).json({ error: 'Error al obtener pedidos' });
  }
});

app.post('/api/orders', async (req, res) => {
  try {
    const { order, items } = req.body;
    if (
      !order ||
      typeof order.customer_name !== 'string' ||
      !order.customer_name.trim() ||
      typeof order.phone !== 'string' ||
      !order.phone.trim() ||
      typeof order.address !== 'string' ||
      !order.address.trim() ||
      typeof order.city !== 'string' ||
      !order.city.trim() ||
      !['reembolso', 'tarjeta', 'telefono'].includes(order.payment_method) ||
      !Array.isArray(items) ||
      items.length === 0
    ) {
      return res.status(400).json({ error: 'Datos de pedido o artículos inválidos' });
    }

    const orderId = 'VM-' + randomUUID();
    const created = await createOrder({ ...order, id: orderId }, items);
    res.status(201).json(created);
  } catch (err: any) {
    const message = err.message || 'Error al procesar el pedido';
    const status = /ya no está disponible|no hay existencias|Ya existe un pedido/i.test(message)
      ? 409
      : /cantidad|identificador/i.test(message)
      ? 400
      : 500;
    res.status(status).json({ error: message });
  }
});

// ADVISORY REQUESTS API ("Te llamamos gratis" -> MySQL table `advisory_requests`)
app.get('/api/advisory-requests', async (req, res) => {
  try {
    const requests = await getAllAdvisoryRequests();
    res.json(requests);
  } catch (err: any) {
    res.status(500).json({ error: 'Error al obtener solicitudes' });
  }
});

app.post('/api/advisory-requests', async (req, res) => {
  try {
    const { phone_number, client_name, preferred_time } = req.body;
    if (!phone_number || !client_name) {
      return res.status(400).json({ error: 'Teléfono y nombre son obligatorios' });
    }
    const created = await createAdvisoryRequest({
      phone_number,
      client_name,
      preferred_time: preferred_time || 'inmediato',
    });
    res.status(201).json(created);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Error al registrar solicitud de llamada' });
  }
});

// ADMIN AUTH API
app.post('/api/admin/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'Usuario y contraseña requeridos' });
    }
    const user = await authenticateAdmin(username, password);
    if (!user) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }
    res.json({ success: true, user });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Error en autenticación' });
  }
});

app.post('/api/admin/register', async (req, res) => {
  try {
    const { username, password, fullName } = req.body;
    if (!username || !password || !fullName) {
      return res.status(400).json({ error: 'Todos los campos son obligatorios' });
    }
    const newUser = await registerAdmin({ username, password, fullName });
    res.status(201).json({ success: true, user: newUser });
  } catch (err: any) {
    if (err?.code === 'ER_DUP_ENTRY' || err?.message?.includes('Ya existe un administrador')) {
      return res.status(409).json({ error: 'Ya existe un administrador con ese nombre de usuario.' });
    }
    res.status(500).json({ error: err.message || 'Error al crear administrador' });
  }
});

// -------------------------------------------------------------
// Vite Middlewares / Production Static Hosting
// -------------------------------------------------------------

async function startServer() {
  // Initialize MySQL connection & tables
  await initDb();

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(process.cwd(), 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(process.cwd(), 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[VidaMayor FullStack] Servidor activo en http://localhost:${PORT}`);
    console.log(`[VidaMayor FullStack] Base de datos MySQL configurada y endpoints API listos.`);
  });
}

startServer().catch((err) => {
  console.error('Error fatal al iniciar servidor:', err);
});
