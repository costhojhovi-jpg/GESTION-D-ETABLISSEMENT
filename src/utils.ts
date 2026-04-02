import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { Term } from './types';
import { format, isValid } from 'date-fns';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number) {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'MGA',
    minimumFractionDigits: 0,
  }).format(amount).replace(/\s/g, ' ');
}

export function safeFormatDate(dateString: string | undefined | null, formatStr: string, options?: any) {
  if (!dateString) return '';
  const d = new Date(dateString);
  if (!isValid(d)) return '';
  return format(d, formatStr, options);
}

export const MONTHS = [
  'Septembre', 'Octobre', 'Novembre', 'Décembre',
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août'
];

export const CLASSES = [
  '6ème', '5ème', '4ème', '3ème',
  'Seconde', 'Première L', 'Première S', 'Terminale L', 'Terminale S'
];

export const PAYMENT_METHODS = [
  { value: 'ESPECES', label: 'Espèces' },
  { value: 'MOBILE_MONEY', label: 'Mobile Money' },
  { value: 'VIREMENT', label: 'Virement' }
];

export const SUBJECTS = [
  'Malagasy', 'Français', 'Anglais', 'Histo-Geo', 'Mathématiques', 
  'Physique-Chimie', 'SVT', 'EPS', 'Philosophie', 'Informatique'
];

export const TERMS: Term[] = [
  '1er Trimestre', '2ème Trimestre', '3ème Trimestre'
];

export const DAYS = [
  'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'
];

export async function compressBase64Image(base64: string, maxWidth = 400, maxHeight = 400, quality = 0.6): Promise<string> {
  if (!base64 || !base64.startsWith('data:image')) return base64;
  
  // If the base64 string is already small (e.g., < 500KB), we might skip compression
  // but for safety and consistency, we'll compress it if it's large.
  // 1MB in base64 is roughly 1.37 million characters.
  if (base64.length < 500000) return base64;

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.src = base64;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let width = img.width;
      let height = img.height;

      if (width > height) {
        if (width > maxWidth) {
          height *= maxWidth / width;
          width = maxWidth;
        }
      } else {
        if (height > maxHeight) {
          width *= maxHeight / height;
          height = maxHeight;
        }
      }

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(base64); // Fallback to original if canvas fails
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => resolve(base64); // Fallback to original on error
  });
}
