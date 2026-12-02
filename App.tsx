import React, { useState, useEffect, useMemo } from 'react';
import { Header } from './components/Header';
import { AccessibilityBanner } from './components/AccessibilityBanner';
import { HeroSection } from './components/HeroSection';
import { CategoryGrid } from './components/CategoryGrid';
import { ProductCard } from './components/ProductCard';
import { PaymentReassuranceBanner } from './components/PaymentReassuranceBanner';
import { TestimonialsSection } from './components/TestimonialsSection';
import { AssistanceCallout } from './components/AssistanceCallout';
import { Footer } from './components/Footer';
import { FloatingHelpButton } from './components/FloatingHelpButton';
import { CartModal } from './components/CartModal';
import { CarmenAssistantModal } from './components/CarmenAssistantModal';
import { ImageLightboxModal } from './components/ImageLightboxModal';
import { PhoneAdvisorModal } from './components/PhoneAdvisorModal';
import { VoiceSearchModal } from './components/VoiceSearchModal';
import { AdminModal } from './components/AdminModal';
import { Product, CartItem, CategoryKey, FontSizeLevel, AdminUser } from './types';
import { Filter, Check, RotateCcw } from 'lucide-react';
import { api } from './services/api';

export default function App() {
  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState('');

  // The backend is the source of truth for the catalog.
  useEffect(() => {
    let active = true;
    api.getProducts()
      .then((remote) => {
        if (active) {
          setProducts(remote);
          setProductsError('');
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setProductsError(error instanceof Error ? error.message : 'No se pudo cargar el catálogo.');
        }
      })
      .finally(() => {
        if (active) setProductsLoading(false);
      });
    return () => { active = false; };
  }, []);

  // Admin user & modal state
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);

  const handleLoginAdmin = (user: AdminUser) => {
    setAdminUser(user);
  };

  const handleLogoutAdmin = () => {
    setAdminUser(null);
  };

  const handleAddProduct = async (newProduct: Product) => {
    const savedProduct = await api.createProduct(newProduct);
    setProducts(prev => [savedProduct, ...prev]);
  };

  const handleDeleteProduct = async (productId: string) => {
    await api.deleteProduct(productId);
    setProducts(prev => prev.filter(p => p.id !== productId));
    setCart(prev => prev.filter(item => item.product.id !== productId));
  };

  const handleUpdateStock = async (productId: string, newStock: number) => {
    await api.updateStock(productId, newStock);
    setProducts(prev =>
      prev.map(p => (p.id === productId ? { ...p, stock: newStock } : p))
    );
  };

  const handleUpdateProduct = async (productId: string, updates: Partial<Product>) => {
    const savedProduct = await api.updateProduct(productId, updates);
    setProducts(prev =>
      prev.map(p => (p.id === productId ? savedProduct : p))
    );
    // Sincronizar con el carrito de compras en caso de cambio de precio o stock
    setCart(prev =>
      prev.map(item => {
        if (item.product.id === productId) {
          return {
            ...item,
            product: savedProduct,
            quantity: savedProduct.stock !== undefined && savedProduct.stock > 0
              ? Math.min(item.quantity, savedProduct.stock)
              : item.quantity
          };
        }
        return item;
      })
    );
  };

  // Alerta de inventario en 5 o menos cantidades
  const lowStockCount = useMemo(() => {
    return products.filter(p => (p.stock ?? 0) <= 5).length;
  }, [products]);

  // Accessibility state
  const [fontSize, setFontSize] = useState<FontSizeLevel>(() => {
    try {
      const saved = localStorage.getItem('vidamayor_fontsize');
      if (saved === 'normal' || saved === 'large' || saved === 'xlarge') {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'large';
  });
  const [highContrast, setHighContrast] = useState(false);
  const [assistedMode, setAssistedMode] = useState(true);
  const [nightVision, setNightVision] = useState<boolean>(() => {
    try {
      return localStorage.getItem('vidamayor_nightvision') === 'true';
    } catch {
      return false;
    }
  });

  // Apply real root font-size change to <html> so all rems and Tailwind classes scale globally
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('zoom-normal', 'zoom-large', 'zoom-xlarge');
    root.classList.add(`zoom-${fontSize}`);

    if (fontSize === 'normal') {
      root.style.fontSize = '16px';
    } else if (fontSize === 'large') {
      root.style.fontSize = '19.5px';
    } else if (fontSize === 'xlarge') {
      root.style.fontSize = '23px';
    }

    try {
      localStorage.setItem('vidamayor_fontsize', fontSize);
    } catch {
      // ignore
    }
  }, [fontSize]);

  // Synchronize night vision class and persistence
  useEffect(() => {
    const root = document.documentElement;
    if (nightVision) {
      root.classList.add('night-vision');
      document.body.classList.add('night-vision');
    } else {
      root.classList.remove('night-vision');
      document.body.classList.remove('night-vision');
    }

    try {
      localStorage.setItem('vidamayor_nightvision', String(nightVision));
    } catch {
      // ignore
    }
  }, [nightVision]);

  // Navigation & Filter state
  const [activeCategory, setActiveCategory] = useState<CategoryKey>('todos');
  const [searchQuery, setSearchQuery] = useState('');

  const [cart, setCart] = useState<CartItem[]>([]);

  // Modals state
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCarmenOpen, setIsCarmenOpen] = useState(false);
  const [carmenTargetProduct, setCarmenTargetProduct] = useState<Product | null>(null);
  const [isPhoneModalOpen, setIsPhoneModalOpen] = useState(false);
  const [isVoiceSearchOpen, setIsVoiceSearchOpen] = useState(false);
  const [zoomProduct, setZoomProduct] = useState<Product | null>(null);

  // Cart helpers
  const handleAddToCart = (product: Product) => {
    setCart(prev => {
      const existing = prev.find(item => item.product.id === product.id);
      if (typeof product.stock === 'number' && (existing?.quantity ?? 0) >= product.stock) {
        return prev;
      }
      if (existing) {
        return prev.map(item =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const handleUpdateQuantity = (product: Product, delta: number) => {
    setCart(prev => {
      return prev
        .map(item => {
          if (item.product.id === product.id) {
            const newQty = item.quantity + delta;
            const currentProduct = products.find((current) => current.id === product.id) ?? product;
            if (newQty > 0 && currentProduct.stock !== undefined && newQty > currentProduct.stock) {
              return item;
            }
            return newQty > 0 ? { ...item, quantity: newQty } : null;
          }
          return item;
        })
        .filter((item): item is CartItem => item !== null);
    });
  };

  const handleRemoveItem = (product: Product) => {
    setCart(prev => prev.filter(item => item.product.id !== product.id));
  };

  const handleClearCart = () => {
    setCart([]);
  };

  const cartTotalItems = useMemo(() => {
    return cart.reduce((total, item) => total + item.quantity, 0);
  }, [cart]);

  // Filter products by category and search
  const filteredProducts = useMemo(() => {
    return products.filter(prod => {
      // Category filter
      if (activeCategory !== 'todos' && activeCategory !== 'ayuda') {
        if (prod.category !== activeCategory) return false;
      }
      // Search filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = prod.title.toLowerCase().includes(q);
        const matchesDesc = prod.description.toLowerCase().includes(q);
        const matchesCategory = prod.categoryLabel.toLowerCase().includes(q);
        const matchesBullets = prod.bullets.some(b => b.toLowerCase().includes(q));
        if (!matchesTitle && !matchesDesc && !matchesCategory && !matchesBullets) {
          return false;
        }
      }
      return true;
    });
  }, [products, activeCategory, searchQuery]);

  // Open Carmen with a specific product
  const handleAskCarmen = (product: Product) => {
    setCarmenTargetProduct(product);
    setIsCarmenOpen(true);
  };

  const handleOpenGeneralCarmen = () => {
    setCarmenTargetProduct(null);
    setIsCarmenOpen(true);
  };

  // Scroll to catalog when clicking explore
  const handleExploreProducts = () => {
    setActiveCategory('todos');
    setSearchQuery('');
    const el = document.getElementById('catalogo');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // Class for font zoom
  const zoomClass = fontSize === 'normal' ? 'zoom-normal' : fontSize === 'large' ? 'zoom-large' : 'zoom-xlarge';

  // Dynamic top padding to account for header expansion at larger font sizes
  const mainTopPadding = fontSize === 'xlarge'
    ? 'pt-44 sm:pt-48 md:pt-52'
    : fontSize === 'large'
    ? 'pt-38 sm:pt-42 md:pt-46'
    : 'pt-32 sm:pt-36 md:pt-40';

  return (
    <div className={`min-h-screen bg-[#faf8ff] text-[#131b2e] ${zoomClass} ${highContrast ? 'high-contrast' : ''} ${nightVision ? 'night-vision' : ''} selection:bg-[#93f4ac] selection:text-[#00210c]`}>
      {/* Main Header */}
      <Header
        fontSize={fontSize}
        setFontSize={setFontSize}
        highContrast={highContrast}
        setHighContrast={setHighContrast}
        nightVision={nightVision}
        setNightVision={setNightVision}
        isAdminLoggedIn={!!adminUser}
        onOpenAdminModal={() => setIsAdminModalOpen(true)}
        lowStockAlertCount={lowStockCount}
        activeCategory={activeCategory}
        setActiveCategory={(cat) => {
          if (cat === 'ayuda') {
            setIsPhoneModalOpen(true);
          } else {
            setActiveCategory(cat);
            const el = document.getElementById('catalogo');
            if (el) el.scrollIntoView({ behavior: 'smooth' });
          }
        }}
        cartCount={cartTotalItems}
        onOpenCart={() => setIsCartOpen(true)}
        onOpenCarmen={handleOpenGeneralCarmen}
        onOpenPhoneModal={() => setIsPhoneModalOpen(true)}
        onOpenVoiceSearch={() => setIsVoiceSearchOpen(true)}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
      />

      {/* Main Content with top offset for fixed header */}
      <main className={`w-full ${mainTopPadding} flex flex-col`}>
        {productsError && (
          <div role="alert" className="mx-auto my-4 w-[min(100%-2rem,80rem)] rounded-xl border border-[#ba1a1a] bg-[#ffdad6] p-4 text-[#7f0000]">
            <p className="font-bold">No se pudo cargar el catálogo desde el backend.</p>
            <p className="text-sm">{productsError}</p>
            <button
              type="button"
              onClick={() => {
                setProductsLoading(true);
                api.getProducts()
                  .then((remote) => { setProducts(remote); setProductsError(''); })
                  .catch((error: unknown) => setProductsError(error instanceof Error ? error.message : 'No se pudo cargar el catálogo.'))
                  .finally(() => setProductsLoading(false));
              }}
              className="mt-2 font-bold underline"
            >
              Intentar de nuevo
            </button>
          </div>
        )}
        {/* Accessibility & Assisted Mode Bar */}
        <AccessibilityBanner
          fontSize={fontSize}
          setFontSize={setFontSize}
          assistedMode={assistedMode}
          setAssistedMode={setAssistedMode}
          onOpenVoiceSearch={() => setIsVoiceSearchOpen(true)}
        />

        {/* Hero Section */}
        <HeroSection
          onExploreProducts={handleExploreProducts}
          onOpenPhoneModal={() => setIsPhoneModalOpen(true)}
        />

        {/* Main Category Tiles */}
        <CategoryGrid
          activeCategory={activeCategory}
          onSelectCategory={(cat) => {
            setActiveCategory(cat);
            const el = document.getElementById('catalogo');
            if (el) el.scrollIntoView({ behavior: 'smooth' });
          }}
        />

        {/* Featured Catalog Products Section */}
        <section className="w-full py-14 px-4 sm:px-6 lg:px-8 bg-[#f2f3ff] border-t border-b border-[#dae2fd]" id="catalogo">
          <div className="max-w-7xl mx-auto flex flex-col gap-8">
            {/* Section Header with Category & Search Pills */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <span className="text-sm font-extrabold text-[#00355f] uppercase tracking-wider block mb-1">
                  Los favoritos de nuestros clientes
                </span>
                <h2 className="text-2xl sm:text-3xl lg:text-[34px] font-extrabold text-[#131b2e] tracking-tight">
                  {activeCategory === 'todos' && 'Productos recomendados con envío gratis'}
                  {activeCategory === 'salud' && 'Salud y Cuidado para el día a día'}
                  {activeCategory === 'hogar' && 'Hogar y Confort para un descanso seguro'}
                  {activeCategory === 'movilidad' && 'Movilidad Segura para pasear sin miedo'}
                  {activeCategory === 'tecnologia' && 'Teléfonos Fáciles sin menús difíciles'}
                </h2>
              </div>

              <div className="flex items-center gap-3 bg-white px-5 py-3 rounded-2xl shadow-sm border border-[#c2c7d1]">
                <Check className="w-6 h-6 text-[#006d37] shrink-0" />
                <span className="text-sm sm:text-base text-[#131b2e]">
                  Todos incluyen <strong>30 días de prueba en casa</strong>
                </span>
              </div>
            </div>

            {/* Filter status indicator when category or search is active */}
            {(activeCategory !== 'todos' || searchQuery) && (
              <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-[#dae2fd]">
                <div className="flex items-center gap-2 text-sm sm:text-base font-semibold text-[#131b2e]">
                  <Filter className="w-5 h-5 text-[#00355f]" />
                  <span>
                    Mostrando {filteredProducts.length} producto{filteredProducts.length === 1 ? '' : 's'}
                    {searchQuery && ` para "${searchQuery}"`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveCategory('todos');
                    setSearchQuery('');
                  }}
                  className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#00355f] hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Ver todos los productos</span>
                </button>
              </div>
            )}

            {/* Products Grid */}
            {productsLoading ? (
              <div className="py-16 text-center bg-white rounded-2xl p-8 border border-[#c2c7d1]">
                <p className="text-xl font-bold text-[#131b2e]">Cargando catálogo...</p>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="py-16 text-center bg-white rounded-2xl p-8 border border-[#c2c7d1]">
                <p className="text-xl font-bold text-[#131b2e]">
                  No encontramos ningún artículo que coincida con esa búsqueda.
                </p>
                <p className="text-base text-[#42474f] mt-2 max-w-md mx-auto">
                  Díganos qué necesita y Carmen le ayudará a encontrarlo por teléfono al <strong>900 123 456</strong>.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setActiveCategory('todos');
                    setSearchQuery('');
                  }}
                  className="mt-6 px-6 py-3 bg-[#00355f] text-white font-bold rounded-xl"
                >
                  Restablecer catálogo
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
                {filteredProducts.map((product) => {
                  const cartItem = cart.find(item => item.product.id === product.id);
                  const qty = cartItem ? cartItem.quantity : 0;
                  return (
                    <ProductCard
                      key={product.id}
                      product={product}
                      quantityInCart={qty}
                      onAddToCart={handleAddToCart}
                      onUpdateQuantity={handleUpdateQuantity}
                      onZoomImage={(p) => setZoomProduct(p)}
                      onAskCarmen={handleAskCarmen}
                      assistedMode={assistedMode}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Payment Reassurance Banner */}
        <PaymentReassuranceBanner onLearnMore={() => setIsCartOpen(true)} />

        {/* Real Testimonials from Neighbors & Families */}
        <TestimonialsSection />

        {/* Interactive Assistance Walkthrough Trigger Box */}
        <AssistanceCallout onOpenPhoneModal={() => setIsPhoneModalOpen(true)} />

        {/* Footer */}
        <Footer onOpenPhoneModal={() => setIsPhoneModalOpen(true)} />
      </main>

      {/* Floating Call to Action Assistance */}
      <FloatingHelpButton onOpenCarmen={handleOpenGeneralCarmen} />

      {/* Modals */}
      <CartModal
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cart={cart}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onClearCart={handleClearCart}
        onOpenPhoneModal={() => {
          setIsCartOpen(false);
          setIsPhoneModalOpen(true);
        }}
      />

      <CarmenAssistantModal
        isOpen={isCarmenOpen}
        onClose={() => setIsCarmenOpen(false)}
        selectedProduct={carmenTargetProduct}
        onOpenPhoneModal={() => {
          setIsCarmenOpen(false);
          setIsPhoneModalOpen(true);
        }}
      />

      <ImageLightboxModal
        product={zoomProduct}
        isOpen={!!zoomProduct}
        onClose={() => setZoomProduct(null)}
        onAddToCart={handleAddToCart}
      />

      <PhoneAdvisorModal
        isOpen={isPhoneModalOpen}
        onClose={() => setIsPhoneModalOpen(false)}
      />

      <VoiceSearchModal
        isOpen={isVoiceSearchOpen}
        onClose={() => setIsVoiceSearchOpen(false)}
        onSearch={(term) => {
          setSearchQuery(term);
          const el = document.getElementById('catalogo');
          if (el) el.scrollIntoView({ behavior: 'smooth' });
        }}
      />

      {/* Admin Management Modal */}
      <AdminModal
        isOpen={isAdminModalOpen}
        onClose={() => setIsAdminModalOpen(false)}
        products={products}
        onAddProduct={handleAddProduct}
        onDeleteProduct={handleDeleteProduct}
        onUpdateStock={handleUpdateStock}
        onUpdateProduct={handleUpdateProduct}
        adminUser={adminUser}
        onLogin={handleLoginAdmin}
        onLogout={handleLogoutAdmin}
      />
    </div>
  );
}
