export interface Product {
  id: string;
  title: string;
  price: number;
  originalPrice?: number;
  stock?: number;
  shipping: string;
  badge?: string;
  badgeColor?: 'emerald' | 'cobalt' | 'amber';
  image: string;
  imageAlt: string;
  category: 'salud' | 'hogar' | 'movilidad' | 'tecnologia';
  categoryLabel: string;
  bullets: string[];
  description: string;
  carmenAdvice: string;
}

export interface AdminUser {
  username: string;
  password?: string;
  fullName: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export type CategoryKey = 'todos' | 'salud' | 'hogar' | 'movilidad' | 'tecnologia' | 'ayuda';

export type FontSizeLevel = 'normal' | 'large' | 'xlarge';

export interface Testimonial {
  id: string;
  quote: string;
  author: string;
  age: number;
  city: string;
  initial: string;
  initialBg: string;
  rating: number;
}
