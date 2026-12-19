import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  Database,
  Download,
  GraduationCap,
  LayoutDashboard,
  Loader2,
  RefreshCw,
  Users,
  X,
} from 'lucide-react';
import { AdminAcademicsSection } from '../components/admin/AdminAcademicsSection';
import { AdminUsersSection } from '../components/admin/AdminUsersSection';
import { useAuth } from '../context/AuthContext';
import {
  initializeCampusCatalog,
  listAllAttendanceRecords,
  listAttendanceSessions,
  listClassrooms,
  listClasses,
  listDepartments,
  listFaculty,
  listStudents,
  listSubjects,
  listTimetable,
} from '../services/firestoreService';
import type {
  ClassSection,
  Classroom,
  Department,
  FacultyMember,
  StudentRecord,
  SubjectRecord,
  TimetableSlot,
} from '../types/attendance';

type AdminTab = 'overview' | 'students' | 'faculty' | 'timetable' | 'campus';

function csvCell(val: unknown): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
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

export function AdminDashboard() {
  const { user, serverTime, refreshServerTime } = useAuth();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [selectedFacForTt, setSelectedFacForTt] = useState<string>('ALL');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [departments, setDepartments] = useState<Department[]>([]);
  const [classes, setClasses] = useState<ClassSection[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [faculty, setFaculty] = useState<FacultyMember[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
  const [timetable, setTimetable] = useState<TimetableSlot[]>([]);

  const [initializingCatalog, setInitializingCatalog] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);

  const loadAll = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    else setRefreshing(true);
    setError(null);
    try {
      const [
        deptList,
        clsList,
        roomList,
        facList,
        stuList,
        subList,
        ttList,
      ] = await Promise.all([
        listDepartments(),
        listClasses(),
        listClassrooms(),
        listFaculty(),
        listStudents(),
        listSubjects(),
        listTimetable(),
      ]);

      setDepartments(deptList);
      setClasses(clsList);
      setClassrooms(roomList);
      setFaculty(facList);
      setStudents(stuList);
      setSubjects(subList);
      setTimetable(ttList);
    } catch (err) {
      setError(formatErr(err, 'Failed to load admin console data.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadAll(true);
  }, [loadAll]);

  const showMessage = useCallback((msg: string) => {
    setError(null);
    setMessage(msg);
  }, []);

  const showError = useCallback((msg: string) => {
    setMessage(null);
    setError(msg);
  }, []);

  const stats = useMemo(() => {
    const activeStudents = students.filter((s) => s.status === 'ACTIVE').length;
    const restrictedStudents = students.length - activeStudents;
    const activeFaculty = faculty.filter((f) => f.status === 'ACTIVE').length;
    const restrictedFaculty = faculty.length - activeFaculty;
    return {
      activeStudents,
      restrictedStudents,
      activeFaculty,
      restrictedFaculty,
    };
  }, [students, faculty]);

  const handleInitCatalog = async () => {
    if (!user) return;
    setInitializingCatalog(true);
    setError(null);
    setMessage(null);
    try {
      const res = await initializeCampusCatalog(user.uid, user.email || '');
      showMessage(
        `Starter campus catalog ready: ${res.createdCount} created, ${res.existingCount} already existed.`,
      );
      await loadAll(false);
    } catch (err) {
      showError(formatErr(err, 'Failed to initialize campus catalog.'));
    } finally {
      setInitializingCatalog(false);
    }
  };

  const handleExportCsv = async () => {
    setExportingCsv(true);
    setError(null);
    try {
      const [records, sessionList] = await Promise.all([
        listAllAttendanceRecords(),
        listAttendanceSessions(),
      ]);
      if (records.length === 0) {
        showMessage('No attendance records exist yet to export.');
        return;
      }

      const stuMap = new Map(students.map((s) => [s.id, s]));
      const subMap = new Map(subjects.map((s) => [s.id, s]));
      const clsMap = new Map(classes.map((c) => [c.id, c]));
      const sessMap = new Map(sessionList.map((s) => [s.id, s]));

      const header = [
        'Record ID',
        'Session Date',
        'Start Time',
        'End Time',
        'USN',
        'Student Name',
        'Class',
        'Subject Code',
        'Subject Name',
        'Status',
        'Verification',
        'Distance (m)',
        'GPS Accuracy (m)',
        'Correction Reason',
      ];

      const rows = records.map((r) => {
        const stu = stuMap.get(r.studentId);
        const sub = subMap.get(r.subjectId);
        const cls = clsMap.get(r.classId);
        const sess = sessMap.get(r.sessionId);
        const clsLabel = cls ? `Y${cls.year} S${cls.semester} ${cls.section}` : r.classId;
        return [
          r.id,
          sess?.sessionDate ?? '',
          sess?.startTime ?? '',
          sess?.endTime ?? '',
          stu?.usn ?? r.studentId,
          stu?.fullName ?? '',
          clsLabel,
          sub?.subjectCode ?? r.subjectId,
          sub?.subjectName ?? '',
          r.status,
          r.verificationStatus,
          r.distanceFromClassroomMeters ?? '',
          r.gpsAccuracyMeters ?? '',
          r.correctionReason ?? '',
        ]
          .map(csvCell)
          .join(',');
      });

      const csv = [header.map(csvCell).join(','), ...rows].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vericampus-attendance-${serverTime?.date || 'export'}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showMessage(`Exported ${records.length} attendance records to CSV.`);
    } catch (err) {
      showError(formatErr(err, 'Failed to export attendance CSV.'));
    } finally {
      setExportingCsv(false);
    }
  };

  const navItems: { id: AdminTab; label: string; icon: typeof LayoutDashboard; count?: number }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'students', label: 'Students', icon: GraduationCap, count: students.length },
    { id: 'faculty', label: 'Faculty', icon: Users, count: faculty.length },
    { id: 'timetable', label: 'Subjects & Timetable', icon: CalendarClock, count: timetable.length },
    { id: 'campus', label: 'Campus & Geofences', icon: Building2, count: classrooms.length },
  ];

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center gap-3 text-sm text-slate-300">
        <Loader2 className="w-6 h-6 animate-spin text-blue-400" />
        <span>Loading VeriCampus Admin Console...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl bg-[#111C33] border border-slate-800 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-blue-400 font-medium">
            <span>Administrator Control Panel</span>
            {serverTime && (
              <>
                <span className="text-slate-600">·</span>
                <span className="inline-flex items-center gap-1 text-slate-300 font-mono">
                  <Clock className="w-3.5 h-3.5 text-blue-400" />
                  {serverTime.date} {serverTime.timeWithSeconds} IST
                </span>
              </>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            VeriCampus Admin Console
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Manage students, faculty, access restrictions, subjects, faculty timetables, and classroom geofences across all portals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={refreshing}
            onClick={() => {
              void refreshServerTime();
              void loadAll(false);
            }}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 disabled:opacity-60 text-slate-200 text-xs font-medium inline-flex items-center gap-2 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh Data
          </button>
          <button
            type="button"
            disabled={exportingCsv}
            onClick={() => void handleExportCsv()}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors"
          >
            {exportingCsv ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            Export All CSV
          </button>
        </div>
      </div>

      {/* Feedback banners */}
      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs sm:text-sm text-rose-200 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <p>{error}</p>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Dismiss error"
            className="text-rose-300 hover:text-white shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {message && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/35 text-xs sm:text-sm text-emerald-200 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <p>{message}</p>
          </div>
          <button
            type="button"
            onClick={() => setMessage(null)}
            aria-label="Dismiss message"
            className="text-emerald-300 hover:text-white shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <nav
        aria-label="Admin console sections"
        className="flex flex-wrap gap-2 border-b border-slate-800 pb-3"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
                active
                  ? 'bg-blue-600 text-white'
                  : 'bg-[#111C33] border border-slate-800 text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
              {typeof item.count === 'number' && (
                <span
                  className={`font-mono text-[11px] ${
                    active ? 'text-blue-100' : 'text-slate-400'
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Active Section */}
      {tab === 'overview' && (
        <div className="space-y-6">
          {/* KPI Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-[#111C33] border border-slate-800 p-5 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Students</span>
                <GraduationCap className="w-4 h-4 text-blue-400" />
              </div>
              <p className="text-3xl font-bold text-white font-mono">{students.length}</p>
              <p className="text-xs text-slate-400">
                <span className="text-emerald-400 font-medium">{stats.activeStudents} active</span>
                {stats.restrictedStudents > 0 && (
                  <>
                    {' · '}
                    <span className="text-rose-400 font-medium">
                      {stats.restrictedStudents} restricted
                    </span>
                  </>
                )}
              </p>
            </div>

            <div className="rounded-2xl bg-[#111C33] border border-slate-800 p-5 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Faculty</span>
                <Users className="w-4 h-4 text-blue-400" />
              </div>
              <p className="text-3xl font-bold text-white font-mono">{faculty.length}</p>
              <p className="text-xs text-slate-400">
                <span className="text-emerald-400 font-medium">{stats.activeFaculty} active</span>
                {stats.restrictedFaculty > 0 && (
                  <>
                    {' · '}
                    <span className="text-rose-400 font-medium">
                      {stats.restrictedFaculty} restricted
                    </span>
                  </>
                )}
              </p>
            </div>

            <div className="rounded-2xl bg-[#111C33] border border-slate-800 p-5 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Subjects &amp; Timetable</span>
                <CalendarClock className="w-4 h-4 text-blue-400" />
              </div>
              <p className="text-3xl font-bold text-white font-mono">{subjects.length}</p>
              <p className="text-xs text-slate-400">
                {timetable.length} periods · {classrooms.length} classrooms
              </p>
            </div>

            <div className="rounded-2xl bg-[#111C33] border border-slate-800 p-5 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Campus Setup</span>
                <Building2 className="w-4 h-4 text-blue-400" />
              </div>
              <p className="text-3xl font-bold text-white font-mono">{classrooms.length}</p>
              <p className="text-xs text-slate-400">
                {departments.length} departments · {classes.length} classes
              </p>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="rounded-2xl bg-[#111C33] border border-slate-800 p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <Database className="w-4 h-4 text-blue-400" />
                Campus Setup &amp; Quick Navigation
              </h2>
              <p className="text-xs text-slate-400">
                Populate starter department, class section, classrooms, faculty, and subjects if setting up a fresh database, or jump directly to manage any module.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={initializingCatalog}
                onClick={() => void handleInitCatalog()}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 disabled:opacity-60 text-slate-200 text-xs font-medium inline-flex items-center gap-2 transition-colors"
              >
                {initializingCatalog && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Initialize Starter Catalog
              </button>
              <button
                type="button"
                onClick={() => setTab('students')}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-medium"
              >
                Manage Students
              </button>
              <button
                type="button"
                onClick={() => setTab('faculty')}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-medium"
              >
                Manage Faculty
              </button>
              <button
                type="button"
                onClick={() => setTab('timetable')}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-medium"
              >
                Manage Timetables
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === 'students' && (
        <AdminUsersSection
          mode="students"
          departments={departments}
          classes={classes}
          students={students}
          faculty={faculty}
          onRefresh={() => loadAll(false)}
          onMessage={showMessage}
          onError={showError}
        />
      )}

      {tab === 'faculty' && (
        <AdminUsersSection
          mode="faculty"
          departments={departments}
          classes={classes}
          students={students}
          faculty={faculty}
          onRefresh={() => loadAll(false)}
          onMessage={showMessage}
          onError={showError}
          onViewFacultyTimetable={(facId) => {
            setSelectedFacForTt(facId);
            setTab('timetable');
          }}
        />
      )}

      {tab === 'timetable' && (
        <AdminAcademicsSection
          key={selectedFacForTt}
          mode="timetable"
          departments={departments}
          classes={classes}
          classrooms={classrooms}
          faculty={faculty}
          subjects={subjects}
          timetable={timetable}
          initialFacultyFilter={selectedFacForTt}
          onRefresh={() => loadAll(false)}
          onMessage={showMessage}
          onError={showError}
        />
      )}

      {tab === 'campus' && (
        <AdminAcademicsSection
          mode="campus"
          departments={departments}
          classes={classes}
          classrooms={classrooms}
          faculty={faculty}
          subjects={subjects}
          timetable={timetable}
          onRefresh={() => loadAll(false)}
          onMessage={showMessage}
          onError={showError}
        />
      )}
    </div>
  );
}
