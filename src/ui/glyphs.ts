import {
  Baby, BookOpen, Car, Cloud, Dumbbell, Gamepad2, GraduationCap, Heart, House, Music, Newspaper, PawPrint,
  Shield, Smartphone, Tv, Utensils, Wifi, Zap, type LucideIcon,
} from 'lucide-react';

/** Símbolos genéricos para servicios sin logotipo. */
export const GLYPHS: Record<string, { label: string; icon: LucideIcon }> = {
  gimnasio: { label: 'Gimnasio', icon: Dumbbell },
  movil: { label: 'Móvil', icon: Smartphone },
  internet: { label: 'Internet', icon: Wifi },
  hogar: { label: 'Hogar', icon: House },
  luz: { label: 'Energía', icon: Zap },
  prensa: { label: 'Prensa', icon: Newspaper },
  libros: { label: 'Libros', icon: BookOpen },
  formacion: { label: 'Formación', icon: GraduationCap },
  tele: { label: 'Televisión', icon: Tv },
  musica: { label: 'Música', icon: Music },
  juegos: { label: 'Juegos', icon: Gamepad2 },
  nube: { label: 'Nube', icon: Cloud },
  seguro: { label: 'Seguro', icon: Shield },
  salud: { label: 'Salud', icon: Heart },
  coche: { label: 'Coche', icon: Car },
  comida: { label: 'Comida', icon: Utensils },
  mascota: { label: 'Mascota', icon: PawPrint },
  familia: { label: 'Familia', icon: Baby },
};
