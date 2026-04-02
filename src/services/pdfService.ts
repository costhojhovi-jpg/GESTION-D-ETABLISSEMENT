import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Student, SchoolFeePayment, Teacher, TeacherPayment, SchoolSettings, Grade, Term, TimetableEntry } from '../types';
import { formatCurrency, PAYMENT_METHODS, safeFormatDate, DAYS, SUBJECTS } from '../utils';

const addSchoolHeader = (doc: jsPDF, settings: SchoolSettings, title: string, subtitle?: string) => {
  const pageWidth = doc.internal.pageSize.width;
  const margin = 15;

  // --- HEADER ---
  // School Logo (Left)
  if (settings.logo) {
    try {
      doc.addImage(settings.logo, 'PNG', margin, 10, 30, 30);
    } catch (e) {
      console.error('Error adding logo to PDF:', e);
    }
  } else {
    doc.setFillColor(79, 70, 229);
    doc.circle(margin + 15, 25, 15, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.text('E', margin + 15, 27, { align: 'center' });
  }

  // School Info (Center)
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text((settings.name || 'Établissement Scolaire').toUpperCase(), pageWidth / 2, 18, { align: 'center' });
  
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text(settings.address || '', pageWidth / 2, 24, { align: 'center' });
  doc.text(`Tél: ${settings.phone || ''} | Email: ${settings.email || ''}`, pageWidth / 2, 29, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(79, 70, 229);
  doc.text(`Année Scolaire: ${settings.year || ''}`, pageWidth / 2, 34, { align: 'center' });

  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.5);
  doc.line(margin, 42, pageWidth - margin, 42);

  // Title
  doc.setFontSize(18);
  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'bold');
  doc.text(title, pageWidth / 2, 52, { align: 'center' });
  
  if (subtitle) {
    doc.setFontSize(12);
    doc.setTextColor(79, 70, 229);
    doc.text(subtitle, pageWidth / 2, 60, { align: 'center' });
  }
};

export const exportTableToPDF = (title: string, headers: string[], data: any[][], filename: string, settings: SchoolSettings) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.width;
  const margin = 15;

  addSchoolHeader(doc, settings, title);
  
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'normal');
  doc.text(`Généré le ${format(new Date(), 'dd/MM/yyyy HH:mm')}`, pageWidth - margin, 59, { align: 'right' });

  autoTable(doc, {
    head: [headers],
    body: data,
    startY: 62,
    margin: { top: 62 },
    styles: {
      fontSize: 8,
      cellPadding: 3,
    },
    headStyles: {
      fillColor: [79, 70, 229],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
  });

  doc.save(`${filename}.pdf`);
};

const getMention = (average: number): string => {
  if (average >= 16) return 'Très Bien';
  if (average >= 14) return 'Bien';
  if (average >= 12) return 'Assez Bien';
  if (average >= 10) return 'Passable';
  return 'Insuffisant';
};

export const generateReceiptPDF = (student: Student, payment: SchoolFeePayment, settings: SchoolSettings) => {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const dateStr = safeFormatDate(payment.date, 'dd MMMM yyyy', { locale: fr });
  const methodLabel = PAYMENT_METHODS.find(m => m.value === payment.method)?.label || payment.method;

  addSchoolHeader(doc, settings, 'REÇU DE PAIEMENT', `N°: ${payment.id.slice(0, 8).toUpperCase()}`);

  const margin = 15;
  const pageWidth = doc.internal.pageSize.width;

  // --- CONTENT BOX ---
  doc.setDrawColor(203, 213, 225); // Slate-300
  doc.setFillColor(248, 250, 252); // Slate-50
  doc.roundedRect(20, 75, 170, 80, 3, 3, 'FD');

  doc.setFontSize(11);
  doc.setTextColor(71, 85, 105); // Slate-600
  
  let y = 85;
  const leftCol = 30;
  const rightCol = 80;

  const addRow = (label: string, value: string) => {
    doc.setFont('helvetica', 'bold');
    doc.text(label, leftCol, y);
    doc.setFont('helvetica', 'normal');
    doc.text(`:  ${value}`, rightCol, y);
    y += 10;
  };

  addRow('Date de paiement', dateStr);
  addRow('Élève', `${student.lastName || ''} ${student.firstName || ''}`);
  addRow('Classe', student.className || '');
  addRow('Motif', payment.type === 'GENERAL' ? 'Frais Généraux' : 'Frais de Scolarité (Écolage)');
  if (payment.month) {
    addRow('Mois concerné', payment.month);
  }
  addRow('Mode de paiement', String(methodLabel || ''));

  // --- AMOUNT ---
  doc.setFillColor(238, 242, 255); // Indigo-50
  doc.roundedRect(20, 165, 170, 20, 2, 2, 'F');
  
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(79, 70, 229); // Indigo-600
  doc.text(`MONTANT PAYÉ: ${formatCurrency(payment.amount)}`, 105, 178, { align: 'center' });

  // --- SIGNATURES ---
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(10);
  
  doc.text('Le Responsable / Caissier', 40, 210);
  doc.setFont('helvetica', 'italic');
  doc.text(String(payment.cashierName || ''), 40, 216);
  
  doc.setFont('helvetica', 'normal');
  doc.text('Cachet de l\'Établissement', 140, 210);
  
  // Stamp placeholder
  doc.setDrawColor(79, 70, 229);
  doc.setLineDashPattern([2, 2], 0);
  doc.rect(135, 215, 40, 40);
  doc.setLineDashPattern([], 0);

  // Footer
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184); // Slate-400
  doc.text('Ce reçu est une preuve officielle de paiement. Veuillez le conserver précieusement.', 105, 285, { align: 'center' });

  doc.save(`Recu_${student.lastName}_${payment.id.slice(0, 4)}.pdf`);
};

export const generatePayslipPDF = (teacher: Teacher, payment: TeacherPayment, settings: SchoolSettings) => {
  const doc = new jsPDF();
  const dateStr = safeFormatDate(payment.date, 'dd/MM/yyyy');

  addSchoolHeader(doc, settings, 'FICHE DE PAIE ENSEIGNANT');

  const pageWidth = doc.internal.pageSize.width;
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Date: ${dateStr}`, pageWidth - 15, 55, { align: 'right' });

  // Teacher Info
  doc.rect(15, 70, 180, 25);
  doc.text(`ENSEIGNANT: ${teacher.name || ''}`, 20, 80);
  doc.text(`MATIÈRE: ${teacher.subject || ''}`, 20, 87);

  // Payment Details
  autoTable(doc, {
    startY: 105,
    head: [['Désignation', 'Période', 'Montant']],
    body: [[
      'Salaire Mensuel',
      payment.month,
      formatCurrency(payment.amount)
    ]],
    theme: 'grid'
  });

  const finalY = (doc as any).lastAutoTable.finalY;
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text(`NET À PAYER: ${formatCurrency(payment.amount)}`, 15, finalY + 15);

  // Signatures
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text('Signature de l\'Enseignant', 30, finalY + 40);
  doc.text('Signature du Chef d\'établissement', 130, finalY + 40);

  doc.save(`FichePaie_${teacher.name.replace(/\s/g, '_')}_${payment.month}.pdf`);
};

export interface ClassStats {
  average: number;
  min: number;
  max: number;
}

export const createReportCardDoc = (
  student: Student, 
  grades: Grade[], 
  term: Term, 
  settings: SchoolSettings,
  rank?: number,
  totalStudents?: number,
  classStats?: ClassStats,
  annualAverage?: number,
  annualRank?: number,
  existingDoc?: jsPDF
) => {
  const doc = existingDoc || new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.width;
  const pageHeight = doc.internal.pageSize.height;
  const margin = 15;
  const contentWidth = pageWidth - (margin * 2);

  const termGrades = grades
    .filter(g => g.studentId === student.id && g.term === term)
    .sort((a, b) => {
      // Normalize subject names for sorting (handle Histo-Geo vs Histoire-Géo)
      const normalize = (s: string) => s === 'Histoire-Géo' ? 'Histo-Geo' : s;
      const indexA = SUBJECTS.indexOf(normalize(a.subject));
      const indexB = SUBJECTS.indexOf(normalize(b.subject));
      if (indexA === -1 && indexB === -1) return a.subject.localeCompare(b.subject);
      if (indexA === -1) return 1;
      if (indexB === -1) return -1;
      return indexA - indexB;
    });

  addSchoolHeader(doc, settings, 'BULLETIN DE NOTES', term.toUpperCase());

  // Student Photo (Right)
  if (student.photo) {
    try {
      doc.addImage(student.photo, 'JPEG', pageWidth - margin - 25, 10, 25, 25);
    } catch (e) {
      console.error('Error adding student photo:', e);
    }
  } else {
    doc.setDrawColor(203, 213, 225);
    doc.setFillColor(241, 245, 249);
    doc.roundedRect(pageWidth - margin - 25, 10, 25, 25, 1, 1, 'FD');
    doc.setTextColor(148, 163, 184);
    doc.setFontSize(6);
    doc.text('PHOTO', pageWidth - margin - 12.5, 23, { align: 'center' });
  }

  // --- STUDENT INFO ---
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, 64, contentWidth, 24, 2, 2, 'FD');

  const labelX = margin + 6;
  const valueX = margin + 32;

  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'bold');
  doc.text('ÉLÈVE', labelX, 71);
  doc.text('NÉ(E) LE', labelX, 77);
  doc.text('CLASSE', labelX, 83);

  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`: ${student.lastName.toUpperCase()} ${student.firstName}`, valueX, 71);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`: ${student.birthDate ? safeFormatDate(student.birthDate, 'dd/MM/yyyy') : 'N/A'}`, valueX, 77);
  doc.text(`: ${student.className}`, valueX, 83);

  doc.setTextColor(100, 116, 139);
  doc.setFontSize(8.5);
  doc.text('MATRICULE', margin + 115, 71);
  doc.text('EFFECTIF', margin + 115, 77);

  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'bold');
  const matricule = student.matricule || 'N/A';
  doc.text(`: ${matricule}`, margin + 140, 71);
  doc.setFont('helvetica', 'normal');
  if (totalStudents) {
    doc.text(`: ${totalStudents} élèves`, margin + 140, 77);
  }

  // --- GRADES TABLE ---
  const tableBody = termGrades.map(g => {
    const nj = (g.n1 + g.n2) / 2;
    const mg = (nj + g.exam) / 2;
    const nd = mg * g.coefficient;
    return [
      g.subject,
      g.coefficient,
      g.n1.toFixed(2),
      g.n2.toFixed(2),
      nj.toFixed(2),
      g.exam.toFixed(2),
      mg.toFixed(2),
      nd.toFixed(2),
      g.comment || ''
    ];
  });

  autoTable(doc, {
    startY: 94,
    head: [['Matière', 'Coef', 'N1', 'N2', 'NJ', 'Exam', 'MG', 'ND', 'Appréciation & Signature']],
    body: tableBody,
    theme: 'grid',
    headStyles: { 
      fillColor: [79, 70, 229], 
      textColor: 255, 
      halign: 'center',
      fontSize: 8,
      fontStyle: 'bold',
      cellPadding: 2
    },
    styles: { 
      fontSize: 8, 
      cellPadding: 2.5,
      lineColor: [226, 232, 240],
      lineWidth: 0.1,
      valign: 'middle',
      halign: 'center'
    },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 40, overflow: 'linebreak', halign: 'left' },
      1: { cellWidth: 10 },
      2: { cellWidth: 12 },
      3: { cellWidth: 12 },
      4: { fontStyle: 'bold', cellWidth: 12 },
      5: { cellWidth: 12 },
      6: { fontStyle: 'bold', cellWidth: 12 },
      7: { fontStyle: 'bold', cellWidth: 15, fillColor: [248, 250, 252] },
      8: { cellWidth: 63, fontSize: 7, overflow: 'linebreak', halign: 'left' },
    },
    margin: { left: margin, right: margin },
    didParseCell: (data) => {
      if (data.section === 'body' && (data.column.index === 6 || data.column.index === 7)) {
        const mgText = Array.isArray(data.row.cells[6].text) ? data.row.cells[6].text.join('') : data.row.cells[6].text;
        const mgValue = parseFloat(mgText);
        if (!isNaN(mgValue) && mgValue < 10) {
          data.cell.styles.textColor = [153, 27, 27]; // Grenat
        }
      }
    }
  });

  let currentY = (doc as any).lastAutoTable.finalY + 10;

  // --- TOTALS & SUMMARY ---
  const totalCoeff = termGrades.reduce((acc, g) => acc + g.coefficient, 0);
  const totalPoints = termGrades.reduce((acc, g) => {
    const nj = (g.n1 + g.n2) / 2;
    const mg = (nj + g.exam) / 2;
    return acc + (mg * g.coefficient);
  }, 0);
  const overallAverage = totalCoeff > 0 ? totalPoints / totalCoeff : 0;

  const GRENAT: [number, number, number] = [153, 27, 27];

  // Summary Container
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(margin, currentY, contentWidth, 38, 2, 2, 'FD');

  // Left side: Student Stats
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('TOTAL DES POINTS', margin + 8, currentY + 10);
  doc.text('TOTAL COEFS', margin + 8, currentY + 17);
  doc.text('MOYENNE GÉNÉRALE', margin + 8, currentY + 24);
  doc.text('MENTION', margin + 8, currentY + 31);

  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'bold');
  doc.text(`: ${totalPoints.toFixed(2)}`, margin + 48, currentY + 10);
  doc.text(`: ${totalCoeff}`, margin + 48, currentY + 17);
  doc.setFontSize(11);
  if (overallAverage < 10) {
    doc.setTextColor(...GRENAT);
  } else {
    doc.setTextColor(79, 70, 229);
  }
  doc.text(`: ${overallAverage.toFixed(2)} / 20`, margin + 48, currentY + 24);
  doc.setFontSize(8);
  if (overallAverage < 10) {
    doc.setTextColor(...GRENAT);
  } else {
    doc.setTextColor(30, 41, 59);
  }
  doc.text(`: ${getMention(overallAverage).toUpperCase()}`, margin + 48, currentY + 31);

  // Middle side: Class Stats
  if (classStats) {
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.text('MOYENNE CLASSE', margin + 85, currentY + 10);
    doc.text('MOYENNE MIN', margin + 85, currentY + 17);
    doc.text('MOYENNE MAX', margin + 85, currentY + 24);

    doc.setTextColor(30, 41, 59);
    doc.setFont('helvetica', 'bold');
    doc.text(`: ${classStats.average.toFixed(2)}`, margin + 120, currentY + 10);
    doc.text(`: ${classStats.min.toFixed(2)}`, margin + 120, currentY + 17);
    doc.text(`: ${classStats.max.toFixed(2)}`, margin + 120, currentY + 24);
  }

  // Right side: Rank
  if (rank !== undefined && totalStudents !== undefined) {
    doc.setFillColor(79, 70, 229);
    doc.roundedRect(margin + 148, currentY + 6, 24, 26, 2, 2, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(7);
    doc.text('RANG', margin + 160, currentY + 13, { align: 'center' });
    doc.setFontSize(14);
    doc.text(`${rank}`, margin + 160, currentY + 22, { align: 'center' });
    doc.setFontSize(7);
    doc.text(`sur ${totalStudents}`, margin + 160, currentY + 29, { align: 'center' });
  }

  // --- SIGNATURES ---
  currentY += 48; // Move below the summary box (38 height + 10 spacing)

  // --- ANNUAL SUMMARY (Only for 3rd Term) ---
  if (term === '3ème Trimestre' && annualAverage !== undefined) {
    // Annual Summary Box
    doc.setDrawColor(79, 70, 229);
    doc.setFillColor(248, 250, 252);
    doc.setLineWidth(0.5);
    doc.roundedRect(margin, currentY - 5, contentWidth, 25, 2, 2, 'FD');

    doc.setFontSize(10);
    doc.setTextColor(79, 70, 229);
    doc.setFont('helvetica', 'bold');
    doc.text('RÉSULTATS ANNUELS ET DÉCISION DU CONSEIL', pageWidth / 2, currentY + 1, { align: 'center' });

    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    doc.text(`MOYENNE ANNUELLE: ${annualAverage.toFixed(2)} / 20`, margin + 10, currentY + 8);
    if (annualRank !== undefined) {
      doc.text(`RANG ANNUEL: ${annualRank} sur ${totalStudents || '?'}`, margin + 80, currentY + 8);
    }

    // Decision
    let decision = '';
    let decisionColor: [number, number, number] = [30, 41, 59];
    if (annualAverage >= 10) {
      decision = 'ADMIS(E) EN CLASSE SUPÉRIEURE';
      decisionColor = [22, 163, 74]; // Green-600
    } else if (annualAverage >= 6) {
      decision = 'AUTORISÉ(E) À REDOUBLER';
      decisionColor = [217, 119, 6]; // Amber-600
    } else {
      decision = 'NON AUTORISÉ(E) À REDOUBLER';
      decisionColor = [225, 29, 72]; // Rose-600
    }

    doc.setTextColor(...decisionColor);
    doc.setFontSize(10);
    doc.text(`DÉCISION: ${decision}`, margin + 10, currentY + 15);

    currentY += 30;
  }

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 41, 59);
  
  doc.text('Signature des Parents', margin + 10, currentY);
  doc.text('Le Professeur Principal', pageWidth / 2, currentY, { align: 'center' });
  doc.text('Le Chef d\'Établissement', pageWidth - margin - 10, currentY, { align: 'right' });

  // Stamp Area
  doc.setDrawColor(226, 232, 240);
  doc.setLineDashPattern([2, 2], 0);
  doc.roundedRect(pageWidth - margin - 45, currentY + 5, 40, 22, 2, 2, 'S');
  doc.setFontSize(6.5);
  doc.setTextColor(203, 213, 225);
  doc.text('Cachet de l\'Établissement', pageWidth - margin - 25, currentY + 16, { align: 'center' });
  doc.setLineDashPattern([], 0);

  // Footer
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);
  doc.setFontSize(6);
  doc.setTextColor(148, 163, 184);
  doc.text(`Document officiel généré le ${format(new Date(), 'dd/MM/yyyy HH:mm')} - ${settings.name || 'Gestion Scolaire'}`, margin, pageHeight - 8);
  doc.text(`Page 1 / 1`, pageWidth - margin, pageHeight - 8, { align: 'right' });

  return doc;
};

export const generateReportCardPDF = (
  student: Student, 
  grades: Grade[], 
  term: Term, 
  settings: SchoolSettings,
  rank?: number,
  totalStudents?: number,
  classStats?: ClassStats,
  annualAverage?: number,
  annualRank?: number,
  existingDoc?: jsPDF
) => {
  const doc = createReportCardDoc(student, grades, term, settings, rank, totalStudents, classStats, annualAverage, annualRank, existingDoc);
  if (!existingDoc) {
    doc.save(`Bulletin_${student.lastName}_${term.replace(/\s/g, '_')}.pdf`);
  }
};

export const getReportCardBlobURL = (
  student: Student, 
  grades: Grade[], 
  term: Term, 
  settings: SchoolSettings,
  rank?: number,
  totalStudents?: number,
  classStats?: ClassStats,
  annualAverage?: number,
  annualRank?: number,
  existingDoc?: jsPDF
): string => {
  const doc = createReportCardDoc(student, grades, term, settings, rank, totalStudents, classStats, annualAverage, annualRank, existingDoc);
  const blob = doc.output('blob');
  return URL.createObjectURL(blob);
};

export const createClassReportCardsDoc = (
  className: string,
  term: Term,
  students: Student[],
  grades: Grade[],
  settings: SchoolSettings
): jsPDF | null => {
  const classStudents = students.filter(s => s.className === className);
  
  // Helper to calculate term average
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

  // Calculate averages for ranking and stats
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

    return { student, average, totalCoeff, annualAverage };
  }).filter(item => item.totalCoeff > 0 || term === '3ème Trimestre'); // Include students with grades or if it's 3rd term

  if (studentAverages.length === 0) {
    return null;
  }

  // Calculate Class Stats
  const averages = studentAverages.map(s => s.average).filter(a => a > 0);
  const classStats: ClassStats = {
    average: averages.length > 0 ? averages.reduce((a, b) => a + b, 0) / averages.length : 0,
    min: averages.length > 0 ? Math.min(...averages) : 0,
    max: averages.length > 0 ? Math.max(...averages) : 0
  };

  // Sort by term average descending for term ranking (Order of merit)
  const termRanked = [...studentAverages].sort((a, b) => b.average - a.average);
  
  // Sort by annual average descending for annual ranking
  const annualRanked = [...studentAverages].sort((a, b) => b.annualAverage - a.annualAverage);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  for (let i = 0; i < termRanked.length; i++) {
    const { student, annualAverage } = termRanked[i];
    const annualRank = annualRanked.findIndex(s => s.student.id === student.id) + 1;
    
    if (i > 0) doc.addPage();
    
    createReportCardDoc(
      student, 
      grades, 
      term, 
      settings, 
      i + 1, 
      termRanked.length, 
      classStats,
      term === '3ème Trimestre' ? annualAverage : undefined,
      term === '3ème Trimestre' ? annualRank : undefined,
      doc
    );
  }

  return doc;
};

export const generateClassReportCards = async (
  className: string,
  term: Term,
  students: Student[],
  grades: Grade[],
  settings: SchoolSettings
) => {
  const doc = createClassReportCardsDoc(className, term, students, grades, settings);
  if (!doc) {
    alert('Aucune note trouvée pour cette classe et ce trimestre.');
    return;
  }
  doc.save(`Bulletins_${className.replace(/\s/g, '_')}_${term.replace(/\s/g, '_')}.pdf`);
};

export const getClassReportCardsBlobURL = (
  className: string,
  term: Term,
  students: Student[],
  grades: Grade[],
  settings: SchoolSettings
): string | null => {
  const doc = createClassReportCardsDoc(className, term, students, grades, settings);
  if (!doc) return null;
  const blob = doc.output('blob');
  return URL.createObjectURL(blob);
};

export const generateStudentFilePDF = (student: Student, settings: SchoolSettings) => {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.width;
  const margin = 20;

  addSchoolHeader(doc, settings, 'FICHE INDIVIDUELLE DE L\'ÉLÈVE');

  // --- PHOTO ---
  if (student.photo) {
    try {
      doc.addImage(student.photo, 'JPEG', pageWidth - margin - 40, 70, 40, 40);
    } catch (e) {
      console.error('Error adding student photo:', e);
    }
  } else {
    doc.setDrawColor(203, 213, 225);
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(pageWidth - margin - 40, 70, 40, 40, 2, 2, 'FD');
    doc.setTextColor(148, 163, 184);
    doc.setFontSize(10);
    doc.text('PHOTO', pageWidth - margin - 20, 92, { align: 'center' });
  }

  // --- INFO SECTION ---
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('IDENTITÉ DE L\'ÉLÈVE', margin, 75);
  doc.line(margin, 77, margin + 50, 77);

  doc.setFontSize(11);
  let y = 85;
  const labelX = margin;
  const valueX = margin + 45;

  const addInfo = (label: string, value: string) => {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 116, 139);
    doc.text(label, labelX, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(30, 41, 59);
    doc.text(`: ${value}`, valueX, y);
    y += 10;
  };

  addInfo('MATRICULE', student.matricule || 'N/A');
  addInfo('NOM', student.lastName.toUpperCase());
  addInfo('PRÉNOM(S)', student.firstName);
  addInfo('GENRE', student.gender === 'M' ? 'Masculin' : 'Féminin');
  addInfo('DATE DE NAISSANCE', student.birthDate ? safeFormatDate(student.birthDate, 'dd MMMM yyyy', { locale: fr }) : 'N/A');
  addInfo('CLASSE ACTUELLE', student.className);

  y += 5;
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('COORDONNÉES DES PARENTS', margin, y);
  doc.line(margin, y + 2, margin + 70, y + 2);
  y += 12;

  addInfo('CONTACT PARENT', student.parentContact || 'N/A');
  addInfo('DATE D\'INSCRIPTION', student.createdAt ? safeFormatDate(student.createdAt, 'dd/MM/yyyy') : 'N/A');

  // --- FOOTER ---
  doc.setFontSize(10);
  doc.setTextColor(148, 163, 184);
  doc.text(`Fiche générée le ${format(new Date(), 'dd/MM/yyyy HH:mm')}`, pageWidth / 2, 280, { align: 'center' });

  doc.save(`Fiche_Eleve_${student.lastName}_${student.firstName}.pdf`);
};

export const generateStudentIDCardPDF = (student: Student, settings: SchoolSettings) => {
  // Standard ID Card Size: 85.6mm x 53.98mm
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: [86, 54]
  });

  const width = 86;
  const height = 54;

  // --- BACKGROUND & BORDER ---
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, width, height, 'F');
  
  // Header Background (Indigo)
  doc.setFillColor(79, 70, 229);
  doc.rect(0, 0, width, 12, 'F');

  // --- HEADER ---
  if (settings.logo) {
    try {
      doc.addImage(settings.logo, 'PNG', 2, 2, 10, 10);
    } catch (e) {}
  }
  
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text(settings.name.toUpperCase(), width / 2, 5, { align: 'center' });
  
  doc.setFontSize(5);
  doc.setFont('helvetica', 'normal');
  doc.text('CARTE D\'IDENTITÉ SCOLAIRE', width / 2, 8, { align: 'center' });
  doc.text(settings.year || '', width - 2, 8, { align: 'right' });

  // --- PHOTO ---
  if (student.photo) {
    try {
      doc.addImage(student.photo, 'JPEG', 4, 16, 22, 26);
    } catch (e) {
      doc.setDrawColor(203, 213, 225);
      doc.rect(4, 16, 22, 26, 'S');
    }
  } else {
    doc.setDrawColor(203, 213, 225);
    doc.setFillColor(248, 250, 252);
    doc.rect(4, 16, 22, 26, 'FD');
    doc.setTextColor(203, 213, 225);
    doc.setFontSize(4);
    doc.text('PHOTO', 15, 30, { align: 'center' });
  }

  // --- STUDENT INFO ---
  doc.setTextColor(30, 41, 59);
  const infoX = 30;
  let infoY = 20;

  const addCardInfo = (label: string, value: string, isBold = false) => {
    doc.setFontSize(5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(label, infoX, infoY);
    
    doc.setFontSize(7);
    doc.setFont('helvetica', isBold ? 'bold' : 'normal');
    doc.setTextColor(30, 41, 59);
    doc.text(value, infoX, infoY + 4);
    infoY += 8;
  };

  addCardInfo('NOM & PRÉNOM(S)', `${student.lastName.toUpperCase()} ${student.firstName}`, true);
  addCardInfo('MATRICULE', student.matricule || 'N/A');
  addCardInfo('CLASSE', student.className);

  // --- FOOTER ---
  doc.setFillColor(248, 250, 252);
  doc.rect(0, height - 8, width, 8, 'F');
  
  doc.setTextColor(100, 116, 139);
  doc.setFontSize(4);
  doc.text('Cette carte est strictement personnelle et doit être présentée sur demande.', width / 2, height - 5, { align: 'center' });
  doc.text(settings.address || '', width / 2, height - 2, { align: 'center' });

  // Signature area
  doc.setTextColor(79, 70, 229);
  doc.setFontSize(5);
  doc.setFont('helvetica', 'bold');
  doc.text('LE DIRECTEUR', width - 15, height - 15, { align: 'center' });
  
  doc.save(`Carte_Scolaire_${student.lastName}.pdf`);
};

export const generateTimetablePDF = (
  className: string,
  timetable: TimetableEntry[],
  teachers: Teacher[],
  settings: SchoolSettings
) => {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.width;
  const pageHeight = doc.internal.pageSize.height;
  const margin = 15;

  addSchoolHeader(doc, settings, 'EMPLOI DU TEMPS', `CLASSE : ${className.toUpperCase()}`);

  // --- TIMETABLE DATA ---
  const tableBody = [
    DAYS.map(day => {
      const dayEntries = timetable
        .filter(t => t.className === className && t.day === day)
        .sort((a, b) => a.startTime.localeCompare(b.startTime));
      
      return dayEntries.map(entry => {
        const teacher = teachers.find(t => t.id === entry.teacherId);
        return `${entry.startTime}-${entry.endTime}\n${entry.subject}\n(${teacher?.name || 'Inconnu'})${entry.room ? '\nSalle: ' + entry.room : ''}`;
      }).join('\n\n') || 'Aucun cours';
    })
  ];

  autoTable(doc, {
    startY: 65,
    head: [DAYS],
    body: tableBody,
    theme: 'grid',
    headStyles: { 
      fillColor: [79, 70, 229], 
      textColor: 255, 
      halign: 'center',
      fontSize: 10,
      fontStyle: 'bold'
    },
    styles: { 
      fontSize: 8, 
      cellPadding: 4,
      valign: 'top',
      halign: 'left',
      overflow: 'linebreak'
    },
    columnStyles: {
      0: { cellWidth: 'auto' },
      1: { cellWidth: 'auto' },
      2: { cellWidth: 'auto' },
      3: { cellWidth: 'auto' },
      4: { cellWidth: 'auto' },
      5: { cellWidth: 'auto' }
    },
    margin: { left: margin, right: margin }
  });

  // --- SIGNATURE ---
  const finalY = (doc as any).lastAutoTable.finalY + 20;
  
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('Le Chef d\'Établissement', pageWidth - margin - 50, finalY);
  
  doc.setDrawColor(226, 232, 240);
  doc.setLineDashPattern([2, 2], 0);
  doc.roundedRect(pageWidth - margin - 60, finalY + 5, 50, 25, 2, 2, 'S');
  doc.setLineDashPattern([], 0);

  // Footer
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(`Généré le ${format(new Date(), 'dd/MM/yyyy HH:mm')}`, margin, pageHeight - 10);
  doc.text('Document officiel de l\'établissement', pageWidth / 2, pageHeight - 10, { align: 'center' });

  doc.save(`Emploi_du_temps_${className.replace(/\s/g, '_')}.pdf`);
};

export const createBlankGradeSheetDoc = (
  className: string,
  subject: string,
  term: Term,
  students: Student[],
  settings: SchoolSettings
): jsPDF => {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.width;
  const pageHeight = doc.internal.pageSize.height;
  const margin = 15;

  addSchoolHeader(doc, settings, 'FICHE DE NOTES À REMPLIR', `${term.toUpperCase()} - ${subject.toUpperCase()} - CLASSE: ${className.toUpperCase()}`);

  const tableHeaders = [['N°', 'Matricule', 'Nom & Prénom(s)', 'N1', 'N2', 'Exam', 'Observations']];
  const tableBody = students
    .filter(s => s.className === className)
    .sort((a, b) => a.lastName.localeCompare(b.lastName))
    .map((s, index) => [
      index + 1,
      s.matricule || '',
      `${s.lastName.toUpperCase()} ${s.firstName}`,
      '',
      '',
      '',
      ''
    ]);

  autoTable(doc, {
    startY: 65,
    head: tableHeaders,
    body: tableBody,
    theme: 'grid',
    headStyles: { 
      fillColor: [79, 70, 229], 
      textColor: 255, 
      halign: 'center',
      fontSize: 9,
      fontStyle: 'bold'
    },
    styles: { 
      fontSize: 8, 
      cellPadding: 3,
      valign: 'middle'
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 25 },
      2: { cellWidth: 'auto' },
      3: { cellWidth: 15 },
      4: { cellWidth: 15 },
      5: { cellWidth: 15 },
      6: { cellWidth: 30 }
    },
    margin: { left: margin, right: margin }
  });

  // --- SIGNATURES ---
  const finalY = (doc as any).lastAutoTable.finalY + 20;
  
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  
  doc.text('Le Professeur Responsable', margin + 10, finalY);
  doc.text('Le Chef d\'Établissement', pageWidth - margin - 50, finalY);
  
  doc.setDrawColor(226, 232, 240);
  doc.setLineDashPattern([2, 2], 0);
  // Prof signature box
  doc.roundedRect(margin + 5, finalY + 5, 50, 25, 2, 2, 'S');
  // Director signature box
  doc.roundedRect(pageWidth - margin - 60, finalY + 5, 50, 25, 2, 2, 'S');
  doc.setLineDashPattern([], 0);

  // Footer
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(`Généré le ${format(new Date(), 'dd/MM/yyyy HH:mm')}`, margin, pageHeight - 10);
  doc.text('Document de travail interne', pageWidth / 2, pageHeight - 10, { align: 'center' });

  return doc;
};

export const generateBlankGradeSheetPDF = (
  className: string,
  subject: string,
  term: Term,
  students: Student[],
  settings: SchoolSettings
) => {
  const doc = createBlankGradeSheetDoc(className, subject, term, students, settings);
  doc.save(`Fiche_Notes_${className.replace(/\s/g, '_')}_${subject.replace(/\s/g, '_')}_${term.replace(/\s/g, '_')}.pdf`);
};

export const getBlankGradeSheetBlobURL = (
  className: string,
  subject: string,
  term: Term,
  students: Student[],
  settings: SchoolSettings
): string => {
  const doc = createBlankGradeSheetDoc(className, subject, term, students, settings);
  const blob = doc.output('blob');
  return URL.createObjectURL(blob);
};
