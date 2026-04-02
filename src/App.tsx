/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Users, 
  GraduationCap, 
  Wallet, 
  UserCheck, 
  LayoutDashboard, 
  Plus, 
  Trash2, 
  Download, 
  Search,
  Menu,
  X,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  Settings,
  FileText,
  Calculator,
  Pencil,
  RotateCcw,
  LogOut,
  Eye,
  EyeOff,
  Upload,
  FileSpreadsheet,
  Calendar,
  Contact,
  Clock,
  MapPin,
  Coins,
  ArrowRight
} from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Cell
} from 'recharts';

import { 
  Student, 
  Teacher, 
  SchoolFeePayment, 
  TeacherPayment, 
  View, 
  Gender, 
  PaymentType,
  PaymentMethod,
  Grade,
  Term,
  Absence,
  TimetableEntry,
  DayOfWeek
} from './types';
import { cn, formatCurrency, MONTHS, CLASSES, PAYMENT_METHODS, SUBJECTS, TERMS, DAYS, safeFormatDate, compressBase64Image } from './utils';
import { useFirebase } from './hooks/useFirebase';
import { signInWithGoogle, auth } from './firebase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { 
  generateReceiptPDF, 
  generatePayslipPDF, 
  generateReportCardPDF, 
  getReportCardBlobURL, 
  generateClassReportCards,
  exportTableToPDF,
  generateStudentFilePDF,
  generateStudentIDCardPDF,
  generateTimetablePDF,
  generateBlankGradeSheetPDF,
  getClassReportCardsBlobURL,
  getBlankGradeSheetBlobURL
} from './services/pdfService';
import { 
  exportToCSV, 
  parseCSV, 
  prepareStudentsForExport, 
  prepareTeachersForExport, 
  prepareGradesForExport, 
  preparePaymentsForExport,
  preparePayrollForExport
} from './services/importExportService';

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}

function AppContent() {
  const {
    user,
    isAuthReady,
    students,
    teachers,
    feePayments,
    teacherPayments,
    schoolSettings,
    grades,
    absences,
    timetable,
    updateItem,
    deleteItem,
    updateSettings,
    signOut,
  } = useFirebase();

  const [currentView, setCurrentView] = useState<View>('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [studentClassFilter, setStudentClassFilter] = useState<string>('Toutes');
  const [editingGrade, setEditingGrade] = useState<Grade | null>(null);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [editingTeacherPayment, setEditingTeacherPayment] = useState<TeacherPayment | null>(null);
  const [editingFeePayment, setEditingFeePayment] = useState<SchoolFeePayment | null>(null);
  const [selectedStudentIdForPayment, setSelectedStudentIdForPayment] = useState<string | null>(null);
  const [newStudentPhoto, setNewStudentPhoto] = useState<string | null>(null);
  const [importType, setImportType] = useState<'students' | 'teachers' | null>(null);
  const [toastMessage, setToastMessage] = useState<{message: string, type: 'success' | 'error'} | null>(null);
  const [selectedClassForTimetable, setSelectedClassForTimetable] = useState<string>(CLASSES[0]);
  const [isAddingTimetable, setIsAddingTimetable] = useState(false);
  const [editingTimetable, setEditingTimetable] = useState<TimetableEntry | null>(null);
  const [selectedTerm, setSelectedTerm] = useState<Term>('1er Trimestre');
  const [isGeneratingBlankSheet, setIsGeneratingBlankSheet] = useState(false);
  const [showAmounts, setShowAmounts] = useState(true);
  const [gradeValues, setGradeValues] = useState({ n1: '', n2: '', exam: '', coefficient: '1' });

  useEffect(() => {
    if (editingGrade) {
      setGradeValues({
        n1: editingGrade.n1.toString(),
        n2: editingGrade.n2.toString(),
        exam: editingGrade.exam.toString(),
        coefficient: editingGrade.coefficient.toString()
      });
    } else {
      setGradeValues({ n1: '', n2: '', exam: '', coefficient: '1' });
    }
  }, [editingGrade]);

  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);

  const confirmAction = (title: string, message: string, onConfirm: () => void) => {
    setConfirmModal({ isOpen: true, title, message, onConfirm });
  };

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ message, type });
    setTimeout(() => setToastMessage(null), 3000);
  };

  const studentInputRef = React.useRef<HTMLInputElement>(null);
  const teacherInputRef = React.useRef<HTMLInputElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (schoolSettings.primaryColor) {
      root.style.setProperty('--primary-color', schoolSettings.primaryColor);
    }
    if (schoolSettings.secondaryColor) {
      root.style.setProperty('--secondary-color', schoolSettings.secondaryColor);
    }
  }, [schoolSettings.primaryColor, schoolSettings.secondaryColor]);

  // --- Import Handlers ---
  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>, type: 'students' | 'teachers') => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const data = await parseCSV(file);
      if (type === 'students') {
        for (const row of data) {
          const newStudent: Student = {
            id: crypto.randomUUID(),
            matricule: row.Matricule || row.matricule || '',
            lastName: row.Nom || row.lastName || 'Inconnu',
            firstName: row.Prénom || row.firstName || '',
            gender: (row.Genre || row.gender)?.toUpperCase() === 'F' ? 'F' : 'M',
            className: CLASSES.find(c => c === (row.Classe || row.className)) || CLASSES[0],
            parentContact: row['Contact Parent'] || row.parentContact || '',
            birthDate: row['Date Naissance'] || row.birthDate || '',
            createdAt: new Date().toISOString()
          };
          await updateItem('students', newStudent);
        }
      } else {
        for (const row of data) {
          const newTeacher: Teacher = {
            id: crypto.randomUUID(),
            name: row.Nom || row.name || 'Inconnu',
            subject: row.Matière || row.subject || '',
            contact: row.Contact || row.contact || '',
            createdAt: new Date().toISOString()
          };
          await updateItem('teachers', newTeacher);
        }
      }
      showToast('Importation réussie !');
    } catch (error) {
      console.error('Import error:', error);
      showToast('Erreur lors de l\'importation. Vérifiez le format du fichier CSV.', 'error');
    }
    e.target.value = '';
  };

  // --- Export Handlers ---
  const filteredStudentsList = useMemo(() => {
    return students
      .filter(s => 
        `${s?.firstName || ''} ${s?.lastName || ''}`.toLowerCase().includes(searchTerm?.toLowerCase() || '') &&
        (studentClassFilter === 'Toutes' || s?.className === studentClassFilter)
      )
      .sort((a, b) => (a.matricule || '').localeCompare(b.matricule || ''));
  }, [students, searchTerm, studentClassFilter]);

  const handleExportCSV = (type: 'students' | 'teachers' | 'grades' | 'payments' | 'payroll') => {
    let data: any[] = [];
    let filename = '';

    switch (type) {
      case 'students':
        data = prepareStudentsForExport(filteredStudentsList);
        filename = `liste_eleves${studentClassFilter !== 'Toutes' ? `_${studentClassFilter}` : ''}`;
        break;
      case 'teachers':
        data = prepareTeachersForExport(teachers);
        filename = 'liste_enseignants';
        break;
      case 'grades':
        data = prepareGradesForExport(grades, students);
        filename = 'liste_notes';
        break;
      case 'payments':
        data = preparePaymentsForExport(feePayments, students);
        filename = 'liste_paiements';
        break;
      case 'payroll':
        data = preparePayrollForExport(teacherPayments, teachers);
        filename = 'liste_paie';
        break;
    }
    exportToCSV(data, filename);
  };

  const handleExportPDF = (type: 'students' | 'teachers' | 'grades' | 'payments' | 'payroll') => {
    let title = '';
    let headers: string[] = [];
    let data: any[][] = [];
    let filename = '';

    switch (type) {
      case 'students':
        title = `Liste des Élèves${studentClassFilter !== 'Toutes' ? ` - ${studentClassFilter}` : ''}`;
        headers = ['Matricule', 'Nom', 'Prénom', 'Classe', 'Genre', 'Contact Parent'];
        data = filteredStudentsList.map(s => [
          s.matricule || '',
          s.lastName,
          s.firstName,
          s.className,
          s.gender,
          s.parentContact
        ]);
        filename = `liste_eleves${studentClassFilter !== 'Toutes' ? `_${studentClassFilter}` : ''}`;
        break;
      case 'teachers':
        title = 'Liste des Enseignants';
        headers = ['Nom', 'Matière', 'Contact'];
        data = teachers.map(t => [
          t.name,
          t.subject,
          t.contact
        ]);
        filename = 'liste_enseignants';
        break;
      case 'grades':
        title = 'Liste des Notes';
        headers = ['Élève', 'Matière', 'N1', 'N2', 'Ex', 'Trim'];
        data = grades.map(g => {
          const s = students.find(st => st.id === g.studentId);
          return [
            `${s?.lastName || ''} ${s?.firstName || ''}`.trim(),
            g.subject || '',
            (g.n1 || 0).toFixed(1),
            (g.n2 || 0).toFixed(1),
            (g.exam || 0).toFixed(1),
            g.term || ''
          ];
        });
        filename = 'liste_notes';
        break;
      case 'payments':
        title = 'Liste des Paiements';
        headers = ['Élève', 'Type', 'Montant', 'Date', 'Méthode'];
        data = feePayments.map(p => [
          students.find(s => s.id === p.studentId)?.lastName || '',
          p.type || '',
          formatCurrency(p.amount || 0),
          p.date ? safeFormatDate(p.date, 'dd/MM/yyyy') : '',
          p.method || ''
        ]);
        filename = 'liste_paiements';
        break;
      case 'payroll':
        title = 'Historique des Salaires';
        headers = ['Enseignant', 'Période', 'Montant', 'Date'];
        data = teacherPayments.map(p => [
          teachers.find(t => t.id === p.teacherId)?.name || '',
          p.month || '',
          formatCurrency(p.amount || 0),
          p.date ? safeFormatDate(p.date, 'dd/MM/yyyy') : ''
        ]);
        filename = 'liste_paie';
        break;
    }
    exportTableToPDF(title, headers, data, filename, schoolSettings);
  };

  // --- Dashboard Stats ---
  const stats = useMemo(() => {
    const totalFees = feePayments.reduce((acc, p) => acc + (p.amount || 0), 0);
    const currentMonthName = format(new Date(), 'MMMM', { locale: fr });
    const capitalizedMonthName = currentMonthName.charAt(0).toUpperCase() + currentMonthName.slice(1);
    const currentYear = new Date().getFullYear();
    const currentMonthYear = `${capitalizedMonthName} ${currentYear}`;
    
    const monthlyFees = feePayments
      .filter(p => {
        if (!p.date) return false;
        return p.month === currentMonthYear;
      })
      .reduce((acc, p) => acc + (p.amount || 0), 0);

    const today = new Date().toISOString().split('T')[0];
    const todayAbsences = absences.filter(a => a.date === today).length;

    // Late students (students who haven't paid for the current month)
    const paidThisMonthIds = new Set(
      feePayments
        .filter(p => p.type === 'MONTHLY' && p.month === currentMonthYear)
        .map(p => p.studentId)
    );
    const lateStudents = students.filter(s => !paidThisMonthIds.has(s.id));

    // Recent payments
    const recentPayments = [...feePayments]
      .sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime())
      .slice(0, 5);

    return { totalFees, monthlyFees, lateCount: lateStudents.length, lateStudents, todayAbsences, recentPayments };
  }, [feePayments, students, absences]);

  const chartData = useMemo(() => {
    return MONTHS.map(m => {
      const amount = feePayments
        .filter(p => p.month?.startsWith(m))
        .reduce((acc, p) => acc + (p.amount || 0), 0);
      return { name: m.slice(0, 3), amount };
    });
  }, [feePayments]);

  // --- Handlers ---
  const addStudent = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    const gender = formData.get('gender') as Gender;
    
    if (editingStudent) {
      const updatedStudent: Student = {
        ...editingStudent,
        matricule: formData.get('matricule') as string,
        lastName: formData.get('lastName') as string,
        firstName: formData.get('firstName') as string,
        gender: gender,
        className: formData.get('className') as string,
        parentContact: formData.get('parentContact') as string,
        birthDate: formData.get('birthDate') as string,
        photo: newStudentPhoto,
      };
      await updateItem('students', updatedStudent);
      setEditingStudent(null);
    } else {
      // Generate automatic matricule
      const year = schoolSettings.year.split('-')[0] || new Date().getFullYear().toString();
      const genderPrefix = gender === 'F' ? 'F' : 'G';
      
      const sameGenderYearStudents = students.filter(s => 
        s.matricule && 
        s.matricule.startsWith(`${genderPrefix}-`) && 
        s.matricule.endsWith(`/${year}`)
      );

      let nextNumber = 1;
      if (sameGenderYearStudents.length > 0) {
        const numbers = sameGenderYearStudents.map(s => {
          const match = s.matricule.match(/-(\d+)\//);
          return match ? parseInt(match[1], 10) : 0;
        });
        nextNumber = Math.max(...numbers) + 1;
      }

      const formattedNumber = nextNumber.toString().padStart(3, '0');
      const generatedMatricule = `${genderPrefix}-${formattedNumber}/${year}`;

      const newStudent: Student = {
        id: crypto.randomUUID(),
        matricule: generatedMatricule,
        lastName: formData.get('lastName') as string,
        firstName: formData.get('firstName') as string,
        gender: gender,
        className: formData.get('className') as string,
        parentContact: formData.get('parentContact') as string,
        birthDate: formData.get('birthDate') as string,
        photo: newStudentPhoto,
        createdAt: new Date().toISOString(),
      };
      await updateItem('students', newStudent);
    }
    
    setNewStudentPhoto(null);
    form.reset();
  };

  const startEditStudent = (student: Student) => {
    setEditingStudent(student);
    setNewStudentPhoto(student.photo || null);
    // Scroll to form
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelEditStudent = () => {
    setEditingStudent(null);
    setNewStudentPhoto(null);
  };

  const deleteStudent = (id: string) => {
    confirmAction(
      'Supprimer l\'élève',
      'Voulez-vous vraiment supprimer cet élève ? Tous ses paiements seront également supprimés.',
      async () => {
        await deleteItem('students', id);
        // Also delete payments
        const studentPayments = feePayments.filter(p => p.studentId === id);
        for (const p of studentPayments) {
          await deleteItem('feePayments', p.id);
        }
        showToast('Élève supprimé avec succès');
      }
    );
  };

  const addTeacher = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    const newTeacher: Teacher = {
      id: crypto.randomUUID(),
      name: formData.get('name') as string,
      subject: formData.get('subject') as string,
      contact: formData.get('contact') as string,
      createdAt: new Date().toISOString(),
    };
    await updateItem('teachers', newTeacher);
    form.reset();
  };

  const addFeePayment = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    
    if (editingFeePayment) {
      const updatedPayment: SchoolFeePayment = {
        ...editingFeePayment,
        studentId: formData.get('studentId') as string,
        type: formData.get('type') as PaymentType,
        amount: Number(formData.get('amount')),
        date: formData.get('date') as string,
        month: formData.get('month') as string,
        method: formData.get('method') as PaymentMethod,
        cashierName: formData.get('cashierName') as string,
      };
      await updateItem('feePayments', updatedPayment);
      setEditingFeePayment(null);
    } else {
      const newPayment: SchoolFeePayment = {
        id: crypto.randomUUID(),
        studentId: formData.get('studentId') as string,
        type: formData.get('type') as PaymentType,
        amount: Number(formData.get('amount')),
        date: formData.get('date') as string,
        month: formData.get('month') as string,
        method: formData.get('method') as PaymentMethod,
        cashierName: formData.get('cashierName') as string,
        createdAt: new Date().toISOString(),
      };
      await updateItem('feePayments', newPayment);
      setSelectedStudentIdForPayment(null);
    }
    form.reset();
  };

  const addTeacherPayment = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    
    if (editingTeacherPayment) {
      const updatedPayment: TeacherPayment = {
        ...editingTeacherPayment,
        teacherId: formData.get('teacherId') as string,
        amount: Number(formData.get('amount')),
        date: formData.get('date') as string,
        month: formData.get('month') as string,
      };
      await updateItem('teacherPayments', updatedPayment);
      setEditingTeacherPayment(null);
    } else {
      const newPayment: TeacherPayment = {
        id: crypto.randomUUID(),
        teacherId: formData.get('teacherId') as string,
        amount: Number(formData.get('amount')),
        date: formData.get('date') as string,
        month: formData.get('month') as string,
        createdAt: new Date().toISOString(),
      };
      await updateItem('teacherPayments', newPayment);
    }
    form.reset();
  };

  const deleteTeacherPayment = (id: string) => {
    confirmAction(
      'Supprimer le paiement',
      'Voulez-vous vraiment supprimer ce paiement ?',
      async () => {
        await deleteItem('teacherPayments', id);
        showToast('Paiement supprimé');
      }
    );
  };

  const deleteFeePayment = (id: string) => {
    confirmAction(
      'Supprimer le paiement',
      'Voulez-vous vraiment supprimer ce paiement ?',
      async () => {
        await deleteItem('feePayments', id);
        showToast('Paiement supprimé');
      }
    );
  };

  const addGrade = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    
    if (editingGrade) {
      const updatedGrade: Grade = {
        ...editingGrade,
        studentId: formData.get('studentId') as string,
        subject: formData.get('subject') as string,
        term: formData.get('term') as Term,
        n1: Number(formData.get('n1')),
        n2: Number(formData.get('n2')),
        exam: Number(formData.get('exam')),
        coefficient: Number(formData.get('coefficient')),
        comment: formData.get('comment') as string,
      };
      await updateItem('grades', updatedGrade);
      setEditingGrade(null);
      showToast('Note mise à jour avec succès !');
    } else {
      const newGrade: Grade = {
        id: crypto.randomUUID(),
        studentId: formData.get('studentId') as string,
        subject: formData.get('subject') as string,
        term: formData.get('term') as Term,
        n1: Number(formData.get('n1')),
        n2: Number(formData.get('n2')),
        exam: Number(formData.get('exam')),
        coefficient: Number(formData.get('coefficient')),
        comment: formData.get('comment') as string,
        createdAt: new Date().toISOString(),
      };
      await updateItem('grades', newGrade);
      showToast('Note enregistrée avec succès !');
    }
    form.reset();
    setGradeValues({ n1: '', n2: '', exam: '', coefficient: '1' });
  };

  const handleDownloadReceipt = (student: Student, payment: SchoolFeePayment) => {
    generateReceiptPDF(student, payment, schoolSettings);
  };

  const handleDownloadPayslip = (teacher: Teacher, payment: TeacherPayment) => {
    generatePayslipPDF(teacher, payment, schoolSettings);
  };

  const handleUpdateSettings = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const updatedSettings = {
      ...schoolSettings,
      name: formData.get('name') as string,
      address: formData.get('address') as string,
      phone: formData.get('phone') as string,
      email: formData.get('email') as string,
      year: formData.get('year') as string,
      primaryColor: formData.get('primaryColor') as string,
      secondaryColor: formData.get('secondaryColor') as string,
    };
    await updateSettings(updatedSettings);
    showToast('Paramètres mis à jour avec succès !');
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const compressed = await compressBase64Image(reader.result as string);
        await updateSettings({ ...schoolSettings, logo: compressed });
      };
      reader.readAsDataURL(file);
    }
  };

  const addAbsence = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    const newAbsence: Absence = {
      id: crypto.randomUUID(),
      studentId: formData.get('studentId') as string,
      date: formData.get('date') as string,
      reason: formData.get('reason') as string,
      notified: formData.get('notified') === 'on',
      createdAt: new Date().toISOString(),
    };
    await updateItem('absences', newAbsence);
    showToast('Absence enregistrée avec succès !');
    form.reset();
  };

  const deleteAbsence = (id: string) => {
    confirmAction(
      'Supprimer l\'absence',
      'Voulez-vous vraiment supprimer cette absence ?',
      async () => {
        await deleteItem('absences', id);
        showToast('Absence supprimée');
      }
    );
  };

  const toggleAbsenceNotification = async (id: string) => {
    const absence = absences.find(a => a.id === id);
    if (absence) {
      await updateItem('absences', { ...absence, notified: !absence.notified });
    }
  };

  const addTimetableEntry = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    
    const newEntry: TimetableEntry = {
      id: editingTimetable?.id || crypto.randomUUID(),
      className: formData.get('className') as string,
      day: formData.get('day') as DayOfWeek,
      startTime: formData.get('startTime') as string,
      endTime: formData.get('endTime') as string,
      subject: formData.get('subject') as string,
      teacherId: formData.get('teacherId') as string,
      room: formData.get('room') as string,
      createdAt: new Date().toISOString(),
    };

    await updateItem('timetable', newEntry);
    if (editingTimetable) {
      showToast('Emploi du temps mis à jour');
    } else {
      showToast('Cours ajouté à l\'emploi du temps');
    }
    setIsAddingTimetable(false);
    setEditingTimetable(null);
  };

  const deleteTimetableEntry = (id: string) => {
    confirmAction(
      'Supprimer le cours',
      'Voulez-vous vraiment supprimer ce cours ?',
      async () => {
        await deleteItem('timetable', id);
        showToast('Cours supprimé');
      }
    );
  };

  const handleStudentPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const compressed = await compressBase64Image(reader.result as string);
        setNewStudentPhoto(compressed);
      };
      reader.readAsDataURL(file);
    }
  };
  if (!isAuthReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-slate-500 font-medium">Chargement...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center p-6 relative overflow-hidden">
        {/* Background Accents */}
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary/5 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-secondary/5 rounded-full blur-[120px]" />
        
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white p-10 rounded-[2.5rem] shadow-2xl shadow-slate-200/50 max-w-md w-full text-center space-y-8 relative z-10 border border-slate-100"
        >
          <div className="w-24 h-24 bg-gradient-to-br from-primary to-indigo-600 rounded-3xl flex items-center justify-center mx-auto text-white shadow-xl shadow-primary/25 rotate-3 hover:rotate-0 transition-transform duration-500">
            <GraduationCap size={48} />
          </div>
          <div>
            <h1 className="text-4xl font-display font-extrabold text-slate-900 tracking-tight">Bienvenue</h1>
            <p className="text-slate-500 mt-3 font-medium leading-relaxed">Accédez à votre plateforme de gestion scolaire intelligente</p>
          </div>
          
          <div className="space-y-4">
            <button
              onClick={signInWithGoogle}
              className="w-full flex items-center justify-center gap-4 px-8 py-4 bg-white border-2 border-slate-100 rounded-2xl font-bold text-slate-700 hover:bg-slate-50 hover:border-primary/20 hover:shadow-lg hover:shadow-slate-100 transition-all group active:scale-95"
            >
              <img src="https://www.google.com/favicon.ico" alt="Google" className="w-6 h-6 group-hover:scale-110 transition-transform" />
              <span>Continuer avec Google</span>
            </button>
            
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Sécurisé par Google Cloud</p>
          </div>

          <div className="pt-4 border-t border-slate-50">
            <p className="text-xs text-slate-400 font-medium italic">"L'éducation est l'arme la plus puissante pour changer le monde."</p>
          </div>
        </motion.div>
      </div>
    );
  }

  const NavItem = ({ view, icon: Icon, label }: { view: View, icon: any, label: string }) => (
    <button
      onClick={() => { 
        setCurrentView(view); 
        setIsSidebarOpen(false); 
        setSelectedStudentIdForPayment(null);
      }}
      className={cn(
        "flex items-center gap-3 px-4 py-3 rounded-2xl transition-all w-full text-left group relative",
        currentView === view 
          ? "bg-primary text-white shadow-xl shadow-primary/20" 
          : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
      )}
    >
      <Icon size={20} className={cn(
        "transition-transform group-hover:scale-110",
        currentView === view ? "text-white" : "text-slate-400 group-hover:text-primary"
      )} />
      <span className="font-semibold text-sm">{label}</span>
      {currentView === view && (
        <motion.div 
          layoutId="activeNav"
          className="absolute -left-1 w-1 h-6 bg-white rounded-full"
        />
      )}
    </button>
  );

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col md:flex-row font-sans text-slate-900 selection:bg-primary/10 selection:text-primary">
      {/* Mobile Header */}
      <div className="md:hidden bg-white/80 backdrop-blur-md border-b px-6 py-4 flex items-center justify-between sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="bg-gradient-to-br from-primary to-indigo-600 p-2 rounded-xl shadow-lg shadow-primary/20 flex items-center justify-center w-10 h-10">
            {schoolSettings.logo ? (
              <img src={schoolSettings.logo} alt="Logo" className="w-full h-full object-cover" />
            ) : (
              <GraduationCap className="text-white" size={20} />
            )}
          </div>
          <span className="font-display font-bold text-lg tracking-tight truncate max-w-[180px]">{schoolSettings.name}</span>
        </div>
        <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="p-2 text-slate-600 bg-slate-100 rounded-xl">
          {isSidebarOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {/* Sidebar */}
      <aside className={cn(
        "fixed inset-y-0 left-0 z-40 w-72 bg-white border-r border-slate-100 transform transition-transform duration-500 ease-out md:relative md:translate-x-0 overflow-y-auto",
        isSidebarOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="p-8 flex items-center gap-4 mb-4">
          <div className="bg-gradient-to-br from-primary to-indigo-600 p-2.5 rounded-2xl shadow-xl shadow-primary/25 flex items-center justify-center w-14 h-14 shrink-0">
            {schoolSettings.logo ? (
              <img src={schoolSettings.logo} alt="Logo" className="w-full h-full object-cover" />
            ) : (
              <GraduationCap className="text-white" size={28} />
            )}
          </div>
          <div className="flex flex-col overflow-hidden">
            <span className="font-display font-bold text-xl leading-tight truncate text-slate-900">{schoolSettings.name}</span>
            <div className="flex items-center gap-1.5 mt-1">
              <span className="w-1.5 h-1.5 rounded-full bg-secondary animate-pulse" />
              <span className="text-[10px] text-slate-400 font-bold tracking-widest uppercase">Système Actif</span>
            </div>
          </div>
        </div>

        <nav className="px-6 space-y-1.5">
          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4 ml-4">Menu Principal</div>
          <NavItem view="dashboard" icon={LayoutDashboard} label="Tableau de Bord" />
          <NavItem view="students" icon={Users} label="Élèves" />
          <NavItem view="absences" icon={Calendar} label="Absences" />
          <NavItem view="fees" icon={Wallet} label="Frais Scolaires" />
          <NavItem view="teachers" icon={UserCheck} label="Enseignants" />
          <NavItem view="payroll" icon={TrendingUp} label="Paie Enseignants" />
          <NavItem view="grades" icon={Calculator} label="Notes & Bulletins" />
          <NavItem view="timetable" icon={Clock} label="Emploi du temps" />
          <NavItem view="settings" icon={Settings} label="Paramètres" />
        </nav>

        <div className="mt-12 px-6 pb-8 space-y-6">
          <div className="bg-slate-50/50 rounded-3xl p-5 border border-slate-100 relative overflow-hidden group">
            <div className="absolute -right-4 -top-4 w-16 h-16 bg-primary/5 rounded-full blur-2xl group-hover:bg-primary/10 transition-colors" />
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Devise Locale</p>
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white rounded-xl shadow-sm border border-slate-100">
                <Coins className="text-primary" size={16} />
              </div>
              <p className="text-sm font-bold text-slate-700">{schoolSettings.currency} (Ar)</p>
            </div>
          </div>
          
          <button
            onClick={signOut}
            className="flex items-center gap-3 px-6 py-4 rounded-2xl transition-all w-full text-left text-rose-500 hover:bg-rose-50 font-bold text-sm group"
          >
            <div className="p-2 bg-rose-50 text-rose-500 rounded-xl group-hover:bg-rose-100 transition-colors">
              <LogOut size={18} />
            </div>
            <span>Déconnexion</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 md:p-8 overflow-y-auto relative">
        {toastMessage && (
          <div className="fixed top-4 right-4 z-50">
            <div className={cn(
              "px-6 py-3 rounded-xl shadow-lg border text-sm font-bold flex items-center gap-2",
              toastMessage.type === 'success' ? "bg-secondary/10 text-secondary border-secondary/20" : "bg-rose-50 text-rose-600 border-rose-100"
            )}>
              {toastMessage.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
              {toastMessage.message}
            </div>
          </div>
        )}
        {/* Hidden inputs for CSV import */}
        <input 
          type="file" 
          ref={studentInputRef} 
          className="hidden" 
          accept=".csv" 
          onChange={(e) => handleImport(e, 'students')} 
        />
        <input 
          type="file" 
          ref={teacherInputRef} 
          className="hidden" 
          accept=".csv" 
          onChange={(e) => handleImport(e, 'teachers')} 
        />

        <AnimatePresence>
          {confirmModal?.isOpen && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[200] flex items-center justify-center p-4"
            >
              <motion.div 
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden"
              >
                <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                  <h2 className="text-xl font-bold text-slate-900">{confirmModal.title}</h2>
                  <button onClick={() => setConfirmModal(null)} className="p-2 hover:bg-white rounded-xl transition-colors">
                    <X size={20} />
                  </button>
                </div>
                <div className="p-6">
                  <p className="text-slate-600 leading-relaxed">{confirmModal.message}</p>
                </div>
                <div className="p-6 border-t border-slate-100 bg-slate-50 flex gap-3">
                  <button 
                    onClick={() => setConfirmModal(null)}
                    className="flex-1 py-3 border border-slate-200 text-slate-600 rounded-xl font-bold hover:bg-white transition-all active:scale-95"
                  >
                    Annuler
                  </button>
                  <button 
                    onClick={() => {
                      confirmModal.onConfirm();
                      setConfirmModal(null);
                    }}
                    className="flex-1 py-3 bg-rose-600 text-white rounded-xl font-bold shadow-lg shadow-rose-600/20 hover:bg-rose-700 transition-all active:scale-95"
                  >
                    Confirmer
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          <motion.div
            key={currentView}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            {/* --- Dashboard View --- */}
            {currentView === 'dashboard' && (
              <div className="space-y-8">
                <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                  <div>
                    <h1 className="text-4xl font-display font-extrabold tracking-tight text-slate-900">Tableau de Bord</h1>
                    <p className="text-slate-500 mt-2 font-medium">Aperçu global de votre établissement</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <button 
                      onClick={() => setShowAmounts(!showAmounts)}
                      className="flex items-center gap-2 px-4 py-2 bg-white rounded-2xl border border-slate-100 shadow-sm hover:bg-slate-50 transition-colors text-slate-600"
                      title={showAmounts ? "Masquer les montants" : "Afficher les montants"}
                    >
                      {showAmounts ? <Eye size={18} /> : <EyeOff size={18} />}
                      <span className="text-xs font-bold uppercase tracking-wider">{showAmounts ? 'Masquer' : 'Afficher'}</span>
                    </button>
                    <div className="flex items-center gap-2 px-4 py-2 bg-white rounded-2xl border border-slate-100 shadow-sm">
                      <div className="w-2 h-2 rounded-full bg-secondary animate-pulse" />
                      <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">Données en temps réel</span>
                    </div>
                  </div>
                </header>

                {/* Bento Grid Stats */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                  <div className="md:col-span-2 bg-gradient-to-br from-primary to-indigo-700 p-8 rounded-[2.5rem] shadow-2xl shadow-primary/20 text-white relative overflow-hidden group">
                    <div className="absolute -right-10 -bottom-10 w-40 h-40 bg-white/10 rounded-full blur-3xl group-hover:bg-white/20 transition-colors" />
                    <div className="relative z-10">
                      <div className="flex items-center justify-between mb-8">
                        <div className="p-3 bg-white/20 backdrop-blur-md rounded-2xl">
                          <Wallet size={28} />
                        </div>
                        <div className="flex flex-col items-end">
                          <span className="text-xs font-bold text-white/60 uppercase tracking-widest">Croissance</span>
                          <span className="text-sm font-bold bg-white/20 px-2 py-0.5 rounded-lg mt-1">+12.5%</span>
                        </div>
                      </div>
                      <p className="text-white/70 text-sm font-semibold uppercase tracking-wider">Total des Paiements</p>
                      <p className="text-4xl font-display font-bold mt-2">
                        {showAmounts ? formatCurrency(stats.totalFees) : '•••••••• Ar'}
                      </p>
                    </div>
                  </div>

                  <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm hover:shadow-xl transition-all group">
                    <div className="p-4 bg-secondary/10 text-secondary rounded-2xl w-fit mb-6 group-hover:scale-110 transition-transform">
                      <TrendingUp size={24} />
                    </div>
                    <p className="text-slate-400 text-xs font-bold uppercase tracking-widest">Ce Mois</p>
                    <p className="text-2xl font-display font-bold mt-2 text-slate-900">
                      {showAmounts ? formatCurrency(stats.monthlyFees) : '•••••• Ar'}
                    </p>
                  </div>

                  <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm hover:shadow-xl transition-all group">
                    <div className="p-4 bg-rose-50 text-rose-500 rounded-2xl w-fit mb-6 group-hover:scale-110 transition-transform">
                      <AlertCircle size={24} />
                    </div>
                    <p className="text-slate-400 text-xs font-bold uppercase tracking-widest">Retards</p>
                    <p className="text-2xl font-display font-bold mt-2 text-slate-900">{stats.lateCount}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  {/* Chart Section */}
                  <div className="lg:col-span-2 bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm">
                    <div className="flex items-center justify-between mb-8">
                      <h3 className="font-display font-bold text-xl text-slate-900">Analyse des Revenus</h3>
                    </div>
                    <div className="h-72 w-full relative">
                      {!showAmounts && (
                        <div className="absolute inset-0 z-20 backdrop-blur-md bg-white/30 flex items-center justify-center rounded-2xl">
                          <div className="text-center p-4">
                            <EyeOff className="mx-auto text-slate-400 mb-2" size={32} />
                            <p className="text-sm font-bold text-slate-500 uppercase tracking-wider">Données masquées</p>
                          </div>
                        </div>
                      )}
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData}>
                          <defs>
                            <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#6366f1" />
                              <stop offset="100%" stopColor="#4f46e5" />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                          <XAxis 
                            dataKey="name" 
                            axisLine={false} 
                            tickLine={false} 
                            tick={{fill: '#94a3b8', fontSize: 11, fontWeight: 600}} 
                            dy={10}
                          />
                          <YAxis hide />
                          <Tooltip 
                            cursor={{fill: '#f8fafc'}}
                            contentStyle={{borderRadius: '16px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)', padding: '12px'}}
                          />
                          <Bar dataKey="amount" radius={[6, 6, 0, 0]} barSize={32}>
                            {chartData.map((entry, index) => (
                              <Cell 
                                key={`cell-${index}`} 
                                fill={index === new Date().getMonth() ? 'url(#barGradient)' : '#f1f5f9'} 
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Sidebar Stats in Dashboard */}
                  <div className="space-y-6">
                    <div className="bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm">
                      <div className="flex items-center justify-between mb-6">
                        <h3 className="font-display font-bold text-lg">Retards Critiques</h3>
                        <div className="p-2 bg-rose-50 text-rose-500 rounded-xl">
                          <Users size={18} />
                        </div>
                      </div>
                      <div className="space-y-3 max-h-[320px] overflow-y-auto pr-2 custom-scrollbar">
                        {stats.lateStudents.length > 0 ? stats.lateStudents.map(s => (
                          <div key={s.id} className="flex items-center justify-between p-4 bg-slate-50/50 hover:bg-slate-50 rounded-2xl border border-slate-100 transition-colors group">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-xl bg-white border border-slate-100 flex items-center justify-center font-bold text-slate-400 text-xs">
                                {s.lastName[0]}{s.firstName[0]}
                              </div>
                              <div>
                                <p className="font-bold text-sm text-slate-800">{s.lastName} {s.firstName}</p>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">{s.className}</p>
                              </div>
                            </div>
                            <button 
                              onClick={() => {
                                setSelectedStudentIdForPayment(s.id);
                                setCurrentView('fees');
                              }}
                              className="p-2 text-rose-500 hover:bg-rose-100 rounded-xl transition-colors"
                            >
                              <ArrowRight size={16} />
                            </button>
                          </div>
                        )) : (
                          <div className="flex flex-col items-center justify-center py-12 text-slate-400">
                            <div className="w-16 h-16 bg-secondary/10 text-secondary rounded-full flex items-center justify-center mb-4">
                              <CheckCircle2 size={32} />
                            </div>
                            <p className="text-sm font-bold">Tout est en ordre !</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Recent Activity */}
                <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm">
                  <div className="flex items-center justify-between mb-8">
                    <h3 className="font-display font-bold text-xl">Activités Récentes</h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {stats.recentPayments.slice(0, 6).map(p => {
                      const student = students.find(s => s.id === p.studentId);
                      return (
                        <div key={p.id} className="flex items-center justify-between p-4 bg-slate-50/50 rounded-2xl border border-slate-100">
                          <div className="flex items-center gap-4">
                            <div className="p-3 bg-white rounded-xl shadow-sm text-secondary">
                              <CheckCircle2 size={18} />
                            </div>
                            <div>
                              <p className="font-bold text-sm text-slate-800">{student?.lastName} {student?.firstName}</p>
                              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                {p.month} • {showAmounts ? formatCurrency(p.amount) : '•••• Ar'}
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-[10px] font-bold text-slate-400">{safeFormatDate(p.date, 'dd MMM', { locale: fr })}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* --- Students View --- */}
            {currentView === 'students' && (
              <div className="space-y-8">
                <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h1 className="text-4xl font-display font-extrabold tracking-tight text-slate-900">Gestion des Élèves</h1>
                    <div className="flex items-center gap-4 mt-2">
                      <p className="text-slate-500 font-medium">{filteredStudentsList.length} élève(s) inscrits</p>
                      <div className="flex items-center gap-2">
                        <button 
                          onClick={() => studentInputRef.current?.click()}
                          className="flex items-center gap-1 text-[10px] font-bold text-primary uppercase hover:underline"
                        >
                          <Upload size={12} /> Importer CSV
                        </button>
                        <button 
                          onClick={() => handleExportCSV('students')}
                          className="flex items-center gap-1 text-[10px] font-bold text-secondary uppercase hover:underline"
                        >
                          <FileSpreadsheet size={12} /> Exporter CSV
                        </button>
                        <button 
                          onClick={() => handleExportPDF('students')}
                          className="flex items-center gap-1 text-[10px] font-bold text-rose-600 uppercase hover:underline"
                        >
                          <Download size={12} /> Exporter PDF
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <select
                      value={studentClassFilter}
                      onChange={(e) => setStudentClassFilter(e.target.value)}
                      className="px-4 py-2 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary outline-none text-sm"
                    >
                      <option value="Toutes">Toutes les classes</option>
                      {CLASSES.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                      <input 
                        type="text" 
                        placeholder="Rechercher un élève..." 
                        className="pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary outline-none w-full sm:w-64"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                      />
                    </div>
                  </div>
                </header>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  <div className="lg:col-span-1">
                    <form key={editingStudent?.id || 'new'} onSubmit={addStudent} className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-4">
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="font-bold text-lg">{editingStudent ? 'Modifier l\'Élève' : 'Nouvel Élève'}</h3>
                        {editingStudent && (
                          <button 
                            type="button" 
                            onClick={cancelEditStudent}
                            className="text-xs font-bold text-slate-400 uppercase hover:text-slate-600"
                          >
                            Annuler
                          </button>
                        )}
                      </div>
                      
                      <div className="flex flex-col items-center gap-4 mb-4">
                        <div className="w-24 h-24 rounded-2xl bg-slate-50 border-2 border-dashed border-slate-200 flex items-center justify-center overflow-hidden relative group">
                          {newStudentPhoto ? (
                            <img src={newStudentPhoto} alt="Preview" className="w-full h-full object-cover" />
                          ) : (
                            <div className="text-center p-2">
                              <Plus className="mx-auto text-slate-300 mb-1" size={20} />
                              <span className="text-[10px] font-bold text-slate-400 uppercase">Photo</span>
                            </div>
                          )}
                          <input 
                            type="file" 
                            accept="image/*" 
                            onChange={handleStudentPhotoUpload}
                            className="absolute inset-0 opacity-0 cursor-pointer"
                          />
                        </div>
                        {newStudentPhoto && (
                          <button 
                            type="button" 
                            onClick={() => setNewStudentPhoto(null)}
                            className="text-[10px] font-bold text-rose-600 uppercase hover:underline"
                          >
                            Supprimer la photo
                          </button>
                        )}
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-400 uppercase">Matricule</label>
                        <input 
                          name="matricule" 
                          defaultValue={editingStudent?.matricule} 
                          placeholder={editingStudent ? "Ex: F-001/2025" : "Généré automatiquement"} 
                          className={cn(
                            "w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary",
                            !editingStudent && "bg-slate-100 text-slate-400 cursor-not-allowed"
                          )}
                          readOnly={!editingStudent}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-400 uppercase">Nom</label>
                        <input required name="lastName" defaultValue={editingStudent?.lastName} className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary" />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-400 uppercase">Prénom</label>
                        <input required name="firstName" defaultValue={editingStudent?.firstName} className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary" />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-400 uppercase">Date de Naissance</label>
                        <input required type="date" name="birthDate" defaultValue={editingStudent?.birthDate} className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary" />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-slate-400 uppercase">Sexe</label>
                          <select name="gender" defaultValue={editingStudent?.gender} className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary">
                            <option value="M">Masculin</option>
                            <option value="F">Féminin</option>
                          </select>
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-slate-400 uppercase">Classe</label>
                          <select name="className" defaultValue={editingStudent?.className} className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary">
                            {CLASSES.map(c => <option key={c} value={c}>{c}</option>)}
                          </select>
                        </div>
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-400 uppercase">Contact Parents</label>
                        <input required name="parentContact" defaultValue={editingStudent?.parentContact} placeholder="034 00 000 00" className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary" />
                      </div>
                      <button type="submit" className="w-full py-3 bg-primary text-white rounded-xl font-bold shadow-lg shadow-primary/20 hover:bg-primary/90 transition-colors flex items-center justify-center gap-2">
                        {editingStudent ? <Pencil size={20} /> : <Plus size={20} />}
                        {editingStudent ? 'Mettre à jour' : 'Ajouter l\'élève'}
                      </button>
                    </form>
                  </div>

                  <div className="lg:col-span-2">
                    <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-100">
                              <th className="p-4 text-xs font-bold text-slate-400 uppercase">Élève</th>
                              <th className="p-4 text-xs font-bold text-slate-400 uppercase">Classe</th>
                              <th className="p-4 text-xs font-bold text-slate-400 uppercase">Contact</th>
                              <th className="p-4 text-xs font-bold text-slate-400 uppercase text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredStudentsList.map(s => (
                              <tr key={s.id} className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors">
                                <td className="p-4">
                                  <div className="flex items-center gap-3">
                                    <div className={cn(
                                      "w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm overflow-hidden",
                                      s.gender === 'M' ? "bg-blue-50 text-blue-600" : "bg-pink-50 text-pink-600"
                                    )}>
                                      {s.photo ? (
                                        <img src={s.photo} alt={s.lastName} className="w-full h-full object-cover" />
                                      ) : (
                                        <span className="uppercase">{s.lastName[0]}{s.firstName[0]}</span>
                                      )}
                                    </div>
                                    <div>
                                      <p className="font-bold">{s.lastName} {s.firstName}</p>
                                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                                        {s.matricule || 'N/A'}
                                      </p>
                                    </div>
                                  </div>
                                </td>
                                <td className="p-4">
                                  <span className="px-3 py-1 bg-slate-100 text-slate-600 rounded-full text-xs font-bold">
                                    {s.className}
                                  </span>
                                </td>
                                <td className="p-4 text-sm text-slate-600 font-medium">{s.parentContact}</td>
                                <td className="p-4 text-right">
                                  <div className="flex items-center justify-end gap-2">
                                    <button 
                                      onClick={() => generateStudentFilePDF(s, schoolSettings)}
                                      className="p-2 text-slate-400 hover:text-secondary transition-colors"
                                      title="Fiche de l'élève"
                                    >
                                      <FileText size={18} />
                                    </button>
                                    <button 
                                      onClick={() => generateStudentIDCardPDF(s, schoolSettings)}
                                      className="p-2 text-slate-400 hover:text-amber-600 transition-colors"
                                      title="Carte d'identité scolaire"
                                    >
                                      <Contact size={18} />
                                    </button>
                                    <button 
                                      onClick={() => startEditStudent(s)}
                                      className="p-2 text-slate-400 hover:text-primary transition-colors"
                                    >
                                      <Pencil size={18} />
                                    </button>
                                    <button 
                                      onClick={() => deleteStudent(s.id)}
                                      className="p-2 text-slate-400 hover:text-rose-600 transition-colors"
                                    >
                                      <Trash2 size={18} />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* --- Absences View --- */}
            {currentView === 'absences' && (
              <div className="space-y-8">
                <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h1 className="text-4xl font-display font-extrabold tracking-tight text-slate-900">Gestion des Absences</h1>
                    <p className="text-slate-500 mt-2 font-medium">Suivi des présences et notifications parents</p>
                  </div>
                </header>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  <div className="lg:col-span-1">
                    <form onSubmit={addAbsence} className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-4">
                      <h3 className="font-bold text-lg mb-2">Enregistrer une Absence</h3>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-400 uppercase">Élève</label>
                        <select required name="studentId" className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary">
                          <option value="">Sélectionner un élève</option>
                          {students.map(s => <option key={s.id} value={s.id}>{s.lastName} {s.firstName} ({s.className})</option>)}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-400 uppercase">Date</label>
                        <input required type="date" name="date" defaultValue={new Date().toISOString().split('T')[0]} className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary" />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-400 uppercase">Motif</label>
                        <textarea required name="reason" rows={3} placeholder="Ex: Maladie, Voyage familial..." className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary resize-none" />
                      </div>
                      <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl border border-slate-100">
                        <input type="checkbox" name="notified" id="notified" className="w-5 h-5 text-primary rounded border-slate-300 focus:ring-primary" />
                        <label htmlFor="notified" className="text-sm font-medium text-slate-600 cursor-pointer">Parents notifiés</label>
                      </div>
                      <button type="submit" className="w-full py-3 bg-primary text-white rounded-xl font-bold shadow-lg shadow-primary/20 hover:bg-primary/90 transition-colors">
                        Valider l'absence
                      </button>
                    </form>
                  </div>

                  <div className="lg:col-span-2">
                    <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
                      <div className="p-6 border-b border-slate-100">
                        <h3 className="font-bold text-lg">Historique des Absences</h3>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-100">
                              <th className="p-4 text-xs font-bold text-slate-400 uppercase">Élève</th>
                              <th className="p-4 text-xs font-bold text-slate-400 uppercase">Date & Motif</th>
                              <th className="p-4 text-xs font-bold text-slate-400 uppercase">Notification</th>
                              <th className="p-4 text-xs font-bold text-slate-400 uppercase text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {absences.length > 0 ? absences.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).map(a => {
                              const student = students.find(s => s.id === a.studentId);
                              return (
                                <tr key={a.id} className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors">
                                  <td className="p-4">
                                    <p className="font-bold text-sm">{student?.lastName} {student?.firstName}</p>
                                    <p className="text-xs text-slate-400">{student?.className}</p>
                                  </td>
                                  <td className="p-4">
                                    <p className="text-sm font-medium text-slate-600">{safeFormatDate(a.date, 'dd MMMM yyyy', { locale: fr })}</p>
                                    <p className="text-xs text-slate-400 italic">{a.reason}</p>
                                  </td>
                                  <td className="p-4">
                                    <button 
                                      onClick={() => toggleAbsenceNotification(a.id)}
                                      className={cn(
                                        "flex items-center gap-1 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider transition-colors",
                                        a.notified 
                                          ? "bg-secondary/10 text-secondary" 
                                          : "bg-amber-50 text-amber-600"
                                      )}
                                    >
                                      {a.notified ? <CheckCircle2 size={12} /> : <AlertCircle size={12} />}
                                      {a.notified ? 'Notifié' : 'Non notifié'}
                                    </button>
                                  </td>
                                  <td className="p-4 text-right">
                                    <button 
                                      onClick={() => deleteAbsence(a.id)}
                                      className="p-2 text-slate-300 hover:text-rose-600 transition-colors"
                                    >
                                      <Trash2 size={18} />
                                    </button>
                                  </td>
                                </tr>
                              );
                            }) : (
                              <tr>
                                <td colSpan={4} className="p-12 text-center text-slate-400">
                                  <Calendar size={48} className="mx-auto mb-2 opacity-20" />
                                  <p className="text-sm">Aucune absence enregistrée.</p>
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* --- Timetable View --- */}
            {currentView === 'timetable' && (
              <div className="space-y-8">
                <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h1 className="text-3xl font-bold tracking-tight">Emploi du temps</h1>
                    <p className="text-slate-500 mt-1">Gestion des horaires par classe</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <select 
                      value={selectedClassForTimetable}
                      onChange={(e) => setSelectedClassForTimetable(e.target.value)}
                      className="p-3 bg-white border border-slate-100 rounded-xl outline-none focus:border-primary shadow-sm font-bold text-sm"
                    >
                      {CLASSES.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <button 
                      onClick={() => generateTimetablePDF(selectedClassForTimetable, timetable, teachers, schoolSettings)}
                      className="flex items-center gap-2 px-4 py-3 border border-slate-200 text-slate-600 rounded-xl font-bold hover:bg-slate-50 transition-all active:scale-95"
                      title="Télécharger l'emploi du temps en PDF"
                    >
                      <Download size={20} />
                      <span className="hidden sm:inline">PDF</span>
                    </button>
                    <button 
                      onClick={() => {
                        setEditingTimetable(null);
                        setIsAddingTimetable(true);
                      }}
                      className="flex items-center gap-2 px-6 py-3 bg-primary text-white rounded-xl font-bold shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all active:scale-95"
                    >
                      <Plus size={20} />
                      <span>Ajouter un cours</span>
                    </button>
                  </div>
                </header>

                {/* Timetable Grid */}
                <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
                  <div className="overflow-x-auto">
                    <div className="min-w-[1000px]">
                      <div className="grid grid-cols-6 border-b border-slate-100 bg-slate-50/50">
                        {DAYS.map(day => (
                          <div key={day} className="p-4 text-xs font-bold text-slate-400 uppercase text-center border-r border-slate-100 last:border-r-0">
                            {day}
                          </div>
                        ))}
                      </div>
                      
                      <div className="grid grid-cols-6 divide-x divide-slate-100 min-h-[500px]">
                        {DAYS.map(day => {
                          const dayEntries = timetable
                            .filter(t => t.className === selectedClassForTimetable && t.day === day)
                            .sort((a, b) => a.startTime.localeCompare(b.startTime));
                          
                          return (
                            <div key={day} className="p-2 space-y-3 bg-slate-50/10">
                              {dayEntries.length > 0 ? dayEntries.map(entry => {
                                const teacher = teachers.find(t => t.id === entry.teacherId);
                                return (
                                  <div 
                                    key={entry.id} 
                                    className="bg-white border border-slate-100 rounded-2xl p-3 shadow-sm relative group hover:border-primary/30 transition-all"
                                  >
                                    <div className="flex justify-between items-start mb-2">
                                      <span className="text-[10px] font-bold text-primary uppercase tracking-wider bg-primary/10 px-2 py-0.5 rounded-full">
                                        {entry.startTime} - {entry.endTime}
                                      </span>
                                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <button 
                                          onClick={() => {
                                            setEditingTimetable(entry);
                                            setIsAddingTimetable(true);
                                          }}
                                          className="p-1 text-slate-400 hover:text-primary"
                                        >
                                          <Pencil size={14} />
                                        </button>
                                        <button 
                                          onClick={() => deleteTimetableEntry(entry.id)}
                                          className="p-1 text-slate-400 hover:text-rose-600"
                                        >
                                          <Trash2 size={14} />
                                        </button>
                                      </div>
                                    </div>
                                    <h4 className="font-bold text-slate-800 text-sm">{entry.subject}</h4>
                                    <div className="space-y-1 mt-2">
                                      <p className="text-[10px] text-slate-500 flex items-center gap-1">
                                        <UserCheck size={10} />
                                        <span className="truncate">{teacher?.name || 'Enseignant inconnu'}</span>
                                      </p>
                                      {entry.room && (
                                        <p className="text-[10px] text-slate-400 flex items-center gap-1">
                                          <MapPin size={10} />
                                          <span>Salle: {entry.room}</span>
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                );
                              }) : (
                                <div className="h-full flex items-center justify-center py-12 text-slate-300 italic text-[10px] text-center px-4">
                                  Pas de cours
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Add/Edit Modal */}
                {isAddingTimetable && (
                  <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
                    <motion.div 
                      initial={{ opacity: 0, scale: 0.95, y: 20 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden"
                    >
                      <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                        <h2 className="text-xl font-bold">{editingTimetable ? 'Modifier le cours' : 'Ajouter un cours'}</h2>
                        <button onClick={() => setIsAddingTimetable(false)} className="p-2 hover:bg-white rounded-xl transition-colors">
                          <X size={20} />
                        </button>
                      </div>
                      
                      <form onSubmit={addTimetableEntry} className="p-6 space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1">
                            <label className="text-xs font-bold text-slate-400 uppercase">Classe</label>
                            <select required name="className" defaultValue={editingTimetable?.className || selectedClassForTimetable} className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary">
                              {CLASSES.map(c => <option key={c} value={c}>{c}</option>)}
                            </select>
                          </div>
                          <div className="space-y-1">
                            <label className="text-xs font-bold text-slate-400 uppercase">Jour</label>
                            <select required name="day" defaultValue={editingTimetable?.day || 'Lundi'} className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary">
                              {DAYS.map(d => <option key={d} value={d}>{d}</option>)}
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1">
                            <label className="text-xs font-bold text-slate-400 uppercase">Heure de début</label>
                            <input required type="time" name="startTime" defaultValue={editingTimetable?.startTime || "08:00"} className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary" />
                          </div>
                          <div className="space-y-1">
                            <label className="text-xs font-bold text-slate-400 uppercase">Heure de fin</label>
                            <input required type="time" name="endTime" defaultValue={editingTimetable?.endTime || "10:00"} className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary" />
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="text-xs font-bold text-slate-400 uppercase">Matière</label>
                          <select required name="subject" defaultValue={editingTimetable?.subject} className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary">
                            <option value="">Sélectionner une matière</option>
                            {SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label className="text-xs font-bold text-slate-400 uppercase">Enseignant</label>
                          <select required name="teacherId" defaultValue={editingTimetable?.teacherId} className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary">
                            <option value="">Sélectionner un enseignant</option>
                            {teachers.map(t => <option key={t.id} value={t.id}>{t.name} ({t.subject})</option>)}
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label className="text-xs font-bold text-slate-400 uppercase">Salle (Optionnel)</label>
                          <input type="text" name="room" defaultValue={editingTimetable?.room} placeholder="Ex: Salle 101" className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary" />
                        </div>

                        <div className="pt-4 flex gap-3">
                          <button 
                            type="button" 
                            onClick={() => setIsAddingTimetable(false)}
                            className="flex-1 py-3 border border-slate-200 text-slate-600 rounded-xl font-bold hover:bg-slate-50 transition-colors"
                          >
                            Annuler
                          </button>
                          <button 
                            type="submit" 
                            className="flex-1 py-3 bg-primary text-white rounded-xl font-bold shadow-lg shadow-primary/20 hover:bg-primary/90 transition-colors"
                          >
                            {editingTimetable ? 'Mettre à jour' : 'Ajouter au planning'}
                          </button>
                        </div>
                      </form>
                    </motion.div>
                  </div>
                )}
              </div>
            )}
            {currentView === 'fees' && (
              <div className="space-y-8">
                <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h1 className="text-4xl font-display font-extrabold tracking-tight text-slate-900">Frais Scolaires</h1>
                    <div className="flex items-center gap-4 mt-2">
                      <p className="text-slate-500 font-medium">Gestion des paiements et reçus</p>
                      <div className="flex items-center gap-2">
                        <button 
                          onClick={() => handleExportCSV('payments')}
                          className="flex items-center gap-1 text-[10px] font-bold text-secondary uppercase hover:underline"
                        >
                          <FileSpreadsheet size={12} /> Exporter CSV
                        </button>
                        <button 
                          onClick={() => handleExportPDF('payments')}
                          className="flex items-center gap-1 text-[10px] font-bold text-rose-600 uppercase hover:underline"
                        >
                          <Download size={12} /> Exporter PDF
                        </button>
                      </div>
                    </div>
                  </div>
                  <button 
                    onClick={() => setShowAmounts(!showAmounts)}
                    className="flex items-center gap-2 px-4 py-2 bg-white rounded-2xl border border-slate-100 shadow-sm hover:bg-slate-50 transition-colors text-slate-600"
                  >
                    {showAmounts ? <Eye size={18} /> : <EyeOff size={18} />}
                    <span className="text-xs font-bold uppercase tracking-wider">{showAmounts ? 'Masquer' : 'Afficher'}</span>
                  </button>
                </header>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  <div className="lg:col-span-1">
                    <form key={editingFeePayment?.id || 'new'} onSubmit={addFeePayment} className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-4">
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="font-bold text-lg">{editingFeePayment ? 'Modifier le Paiement' : 'Enregistrer un Paiement'}</h3>
                        {editingFeePayment && (
                          <button 
                            type="button"
                            onClick={() => {
                              setEditingFeePayment(null);
                              setSelectedStudentIdForPayment(null);
                            }}
                            className="text-xs text-slate-400 hover:text-rose-500 font-bold uppercase"
                          >
                            Annuler
                          </button>
                        )}
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-400 uppercase">Élève</label>
                        <select required name="studentId" defaultValue={editingFeePayment?.studentId || selectedStudentIdForPayment || ''} className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary">
                          <option value="">Sélectionner un élève</option>
                          {students.map(s => <option key={s.id} value={s.id}>{s.lastName} {s.firstName} ({s.className})</option>)}
                        </select>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-slate-400 uppercase">Type</label>
                          <select name="type" defaultValue={editingFeePayment?.type || 'MONTHLY'} className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary">
                            <option value="MONTHLY">Mensuel</option>
                            <option value="GENERAL">Généraux</option>
                          </select>
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-slate-400 uppercase">Mois</label>
                          <select name="month" defaultValue={editingFeePayment?.month || `${format(new Date(), 'MMMM', { locale: fr }).charAt(0).toUpperCase() + format(new Date(), 'MMMM', { locale: fr }).slice(1)} ${new Date().getFullYear()}`} className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary">
                            {MONTHS.map(m => <option key={m} value={`${m} ${new Date().getFullYear()}`}>{m}</option>)}
                          </select>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-slate-400 uppercase">Montant (MGA)</label>
                          <input required type="number" name="amount" defaultValue={editingFeePayment?.amount || ''} className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary" />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-slate-400 uppercase">Date</label>
                          <input required type="date" name="date" defaultValue={editingFeePayment?.date || new Date().toISOString().split('T')[0]} className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary" />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-slate-400 uppercase">Mode de paiement</label>
                          <select name="method" defaultValue={editingFeePayment?.method || 'ESPECES'} className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary">
                            {PAYMENT_METHODS.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                          </select>
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-slate-400 uppercase">Caissier</label>
                          <input required name="cashierName" defaultValue={editingFeePayment?.cashierName || ''} placeholder="Nom du responsable" className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary" />
                        </div>
                      </div>
                      <button type="submit" className="w-full py-3 bg-primary text-white rounded-xl font-bold shadow-lg shadow-primary/20 hover:bg-primary/90 transition-colors">
                        {editingFeePayment ? 'Mettre à jour' : 'Enregistrer le paiement'}
                      </button>
                    </form>
                  </div>

                  <div className="lg:col-span-2">
                    <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
                      <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                        <h3 className="font-bold text-lg">Historique des Paiements</h3>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-100">
                              <th className="p-4 text-xs font-bold text-slate-400 uppercase">Élève</th>
                              <th className="p-4 text-xs font-bold text-slate-400 uppercase">Détails</th>
                              <th className="p-4 text-xs font-bold text-slate-400 uppercase">Montant</th>
                              <th className="p-4 text-xs font-bold text-slate-400 uppercase text-right">Reçu</th>
                            </tr>
                          </thead>
                          <tbody>
                            {feePayments.sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime()).map(p => {
                              const student = students.find(s => s.id === p.studentId);
                              return (
                                <tr key={p.id} className="border-b border-slate-50 hover:bg-slate-50/50">
                                  <td className="p-4">
                                    <p className="font-bold text-sm">{student?.lastName} {student?.firstName}</p>
                                    <p className="text-xs text-slate-400">{student?.className}</p>
                                  </td>
                                  <td className="p-4">
                                    <div className="flex flex-col">
                                      <span className="text-xs font-bold text-slate-600">
                                        {p.type === 'GENERAL' ? 'Frais Généraux' : `Scolarité ${p.month}`}
                                      </span>
                                      <span className="text-[10px] text-slate-400">
                                        {safeFormatDate(p.date, 'dd MMM yyyy', { locale: fr })} • {PAYMENT_METHODS.find(m => m.value === p.method)?.label}
                                      </span>
                                    </div>
                                  </td>
                                  <td className="p-4 font-bold text-primary">
                                    {showAmounts ? formatCurrency(p.amount) : '•••• Ar'}
                                  </td>
                                  <td className="p-4 text-right flex justify-end gap-2">
                                    <button 
                                      onClick={() => student && handleDownloadReceipt(student, p)}
                                      className="p-2 bg-primary/10 text-primary rounded-xl hover:bg-primary/20 transition-colors"
                                      title="Télécharger le reçu"
                                    >
                                      <Download size={18} />
                                    </button>
                                    <button 
                                      onClick={() => setEditingFeePayment(p)}
                                      className="p-2 bg-slate-100 text-slate-600 rounded-xl hover:bg-slate-200 transition-colors"
                                      title="Modifier"
                                    >
                                      <Pencil size={18} />
                                    </button>
                                    <button 
                                      onClick={() => deleteFeePayment(p.id)}
                                      className="p-2 bg-rose-50 text-rose-600 rounded-xl hover:bg-rose-100 transition-colors"
                                      title="Supprimer"
                                    >
                                      <Trash2 size={18} />
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* --- Teachers View --- */}
            {currentView === 'teachers' && (
              <div className="space-y-8">
                <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h1 className="text-3xl font-bold tracking-tight">Gestion des Enseignants</h1>
                    <div className="flex items-center gap-4 mt-1">
                      <p className="text-slate-500">{teachers.length} enseignants actifs</p>
                      <div className="flex items-center gap-2">
                        <button 
                          onClick={() => teacherInputRef.current?.click()}
                          className="flex items-center gap-1 text-[10px] font-bold text-primary uppercase hover:underline"
                        >
                          <Upload size={12} /> Importer CSV
                        </button>
                        <button 
                          onClick={() => handleExportCSV('teachers')}
                          className="flex items-center gap-1 text-[10px] font-bold text-secondary uppercase hover:underline"
                        >
                          <FileSpreadsheet size={12} /> Exporter CSV
                        </button>
                        <button 
                          onClick={() => handleExportPDF('teachers')}
                          className="flex items-center gap-1 text-[10px] font-bold text-rose-600 uppercase hover:underline"
                        >
                          <Download size={12} /> Exporter PDF
                        </button>
                      </div>
                    </div>
                  </div>
                </header>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  <div className="lg:col-span-1">
                    <form onSubmit={addTeacher} className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-4">
                      <h3 className="font-bold text-lg mb-2">Nouvel Enseignant</h3>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-400 uppercase">Nom Complet</label>
                        <input required name="name" className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary" />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-400 uppercase">Matière</label>
                        <input required name="subject" className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary" />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-400 uppercase">Contact</label>
                        <input required name="contact" className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary" />
                      </div>
                      <button type="submit" className="w-full py-3 bg-primary text-white rounded-xl font-bold shadow-lg shadow-primary/20 hover:bg-primary/90 transition-colors">
                        Ajouter l'enseignant
                      </button>
                    </form>
                  </div>

                  <div className="lg:col-span-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {teachers.map(t => (
                        <div key={t.id} className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex items-start justify-between">
                          <div className="flex items-center gap-4">
                            <div className="w-12 h-12 bg-primary/10 text-primary rounded-2xl flex items-center justify-center font-bold text-lg">
                              {t.name[0]}
                            </div>
                            <div>
                              <p className="font-bold">{t.name}</p>
                              <p className="text-sm text-primary font-medium">{t.subject}</p>
                              <p className="text-xs text-slate-400 mt-1">{t.contact}</p>
                            </div>
                          </div>
                          <button 
                            onClick={() => {
                              confirmAction(
                                'Supprimer l\'enseignant',
                                `Voulez-vous vraiment supprimer l'enseignant ${t.name} ?`,
                                async () => {
                                  await deleteItem('teachers', t.id);
                                  showToast('Enseignant supprimé');
                                }
                              );
                            }}
                            className="text-slate-300 hover:text-rose-600 transition-colors"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* --- Payroll View --- */}
            {currentView === 'payroll' && (
              <div className="space-y-8">
                <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h1 className="text-3xl font-bold tracking-tight">Paie Enseignants</h1>
                    <div className="flex items-center gap-4 mt-1">
                      <p className="text-slate-500">Suivi des rémunérations mensuelles</p>
                      <div className="flex items-center gap-2">
                        <button 
                          onClick={() => handleExportCSV('payroll')}
                          className="flex items-center gap-1 text-[10px] font-bold text-secondary uppercase hover:underline"
                        >
                          <FileSpreadsheet size={12} /> Exporter CSV
                        </button>
                        <button 
                          onClick={() => handleExportPDF('payroll')}
                          className="flex items-center gap-1 text-[10px] font-bold text-rose-600 uppercase hover:underline"
                        >
                          <Download size={12} /> Exporter PDF
                        </button>
                      </div>
                    </div>
                  </div>
                </header>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  <div className="lg:col-span-1">
                    <form key={editingTeacherPayment?.id || 'new'} onSubmit={addTeacherPayment} className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-4">
                      <div className="flex justify-between items-center mb-2">
                        <h3 className="font-bold text-lg">{editingTeacherPayment ? 'Modifier le Paiement' : 'Enregistrer un Paiement'}</h3>
                        {editingTeacherPayment && (
                          <button 
                            type="button" 
                            onClick={() => setEditingTeacherPayment(null)}
                            className="text-xs text-slate-400 hover:text-slate-600"
                          >
                            Annuler
                          </button>
                        )}
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-400 uppercase">Enseignant</label>
                        <select required name="teacherId" defaultValue={editingTeacherPayment?.teacherId || ''} className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary">
                          <option value="">Sélectionner un enseignant</option>
                          {teachers.map(t => <option key={t.id} value={t.id}>{t.name} ({t.subject})</option>)}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-400 uppercase">Mois de Paie</label>
                        <select name="month" defaultValue={editingTeacherPayment?.month || `${format(new Date(), 'MMMM', { locale: fr }).charAt(0).toUpperCase() + format(new Date(), 'MMMM', { locale: fr }).slice(1)} ${new Date().getFullYear()}`} className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary">
                          {MONTHS.map(m => <option key={m} value={`${m} ${new Date().getFullYear()}`}>{m}</option>)}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-400 uppercase">Montant (MGA)</label>
                        <input required type="number" name="amount" defaultValue={editingTeacherPayment?.amount || ''} className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary" />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-400 uppercase">Date de Paiement</label>
                        <input required type="date" name="date" defaultValue={editingTeacherPayment?.date || new Date().toISOString().split('T')[0]} className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary" />
                      </div>
                      <button type="submit" className="w-full py-3 bg-primary text-white rounded-xl font-bold shadow-lg shadow-primary/20 hover:bg-primary/90 transition-colors">
                        {editingTeacherPayment ? 'Mettre à jour' : 'Valider le paiement'}
                      </button>
                    </form>
                  </div>

                  <div className="lg:col-span-2">
                    <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
                      <div className="p-6 border-b border-slate-100">
                        <h3 className="font-bold text-lg">Historique des Salaires</h3>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-100">
                              <th className="p-4 text-xs font-bold text-slate-400 uppercase">Enseignant</th>
                              <th className="p-4 text-xs font-bold text-slate-400 uppercase">Période</th>
                              <th className="p-4 text-xs font-bold text-slate-400 uppercase">Montant</th>
                              <th className="p-4 text-xs font-bold text-slate-400 uppercase text-right">Fiche</th>
                            </tr>
                          </thead>
                          <tbody>
                            {teacherPayments.sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime()).map(p => {
                              const teacher = teachers.find(t => t.id === p.teacherId);
                              return (
                                <tr key={p.id} className="border-b border-slate-50 hover:bg-slate-50/50">
                                  <td className="p-4">
                                    <p className="font-bold text-sm">{teacher?.name}</p>
                                    <p className="text-xs text-slate-400">{teacher?.subject}</p>
                                  </td>
                                  <td className="p-4">
                                    <p className="text-sm font-medium text-slate-600">{p.month}</p>
                                    <p className="text-[10px] text-slate-400">{safeFormatDate(p.date, 'dd/MM/yyyy')}</p>
                                  </td>
                                  <td className="p-4 font-bold text-secondary">{formatCurrency(p.amount)}</td>
                                  <td className="p-4 text-right flex justify-end gap-2">
                                    <button 
                                      onClick={() => setEditingTeacherPayment(p)}
                                      className="p-2 bg-primary/10 text-primary rounded-xl hover:bg-primary/20 transition-colors"
                                      title="Modifier"
                                    >
                                      <Pencil size={18} />
                                    </button>
                                    <button 
                                      onClick={() => teacher && handleDownloadPayslip(teacher, p)}
                                      className="p-2 bg-secondary/10 text-secondary rounded-xl hover:bg-secondary/20 transition-colors"
                                      title="Télécharger la fiche de paie"
                                    >
                                      <Download size={18} />
                                    </button>
                                    <button 
                                      onClick={() => deleteTeacherPayment(p.id)}
                                      className="p-2 bg-rose-50 text-rose-600 rounded-xl hover:bg-rose-100 transition-colors"
                                      title="Supprimer"
                                    >
                                      <Trash2 size={18} />
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
            {/* --- Settings View --- */}
            {currentView === 'settings' && (
              <div className="max-w-4xl space-y-8">
                <header>
                  <h1 className="text-3xl font-bold tracking-tight">Paramètres de l'Établissement</h1>
                  <p className="text-slate-500 mt-1">Informations officielles et configuration</p>
                </header>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  <div className="lg:col-span-1 space-y-6">
                    <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm flex flex-col items-center text-center">
                      <div className="w-32 h-32 bg-slate-50 rounded-3xl border-2 border-dashed border-slate-200 flex items-center justify-center overflow-hidden mb-6 relative group">
                        {schoolSettings.logo ? (
                          <img src={schoolSettings.logo} alt="Logo" className="w-full h-full object-cover" />
                        ) : (
                          <GraduationCap size={48} className="text-slate-300" />
                        )}
                        <label className="absolute inset-0 bg-primary/80 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
                          <Plus size={24} />
                          <input type="file" className="hidden" accept="image/*" onChange={handleLogoUpload} />
                        </label>
                      </div>
                      <h3 className="font-bold text-slate-800">Logo de l'école</h3>
                      <p className="text-xs text-slate-400 mt-2">Cliquez pour téléverser (PNG ou JPG)</p>
                    </div>

                    <div className="bg-primary p-6 rounded-3xl shadow-lg shadow-primary/20 text-white">
                      <div className="flex items-center gap-3 mb-4">
                        <AlertCircle size={20} />
                        <span className="font-bold">Note Administrative</span>
                      </div>
                      <p className="text-sm text-primary/10 leading-relaxed">
                        Ces informations sont utilisées pour générer automatiquement vos documents officiels. 
                        Assurez-vous de leur exactitude.
                      </p>
                    </div>
                  </div>

                  <div className="lg:col-span-2">
                    <form onSubmit={handleUpdateSettings} className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm space-y-6">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-400 uppercase">Nom de l'établissement</label>
                        <input required name="name" defaultValue={schoolSettings.name} className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary" />
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-400 uppercase">Adresse complète</label>
                        <input required name="address" defaultValue={schoolSettings.address} className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary" />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-slate-400 uppercase">Téléphone</label>
                          <input required name="phone" defaultValue={schoolSettings.phone} className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary" />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-slate-400 uppercase">Email</label>
                          <input required type="email" name="email" defaultValue={schoolSettings.email} className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary" />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-slate-400 uppercase">Année Scolaire</label>
                          <input required name="year" defaultValue={schoolSettings.year} className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary" />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-slate-400 uppercase">Devise</label>
                          <input disabled value={`${schoolSettings.currency} (Ariary)`} className="w-full p-3 bg-slate-100 border border-slate-100 rounded-xl text-slate-400 cursor-not-allowed" />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-slate-400 uppercase">Couleur Primaire</label>
                          <div className="flex gap-3">
                            <input type="color" name="primaryColor" defaultValue={schoolSettings.primaryColor || '#4f46e5'} className="h-12 w-20 p-1 bg-slate-50 border border-slate-100 rounded-xl outline-none cursor-pointer" />
                            <input type="text" value={schoolSettings.primaryColor || '#4f46e5'} readOnly className="flex-1 p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none text-slate-400 text-sm" />
                          </div>
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-slate-400 uppercase">Couleur Secondaire</label>
                          <div className="flex gap-3">
                            <input type="color" name="secondaryColor" defaultValue={schoolSettings.secondaryColor || '#059669'} className="h-12 w-20 p-1 bg-slate-50 border border-slate-100 rounded-xl outline-none cursor-pointer" />
                            <input type="text" value={schoolSettings.secondaryColor || '#059669'} readOnly className="flex-1 p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none text-slate-400 text-sm" />
                          </div>
                        </div>
                      </div>

                      <div className="pt-4">
                        <button type="submit" className="w-full py-4 bg-primary text-white rounded-2xl font-bold shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all transform active:scale-[0.98]">
                          Enregistrer les modifications
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              </div>
            )}

            {/* --- Grades View --- */}
            {currentView === 'grades' && (
              <div className="space-y-8">
                <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h1 className="text-3xl font-bold tracking-tight">Notes & Bulletins</h1>
                    <div className="flex items-center gap-4 mt-1">
                      <p className="text-slate-500">Gestion des évaluations et moyennes</p>
                      <div className="flex items-center gap-2">
                        <button 
                          onClick={() => handleExportCSV('grades')}
                          className="flex items-center gap-1 text-[10px] font-bold text-secondary uppercase hover:underline"
                        >
                          <FileSpreadsheet size={12} /> Exporter CSV
                        </button>
                        <button 
                          onClick={() => handleExportPDF('grades')}
                          className="flex items-center gap-1 text-[10px] font-bold text-rose-600 uppercase hover:underline"
                        >
                          <Download size={12} /> Exporter PDF
                        </button>
                      </div>
                    </div>
                  </div>
                  <button 
                    onClick={() => setIsGeneratingBlankSheet(true)}
                    className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-xl text-sm font-bold hover:bg-primary/90 transition-all shadow-lg shadow-primary/20"
                  >
                    <FileText size={16} />
                    Générer Fiche de Notes
                  </button>
                </header>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  {/* Form */}
                  <div className="lg:col-span-1">
                    <form 
                      key={editingGrade?.id || 'new'}
                      onSubmit={addGrade} 
                      className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm space-y-6 sticky top-8"
                    >
                      <h3 className="font-bold text-lg flex items-center gap-2">
                        {editingGrade ? (
                          <>
                            <Pencil className="text-primary" size={20} />
                            Modifier la Note
                          </>
                        ) : (
                          <>
                            <Plus className="text-primary" size={20} />
                            Saisir une Note
                          </>
                        )}
                      </h3>
                      
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-400 uppercase">Élève</label>
                        <select 
                          required 
                          name="studentId" 
                          defaultValue={editingGrade?.studentId || ''}
                          className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary"
                        >
                          <option value="">Sélectionner un élève</option>
                          {students.map(s => (
                            <option key={s.id} value={s.id}>{s.lastName} {s.firstName} ({s.className})</option>
                          ))}
                        </select>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-slate-400 uppercase">Matière</label>
                          <select 
                            required 
                            name="subject" 
                            defaultValue={editingGrade?.subject || ''}
                            className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary"
                          >
                            {SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}
                          </select>
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-slate-400 uppercase">Trimestre</label>
                          <select 
                            required 
                            name="term" 
                            defaultValue={editingGrade?.term || ''}
                            className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary"
                          >
                            {TERMS.map(t => <option key={t} value={t}>{t}</option>)}
                          </select>
                        </div>
                      </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1">
                            <label className="text-xs font-bold text-slate-400 uppercase">Note 1 (N1)</label>
                            <input 
                              required 
                              type="number" 
                              step="0.01" 
                              min="0" 
                              max="20" 
                              name="n1" 
                              value={gradeValues.n1}
                              onChange={(e) => setGradeValues(prev => ({ ...prev, n1: e.target.value }))}
                              className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary" 
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-xs font-bold text-slate-400 uppercase">Note 2 (N2)</label>
                            <input 
                              required 
                              type="number" 
                              step="0.01" 
                              min="0" 
                              max="20" 
                              name="n2" 
                              value={gradeValues.n2}
                              onChange={(e) => setGradeValues(prev => ({ ...prev, n2: e.target.value }))}
                              className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary" 
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1">
                            <label className="text-xs font-bold text-slate-400 uppercase">Exam</label>
                            <input 
                              required 
                              type="number" 
                              step="0.01" 
                              min="0" 
                              max="20" 
                              name="exam" 
                              value={gradeValues.exam}
                              onChange={(e) => setGradeValues(prev => ({ ...prev, exam: e.target.value }))}
                              className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary" 
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-xs font-bold text-slate-400 uppercase">Coef</label>
                            <input 
                              required 
                              type="number" 
                              min="1" 
                              name="coefficient" 
                              value={gradeValues.coefficient}
                              onChange={(e) => setGradeValues(prev => ({ ...prev, coefficient: e.target.value }))}
                              className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary" 
                            />
                          </div>
                        </div>

                        {/* Real-time calculation */}
                        {(gradeValues.n1 || gradeValues.n2 || gradeValues.exam) && (
                          <div className="bg-primary/5 p-4 rounded-2xl border border-primary/10 grid grid-cols-3 gap-4">
                            <div className="text-center">
                              <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">NJ</p>
                              <p className="text-lg font-bold text-primary">
                                {((parseFloat(gradeValues.n1) || 0) + (parseFloat(gradeValues.n2) || 0)) / 2 > 0 
                                  ? (((parseFloat(gradeValues.n1) || 0) + (parseFloat(gradeValues.n2) || 0)) / 2).toFixed(2)
                                  : '0.00'}
                              </p>
                            </div>
                            <div className="text-center">
                              <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">MG</p>
                              <p className="text-lg font-bold text-secondary">
                                {(() => {
                                  const nj = ((parseFloat(gradeValues.n1) || 0) + (parseFloat(gradeValues.n2) || 0)) / 2;
                                  const exam = parseFloat(gradeValues.exam) || 0;
                                  return ((nj + exam) / 2).toFixed(2);
                                })()}
                              </p>
                            </div>
                            <div className="text-center">
                              <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">ND</p>
                              <p className="text-lg font-bold text-indigo-600">
                                {(() => {
                                  const nj = ((parseFloat(gradeValues.n1) || 0) + (parseFloat(gradeValues.n2) || 0)) / 2;
                                  const exam = parseFloat(gradeValues.exam) || 0;
                                  const mg = (nj + exam) / 2;
                                  const coef = parseFloat(gradeValues.coefficient) || 1;
                                  return (mg * coef).toFixed(2);
                                })()}
                              </p>
                            </div>
                          </div>
                        )}

                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-400 uppercase">Appréciation</label>
                        <input 
                          type="text" 
                          name="comment" 
                          placeholder="Ex: Très bien, Doit s'appliquer..."
                          defaultValue={editingGrade?.comment}
                          className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary" 
                        />
                      </div>

                      <div className="flex gap-3">
                        {editingGrade && (
                          <button 
                            type="button"
                            onClick={() => setEditingGrade(null)}
                            className="flex-1 py-3 bg-slate-100 text-slate-600 rounded-xl font-bold hover:bg-slate-200 transition-colors flex items-center justify-center gap-2"
                          >
                            <RotateCcw size={18} />
                            Annuler
                          </button>
                        )}
                        <button type="submit" className="flex-[2] py-3 bg-primary text-white rounded-xl font-bold shadow-lg shadow-primary/20 hover:bg-primary/90 transition-colors">
                          {editingGrade ? 'Mettre à jour' : 'Enregistrer la note'}
                        </button>
                      </div>
                    </form>
                  </div>

                  {/* List & Bulletins */}
                  <div className="lg:col-span-2 space-y-6">
                    <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
                      <div className="p-6 border-b border-slate-50 flex items-center justify-between">
                        <h3 className="font-bold text-lg">Historique des Notes</h3>
                        <div className="relative w-64">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                          <input 
                            type="text" 
                            placeholder="Rechercher un élève..." 
                            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary text-sm"
                            onChange={(e) => setSearchTerm(e.target.value)}
                          />
                        </div>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-slate-50/50 text-slate-400 text-[10px] uppercase font-bold tracking-widest">
                              <th className="p-4">Élève</th>
                              <th className="p-4">Matière</th>
                              <th className="p-4">N1/N2</th>
                              <th className="p-4">NJ</th>
                              <th className="p-4">Exam</th>
                              <th className="p-4">MG</th>
                              <th className="p-4">ND</th>
                              <th className="p-4">Appréciation</th>
                              <th className="p-4">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-50">
                            {grades
                              .filter(g => {
                                const student = students.find(s => s.id === g.studentId);
                                const fullName = `${student?.lastName} ${student?.firstName}`.toLowerCase();
                                return fullName.includes(searchTerm.toLowerCase());
                              })
                              .map(g => {
                                const student = students.find(s => s.id === g.studentId);
                                const nj = (g.n1 + g.n2) / 2;
                                const mg = (nj + g.exam) / 2;
                                const nd = mg * g.coefficient;
                                return (
                                  <tr key={g.id} className="hover:bg-slate-50/50 transition-colors group text-sm">
                                    <td className="p-4">
                                      <div className="font-bold text-slate-700">{student?.lastName} {student?.firstName}</div>
                                      <div className="text-[10px] text-slate-400 uppercase font-medium">{g.term}</div>
                                    </td>
                                    <td className="p-4">
                                      <div className="font-medium">{g.subject}</div>
                                      <div className="text-[10px] text-slate-400">Coef: {g.coefficient}</div>
                                    </td>
                                    <td className="p-4 text-slate-500">{g.n1.toFixed(1)} / {g.n2.toFixed(1)}</td>
                                    <td className="p-4 font-bold text-primary">{nj.toFixed(2)}</td>
                                    <td className="p-4 text-slate-500">{g.exam.toFixed(1)}</td>
                                    <td className="p-4 font-bold text-primary">{mg.toFixed(2)}</td>
                                    <td className="p-4 font-bold text-primary bg-primary/10">{nd.toFixed(2)}</td>
                                    <td className="p-4">
                                      <div className="text-xs text-slate-500 italic max-w-[150px] truncate" title={g.comment}>
                                        {g.comment || '-'}
                                      </div>
                                    </td>
                                    <td className="p-4">
                                      <div className="flex items-center gap-1">
                                        <button 
                                          onClick={() => setEditingGrade(g)}
                                          className="p-2 text-slate-400 hover:text-primary transition-colors"
                                          title="Modifier"
                                        >
                                          <Pencil size={18} />
                                        </button>
                                        <button 
                                          onClick={() => {
                                            confirmAction(
                                              'Supprimer la note',
                                              `Êtes-vous sûr de vouloir supprimer la note de ${student?.lastName} en ${g.subject} ?`,
                                              async () => {
                                                await deleteItem('grades', g.id);
                                                showToast('Note supprimée');
                                              }
                                            );
                                          }}
                                          className="p-2 text-slate-400 hover:text-red-500 transition-colors"
                                          title="Supprimer"
                                        >
                                          <Trash2 size={18} />
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Report Cards Generation */}
                    <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm">
                      <h3 className="font-bold text-lg mb-6 flex items-center gap-2">
                        <FileText className="text-primary" size={20} />
                        Génération des Bulletins par Classe
                      </h3>
                      <form 
                        onSubmit={(e) => {
                          e.preventDefault();
                          const formData = new FormData(e.currentTarget);
                          const className = formData.get('className') as string;
                          const term = formData.get('term') as Term;
                          generateClassReportCards(className, term, students, grades, schoolSettings);
                        }}
                        className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end"
                      >
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-slate-400 uppercase">Classe</label>
                          <select required name="className" className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary">
                            <option value="">Sélectionner une classe</option>
                            {CLASSES.map(c => <option key={c} value={c}>{c}</option>)}
                          </select>
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-slate-400 uppercase">Trimestre</label>
                          <select required name="term" className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary">
                            {TERMS.map(t => <option key={t} value={t}>{t}</option>)}
                          </select>
                        </div>
                        <div className="pt-4 flex gap-3">
                          <button 
                            type="button"
                            onClick={(e) => {
                              const form = (e.currentTarget.closest('form') as HTMLFormElement);
                              const formData = new FormData(form);
                              const className = formData.get('className') as string;
                              const term = formData.get('term') as Term;
                              if (!className) {
                                alert('Veuillez sélectionner une classe');
                                return;
                              }
                              const url = getClassReportCardsBlobURL(className, term, students, grades, schoolSettings);
                              if (url) {
                                setPreviewUrl(url);
                              } else {
                                alert('Aucune note trouvée pour cette classe et ce trimestre.');
                              }
                            }}
                            className="flex-1 py-3 bg-white border border-slate-200 text-slate-600 rounded-xl font-bold hover:bg-slate-50 transition-colors flex items-center justify-center gap-2"
                          >
                            <Eye size={18} />
                            Aperçu
                          </button>
                          <button type="submit" className="flex-[2] py-3 bg-primary text-white rounded-xl font-bold shadow-lg shadow-primary/20 hover:bg-primary/90 transition-colors flex items-center justify-center gap-2">
                            <Download size={18} />
                            Générer les bulletins
                          </button>
                        </div>
                      </form>
                    </div>

                    <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm">
                      <h3 className="font-bold text-lg mb-6 flex items-center gap-2">
                        <FileText className="text-primary" size={20} />
                        Générer les Bulletins Trimestriels
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {TERMS.map(term => (
                          <div key={term} className="p-6 bg-slate-50 rounded-2xl border border-slate-100 flex flex-col gap-4">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-slate-700">{term}</span>
                              <CheckCircle2 className="text-primary" size={20} />
                            </div>
                            <p className="text-xs text-slate-500">Générer les bulletins pour tous les élèves ayant des notes ce trimestre.</p>
                            <div className="flex flex-wrap gap-2">
                              {students
                                .filter(s => grades.some(g => g.studentId === s.id && g.term === term))
                                .map(s => {
                                  // Calculate rank for individual download
                                  const classStudents = students.filter(st => st.className === s.className);
                                  
                                  const getTermAvg = (studentId: string, t: Term) => {
                                    const termGrades = grades.filter(g => g.studentId === studentId && g.term === t);
                                    const totalCoeff = termGrades.reduce((acc, g) => acc + g.coefficient, 0);
                                    if (totalCoeff === 0) return 0;
                                    const totalPoints = termGrades.reduce((acc, g) => {
                                      const nj = (g.n1 + g.n2) / 2;
                                      const mg = (nj + g.exam) / 2;
                                      return acc + (mg * g.coefficient);
                                    }, 0);
                                    return totalPoints / totalCoeff;
                                  };

                                  const studentAverages = classStudents.map(student => {
                                    const average = getTermAvg(student.id, term);
                                    
                                    // Annual average calculation: average of terms that have grades
                                    const avgs = [
                                      { avg: getTermAvg(student.id, '1er Trimestre'), term: '1er Trimestre' },
                                      { avg: getTermAvg(student.id, '2ème Trimestre'), term: '2ème Trimestre' },
                                      { avg: getTermAvg(student.id, '3ème Trimestre'), term: '3ème Trimestre' }
                                    ];
                                    
                                    const validAvgs = avgs.filter(a => {
                                      const termGrades = grades.filter(g => g.studentId === student.id && g.term === a.term);
                                      return termGrades.length > 0;
                                    });

                                    const annualAverage = validAvgs.length > 0 
                                      ? validAvgs.reduce((acc, curr) => acc + curr.avg, 0) / validAvgs.length 
                                      : 0;

                                    const termGrades = grades.filter(g => g.studentId === student.id && g.term === term);
                                    const totalCoeff = termGrades.reduce((acc, g) => acc + g.coefficient, 0);
                                    return { id: student.id, average, totalCoeff, annualAverage };
                                  }).filter(item => item.totalCoeff > 0 || term === '3ème Trimestre');

                                  studentAverages.sort((a, b) => b.average - a.average);
                                  const rankIndex = studentAverages.findIndex(item => item.id === s.id);
                                  const rank = rankIndex >= 0 ? rankIndex + 1 : undefined;

                                  const annualRanked = [...studentAverages].sort((a, b) => b.annualAverage - a.annualAverage);
                                  const annualRankIndex = annualRanked.findIndex(item => item.id === s.id);
                                  const annualRank = annualRankIndex >= 0 ? annualRankIndex + 1 : undefined;
                                  const annualAverage = annualRanked.find(item => item.id === s.id)?.annualAverage;

                                  // Calculate class stats for individual download
                                  const averages = studentAverages.map(st => st.average).filter(a => a > 0);
                                  const classStats = averages.length > 0 ? {
                                    average: averages.reduce((a, b) => a + b, 0) / averages.length,
                                    min: Math.min(...averages),
                                    max: Math.max(...averages)
                                  } : undefined;

                                  return (
                                    <div key={s.id} className="flex items-center gap-1">
                                      <button
                                        onClick={() => generateReportCardPDF(s, grades, term, schoolSettings, rank, studentAverages.length, classStats, term === '3ème Trimestre' ? annualAverage : undefined, term === '3ème Trimestre' ? annualRank : undefined)}
                                        className="flex items-center gap-2 px-3 py-2 bg-white border border-slate-200 rounded-l-xl text-xs font-bold text-slate-600 hover:border-primary hover:text-primary transition-all shadow-sm"
                                        title="Télécharger le bulletin"
                                      >
                                        <Download size={14} />
                                        {s.lastName}
                                      </button>
                                      <button
                                        onClick={() => {
                                          const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
                                          if (isMobile) {
                                            // On mobile, preview in iframe is often broken, so we download directly
                                            generateReportCardPDF(s, grades, term, schoolSettings, rank, studentAverages.length, classStats, term === '3ème Trimestre' ? annualAverage : undefined, term === '3ème Trimestre' ? annualRank : undefined);
                                          } else {
                                            const url = getReportCardBlobURL(s, grades, term, schoolSettings, rank, studentAverages.length, classStats, term === '3ème Trimestre' ? annualAverage : undefined, term === '3ème Trimestre' ? annualRank : undefined);
                                            setPreviewUrl(url);
                                          }
                                        }}
                                        className="flex items-center justify-center p-2 bg-white border border-l-0 border-slate-200 rounded-r-xl text-slate-400 hover:text-primary hover:border-primary transition-all shadow-sm"
                                        title="Aperçu avant impression"
                                      >
                                        <Eye size={14} />
                                      </button>
                                    </div>
                                  );
                                })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Blank Grade Sheet Modal */}
        <AnimatePresence>
          {isGeneratingBlankSheet && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[100] bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4"
            >
              <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                className="bg-white w-full max-w-md rounded-3xl overflow-hidden shadow-2xl"
              >
                <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center text-primary">
                      <FileText size={20} />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-800">Générer Fiche de Notes</h3>
                      <p className="text-xs text-slate-500">Fiche vierge à remplir manuellement</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setIsGeneratingBlankSheet(false)}
                    className="w-10 h-10 flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-50 hover:text-slate-600 transition-all"
                  >
                    <X size={20} />
                  </button>
                </div>
                
                <form 
                  onSubmit={(e) => {
                    e.preventDefault();
                    const formData = new FormData(e.currentTarget);
                    const className = formData.get('className') as string;
                    const subject = formData.get('subject') as string;
                    const term = formData.get('term') as Term;
                    generateBlankGradeSheetPDF(className, subject, term, students, schoolSettings);
                    setIsGeneratingBlankSheet(false);
                  }}
                  className="p-6 space-y-4"
                >
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-400 uppercase">Classe</label>
                    <select 
                      required 
                      name="className" 
                      className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary"
                    >
                      {CLASSES.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-400 uppercase">Matière</label>
                    <select 
                      required 
                      name="subject" 
                      className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary"
                    >
                      {SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-400 uppercase">Trimestre</label>
                    <select 
                      required 
                      name="term" 
                      className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-primary"
                    >
                      {TERMS.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  
                  <div className="pt-4 flex gap-3">
                    <button
                      type="button"
                      onClick={(e) => {
                        const form = (e.currentTarget.closest('form') as HTMLFormElement);
                        const formData = new FormData(form);
                        const className = formData.get('className') as string;
                        const subject = formData.get('subject') as string;
                        const term = formData.get('term') as Term;
                        const url = getBlankGradeSheetBlobURL(className, subject, term, students, schoolSettings);
                        setPreviewUrl(url);
                        setIsGeneratingBlankSheet(false);
                      }}
                      className="flex-1 py-3 border border-slate-200 text-slate-600 rounded-xl text-sm font-bold hover:bg-slate-50 transition-all flex items-center justify-center gap-2"
                    >
                      <Eye size={16} />
                      Aperçu
                    </button>
                    <button
                      type="submit"
                      className="flex-[2] py-3 bg-primary text-white rounded-xl text-sm font-bold hover:bg-primary/90 transition-all shadow-lg shadow-primary/20"
                    >
                      Télécharger PDF
                    </button>
                  </div>
                </form>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* PDF Preview Modal */}
        <AnimatePresence>
          {previewUrl && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[100] bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4 md:p-8"
            >
              <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                className="bg-white w-full max-w-5xl h-full rounded-3xl overflow-hidden flex flex-col shadow-2xl"
              >
                <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-white">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center text-primary">
                      <Eye size={20} />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-800">Aperçu du Document</h3>
                      <p className="text-xs text-slate-500">Vérifiez les informations avant l'impression ou le téléchargement</p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      URL.revokeObjectURL(previewUrl);
                      setPreviewUrl(null);
                    }}
                    className="w-10 h-10 flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-50 hover:text-slate-600 transition-all"
                  >
                    <X size={20} />
                  </button>
                </div>
                <div className="flex-1 bg-slate-100 p-4 overflow-hidden relative">
                  <iframe
                    src={`${previewUrl}#toolbar=0&navpanes=0&scrollbar=1`}
                    className="w-full h-full rounded-xl border-none shadow-inner bg-white"
                    title="PDF Preview"
                  />
                  {/* Fallback for blocked previews */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-0 hover:opacity-100 transition-opacity bg-slate-900/5">
                    <p className="bg-white px-4 py-2 rounded-lg shadow-lg text-xs font-medium text-slate-600">
                      Si l'aperçu ne s'affiche pas, utilisez le bouton télécharger ci-dessous.
                    </p>
                  </div>
                </div>
                <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
                  <button
                    onClick={() => {
                      URL.revokeObjectURL(previewUrl);
                      setPreviewUrl(null);
                    }}
                    className="px-6 py-2.5 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-200 transition-all"
                  >
                    Fermer
                  </button>
                  <a
                    href={previewUrl}
                    download="Bulletin_Scolaire.pdf"
                    className="px-6 py-2.5 bg-primary text-white rounded-xl text-sm font-bold hover:bg-primary/90 transition-all shadow-lg shadow-primary/20 flex items-center gap-2"
                  >
                    <Download size={18} />
                    Télécharger le PDF
                  </a>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
