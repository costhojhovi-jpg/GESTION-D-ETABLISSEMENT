import { useState, useEffect } from 'react';
import { onSnapshot, collection, doc, setDoc, deleteDoc, query, where, getDocFromServer } from 'firebase/firestore';
import { onAuthStateChanged, User } from 'firebase/auth';
import { db, auth, handleFirestoreError, OperationType } from '../firebase';
import { 
  Student, Teacher, SchoolFeePayment, TeacherPayment, SchoolSettings, 
  Grade, Absence, TimetableEntry, Establishment, AppUser 
} from '../types';

const DEFAULT_SETTINGS: SchoolSettings = {
  etablissement_id: 'default',
  name: 'Lycée d\'Excellence de Madagascar',
  logo: null,
  address: 'Lot IVG 42 Antananarivo, Madagascar',
  phone: '+261 34 00 000 00',
  email: 'contact@ecole-madagascar.mg',
  year: '2025-2026',
  currency: 'MGA',
  primaryColor: '#4f46e5',
  secondaryColor: '#059669'
};

export function useFirebase() {
  const [user, setUser] = useState<User | null>(null);
  const [appUser, setAppUser] = useState<AppUser | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);

  const [establishments, setEstablishmentsState] = useState<Establishment[]>([]);
  const [students, setStudentsState] = useState<Student[]>([]);
  const [teachers, setTeachersState] = useState<Teacher[]>([]);
  const [feePayments, setFeePaymentsState] = useState<SchoolFeePayment[]>([]);
  const [teacherPayments, setTeacherPaymentsState] = useState<TeacherPayment[]>([]);
  const [schoolSettings, setSchoolSettingsState] = useState<SchoolSettings>(DEFAULT_SETTINGS);
  const [grades, setGradesState] = useState<Grade[]>([]);
  const [absences, setAbsencesState] = useState<Absence[]>([]);
  const [timetable, setTimetableState] = useState<TimetableEntry[]>([]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          const userDocRef = doc(db, 'users', user.uid);
          const userDoc = await getDocFromServer(userDocRef);
          
          let userData: AppUser;
          if (!userDoc.exists()) {
            userData = {
              uid: user.uid,
              email: user.email || '',
              displayName: user.displayName || '',
              photoURL: user.photoURL || '',
              role: user.email === 'fabricel534@gmail.com' ? 'super-admin' : 'admin',
              etablissement_id: user.email === 'fabricel534@gmail.com' ? 'global' : 'default',
              createdAt: new Date().toISOString()
            };
            await setDoc(userDocRef, userData);
          } else {
            const existingData = userDoc.data() as AppUser;
            // Force super-admin for the main owner if not already set
            if (user.email === 'fabricel534@gmail.com' && (existingData.role !== 'super-admin' || existingData.etablissement_id !== 'global')) {
              userData = {
                ...existingData,
                role: 'super-admin',
                etablissement_id: 'global'
              };
              await setDoc(userDocRef, userData, { merge: true });
            } else if (!existingData.role || !existingData.etablissement_id) {
              // Ensure basic fields exist for other users
              userData = {
                ...existingData,
                role: existingData.role || 'admin',
                etablissement_id: existingData.etablissement_id || 'default'
              };
              await setDoc(userDocRef, userData, { merge: true });
            } else {
              userData = existingData;
            }
          }
          setAppUser(userData);
        } catch (error) {
          console.error('Error fetching/creating user document:', error);
        }
      } else {
        setAppUser(null);
      }
      setUser(user);
      setIsAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  // Generic function to sync a collection with etablissement_id filtering
  const syncCollection = <T extends { id: string; etablissement_id?: string }>(
    collectionName: string,
    setter: (data: T[]) => void
  ) => {
    if (!appUser) return () => {};
    
    let q = query(collection(db, collectionName));
    
    // Filter by etablissement_id if not super-admin
    if (appUser.role !== 'super-admin') {
      if (!appUser.etablissement_id) {
        console.warn(`etablissement_id is missing for user ${appUser.uid}`);
        return () => {};
      }
      q = query(collection(db, collectionName), where('etablissement_id', '==', appUser.etablissement_id));
    }
    
    return onSnapshot(
      q,
      (snapshot) => {
        const data = snapshot.docs.map(doc => doc.data() as T);
        setter(data);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, collectionName);
      }
    );
  };

  // Sync establishments (only for super-admin or current establishment)
  useEffect(() => {
    if (!appUser) return;
    
    let q = query(collection(db, 'establishments'));
    if (appUser.role !== 'super-admin') {
      if (!appUser.etablissement_id) return;
      q = query(collection(db, 'establishments'), where('id', '==', appUser.etablissement_id));
    }

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setEstablishmentsState(snapshot.docs.map(doc => doc.data() as Establishment));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'establishments')
    );
    return () => unsubscribe();
  }, [appUser]);

  // Sync settings for current establishment
  useEffect(() => {
    if (!appUser) return;
    
    const settingsId = appUser.role === 'super-admin' ? 'global' : appUser.etablissement_id;
    if (!settingsId) return;
    
    const unsubscribe = onSnapshot(
      doc(db, 'settings', settingsId),
      (snapshot) => {
        if (snapshot.exists()) {
          setSchoolSettingsState(snapshot.data() as SchoolSettings);
        } else if (appUser.role === 'admin' || appUser.role === 'super-admin') {
          const initialSettings = { ...DEFAULT_SETTINGS, etablissement_id: settingsId };
          setDoc(doc(db, 'settings', settingsId), initialSettings)
            .catch(err => handleFirestoreError(err, OperationType.WRITE, `settings/${settingsId}`));
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, `settings/${settingsId}`)
    );
    return () => unsubscribe();
  }, [appUser]);

  useEffect(() => {
    if (!appUser) return;
    const unsubStudents = syncCollection<Student>('students', setStudentsState);
    const unsubTeachers = syncCollection<Teacher>('teachers', setTeachersState);
    const unsubFeePayments = syncCollection<SchoolFeePayment>('feePayments', setFeePaymentsState);
    const unsubTeacherPayments = syncCollection<TeacherPayment>('teacherPayments', setTeacherPaymentsState);
    const unsubGrades = syncCollection<Grade>('grades', setGradesState);
    const unsubAbsences = syncCollection<Absence>('absences', setAbsencesState);
    const unsubTimetable = syncCollection<TimetableEntry>('timetable', setTimetableState);

    return () => {
      unsubStudents();
      unsubTeachers();
      unsubFeePayments();
      unsubTeacherPayments();
      unsubGrades();
      unsubAbsences();
      unsubTimetable();
    };
  }, [appUser]);

  const updateItem = async <T extends { id: string; etablissement_id?: string }>(collectionName: string, item: T) => {
    if (!appUser) return;
    
    // Ensure etablissement_id is set if not provided and not super-admin
    const etablissement_id = item.etablissement_id || appUser.etablissement_id;
    if (!etablissement_id) {
      console.error('Cannot update item: etablissement_id is missing');
      return;
    }

    const itemWithId = {
      ...item,
      etablissement_id,
      updatedAt: new Date().toISOString()
    };

    try {
      await setDoc(doc(db, collectionName, item.id), itemWithId);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${collectionName}/${item.id}`);
    }
  };

  const deleteItem = async (collectionName: string, id: string) => {
    if (!appUser) return;
    try {
      await deleteDoc(doc(db, collectionName, id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `${collectionName}/${id}`);
    }
  };

  const updateSettings = async (newSettings: SchoolSettings) => {
    if (!appUser) return;
    const settingsId = appUser.role === 'super-admin' ? 'global' : appUser.etablissement_id;
    if (!settingsId) {
      console.error('Cannot update settings: etablissement_id is missing');
      return;
    }
    try {
      await setDoc(doc(db, 'settings', settingsId), { ...newSettings, etablissement_id: settingsId });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `settings/${settingsId}`);
    }
  };

  const createEstablishment = async (est: Omit<Establishment, 'id' | 'createdAt'>) => {
    if (appUser?.role !== 'super-admin') return;
    const id = crypto.randomUUID();
    const newEst: Establishment = {
      ...est,
      id,
      status: 'active',
      createdAt: new Date().toISOString()
    };
    try {
      await setDoc(doc(db, 'establishments', id), newEst);
      return id;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `establishments/${id}`);
    }
  };

  return {
    user,
    appUser,
    isAuthReady,
    establishments,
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
    createEstablishment,
    signOut: () => auth.signOut(),
  };
}
