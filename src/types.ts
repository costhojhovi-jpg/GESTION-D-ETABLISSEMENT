export type Gender = 'M' | 'F';
export type PaymentType = 'REGISTRATION' | 'MONTHLY' | 'EXAM' | 'OTHER' | 'GENERAL';
export type PaymentMethod = 'CASH' | 'MOBILE_MONEY' | 'BANK_TRANSFER';
export type Term = '1er Trimestre' | '2ème Trimestre' | '3ème Trimestre';
export type DayOfWeek = 'Lundi' | 'Mardi' | 'Mercredi' | 'Jeudi' | 'Vendredi' | 'Samedi';
export type View = 'dashboard' | 'students' | 'fees' | 'teachers' | 'payroll' | 'settings' | 'grades' | 'absences' | 'timetable';

export interface Student {
  id: string;
  etablissement_id?: string;
  matricule: string;
  lastName: string;
  firstName: string;
  gender: Gender;
  className: string;
  parentContact?: string;
  birthDate?: string;
  photo?: string | null;
  createdAt?: string;
}

export interface Teacher {
  id: string;
  etablissement_id?: string;
  name: string;
  subject: string;
  contact: string;
  createdAt: string;
}

export interface SchoolFeePayment {
  id: string;
  etablissement_id?: string;
  studentId: string;
  type: PaymentType;
  amount: number;
  date: string;
  month?: string;
  method: PaymentMethod;
  cashierName?: string;
  createdAt: string;
}

export interface TeacherPayment {
  id: string;
  etablissement_id?: string;
  teacherId: string;
  amount: number;
  date: string;
  month: string;
  createdAt: string;
}

export interface SchoolSettings {
  etablissement_id?: string;
  name: string;
  logo: string | null;
  address: string;
  phone: string;
  email: string;
  year: string;
  currency: string;
  primaryColor: string;
  secondaryColor: string;
}

export interface Grade {
  id: string;
  etablissement_id?: string;
  studentId: string;
  subject: string;
  term: Term;
  n1: number;
  n2: number;
  exam: number;
  coefficient: number;
  comment?: string;
  createdAt: string;
}

export interface Absence {
  id: string;
  etablissement_id?: string;
  studentId: string;
  date: string;
  reason: string;
  notified: boolean;
  createdAt: string;
}

export interface TimetableEntry {
  id: string;
  etablissement_id?: string;
  className: string;
  day: DayOfWeek;
  startTime: string;
  endTime: string;
  subject: string;
  teacherId: string;
  room: string;
  createdAt: string;
}

export interface Establishment {
  id: string;
  name: string;
  address: string;
  phone: string;
  email: string;
  logo: string | null;
  status: 'active' | 'suspended';
  createdAt: string;
}

export interface AppUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  role: 'super-admin' | 'admin' | 'staff';
  etablissement_id: string;
  createdAt: string;
}

export interface SchoolInfo {
  name: string;
  location: string;
  class: string;
  totalStudents: number;
}
