import { useState, useEffect } from 'react';
import { Student, Teacher, SchoolFeePayment, TeacherPayment, SchoolSettings, Grade, Absence, TimetableEntry } from '../types';

const DEFAULT_SETTINGS: SchoolSettings = {
  name: 'Lycée d\'Excellence de Madagascar',
  logo: null,
  address: 'Lot IVG 42 Antananarivo, Madagascar',
  phone: '+261 34 00 000 00',
  email: 'contact@ecole-madagascar.mg',
  year: '2025-2026',
  currency: 'MGA',
  primaryColor: '#4f46e5',
  secondaryColor: '#059669',
  etablissement_id: 'default'
};

export function useLocalStorage() {
  const [students, setStudents] = useState<Student[]>(() => {
    try {
      const saved = localStorage.getItem('school_students');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  });

  const [teachers, setTeachers] = useState<Teacher[]>(() => {
    try {
      const saved = localStorage.getItem('school_teachers');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  });

  const [feePayments, setFeePayments] = useState<SchoolFeePayment[]>(() => {
    try {
      const saved = localStorage.getItem('school_fee_payments');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  });

  const [teacherPayments, setTeacherPayments] = useState<TeacherPayment[]>(() => {
    try {
      const saved = localStorage.getItem('school_teacher_payments');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  });

  const [schoolSettings, setSchoolSettings] = useState<SchoolSettings>(() => {
    try {
      const saved = localStorage.getItem('school_settings');
      const parsed = saved ? JSON.parse(saved) : null;
      return parsed && typeof parsed === 'object' ? parsed : DEFAULT_SETTINGS;
    } catch (e) {
      return DEFAULT_SETTINGS;
    }
  });

  const [grades, setGrades] = useState<Grade[]>(() => {
    try {
      const saved = localStorage.getItem('school_grades');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  });

  const [absences, setAbsences] = useState<Absence[]>(() => {
    try {
      const saved = localStorage.getItem('school_absences');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  });

  const [timetable, setTimetable] = useState<TimetableEntry[]>(() => {
    try {
      const saved = localStorage.getItem('school_timetable');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem('school_students', JSON.stringify(students));
  }, [students]);

  useEffect(() => {
    localStorage.setItem('school_teachers', JSON.stringify(teachers));
  }, [teachers]);

  useEffect(() => {
    localStorage.setItem('school_fee_payments', JSON.stringify(feePayments));
  }, [feePayments]);

  useEffect(() => {
    localStorage.setItem('school_teacher_payments', JSON.stringify(teacherPayments));
  }, [teacherPayments]);

  useEffect(() => {
    localStorage.setItem('school_settings', JSON.stringify(schoolSettings));
  }, [schoolSettings]);

  useEffect(() => {
    localStorage.setItem('school_grades', JSON.stringify(grades));
  }, [grades]);

  useEffect(() => {
    localStorage.setItem('school_absences', JSON.stringify(absences));
  }, [absences]);

  useEffect(() => {
    localStorage.setItem('school_timetable', JSON.stringify(timetable));
  }, [timetable]);

  return {
    students, setStudents,
    teachers, setTeachers,
    feePayments, setFeePayments,
    teacherPayments, setTeacherPayments,
    schoolSettings, setSchoolSettings,
    grades, setGrades,
    absences, setAbsences,
    timetable, setTimetable,
  };
}
