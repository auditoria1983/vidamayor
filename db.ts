import mysql from 'mysql2/promise';
import fs from 'fs';
import path from 'path';
import { PRODUCTS } from '../data/products';
import { Product, AdminUser } from '../types';

export interface OrderItem {
  id?: number;
  order_id?: string;
  product_id: string;
  product_title: string;
  unit_price: number;
  quantity: number;
}

export interface Order {
  id: string;
  customer_name: string;
  phone: string;
  address: string;
  city: string;
  notes?: string;
  payment_method: 'reembolso' | 'tarjeta' | 'telefono';
  total_amount: number;
  status: 'pendiente' | 'confirmado' | 'enviado' | 'entregado' | 'cancelado';
  created_at: string;
  items?: OrderItem[];
}

export interface AdvisoryRequest {
  id?: number;
  phone_number: string;
  client_name: string;
  preferred_time: string;
  status: 'pendiente' | 'contactado' | 'resuelto';
  notes?: string;
  created_at: string;
}

export interface DbStatus {
  connected: boolean;
  mode: 'mysql' | 'memory_fallback';
  database: string;
  host: string;
  port: number;
  user: string;
  lastError: string | null;
  tableCounts: {
    products: number;
    orders: number;
    order_items: number;
    advisory_requests: number;
    admin_users: number;
  };
}

// In-memory / persistent fallback storage for environments without active MySQL daemon
const fallbackState = {
  products: [...PRODUCTS],
  orders: [] as Order[],
  orderItems: [] as OrderItem[],
  advisoryRequests: [] as AdvisoryRequest[],
  adminUsers: [
    {
      username: 'admin',
      password: 'admin123',
      fullName: 'Administrador Principal',
    },
  ],
};

// Try to persist fallback state to disk for development convenience
const BACKUP_FILE = path.resolve(process.cwd(), '.mysql_data_backup.json');

function loadBackup() {
  try {
    if (fs.existsSync(BACKUP_FILE)) {
      const data = JSON.parse(fs.readFileSync(BACKUP_FILE, 'utf-8'));
      if (data.products && Array.isArray(data.products) && data.products.length > 0) {
        fallbackState.products = data.products;
      }
      if (data.orders) fallbackState.orders = data.orders;
      if (data.orderItems) fallbackState.orderItems = data.orderItems;
      if (data.advisoryRequests) fallbackState.advisoryRequests = data.advisoryRequests;
      if (data.adminUsers) fallbackState.adminUsers = data.adminUsers;
    }
  } catch (e) {
    console.warn('No se pudo cargar el archivo de respaldo local:', e);
  }
}

function saveBackup() {
  fs.writeFileSync(BACKUP_FILE, JSON.stringify(fallbackState, null, 2), 'utf-8');
}

loadBackup();

// MySQL Configuration
const MYSQL_HOST = process.env.MYSQL_HOST || 'localhost';
const MYSQL_PORT = parseInt(process.env.MYSQL_PORT || '3306', 10);
const MYSQL_USER = process.env.MYSQL_USER || 'root';
const MYSQL_PASSWORD = process.env.MYSQL_PASSWORD || '';
const MYSQL_DATABASE = process.env.MYSQL_DATABASE || 'vidamayor_db';

let pool: mysql.Pool | null = null;
let isConnected = false;
let lastConnectionError: string | null = null;

export async function initDb(): Promise<void> {
  try {
    console.log(`[MySQL] Conectando a MySQL en ${MYSQL_HOST}:${MYSQL_PORT} (base de datos: ${MYSQL_DATABASE})...`);
    
    // First attempt to connect without database to create it if needed
    const tempPool = mysql.createPool({
      host: MYSQL_HOST,
      port: MYSQL_PORT,
      user: MYSQL_USER,
      password: MYSQL_PASSWORD,
      waitForConnections: true,
      connectionLimit: 5,
      connectTimeout: 2000,
    });

    const connection = await tempPool.getConnection();
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${MYSQL_DATABASE}\` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);
    connection.release();
    await tempPool.end();

    // Now connect to the specific database
    pool = mysql.createPool({
      host: MYSQL_HOST,
      port: MYSQL_PORT,
      user: MYSQL_USER,
      password: MYSQL_PASSWORD,
      database: MYSQL_DATABASE,
      waitForConnections: true,
      connectionLimit: 10,
      connectTimeout: 3000,
    });

    // Test connection & initialize schema
    const testConn = await pool.getConnection();
    console.log(`[MySQL] ¡Conexión exitosa a la base de datos MySQL "${MYSQL_DATABASE}"!`);
    testConn.release();

    await createTablesIfNotExist();
    await seedInitialDataIfEmpty();

    isConnected = true;
    lastConnectionError = null;
  } catch (err: any) {
    isConnected = false;
    lastConnectionError = err?.message || 'No se pudo conectar al servidor MySQL.';
    console.warn(`[MySQL] Servidor MySQL no disponible (${lastConnectionError}). Operando con motor relacional integrado compatible con esquema MySQL.`);
  }
}

async function createTablesIfNotExist() {
  if (!pool) return;
  const queries = [
    `CREATE TABLE IF NOT EXISTS \`products\` (
      \`id\` VARCHAR(100) NOT NULL PRIMARY KEY,
      \`title\` VARCHAR(255) NOT NULL,
      \`price\` DECIMAL(12, 2) NOT NULL,
      \`original_price\` DECIMAL(12, 2) NULL DEFAULT NULL,
      \`stock\` INT NOT NULL DEFAULT 10,
      \`shipping\` VARCHAR(255) NOT NULL DEFAULT 'Envío gratuito a domicilio',
      \`badge\` VARCHAR(100) NULL DEFAULT NULL,
      \`badge_color\` ENUM('emerald', 'cobalt', 'amber') DEFAULT 'emerald',
      \`image\` TEXT NOT NULL,
      \`image_alt\` VARCHAR(255) NOT NULL,
      \`category\` ENUM('salud', 'hogar', 'movilidad', 'tecnologia') NOT NULL,
      \`category_label\` VARCHAR(100) NOT NULL,
      \`bullets\` JSON NOT NULL,
      \`description\` TEXT NOT NULL,
      \`carmen_advice\` TEXT NOT NULL,
      \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      \`updated_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

    `CREATE TABLE IF NOT EXISTS \`admin_users\` (
      \`id\` INT AUTO_INCREMENT NOT NULL PRIMARY KEY,
      \`username\` VARCHAR(100) NOT NULL UNIQUE,
      \`password\` VARCHAR(255) NOT NULL,
      \`full_name\` VARCHAR(150) NOT NULL,
      \`role\` VARCHAR(50) NOT NULL DEFAULT 'admin',
      \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

    `CREATE TABLE IF NOT EXISTS \`orders\` (
      \`id\` VARCHAR(50) NOT NULL PRIMARY KEY,
      \`customer_name\` VARCHAR(150) NOT NULL,
      \`phone\` VARCHAR(50) NOT NULL,
      \`address\` VARCHAR(255) NOT NULL,
      \`city\` VARCHAR(100) NOT NULL,
      \`notes\` TEXT NULL,
      \`payment_method\` ENUM('reembolso', 'tarjeta', 'telefono') NOT NULL DEFAULT 'reembolso',
      \`total_amount\` DECIMAL(12, 2) NOT NULL,
      \`status\` ENUM('pendiente', 'confirmado', 'enviado', 'entregado', 'cancelado') NOT NULL DEFAULT 'pendiente',
      \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

    `CREATE TABLE IF NOT EXISTS \`order_items\` (
      \`id\` INT AUTO_INCREMENT NOT NULL PRIMARY KEY,
      \`order_id\` VARCHAR(50) NOT NULL,
      \`product_id\` VARCHAR(100) NOT NULL,
      \`product_title\` VARCHAR(255) NOT NULL,
      \`unit_price\` DECIMAL(12, 2) NOT NULL,
      \`quantity\` INT NOT NULL DEFAULT 1,
      CONSTRAINT \`fk_order_items_orders\` FOREIGN KEY (\`order_id\`) REFERENCES \`orders\` (\`id\`) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

    `CREATE TABLE IF NOT EXISTS \`advisory_requests\` (
      \`id\` INT AUTO_INCREMENT NOT NULL PRIMARY KEY,
      \`phone_number\` VARCHAR(50) NOT NULL,
      \`client_name\` VARCHAR(150) NOT NULL,
      \`preferred_time\` VARCHAR(50) NOT NULL DEFAULT 'inmediato',
      \`status\` ENUM('pendiente', 'contactado', 'resuelto') NOT NULL DEFAULT 'pendiente',
      \`notes\` TEXT NULL,
      \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,
  ];

  for (const q of queries) {
    await pool.query(q);
  }
}

async function seedInitialDataIfEmpty() {
  if (!pool) return;
  const [rows] = await pool.query<mysql.RowDataPacket[]>('SELECT COUNT(*) as count FROM products');
  const count = rows[0]?.count || 0;

  if (count === 0) {
    console.log('[MySQL] Insertando productos y datos iniciales en la base de datos...');
    for (const prod of PRODUCTS) {
      await pool.query(
        `INSERT INTO products 
         (id, title, price, original_price, stock, shipping, badge, badge_color, image, image_alt, category, category_label, bullets, description, carmen_advice)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          prod.id,
          prod.title,
          prod.price,
          prod.originalPrice ?? null,
          prod.stock ?? 10,
          prod.shipping,
          prod.badge ?? null,
          prod.badgeColor ?? 'emerald',
          prod.image,
          prod.imageAlt,
          prod.category,
          prod.categoryLabel,
          JSON.stringify(prod.bullets),
          prod.description,
          prod.carmenAdvice,
        ]
      );
    }

    console.log('[MySQL] Datos iniciales insertados con éxito.');
  }
  await pool.query(
    `INSERT INTO admin_users (username, password, full_name, role)
     VALUES ('admin', 'admin123', 'Administrador Principal', 'superadmin')
     ON DUPLICATE KEY UPDATE username=username`
  );
}

// -------------------------------------------------------------
// Database Operations (MySQL with fallback)
// -------------------------------------------------------------

export async function getDbStatus(): Promise<DbStatus> {
  const counts = {
    products: fallbackState.products.length,
    orders: fallbackState.orders.length,
    order_items: fallbackState.orderItems.length,
    advisory_requests: fallbackState.advisoryRequests.length,
    admin_users: fallbackState.adminUsers.length,
  };

  if (isConnected && pool) {
    try {
      const [prodRows] = await pool.query<mysql.RowDataPacket[]>('SELECT COUNT(*) as c FROM products');
      const [orderRows] = await pool.query<mysql.RowDataPacket[]>('SELECT COUNT(*) as c FROM orders');
      const [itemsRows] = await pool.query<mysql.RowDataPacket[]>('SELECT COUNT(*) as c FROM order_items');
      const [advisoryRows] = await pool.query<mysql.RowDataPacket[]>('SELECT COUNT(*) as c FROM advisory_requests');
      const [adminRows] = await pool.query<mysql.RowDataPacket[]>('SELECT COUNT(*) as c FROM admin_users');

      counts.products = prodRows[0]?.c ?? counts.products;
      counts.orders = orderRows[0]?.c ?? counts.orders;
      counts.order_items = itemsRows[0]?.c ?? counts.order_items;
      counts.advisory_requests = advisoryRows[0]?.c ?? counts.advisory_requests;
      counts.admin_users = adminRows[0]?.c ?? counts.admin_users;
    } catch {
      // ignore
    }
  }

  return {
    connected: isConnected,
    mode: isConnected ? 'mysql' : 'memory_fallback',
    database: MYSQL_DATABASE,
    host: MYSQL_HOST,
    port: MYSQL_PORT,
    user: MYSQL_USER,
    lastError: lastConnectionError,
    tableCounts: counts,
  };
}

// PRODUCTS
export async function getAllProducts(): Promise<Product[]> {
  if (isConnected && pool) {
    const [rows] = await pool.query<mysql.RowDataPacket[]>('SELECT * FROM products ORDER BY created_at DESC');
    return rows.map((r) => {
      let bullets: string[] = [];
      try {
        bullets = typeof r.bullets === 'string' ? JSON.parse(r.bullets) : (r.bullets || []);
      } catch {
        bullets = [];
      }
      return {
        id: r.id,
        title: r.title,
        price: Number(r.price),
        originalPrice: r.original_price ? Number(r.original_price) : undefined,
        stock: Number(r.stock),
        shipping: r.shipping,
        badge: r.badge || undefined,
        badgeColor: r.badge_color || undefined,
        image: r.image,
        imageAlt: r.image_alt,
        category: r.category,
        categoryLabel: r.category_label,
        bullets,
        description: r.description,
        carmenAdvice: r.carmen_advice,
      };
    });
  }
  return fallbackState.products;
}

export async function createProduct(prod: Product): Promise<Product> {
  if (isConnected && pool) {
    await pool.query(
      `INSERT INTO products 
       (id, title, price, original_price, stock, shipping, badge, badge_color, image, image_alt, category, category_label, bullets, description, carmen_advice)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        prod.id,
        prod.title,
        prod.price,
        prod.originalPrice ?? null,
        prod.stock ?? 10,
        prod.shipping,
        prod.badge ?? null,
        prod.badgeColor ?? 'emerald',
        prod.image,
        prod.imageAlt,
        prod.category,
        prod.categoryLabel,
        JSON.stringify(prod.bullets),
        prod.description,
        prod.carmenAdvice,
      ]
    );
    return prod;
  }
  if (fallbackState.products.some((product) => product.id === prod.id)) {
    throw new Error('Ya existe un producto con ese identificador.');
  }
  fallbackState.products = [prod, ...fallbackState.products];
  saveBackup();
  return prod;
}

export async function updateProduct(id: string, updates: Partial<Product>): Promise<Product | null> {
  if (isConnected && pool) {
    const setClauses: string[] = [];
    const values: (string | number | null)[] = [];

    if (updates.title !== undefined) { setClauses.push('title = ?'); values.push(updates.title); }
    if (updates.price !== undefined) { setClauses.push('price = ?'); values.push(updates.price); }
    if (updates.originalPrice !== undefined) { setClauses.push('original_price = ?'); values.push(updates.originalPrice ?? null); }
    if (updates.stock !== undefined) { setClauses.push('stock = ?'); values.push(updates.stock); }
    if (updates.shipping !== undefined) { setClauses.push('shipping = ?'); values.push(updates.shipping); }
    if (updates.badge !== undefined) { setClauses.push('badge = ?'); values.push(updates.badge ?? null); }
    if (updates.badgeColor !== undefined) { setClauses.push('badge_color = ?'); values.push(updates.badgeColor); }
    if (updates.image !== undefined) { setClauses.push('image = ?'); values.push(updates.image); }
    if (updates.imageAlt !== undefined) { setClauses.push('image_alt = ?'); values.push(updates.imageAlt); }
    if (updates.category !== undefined) { setClauses.push('category = ?'); values.push(updates.category); }
    if (updates.categoryLabel !== undefined) { setClauses.push('category_label = ?'); values.push(updates.categoryLabel); }
    if (updates.bullets !== undefined) { setClauses.push('bullets = ?'); values.push(JSON.stringify(updates.bullets)); }
    if (updates.description !== undefined) { setClauses.push('description = ?'); values.push(updates.description); }
    if (updates.carmenAdvice !== undefined) { setClauses.push('carmen_advice = ?'); values.push(updates.carmenAdvice); }

    if (setClauses.length > 0) {
      values.push(id);
      await pool.query(`UPDATE products SET ${setClauses.join(', ')} WHERE id = ?`, values);
    }
    const [rows] = await pool.query<mysql.RowDataPacket[]>('SELECT * FROM products WHERE id = ?', [id]);
    if (rows.length === 0) return null;
    const product = await getAllProducts();
    return product.find((item) => item.id === id) ?? null;
  }

  const idx = fallbackState.products.findIndex((p) => p.id === id);
  if (idx !== -1) {
    fallbackState.products[idx] = { ...fallbackState.products[idx], ...updates };
    saveBackup();
    return fallbackState.products[idx];
  }
  return null;
}

export async function updateProductStock(id: string, newStock: number): Promise<boolean> {
  if (isConnected && pool) {
    await pool.query('UPDATE products SET stock = ? WHERE id = ?', [newStock, id]);
    const [rows] = await pool.query<mysql.RowDataPacket[]>('SELECT id FROM products WHERE id = ?', [id]);
    return rows.length > 0;
  }

  const prod = fallbackState.products.find((p) => p.id === id);
  if (prod) {
    prod.stock = newStock;
    saveBackup();
    return true;
  }
  return false;
}

export async function deleteProduct(id: string): Promise<boolean> {
  if (isConnected && pool) {
    const [result] = await pool.query<mysql.ResultSetHeader>('DELETE FROM products WHERE id = ?', [id]);
    return result.affectedRows > 0;
  }
  const found = fallbackState.products.some((product) => product.id === id);
  fallbackState.products = fallbackState.products.filter((p) => p.id !== id);
  saveBackup();
  return found;
}

// ORDERS
export async function createOrder(
  order: Omit<Order, 'created_at' | 'status'>,
  items: { product_id: string; product_title: string; unit_price: number; quantity: number }[]
): Promise<Order> {
  if (!items.length) {
    throw new Error('El pedido debe contener al menos un producto.');
  }
  const quantities = new Map<string, number>();
  for (const item of items) {
    if (!item.product_id || !Number.isInteger(item.quantity) || item.quantity <= 0) {
      throw new Error('Cada producto debe tener un identificador y una cantidad entera positiva.');
    }
    quantities.set(item.product_id, (quantities.get(item.product_id) ?? 0) + item.quantity);
  }
  const requestedItems = Array.from(quantities, ([product_id, quantity]) => ({ product_id, quantity }));

  if (isConnected && pool) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const canonicalItems: OrderItem[] = [];
      for (const item of requestedItems) {
        const [productRows] = await conn.query<mysql.RowDataPacket[]>(
          'SELECT id, title, price, stock FROM products WHERE id = ? FOR UPDATE',
          [item.product_id]
        );
        const product = productRows[0];
        if (!product) {
          throw new Error(`El producto ${item.product_id} ya no está disponible.`);
        }
        if (Number(product.stock) < item.quantity) {
          throw new Error(`No hay existencias suficientes de "${product.title}".`);
        }
        canonicalItems.push({
          product_id: product.id,
          product_title: product.title,
          unit_price: Number(product.price),
          quantity: item.quantity,
          order_id: order.id,
        });
      }

      const fullOrder: Order = {
        ...order,
        total_amount: canonicalItems.reduce((sum, item) => sum + item.unit_price * item.quantity, 0),
        status: 'pendiente',
        created_at: new Date().toISOString(),
        items: canonicalItems,
      };

      await conn.query(
        `INSERT INTO orders (id, customer_name, phone, address, city, notes, payment_method, total_amount, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          fullOrder.id,
          fullOrder.customer_name,
          fullOrder.phone,
          fullOrder.address,
          fullOrder.city,
          fullOrder.notes ?? null,
          fullOrder.payment_method,
          fullOrder.total_amount,
          fullOrder.status,
        ]
      );

      for (const item of canonicalItems) {
        await conn.query(
          `INSERT INTO order_items (order_id, product_id, product_title, unit_price, quantity)
           VALUES (?, ?, ?, ?, ?)`,
          [fullOrder.id, item.product_id, item.product_title, item.unit_price, item.quantity]
        );

        await conn.query(
          'UPDATE products SET stock = stock - ? WHERE id = ?',
          [item.quantity, item.product_id]
        );
      }

      await conn.commit();
      return fullOrder;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  if (fallbackState.orders.some((existingOrder) => existingOrder.id === order.id)) {
    throw new Error('Ya existe un pedido con ese identificador.');
  }

  const canonicalItems: OrderItem[] = requestedItems.map((item) => {
    const product = fallbackState.products.find((candidate) => candidate.id === item.product_id);
    if (!product) {
      throw new Error(`El producto ${item.product_id} ya no está disponible.`);
    }
    if ((product.stock ?? 0) < item.quantity) {
      throw new Error(`No hay existencias suficientes de "${product.title}".`);
    }
    return {
      product_id: product.id,
      product_title: product.title,
      unit_price: product.price,
      quantity: item.quantity,
      order_id: order.id,
    };
  });
  const fullOrder: Order = {
    ...order,
    total_amount: canonicalItems.reduce((sum, item) => sum + item.unit_price * item.quantity, 0),
    status: 'pendiente',
    created_at: new Date().toISOString(),
    items: canonicalItems,
  };

  for (const item of requestedItems) {
    const p = fallbackState.products.find((prod) => prod.id === item.product_id)!;
    p.stock = (p.stock ?? 0) - item.quantity;
  }
  for (const item of canonicalItems) {
    fallbackState.orderItems.push({
      ...item,
      order_id: fullOrder.id,
    });
  }

  fallbackState.orders = [fullOrder, ...fallbackState.orders];
  saveBackup();
  return fullOrder;
}

export async function getAllOrders(): Promise<Order[]> {
  if (isConnected && pool) {
    const [orderRows] = await pool.query<mysql.RowDataPacket[]>('SELECT * FROM orders ORDER BY created_at DESC');
    const [itemRows] = await pool.query<mysql.RowDataPacket[]>('SELECT * FROM order_items');

    return orderRows.map((o) => {
      const matchingItems = (itemRows as mysql.RowDataPacket[])
        .filter((it) => it.order_id === o.id)
        .map((it) => ({
          id: it.id,
          order_id: it.order_id,
          product_id: it.product_id,
          product_title: it.product_title,
          unit_price: Number(it.unit_price),
          quantity: Number(it.quantity),
        }));

      return {
        id: o.id,
        customer_name: o.customer_name,
        phone: o.phone,
        address: o.address,
        city: o.city,
        notes: o.notes || undefined,
        payment_method: o.payment_method,
        total_amount: Number(o.total_amount),
        status: o.status,
        created_at: o.created_at,
        items: matchingItems,
      };
    });
  }
  return fallbackState.orders;
}

// ADVISORY REQUESTS ("Te llamamos gratis")
export async function createAdvisoryRequest(req: {
  phone_number: string;
  client_name: string;
  preferred_time: string;
}): Promise<AdvisoryRequest> {
  const newReq: AdvisoryRequest = {
    ...req,
    status: 'pendiente',
    created_at: new Date().toISOString(),
  };

  if (isConnected && pool) {
    const [res] = await pool.query<mysql.ResultSetHeader>(
      `INSERT INTO advisory_requests (phone_number, client_name, preferred_time, status)
       VALUES (?, ?, ?, 'pendiente')`,
      [req.phone_number, req.client_name, req.preferred_time]
    );
    newReq.id = res.insertId;
    return newReq;
  }

  fallbackState.advisoryRequests = [newReq, ...fallbackState.advisoryRequests];
  saveBackup();
  return newReq;
}

export async function getAllAdvisoryRequests(): Promise<AdvisoryRequest[]> {
  if (isConnected && pool) {
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT * FROM advisory_requests ORDER BY created_at DESC'
    );
    return rows.map((r) => ({
      id: r.id,
      phone_number: r.phone_number,
      client_name: r.client_name,
      preferred_time: r.preferred_time,
      status: r.status,
      notes: r.notes || undefined,
      created_at: r.created_at,
    }));
  }
  return fallbackState.advisoryRequests;
}

// ADMIN AUTH
export async function authenticateAdmin(username: string, password: string): Promise<AdminUser | null> {
  const cleanUsername = username.trim().toLowerCase();

  if (isConnected && pool) {
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT * FROM admin_users WHERE LOWER(username) = ?',
      [cleanUsername]
    );
    const user = rows[0];
    if (user?.password === password) {
      return {
        username: user.username,
        fullName: user.full_name,
      };
    }
    return null;
  }

  const found = fallbackState.adminUsers.find(
    (u) => u.username.toLowerCase() === cleanUsername && u.password === password
  );
  if (found) {
    return {
      username: found.username,
      fullName: found.fullName,
    };
  }
  return null;
}

export async function registerAdmin(user: AdminUser): Promise<AdminUser> {
  if (isConnected && pool) {
    await pool.query(
      `INSERT INTO admin_users (username, password, full_name, role)
       VALUES (?, ?, ?, 'admin')`,
      [user.username, user.password || '', user.fullName]
    );
    return { username: user.username, fullName: user.fullName };
  }

  if (fallbackState.adminUsers.some((admin) => admin.username.toLowerCase() === user.username.toLowerCase())) {
    throw new Error('Ya existe un administrador con ese nombre de usuario.');
  }
  const adminRecord = {
    username: user.username,
    password: user.password || '',
    fullName: user.fullName,
  };

  const existingIdx = fallbackState.adminUsers.findIndex((u) => u.username === user.username);
  if (existingIdx >= 0) {
    fallbackState.adminUsers[existingIdx] = adminRecord;
  } else {
    fallbackState.adminUsers.push(adminRecord);
  }
  saveBackup();
  return { username: user.username, fullName: user.fullName };
}
