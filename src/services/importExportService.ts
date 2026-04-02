import Papa from 'papaparse';
import { Student, Teacher, Grade, SchoolFeePayment, TeacherPayment } from '../types';
import { safeFormatDate } from '../utils';

export const exportToCSV = (data: any[], filename: string) => {
  const csv = Papa.unparse(data);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}.csv`);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

export const parseCSV = (file: File): Promise<any[]> => {
  return new Promise((resolve, reject) => {
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        resolve(results.data);
      },
      error: (error) => {
        reject(error);
      }
    });
  });
};

export const prepareStudentsForExport = (students: Student[]) => {
  return students.map(s => ({
    'ID': s.id,
    'Matricule': s.matricule || '',
    'Nom': s.lastName,
    'Prénom': s.firstName,
    'Classe': s.className,
    'Genre': s.gender === 'M' ? 'Masculin' : 'Féminin',
    'Contact Parent': s.parentContact,
    'Date Naissance': s.birthDate || '',
    'Date Inscription': s.createdAt ? safeFormatDate(s.createdAt, 'dd/MM/yyyy') : ''
  }));
};

export const prepareTeachersForExport = (teachers: Teacher[]) => {
  return teachers.map(t => ({
    'ID': t.id,
    'Nom': t.name,
    'Matière': t.subject,
    'Contact': t.contact,
    'Date Embauche': t.createdAt ? safeFormatDate(t.createdAt, 'dd/MM/yyyy') : ''
  }));
};

export const prepareGradesForExport = (grades: Grade[], students: Student[]) => {
  return grades.map(g => {
    const student = students.find(s => s.id === g.studentId);
    return {
      'Élève': student ? `${student.lastName} ${student.firstName}` : 'Inconnu',
      'Classe': student?.className || 'Inconnue',
      'Matière': g.subject,
      'Note 1': g.n1,
      'Note 2': g.n2,
      'Examen': g.exam,
      'Coefficient': g.coefficient,
      'Trimestre': g.term,
      'Commentaire': g.comment || ''
    };
  });
};

export const preparePaymentsForExport = (payments: SchoolFeePayment[], students: Student[]) => {
  return payments.map(p => ({
    'Élève': students.find(s => s.id === p.studentId)?.lastName || 'Inconnu',
    'Type': p.type === 'GENERAL' ? 'Général' : 'Scolarité',
    'Mois': p.month || '',
    'Montant': p.amount || 0,
    'Date': p.date ? safeFormatDate(p.date, 'dd/MM/yyyy') : '',
    'Méthode': p.method
  }));
};

export const preparePayrollForExport = (payments: TeacherPayment[], teachers: Teacher[]) => {
  return payments.map(p => ({
    'Enseignant': teachers.find(t => t.id === p.teacherId)?.name || 'Inconnu',
    'Mois': p.month,
    'Montant': p.amount || 0,
    'Date': p.date ? safeFormatDate(p.date, 'dd/MM/yyyy') : ''
  }));
};
