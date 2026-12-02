-- ==========================================================
-- VidaMayor E-Commerce - Base de Datos MySQL
-- Esquema relacional optimizado para portal accesible senior
-- ==========================================================

CREATE DATABASE IF NOT EXISTS `vidamayor_db` 
  DEFAULT CHARACTER SET utf8mb4 
  COLLATE utf8mb4_unicode_ci;

USE `vidamayor_db`;

-- ----------------------------------------------------------
-- 1. Tabla de Productos (products)
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS `products` (
  `id` VARCHAR(100) NOT NULL,
  `title` VARCHAR(255) NOT NULL,
  `price` DECIMAL(12, 2) NOT NULL,
  `original_price` DECIMAL(12, 2) NULL DEFAULT NULL,
  `stock` INT NOT NULL DEFAULT 10,
  `shipping` VARCHAR(255) NOT NULL DEFAULT 'Envío gratuito a domicilio',
  `badge` VARCHAR(100) NULL DEFAULT NULL,
  `badge_color` ENUM('emerald', 'cobalt', 'amber') DEFAULT 'emerald',
  `image` TEXT NOT NULL,
  `image_alt` VARCHAR(255) NOT NULL,
  `category` ENUM('salud', 'hogar', 'movilidad', 'tecnologia') NOT NULL,
  `category_label` VARCHAR(100) NOT NULL,
  `bullets` JSON NOT NULL,
  `description` TEXT NOT NULL,
  `carmen_advice` TEXT NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_products_category` (`category`),
  INDEX `idx_products_stock` (`stock`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------
-- 2. Tabla de Administradores (admin_users)
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS `admin_users` (
  `id` INT AUTO_INCREMENT NOT NULL,
  `username` VARCHAR(100) NOT NULL UNIQUE,
  `password` VARCHAR(255) NOT NULL,
  `full_name` VARCHAR(150) NOT NULL,
  `role` VARCHAR(50) NOT NULL DEFAULT 'admin',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `idx_admin_username` (`username`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------
-- 3. Tabla de Pedidos / Compras (orders)
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS `orders` (
  `id` VARCHAR(50) NOT NULL,
  `customer_name` VARCHAR(150) NOT NULL,
  `phone` VARCHAR(50) NOT NULL,
  `address` VARCHAR(255) NOT NULL,
  `city` VARCHAR(100) NOT NULL,
  `notes` TEXT NULL,
  `payment_method` ENUM('reembolso', 'tarjeta', 'telefono') NOT NULL DEFAULT 'reembolso',
  `total_amount` DECIMAL(12, 2) NOT NULL,
  `status` ENUM('pendiente', 'confirmado', 'enviado', 'entregado', 'cancelado') NOT NULL DEFAULT 'pendiente',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_orders_created_at` (`created_at`),
  INDEX `idx_orders_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------
-- 4. Tabla de Líneas de Pedido (order_items)
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS `order_items` (
  `id` INT AUTO_INCREMENT NOT NULL,
  `order_id` VARCHAR(50) NOT NULL,
  `product_id` VARCHAR(100) NOT NULL,
  `product_title` VARCHAR(255) NOT NULL,
  `unit_price` DECIMAL(12, 2) NOT NULL,
  `quantity` INT NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  INDEX `idx_order_items_order_id` (`order_id`),
  CONSTRAINT `fk_order_items_orders`
    FOREIGN KEY (`order_id`) 
    REFERENCES `orders` (`id`) 
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------
-- 5. Tabla de Solicitudes de Asesoría Telefónica (advisory_requests)
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS `advisory_requests` (
  `id` INT AUTO_INCREMENT NOT NULL,
  `phone_number` VARCHAR(50) NOT NULL,
  `client_name` VARCHAR(150) NOT NULL,
  `preferred_time` VARCHAR(50) NOT NULL DEFAULT 'inmediato',
  `status` ENUM('pendiente', 'contactado', 'resuelto') NOT NULL DEFAULT 'pendiente',
  `notes` TEXT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_advisory_status` (`status`),
  INDEX `idx_advisory_created_at` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------
-- Semillas Iniciales (Seed Data)
-- ----------------------------------------------------------

-- Usuario Administrador Predeterminado (admin / admin123)
INSERT INTO `admin_users` (`username`, `password`, `full_name`, `role`)
VALUES ('admin', 'admin123', 'Administrador Principal', 'superadmin')
ON DUPLICATE KEY UPDATE `full_name` = VALUES(`full_name`);

-- Productos del Catálogo Inicial
INSERT INTO `products` 
  (`id`, `title`, `price`, `original_price`, `stock`, `shipping`, `badge`, `badge_color`, `image`, `image_alt`, `category`, `category_label`, `bullets`, `description`, `carmen_advice`)
VALUES
(
  'prod-telefono-sos',
  'Teléfono móvil con teclas gigantes y botón SOS',
  189000.00,
  229000.00,
  14,
  'Envío gratuito a domicilio',
  'Más vendido',
  'emerald',
  'https://lh3.googleusercontent.com/aida-public/AB6AXuBJaHrxhFKXcoGusarHOqEu-gu7NJb0jhswBK8FM91mG0Ojek2pF8zqHwOWlTGnALv-Hmg6an23g10HVOUxwUne89W4C8_trqMJ7RSaniXYdi2EPEVGAsfoAl3Nc2BtNru5OU3HQVBe0v0MzyO500eMUATNfQz_0Zc-tEesRRat3xq-Fs-poSBwtszBjP8BJ_f7_VrR9uSF6FFbTriU1JdD3XMr-RwbA4SeVCQqyzIbxc6y6Ow6IoYFsA',
  'Teléfono móvil adaptado con teclas gigantes y botón SOS trasero',
  'tecnologia',
  'Teléfonos Fáciles',
  '["Botón de socorro SOS que avisa a 5 familiares automáticamente.", "Teclas muy grandes con números que se ven a metro y medio.", "Base de carga fácil: se apoya como un teléfono inalámbrico."]',
  'Diseñado pensando en la máxima sencillez. Sin menús complicados. Al presionar el botón SOS trasero emite una señal sonora y llama sucesivamente a los números de emergencia configurados (hijos o familiares). Incluye linterna con interruptor lateral directo.',
  'Este teléfono es el que más recomiendo a quienes no quieren complicaciones. Se apoya en su base como los teléfonos de casa de toda la vida y no hace falta acertar con cables pequeños.'
),
(
  'prod-tensiometro-parlante',
  'Tensiómetro de brazo parlante con pantalla extragrande',
  149000.00,
  185000.00,
  5,
  'Envío gratuito a domicilio',
  'Recomendado Médicos',
  'cobalt',
  'https://lh3.googleusercontent.com/aida-public/AB6AXuD_p0y4Aoz6wgIwz3WR3QCUyO3JGenH1QvDBd3pxNhy3sgd5SIRRayxFniFxwtTxgK4z6PdgOc6GGxqsUAVbz8QnIV_jxsEU59E97GEBAUF5Nllfe_aSwbPYVZn0GwOmwNGZPUI36P7uKtY_m_YOnIAHkHZtS7UgjdQ3Xx3JppygdwLeH9CPah6UQ70y8Ew8qkxsKK-PhT198rjKPrDq2twWa5pDo2TzXBpHynzY7lj-vzfb3AShclMeQ',
  'Tensiómetro de brazo digital con altavoz en español y pantalla de alto contraste',
  'salud',
  'Salud y Cuidado',
  '["Dice los resultados en voz alta y en español sin mirar la pantalla.", "Un solo botón: colóquelo en el brazo y pulse para medir.", "Brazalete suave y amplio que no aprieta ni pellizca la piel."]',
  'Homologado sanitariamente. Lee la tensión sistólica, diastólica y el pulso con una voz en español clara y comprensible. Guarda las últimas 90 mediciones con fecha y hora.',
  'Muchos clientes nos agradecen que hable en español claro. No hace falta ponerse las gafas para saber si la tensión está en valores normales.'
),
(
  'prod-sillon-relax',
  'Sillón relax levantapersonas con mando de dos botones',
  1390000.00,
  1690000.00,
  3,
  'Subida y montaje incluido',
  'Montaje en casa gratis',
  'amber',
  'https://lh3.googleusercontent.com/aida-public/AB6AXuBZ-yF53-vvR0GOcFRSTEoi_3Y7oHwhkk9d3V42jmfTQyKSz8LZJF-AYg8wvi6jnf2MlzPmTAj8j1x0PrmFk_VBm3XjblgT9s0l1JwrymptSqP3MgWy0MFsG1pXM0NQuKklY2CnZhwUpyRQbQI16HiqUk5JyScZvfxmE2Sjn-rHwMY00_jP_71AK70c3WVotrnzm-Bce7cflVo5mEOJC9qSZomwG0MpugOdpxch-8qJbrLCFBOnsHD_oA',
  'Sillón relax levantapersonas motorizado tapizado en tejido suave transpirable',
  'hogar',
  'Hogar y Confort',
  '["Le ayuda a ponerse de pie suavemente sin forzar rodillas ni espalda.", "Mando intuitivo con solo dos botones grandes: subir y tumbar.", "Se lo dejamos instalado en el salón y retiramos las cajas."]',
  'Con motor eléctrico silencioso de máxima seguridad. Se eleva de forma progresiva hasta dejar a la persona casi erguida, evitando el sobreesfuerzo en articulaciones.',
  'Dos técnicos especialistas se lo suben a su piso o casa, se lo montan en el lugar que elija y le explican en persona cómo utilizar el mando antes de irse.'
),
(
  'prod-andador-aluminio',
  'Andador ultraligero con asiento acolchado, cesta y frenos ergonómicos',
  340000.00,
  420000.00,
  9,
  'Envío gratuito a domicilio',
  'Seguridad Certificada',
  'emerald',
  'https://images.unsplash.com/photo-1576765608535-5f04d1e3f289?auto=format&fit=crop&w=800&q=80',
  'Andador de aluminio ligero con asiento y frenos de presión',
  'movilidad',
  'Movilidad Segura',
  '["Pesa solo 6 kilos y se pliega con una sola mano para entrar al coche.", "Asiento cómodo para descansar en cualquier momento del paseo.", "Frenos suaves tipo bicicleta con bloqueo de estacionamiento."]',
  'Estructura reforzada de aluminio aeroespacial. Ruedas todoterreno antipinchazos ideales tanto para casa como para la calle.',
  'Permite salir a pasear con la tranquilidad de tener siempre un asiento donde descansar. Se frena con muy poquita fuerza en las manos.'
),
(
  'prod-pastillero-alarma',
  'Pastillero semanal inteligente con alarma sonora y luminosa',
  95000.00,
  125000.00,
  4,
  'Envío gratuito a domicilio',
  'Fácil de usar',
  'cobalt',
  'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=800&q=80',
  'Pastillero con compartimentos grandes y recordatorio sonoro',
  'salud',
  'Salud y Cuidado',
  '["Pita y se ilumina el compartimento exacto a la hora de tomar la medicación.", "Compartimentos muy amplios con apertura fácil para manos con artrosis.", "Letras grandes de los días de la semana en español de alto contraste."]',
  'Evita despistes y tomas dobles de medicación. Se programa una sola vez de forma sencilla o se lo entregamos ya configurado con sus horarios.',
  'Si nos dice a qué horas toma las pastillas al hacer el pedido, se lo enviamos ya programado desde el almacén para que solo tenga que llenarlo.'
),
(
  'prod-telefono-fotos',
  'Teléfono fijo de sobremesa con teclas directas con foto de familiares',
  145000.00,
  175000.00,
  12,
  'Envío gratuito a domicilio',
  'Sin marcar números',
  'emerald',
  'https://images.unsplash.com/photo-1588508065123-287b28e013da?auto=format&fit=crop&w=800&q=80',
  'Teléfono fijo con botones grandes con fotos insertables de los familiares',
  'tecnologia',
  'Teléfonos Fáciles',
  '["6 teclas con fotos transparentes: basta pulsar la cara para llamar.", "Volumen de timbre y auricular amplificado hasta +40 decibelios.", "Luz roja intermitente muy visible cuando llaman."]',
  'Ideal para personas que no recuerdan números o tienen dificultades de visión. Solo hay que poner la foto del hijo, nieto o vecino y pulsar directamente.',
  'Es maravilloso para no tener que buscar en agendas. Al pulsar la carita de su hija, el teléfono llama de inmediato.'
),
(
  'prod-cojin-ergonomico',
  'Cojín viscoelástico ergonómico anti-presión para sillón o silla',
  120000.00,
  155000.00,
  16,
  'Envío gratuito a domicilio',
  'Alivio Inmediato',
  'amber',
  'https://images.unsplash.com/photo-1584100936595-c0654b55a2e2?auto=format&fit=crop&w=800&q=80',
  'Cojín ortopédico viscoelástico con forma anatómica para la espalda y caderas',
  'hogar',
  'Hogar y Confort',
  '["Alivia la presión en caderas y zona lumbar al pasar tiempo sentado.", "Funda extraíble de terciopelo suave lavable en lavadora.", "Base antideslizante que no se mueve ni se escurre del asiento."]',
  'Espuma viscoelástica con memoria de alta densidad que distribuye el peso corporal de forma uniforme, previniendo molestias.',
  'Transforma cualquier silla dura o sillón antiguo en un asiento mullido y descansado sin gastar en muebles nuevos.'
),
(
  'prod-baston-todoterreno',
  'Bastón plegable todoterreno con linterna LED y base de apoyo estable',
  85000.00,
  110000.00,
  20,
  'Envío gratuito a domicilio',
  'Máxima Estabilidad',
  'cobalt',
  'https://images.unsplash.com/photo-1517649763962-0c623266ddc0?auto=format&fit=crop&w=800&q=80',
  'Bastón articulado con 4 puntos de apoyo y linterna orientable',
  'movilidad',
  'Movilidad Segura',
  '["Base pivotante de 4 apoyos que se mantiene de pie solo cuando lo suelta.", "Linterna de luz blanca integrada en el mango para ver escalones.", "Se pliega en 4 partes para guardarlo cómodamente en el bolso o cajón."]',
  'Mango anatómico acolchado que amortigua el impacto en la muñeca. Altura regulable en 5 niveles de 85 cm a 97 cm.',
  'Lo mejor es que si lo suelta para pagar en el supermercado o abrir la puerta, el bastón se queda de pie solo y no se cae al suelo.'
)
ON DUPLICATE KEY UPDATE `title` = VALUES(`title`);
SELECT* from products;
select* from admin_users;
select* from orders;
