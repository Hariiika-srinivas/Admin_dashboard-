import { useMemo, useState } from 'react';
import {
  Ban,
  CalendarClock,
  CheckCircle2,
  Edit3,
  GraduationCap,
  Loader2,
  Plus,
  Search,
  ShieldOff,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { hashPasswordApi } from '../../services/apiClient';
import {
  createFacultyMember,
  deleteFacultyMember,
  deleteStudentFaceEmbedding,
  deleteStudentRecord,
  registerStudentRecord,
  setStudentPassword,
  toggleFacultyStatus,
  toggleStudentStatus,
  updateFacultyByAdmin,
  updateStudentByAdmin,
} from '../../services/firestoreService';
import type {
  ClassSection,
  Department,
  FacultyMember,
  StudentRecord,
} from '../../types/attendance';

interface Props {
  mode: 'students' | 'faculty';
  departments: Department[];
  classes: ClassSection[];
  students: StudentRecord[];
  faculty: FacultyMember[];
  onRefresh: () => Promise<void>;
  onMessage: (msg: string) => void;
  onError: (msg: string) => void;
  onViewFacultyTimetable?: (facultyId: string) => void;
}

function formatErr(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : fallback;
  try {
    const parsed = JSON.parse(raw) as { error?: string; path?: string };
    if (parsed.error) return `${parsed.error}${parsed.path ? ` (${parsed.path})` : ''}`;
  } catch {
    // plain text
  }
  return raw || fallback;
}

export function AdminUsersSection({
  mode,
  departments,
  classes,
  students,
  faculty,
  onRefresh,
  onMessage,
  onError,
  onViewFacultyTimetable,
}: Props) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [classFilter, setClassFilter] = useState('ALL');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Add Student form
  const [stuUsn, setStuUsn] = useState('');
  const [stuName, setStuName] = useState('');
  const [stuEmail, setStuEmail] = useState('');
  const [stuPhone, setStuPhone] = useState('');
  const [stuDept, setStuDept] = useState(departments[0]?.id || '');
  const [stuClass, setStuClass] = useState(classes[0]?.id || '');
  const [stuUid, setStuUid] = useState('');
  const [stuPassword, setStuPassword] = useState('');
  const [addingStu, setAddingStu] = useState(false);

  // Edit Student modal
  const [editingStu, setEditingStu] = useState<StudentRecord | null>(null);
  const [editStuName, setEditStuName] = useState('');
  const [editStuDept, setEditStuDept] = useState('');
  const [editStuClass, setEditStuClass] = useState('');
  const [editStuUid, setEditStuUid] = useState('');
  const [editStuPassword, setEditStuPassword] = useState('');
  const [savingStuEdit, setSavingStuEdit] = useState(false);

  // Add Faculty form
  const [facCode, setFacCode] = useState('');
  const [facName, setFacName] = useState('');
  const [facEmail, setFacEmail] = useState('');
  const [facDept, setFacDept] = useState(departments[0]?.id || '');
  const [facUid, setFacUid] = useState('');
  const [facPassword, setFacPassword] = useState('');
  const [addingFac, setAddingFac] = useState(false);

  // Edit Faculty modal
  const [editingFac, setEditingFac] = useState<FacultyMember | null>(null);
  const [editFacCode, setEditFacCode] = useState('');
  const [editFacName, setEditFacName] = useState('');
  const [editFacEmail, setEditFacEmail] = useState('');
  const [editFacDept, setEditFacDept] = useState('');
  const [editFacUid, setEditFacUid] = useState('');
  const [editFacPassword, setEditFacPassword] = useState('');
  const [savingFacEdit, setSavingFacEdit] = useState(false);

  const selectedStuDept = stuDept || departments[0]?.id || '';
  const stuDeptClasses = classes.filter(
    (c) => !selectedStuDept || c.departmentId === selectedStuDept,
  );
  const selectedStuClass =
    stuDeptClasses.some((c) => c.id === stuClass) ? stuClass : stuDeptClasses[0]?.id || '';

  const selectedFacDept = facDept || departments[0]?.id || '';

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students
      .filter((s) => {
        if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
        if (classFilter !== 'ALL' && s.classId !== classFilter) return false;
        if (q && !s.usn.toLowerCase().includes(q) && !s.fullName.toLowerCase().includes(q) && !(s.uid || '').toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.usn.localeCompare(b.usn));
  }, [students, search, statusFilter, classFilter]);

  const filteredFaculty = useMemo(() => {
    const q = search.trim().toLowerCase();
    return faculty
      .filter((f) => {
        if (statusFilter !== 'ALL' && f.status !== statusFilter) return false;
        if (deptFilter !== 'ALL' && f.departmentId !== deptFilter) return false;
        if (q && !f.fullName.toLowerCase().includes(q) && !(f.facultyCode || '').toLowerCase().includes(q) && !(f.uid || '').toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => (a.facultyCode || a.fullName).localeCompare(b.facultyCode || b.fullName));
  }, [faculty, search, statusFilter, deptFilter]);

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStuDept || !selectedStuClass) {
      onError('Create at least one Department and Class Section under Campus first.');
      return;
    }
    setAddingStu(true);
    try {
      const passwordHash = stuPassword.trim()
        ? await hashPasswordApi(stuPassword.trim())
        : undefined;
      await registerStudentRecord({
        uid: stuUid.trim(),
        usn: stuUsn.trim().toUpperCase(),
        fullName: stuName.trim(),
        email: stuEmail.trim().toLowerCase(),
        phone: stuPhone.trim(),
        departmentId: selectedStuDept,
        classId: selectedStuClass,
        passwordHash,
      });
      setStuUsn('');
      setStuName('');
      setStuEmail('');
      setStuPhone('');
      setStuUid('');
      setStuPassword('');
      await onRefresh();
      onMessage(`Student ${stuUsn.trim().toUpperCase()} added successfully.`);
    } catch (err) {
      onError(formatErr(err, 'Could not add student.'));
    } finally {
      setAddingStu(false);
    }
  };

  const handleSaveStudentEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStu) return;
    setSavingStuEdit(true);
    try {
      await updateStudentByAdmin(editingStu.id, {
        fullName: editStuName.trim(),
        departmentId: editStuDept,
        classId: editStuClass,
        uid: editStuUid.trim(),
      });
      if (editStuPassword.trim()) {
        const hash = await hashPasswordApi(editStuPassword.trim());
        await setStudentPassword(editingStu.id, hash);
      }
      const usn = editingStu.usn;
      setEditingStu(null);
      setEditStuPassword('');
      await onRefresh();
      onMessage(`Updated student ${usn}.`);
    } catch (err) {
      onError(formatErr(err, 'Could not update student.'));
    } finally {
      setSavingStuEdit(false);
    }
  };

  const handleToggleStudent = async (stu: StudentRecord) => {
    const next = stu.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    setBusyId(stu.id);
    try {
      await toggleStudentStatus(stu.id, next);
      await onRefresh();
      onMessage(
        next === 'ACTIVE'
          ? `Activated student ${stu.usn}.`
          : `Restricted student ${stu.usn}. They can no longer mark attendance.`,
      );
    } catch (err) {
      onError(formatErr(err, 'Could not update student status.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteStudent = async (stu: StudentRecord) => {
    setBusyId(stu.id);
    try {
      await deleteStudentRecord(stu.id, stu.uid);
      setConfirmDeleteId(null);
      await onRefresh();
      onMessage(`Deleted student ${stu.usn} (${stu.fullName}).`);
    } catch (err) {
      onError(formatErr(err, 'Could not delete student.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleRevokeBiometric = async (stu: StudentRecord) => {
    setBusyId(stu.id);
    try {
      await deleteStudentFaceEmbedding(stu.id);
      await onRefresh();
      onMessage(`Revoked face biometric template for ${stu.usn}.`);
    } catch (err) {
      onError(formatErr(err, 'Could not revoke biometric template.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleAddFaculty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFacDept) {
      onError('Create at least one Department under Campus first.');
      return;
    }
    setAddingFac(true);
    try {
      const passwordHash = facPassword.trim()
        ? await hashPasswordApi(facPassword.trim())
        : undefined;
      await createFacultyMember({
        facultyCode: facCode.trim().toUpperCase(),
        fullName: facName.trim(),
        email: facEmail.trim().toLowerCase(),
        departmentId: selectedFacDept,
        uid: facUid.trim(),
        passwordHash,
      });
      setFacCode('');
      setFacName('');
      setFacEmail('');
      setFacUid('');
      setFacPassword('');
      await onRefresh();
      onMessage(`Faculty member ${facName.trim()} added successfully.`);
    } catch (err) {
      onError(formatErr(err, 'Could not add faculty member.'));
    } finally {
      setAddingFac(false);
    }
  };

  const handleSaveFacultyEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFac) return;
    setSavingFacEdit(true);
    try {
      const passwordHash = editFacPassword.trim()
        ? await hashPasswordApi(editFacPassword.trim())
        : undefined;
      await updateFacultyByAdmin(editingFac.id, {
        fullName: editFacName.trim(),
        facultyCode: editFacCode.trim().toUpperCase(),
        departmentId: editFacDept,
        uid: editFacUid.trim(),
        email: editFacEmail.trim() || undefined,
        passwordHash,
      });
      const name = editFacName.trim();
      setEditingFac(null);
      setEditFacPassword('');
      await onRefresh();
      onMessage(`Updated faculty member ${name}.`);
    } catch (err) {
      onError(formatErr(err, 'Could not update faculty member.'));
    } finally {
      setSavingFacEdit(false);
    }
  };

  const handleToggleFaculty = async (fac: FacultyMember) => {
    const next = fac.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    setBusyId(fac.id);
    try {
      await toggleFacultyStatus(fac.id, next);
      await onRefresh();
      onMessage(
        next === 'ACTIVE'
          ? `Activated faculty member ${fac.fullName}.`
          : `Restricted faculty member ${fac.fullName}. They can no longer generate attendance QR codes.`,
      );
    } catch (err) {
      onError(formatErr(err, 'Could not update faculty status.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteFaculty = async (fac: FacultyMember) => {
    setBusyId(fac.id);
    try {
      await deleteFacultyMember(fac.id, fac.uid);
      setConfirmDeleteId(null);
      await onRefresh();
      onMessage(`Deleted faculty member ${fac.fullName}.`);
    } catch (err) {
      onError(formatErr(err, 'Could not delete faculty member.'));
    } finally {
      setBusyId(null);
    }
  };

  if (mode === 'students') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Add Student Form */}
        <form
          onSubmit={(e) => void handleAddStudent(e)}
          className="lg:col-span-4 rounded-2xl bg-[#111C33] border border-slate-800 p-5 space-y-3.5"
        >
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Plus className="w-4 h-4 text-blue-400" />
            Add New Student
          </h2>
          <label className="block space-y-1 text-xs">
            <span className="text-slate-300 font-medium">USN</span>
            <input
              type="text"
              required
              value={stuUsn}
              onChange={(e) => setStuUsn(e.target.value.toUpperCase())}
              placeholder="e.g., 3BR24CS076"
              className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white font-mono uppercase"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="text-slate-300 font-medium">Full Name</span>
            <input
              type="text"
              required
              value={stuName}
              onChange={(e) => setStuName(e.target.value)}
              placeholder="Student full name"
              className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white"
            />
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="block space-y-1 text-xs">
              <span className="text-slate-300 font-medium">Email</span>
              <input
                type="email"
                required
                value={stuEmail}
                onChange={(e) => setStuEmail(e.target.value)}
                placeholder="email@college.edu"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-slate-300 font-medium">Phone</span>
              <input
                type="tel"
                required
                value={stuPhone}
                onChange={(e) => setStuPhone(e.target.value)}
                placeholder="+91 9876543210"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white font-mono"
              />
            </label>
          </div>
          <label className="block space-y-1 text-xs">
            <span className="text-slate-300 font-medium">Department</span>
            <select
              value={selectedStuDept}
              onChange={(e) => {
                setStuDept(e.target.value);
                const first = classes.find((c) => c.departmentId === e.target.value);
                setStuClass(first?.id || '');
              }}
              className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white"
            >
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.departmentCode} · {d.departmentName}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1 text-xs">
            <span className="text-slate-300 font-medium">Class / Section</span>
            <select
              value={selectedStuClass}
              onChange={(e) => setStuClass(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white"
            >
              {stuDeptClasses.map((c) => (
                <option key={c.id} value={c.id}>
                  Year {c.year} · Sem {c.semester} · Sec {c.section}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1 text-xs">
            <span className="text-slate-300 font-medium">Portal Password (Optional)</span>
            <input
              type="password"
              minLength={6}
              value={stuPassword}
              onChange={(e) => setStuPassword(e.target.value)}
              placeholder="Min 6 chars for USN sign-in"
              className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="text-slate-300 font-medium">Firebase Auth UID (Optional)</span>
            <input
              type="text"
              value={stuUid}
              onChange={(e) => setStuUid(e.target.value)}
              placeholder="Link existing Auth UID"
              className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white font-mono"
            />
          </label>
          <button
            type="submit"
            disabled={addingStu || departments.length === 0 || classes.length === 0}
            className="w-full min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
          >
            {addingStu ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            Add Student
          </button>
        </form>

        {/* Students List */}
        <div className="lg:col-span-8 rounded-2xl bg-[#111C33] border border-slate-800 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-blue-400" />
              Students ({filteredStudents.length})
            </h2>
            <span className="text-xs text-slate-400">
              {students.filter((s) => s.status === 'INACTIVE').length} restricted
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search USN, name, or UID..."
                className="w-full min-h-[38px] pl-9 pr-3 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white"
              />
            </div>
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="min-h-[38px] px-2.5 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white"
            >
              <option value="ALL">All Classes</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  Sem {c.semester} Sec {c.section}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE')}
              className="min-h-[38px] px-2.5 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white"
            >
              <option value="ALL">All Status</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Restricted</option>
            </select>
          </div>

          {filteredStudents.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No matching students found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="py-2.5 pr-3 font-medium">USN</th>
                    <th className="py-2.5 pr-3 font-medium">Name &amp; Class</th>
                    <th className="py-2.5 pr-3 font-medium">Face</th>
                    <th className="py-2.5 pr-3 font-medium">Status</th>
                    <th className="py-2.5 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {filteredStudents.map((stu) => {
                    const cls = classes.find((c) => c.id === stu.classId);
                    const isRestricted = stu.status !== 'ACTIVE';
                    return (
                      <tr key={stu.id}>
                        <td className="py-3 pr-3 font-mono text-white whitespace-nowrap">{stu.usn}</td>
                        <td className="py-3 pr-3">
                          <p className="font-medium text-white">{stu.fullName}</p>
                          <p className="text-[11px] text-slate-400">
                            {cls ? `Sem ${cls.semester} Sec ${cls.section}` : stu.classId}
                            {stu.uid ? ` · UID linked` : ' · No UID'}
                          </p>
                        </td>
                        <td className="py-3 pr-3">
                          <span
                            className={`text-[11px] font-medium ${
                              stu.enrollmentStatus === 'ENROLLED'
                                ? 'text-emerald-400'
                                : 'text-slate-400'
                            }`}
                          >
                            {stu.enrollmentStatus}
                          </span>
                        </td>
                        <td className="py-3 pr-3">
                          <span
                            className={`font-semibold text-[11px] ${
                              isRestricted ? 'text-rose-400' : 'text-emerald-400'
                            }`}
                          >
                            {isRestricted ? 'RESTRICTED' : 'ACTIVE'}
                          </span>
                        </td>
                        <td className="py-3 text-right whitespace-nowrap space-x-1">
                          <button
                            type="button"
                            disabled={busyId === stu.id}
                            onClick={() => void handleToggleStudent(stu)}
                            title={isRestricted ? 'Activate Student' : 'Restrict Student'}
                            className={`px-2 py-1 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 ${
                              isRestricted
                                ? 'border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10'
                                : 'border-amber-500/40 text-amber-300 hover:bg-amber-500/10'
                            }`}
                          >
                            {isRestricted ? <UserCheck className="w-3 h-3" /> : <Ban className="w-3 h-3" />}
                            {isRestricted ? 'Activate' : 'Restrict'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingStu(stu);
                              setEditStuName(stu.fullName);
                              setEditStuDept(stu.departmentId);
                              setEditStuClass(stu.classId);
                              setEditStuUid(stu.uid || '');
                              setEditStuPassword('');
                            }}
                            className="px-2 py-1 rounded-lg border border-slate-700 text-slate-200 hover:bg-slate-800 inline-flex items-center gap-1"
                            title="Edit Student"
                          >
                            <Edit3 className="w-3 h-3" />
                            Edit
                          </button>
                          {stu.enrollmentStatus === 'ENROLLED' && (
                            <button
                              type="button"
                              disabled={busyId === stu.id}
                              onClick={() => void handleRevokeBiometric(stu)}
                              className="px-2 py-1 rounded-lg border border-amber-500/35 text-amber-300 hover:bg-amber-500/10 inline-flex items-center gap-1"
                              title="Revoke Face Biometric"
                            >
                              <ShieldOff className="w-3 h-3" />
                            </button>
                          )}
                          {confirmDeleteId === stu.id ? (
                            <span className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={busyId === stu.id}
                                onClick={() => void handleDeleteStudent(stu)}
                                className="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-1.5 py-1 rounded-lg border border-slate-700 text-slate-400 text-[11px]"
                              >
                                No
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(stu.id)}
                              className="px-2 py-1 rounded-lg border border-rose-500/40 text-rose-300 hover:bg-rose-500/10 inline-flex items-center gap-1"
                              title="Delete Student"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Edit Student Modal */}
        {editingStu && (
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <form
              onSubmit={(e) => void handleSaveStudentEdit(e)}
              className="w-full max-w-md rounded-2xl bg-[#0F192E] border border-slate-800 p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white">Edit Student · {editingStu.usn}</h3>
                <button type="button" onClick={() => setEditingStu(null)} className="text-slate-400 hover:text-white">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <label className="block space-y-1 text-xs">
                <span className="text-slate-300 font-medium">Full Name</span>
                <input
                  type="text"
                  required
                  value={editStuName}
                  onChange={(e) => setEditStuName(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-slate-300 font-medium">Department</span>
                <select
                  value={editStuDept}
                  onChange={(e) => setEditStuDept(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.departmentCode} · {d.departmentName}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-slate-300 font-medium">Class / Section</span>
                <select
                  value={editStuClass}
                  onChange={(e) => setEditStuClass(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      Year {c.year} · Sem {c.semester} · Sec {c.section}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-slate-300 font-medium">Firebase Auth UID</span>
                <input
                  type="text"
                  value={editStuUid}
                  onChange={(e) => setEditStuUid(e.target.value)}
                  placeholder="Optional Auth UID"
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white font-mono"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-slate-300 font-medium">Reset Password (Optional)</span>
                <input
                  type="password"
                  minLength={6}
                  value={editStuPassword}
                  onChange={(e) => setEditStuPassword(e.target.value)}
                  placeholder="Leave blank to keep existing"
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white"
                />
              </label>
              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setEditingStu(null)}
                  className="flex-1 min-h-[42px] rounded-xl border border-slate-700 text-slate-300 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingStuEdit}
                  className="flex-1 min-h-[42px] rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  {savingStuEdit ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // Faculty mode
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Add Faculty Form */}
      <form
        onSubmit={(e) => void handleAddFaculty(e)}
        className="lg:col-span-4 rounded-2xl bg-[#111C33] border border-slate-800 p-5 space-y-3.5"
      >
        <h2 className="text-base font-semibold text-white flex items-center gap-2">
          <Plus className="w-4 h-4 text-blue-400" />
          Add New Faculty
        </h2>
        <label className="block space-y-1 text-xs">
          <span className="text-slate-300 font-medium">Faculty ID / Code</span>
          <input
            type="text"
            required
            value={facCode}
            onChange={(e) => setFacCode(e.target.value.toUpperCase())}
            placeholder="e.g., FAC002"
            className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white font-mono uppercase"
          />
        </label>
        <label className="block space-y-1 text-xs">
          <span className="text-slate-300 font-medium">Full Name</span>
          <input
            type="text"
            required
            value={facName}
            onChange={(e) => setFacName(e.target.value)}
            placeholder="Dr. Meera Nair"
            className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white"
          />
        </label>
        <label className="block space-y-1 text-xs">
          <span className="text-slate-300 font-medium">Email</span>
          <input
            type="email"
            required
            value={facEmail}
            onChange={(e) => setFacEmail(e.target.value)}
            placeholder="faculty@college.edu"
            className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white"
          />
        </label>
        <label className="block space-y-1 text-xs">
          <span className="text-slate-300 font-medium">Department</span>
          <select
            value={selectedFacDept}
            onChange={(e) => setFacDept(e.target.value)}
            className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white"
          >
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.departmentCode} · {d.departmentName}
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-1 text-xs">
          <span className="text-slate-300 font-medium">Portal Password (Optional)</span>
          <input
            type="password"
            minLength={6}
            value={facPassword}
            onChange={(e) => setFacPassword(e.target.value)}
            placeholder="Min 6 chars for Faculty ID login"
            className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white"
          />
        </label>
        <label className="block space-y-1 text-xs">
          <span className="text-slate-300 font-medium">Firebase Auth UID (Optional)</span>
          <input
            type="text"
            value={facUid}
            onChange={(e) => setFacUid(e.target.value)}
            placeholder="Link existing Auth UID"
            className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white font-mono"
          />
        </label>
        <button
          type="submit"
          disabled={addingFac || departments.length === 0}
          className="w-full min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
        >
          {addingFac ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          Add Faculty Member
        </button>
      </form>

      {/* Faculty List */}
      <div className="lg:col-span-8 rounded-2xl bg-[#111C33] border border-slate-800 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-blue-400" />
            Faculty Members ({filteredFaculty.length})
          </h2>
          <span className="text-xs text-slate-400">
            {faculty.filter((f) => f.status === 'INACTIVE').length} restricted
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, code, or UID..."
              className="w-full min-h-[38px] pl-9 pr-3 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white"
            />
          </div>
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="min-h-[38px] px-2.5 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white"
          >
            <option value="ALL">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.departmentCode}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE')}
            className="min-h-[38px] px-2.5 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white"
          >
            <option value="ALL">All Status</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Restricted</option>
          </select>
        </div>

        {filteredFaculty.length === 0 ? (
          <p className="text-xs text-slate-400 py-8 text-center">No matching faculty members found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-2.5 pr-3 font-medium">Code</th>
                  <th className="py-2.5 pr-3 font-medium">Faculty &amp; Dept</th>
                  <th className="py-2.5 pr-3 font-medium">Status</th>
                  <th className="py-2.5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredFaculty.map((fac) => {
                  const dept = departments.find((d) => d.id === fac.departmentId);
                  const isRestricted = fac.status !== 'ACTIVE';
                  return (
                    <tr key={fac.id}>
                      <td className="py-3 pr-3 font-mono text-white whitespace-nowrap">
                        {fac.facultyCode || fac.id}
                      </td>
                      <td className="py-3 pr-3">
                        <p className="font-medium text-white">{fac.fullName}</p>
                        <p className="text-[11px] text-slate-400">
                          {dept?.departmentCode || fac.departmentId}
                          {fac.uid ? ' · UID linked' : ' · No UID'}
                        </p>
                      </td>
                      <td className="py-3 pr-3">
                        <span
                          className={`font-semibold text-[11px] ${
                            isRestricted ? 'text-rose-400' : 'text-emerald-400'
                          }`}
                        >
                          {isRestricted ? 'RESTRICTED' : 'ACTIVE'}
                        </span>
                      </td>
                      <td className="py-3 text-right whitespace-nowrap space-x-1">
                        {onViewFacultyTimetable && (
                          <button
                            type="button"
                            onClick={() => onViewFacultyTimetable(fac.id)}
                            className="px-2 py-1 rounded-lg border border-blue-500/35 text-blue-300 hover:bg-blue-500/10 inline-flex items-center gap-1"
                            title="Manage Timetable"
                          >
                            <CalendarClock className="w-3 h-3" />
                            Timetable
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyId === fac.id}
                          onClick={() => void handleToggleFaculty(fac)}
                          title={isRestricted ? 'Activate Faculty' : 'Restrict Faculty'}
                          className={`px-2 py-1 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 ${
                            isRestricted
                              ? 'border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10'
                              : 'border-amber-500/40 text-amber-300 hover:bg-amber-500/10'
                          }`}
                        >
                          {isRestricted ? <UserCheck className="w-3 h-3" /> : <Ban className="w-3 h-3" />}
                          {isRestricted ? 'Activate' : 'Restrict'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingFac(fac);
                            setEditFacCode(fac.facultyCode || '');
                            setEditFacName(fac.fullName);
                            setEditFacEmail('');
                            setEditFacDept(fac.departmentId);
                            setEditFacUid(fac.uid || '');
                            setEditFacPassword('');
                          }}
                          className="px-2 py-1 rounded-lg border border-slate-700 text-slate-200 hover:bg-slate-800 inline-flex items-center gap-1"
                          title="Edit Faculty"
                        >
                          <Edit3 className="w-3 h-3" />
                          Edit
                        </button>
                        {confirmDeleteId === fac.id ? (
                          <span className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={busyId === fac.id}
                              onClick={() => void handleDeleteFaculty(fac)}
                              className="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-1.5 py-1 rounded-lg border border-slate-700 text-slate-400 text-[11px]"
                            >
                              No
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(fac.id)}
                            className="px-2 py-1 rounded-lg border border-rose-500/40 text-rose-300 hover:bg-rose-500/10 inline-flex items-center gap-1"
                            title="Delete Faculty"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit Faculty Modal */}
      {editingFac && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleSaveFacultyEdit(e)}
            className="w-full max-w-md rounded-2xl bg-[#0F192E] border border-slate-800 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Edit Faculty · {editingFac.facultyCode || editingFac.id}</h3>
              <button type="button" onClick={() => setEditingFac(null)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <label className="block space-y-1 text-xs">
              <span className="text-slate-300 font-medium">Faculty Code</span>
              <input
                type="text"
                value={editFacCode}
                onChange={(e) => setEditFacCode(e.target.value.toUpperCase())}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white font-mono uppercase"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-slate-300 font-medium">Full Name</span>
              <input
                type="text"
                required
                value={editFacName}
                onChange={(e) => setEditFacName(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-slate-300 font-medium">Department</span>
              <select
                value={editFacDept}
                onChange={(e) => setEditFacDept(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white"
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.departmentCode} · {d.departmentName}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-slate-300 font-medium">Update Email (Optional)</span>
              <input
                type="email"
                value={editFacEmail}
                onChange={(e) => setEditFacEmail(e.target.value)}
                placeholder="Leave blank to keep existing"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-slate-300 font-medium">Firebase Auth UID</span>
              <input
                type="text"
                value={editFacUid}
                onChange={(e) => setEditFacUid(e.target.value)}
                placeholder="Optional Auth UID"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white font-mono"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-slate-300 font-medium">Reset Password (Optional)</span>
              <input
                type="password"
                minLength={6}
                value={editFacPassword}
                onChange={(e) => setEditFacPassword(e.target.value)}
                placeholder="Leave blank to keep existing"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white"
              />
            </label>
            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={() => setEditingFac(null)}
                className="flex-1 min-h-[42px] rounded-xl border border-slate-700 text-slate-300 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingFacEdit}
                className="flex-1 min-h-[42px] rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                {savingFacEdit ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
