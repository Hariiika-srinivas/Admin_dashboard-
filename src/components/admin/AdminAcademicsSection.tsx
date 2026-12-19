import { useMemo, useState } from 'react';
import {
  BookOpen,
  Building2,
  CalendarClock,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Loader2,
  LocateFixed,
  MapPin,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  createClassSection,
  createClassroom,
  createDepartment,
  createSubject,
  createTimetableSlot,
  deleteClassSection,
  deleteClassroom,
  deleteDepartment,
  deleteSubject,
  deleteTimetableSlot,
  updateClassroomGeofence,
  updateSubject,
  updateTimetableSlot,
} from '../../services/firestoreService';
import {
  buildOpenStreetMapLink,
  getFreshGpsReading,
} from '../../services/geoService';
import type {
  ClassSection,
  Classroom,
  Department,
  FacultyMember,
  SubjectRecord,
  TimetableSlot,
} from '../../types/attendance';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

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

interface TimetableProps {
  mode: 'timetable' | 'campus';
  departments: Department[];
  classes: ClassSection[];
  classrooms: Classroom[];
  faculty: FacultyMember[];
  subjects: SubjectRecord[];
  timetable: TimetableSlot[];
  initialFacultyFilter?: string;
  onRefresh: () => Promise<void>;
  onMessage: (msg: string) => void;
  onError: (msg: string) => void;
}

export function AdminAcademicsSection({
  mode,
  departments,
  classes,
  classrooms,
  faculty,
  subjects,
  timetable,
  initialFacultyFilter = 'ALL',
  onRefresh,
  onMessage,
  onError,
}: TimetableProps) {
  // Subjects state
  const [subName, setSubName] = useState('');
  const [subCode, setSubCode] = useState('');
  const [subFacId, setSubFacId] = useState(faculty[0]?.id || '');
  const [subClassId, setSubClassId] = useState(classes[0]?.id || '');
  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [savingSub, setSavingSub] = useState(false);

  // Timetable state
  const [ttSubjectId, setTtSubjectId] = useState(subjects[0]?.id || '');
  const [ttFacultyId, setTtFacultyId] = useState('');
  const [ttClassroomId, setTtClassroomId] = useState(classrooms[0]?.id || '');
  const [ttDay, setTtDay] = useState(1);
  const [ttStart, setTtStart] = useState('09:00');
  const [ttEnd, setTtEnd] = useState('09:50');
  const [editingTtId, setEditingTtId] = useState<string | null>(null);
  const [savingTt, setSavingTt] = useState(false);
  const [ttFilterFac, setTtFilterFac] = useState(initialFacultyFilter || 'ALL');
  const [ttFilterClass, setTtFilterClass] = useState('ALL');
  const [ttFilterDay, setTtFilterDay] = useState('ALL');

  // Campus: Departments
  const [deptName, setDeptName] = useState('');
  const [deptCode, setDeptCode] = useState('');
  const [savingDept, setSavingDept] = useState(false);

  // Campus: Classes
  const [clsDeptId, setClsDeptId] = useState(departments[0]?.id || '');
  const [clsYear, setClsYear] = useState(3);
  const [clsSem, setClsSem] = useState(5);
  const [clsSection, setClsSection] = useState('A');
  const [savingCls, setSavingCls] = useState(false);

  // Campus: Classrooms & GPS Geofences
  const [roomName, setRoomName] = useState('');
  const [buildingName, setBuildingName] = useState('');
  const [floor, setFloor] = useState('First Floor');
  const [roomDeptId, setRoomDeptId] = useState('');
  const [roomClassId, setRoomClassId] = useState('');
  const [lat, setLat] = useState('15.139400');
  const [lng, setLng] = useState('76.921400');
  const [radius, setRadius] = useState('50');
  const [maxAcc, setMaxAcc] = useState('50');
  const [roomStatus, setRoomStatus] = useState<'ACTIVE' | 'MAINTENANCE' | 'INACTIVE'>('ACTIVE');
  const [editingRoomId, setEditingRoomId] = useState<string | null>(null);
  const [savingRoom, setSavingRoom] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const filteredTimetable = useMemo(() => {
    return timetable
      .filter((t) => {
        if (ttFilterFac !== 'ALL' && t.facultyId !== ttFilterFac) return false;
        if (ttFilterClass !== 'ALL' && t.classId !== ttFilterClass) return false;
        if (ttFilterDay !== 'ALL' && String(t.dayOfWeek) !== ttFilterDay) return false;
        return true;
      })
      .sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime));
  }, [timetable, ttFilterFac, ttFilterClass, ttFilterDay]);

  const activeSubFacId = subFacId || faculty[0]?.id || '';
  const activeSubClassId = subClassId || classes[0]?.id || '';
  const activeTtSubId = ttSubjectId || subjects[0]?.id || '';
  const activeTtRoomId = ttClassroomId || classrooms[0]?.id || '';

  const handleSaveSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSubFacId || !activeSubClassId) {
      onError('Create at least one Faculty member and Class Section first.');
      return;
    }
    setSavingSub(true);
    try {
      if (editingSubId) {
        await updateSubject(editingSubId, {
          subjectName: subName,
          subjectCode: subCode,
          facultyId: activeSubFacId,
          classId: activeSubClassId,
        });
        onMessage(`Updated subject ${subCode.toUpperCase()}.`);
      } else {
        await createSubject({
          subjectName: subName,
          subjectCode: subCode,
          facultyId: activeSubFacId,
          classId: activeSubClassId,
        });
        onMessage(`Created subject ${subCode.toUpperCase()}.`);
      }
      setSubName('');
      setSubCode('');
      setEditingSubId(null);
      await onRefresh();
    } catch (err) {
      onError(formatErr(err, 'Could not save subject.'));
    } finally {
      setSavingSub(false);
    }
  };

  const handleSaveTimetable = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosenSub = subjects.find((s) => s.id === activeTtSubId);
    if (!chosenSub || !activeTtRoomId) {
      onError('Select both a subject and classroom.');
      return;
    }
    const chosenFacultyId = ttFacultyId || chosenSub.facultyId;
    setSavingTt(true);
    try {
      if (editingTtId) {
        await updateTimetableSlot(editingTtId, {
          subjectId: chosenSub.id,
          classroomId: activeTtRoomId,
          facultyId: chosenFacultyId,
          classId: chosenSub.classId,
          dayOfWeek: ttDay,
          startTime: ttStart,
          endTime: ttEnd,
        });
        onMessage('Updated timetable period.');
      } else {
        await createTimetableSlot({
          subjectId: chosenSub.id,
          classroomId: activeTtRoomId,
          facultyId: chosenFacultyId,
          classId: chosenSub.classId,
          dayOfWeek: ttDay,
          startTime: ttStart,
          endTime: ttEnd,
        });
        onMessage('Added timetable period for faculty.');
      }
      setEditingTtId(null);
      setTtFacultyId('');
      await onRefresh();
    } catch (err) {
      onError(formatErr(err, 'Could not save timetable period.'));
    } finally {
      setSavingTt(false);
    }
  };

  const handleCaptureGps = async () => {
    setLocatingGps(true);
    try {
      const reading = await getFreshGpsReading(15_000);
      setLat(reading.latitude.toFixed(6));
      setLng(reading.longitude.toFixed(6));
      onMessage(`Captured current GPS coordinates (±${Math.round(reading.accuracy)}m accuracy).`);
    } catch (err) {
      onError(formatErr(err, 'Could not read current GPS coordinates.'));
    } finally {
      setLocatingGps(false);
    }
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRoom(true);
    try {
      const payload = {
        roomName,
        buildingName,
        floor,
        departmentId: roomDeptId || undefined,
        classId: roomClassId || undefined,
        latitude: Number(lat),
        longitude: Number(lng),
        allowedRadiusMeters: Number(radius),
        maxGpsAccuracyMeters: Number(maxAcc),
        status: roomStatus,
      };
      if (editingRoomId) {
        await updateClassroomGeofence(editingRoomId, payload);
        onMessage(`Updated GPS geofence for ${roomName.toUpperCase()}.`);
      } else {
        await createClassroom(payload);
        onMessage(`Added classroom ${roomName.toUpperCase()} with GPS geofence.`);
      }
      setRoomName('');
      setBuildingName('');
      setEditingRoomId(null);
      await onRefresh();
    } catch (err) {
      onError(formatErr(err, 'Could not save classroom geofence.'));
    } finally {
      setSavingRoom(false);
    }
  };

  if (mode === 'timetable') {
    return (
      <div className="space-y-6">
        {/* Subjects Management */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={(e) => void handleSaveSubject(e)}
            className="lg:col-span-4 rounded-2xl bg-[#111C33] border border-slate-800 p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-blue-400" />
                {editingSubId ? 'Edit Subject' : 'Add Subject'}
              </h2>
              {editingSubId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingSubId(null);
                    setSubName('');
                    setSubCode('');
                  }}
                  className="text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <label className="block space-y-1 text-xs">
              <span className="text-slate-300 font-medium">Subject Name</span>
              <input
                type="text"
                required
                value={subName}
                onChange={(e) => setSubName(e.target.value)}
                placeholder="e.g., Operating Systems"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-slate-300 font-medium">Subject Code</span>
              <input
                type="text"
                required
                value={subCode}
                onChange={(e) => setSubCode(e.target.value.toUpperCase())}
                placeholder="e.g., CS502"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white font-mono uppercase"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-slate-300 font-medium">Assign Faculty</span>
              <select
                value={activeSubFacId}
                onChange={(e) => setSubFacId(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white"
              >
                {faculty.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.fullName} ({f.facultyCode || f.id})
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-slate-300 font-medium">Class / Section</span>
              <select
                value={activeSubClassId}
                onChange={(e) => setSubClassId(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    Year {c.year} · Sem {c.semester} · Sec {c.section}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="submit"
              disabled={savingSub || faculty.length === 0 || classes.length === 0}
              className="w-full min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
            >
              {savingSub ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              {editingSubId ? 'Update Subject' : 'Create Subject'}
            </button>
          </form>

          <div className="lg:col-span-8 rounded-2xl bg-[#111C33] border border-slate-800 p-5 space-y-4">
            <h2 className="text-base font-semibold text-white">
              Subjects &amp; Faculty Assignments ({subjects.length})
            </h2>
            {subjects.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">No subjects created yet.</p>
            ) : (
              <div className="divide-y divide-slate-800 text-xs max-h-72 overflow-y-auto">
                {subjects.map((sub) => {
                  const fac = faculty.find((f) => f.id === sub.facultyId);
                  const cls = classes.find((c) => c.id === sub.classId);
                  return (
                    <div key={sub.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-white">
                          {sub.subjectName}{' '}
                          <span className="font-mono text-blue-300">({sub.subjectCode})</span>
                        </p>
                        <p className="text-slate-400 mt-0.5">
                          Faculty: <span className="text-slate-200">{fac?.fullName || sub.facultyId}</span> ·{' '}
                          {cls ? `Sem ${cls.semester} Sec ${cls.section}` : sub.classId}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSubId(sub.id);
                            setSubName(sub.subjectName);
                            setSubCode(sub.subjectCode);
                            setSubFacId(sub.facultyId);
                            setSubClassId(sub.classId);
                          }}
                          className="px-2.5 py-1 rounded-lg border border-slate-700 text-slate-200 hover:bg-slate-800 inline-flex items-center gap-1"
                        >
                          <Edit3 className="w-3 h-3" />
                          Edit
                        </button>
                        {confirmDelete === `sub:${sub.id}` ? (
                          <span className="inline-flex gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                void deleteSubject(sub.id)
                                  .then(() => {
                                    setConfirmDelete(null);
                                    onMessage(`Deleted subject ${sub.subjectCode}.`);
                                    return onRefresh();
                                  })
                                  .catch((err) => onError(formatErr(err, 'Could not delete subject.')))
                              }
                              className="px-2 py-1 rounded-lg bg-rose-600 text-white font-semibold"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(null)}
                              className="px-1.5 py-1 rounded-lg border border-slate-700 text-slate-400"
                            >
                              No
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(`sub:${sub.id}`)}
                            className="px-2 py-1 rounded-lg border border-rose-500/40 text-rose-300 hover:bg-rose-500/10"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Faculty Timetable Manager */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={(e) => void handleSaveTimetable(e)}
            className="lg:col-span-4 rounded-2xl bg-[#111C33] border border-slate-800 p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-blue-400" />
                {editingTtId ? 'Edit Period' : 'Add Timetable Period'}
              </h2>
              {editingTtId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingTtId(null);
                    setTtFacultyId('');
                  }}
                  className="text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <label className="block space-y-1 text-xs">
              <span className="text-slate-300 font-medium">Subject</span>
              <select
                value={activeTtSubId}
                onChange={(e) => {
                  const id = e.target.value;
                  setTtSubjectId(id);
                  const found = subjects.find((s) => s.id === id);
                  if (found) setTtFacultyId(found.facultyId);
                }}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white"
              >
                {subjects.map((s) => {
                  const cls = classes.find((c) => c.id === s.classId);
                  return (
                    <option key={s.id} value={s.id}>
                      {s.subjectCode} · {s.subjectName} {cls ? `(Sem ${cls.semester} ${cls.section})` : ''}
                    </option>
                  );
                })}
              </select>
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-slate-300 font-medium">Faculty (defaults to subject owner)</span>
              <select
                value={ttFacultyId || subjects.find((s) => s.id === activeTtSubId)?.facultyId || ''}
                onChange={(e) => setTtFacultyId(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white"
              >
                {faculty.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.fullName} ({f.facultyCode || f.id})
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-slate-300 font-medium">Classroom</span>
              <select
                value={activeTtRoomId}
                onChange={(e) => setTtClassroomId(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white"
              >
                {classrooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.roomName} · {r.floor}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-slate-300 font-medium">Day of Week</span>
              <select
                value={ttDay}
                onChange={(e) => setTtDay(Number(e.target.value))}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white"
              >
                {DAYS.map((d, idx) => (
                  <option key={d} value={idx}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1 text-xs">
                <span className="text-slate-300 font-medium">Start Time</span>
                <input
                  type="time"
                  required
                  value={ttStart}
                  onChange={(e) => setTtStart(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white font-mono"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-slate-300 font-medium">End Time</span>
                <input
                  type="time"
                  required
                  value={ttEnd}
                  onChange={(e) => setTtEnd(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white font-mono"
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={savingTt || subjects.length === 0 || classrooms.length === 0}
              className="w-full min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
            >
              {savingTt ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              {editingTtId ? 'Update Period' : 'Schedule Period'}
            </button>
          </form>

          <div className="lg:col-span-8 rounded-2xl bg-[#111C33] border border-slate-800 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-white">
                Faculty Timetable ({filteredTimetable.length})
              </h2>
              <div className="flex flex-wrap gap-2">
                <select
                  value={ttFilterFac}
                  onChange={(e) => setTtFilterFac(e.target.value)}
                  className="min-h-[34px] px-2.5 rounded-lg bg-[#0B1325] border border-slate-700 text-xs text-white"
                >
                  <option value="ALL">All Faculty</option>
                  {faculty.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.fullName}
                    </option>
                  ))}
                </select>
                <select
                  value={ttFilterClass}
                  onChange={(e) => setTtFilterClass(e.target.value)}
                  className="min-h-[34px] px-2.5 rounded-lg bg-[#0B1325] border border-slate-700 text-xs text-white"
                >
                  <option value="ALL">All Classes</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      Sem {c.semester} Sec {c.section}
                    </option>
                  ))}
                </select>
                <select
                  value={ttFilterDay}
                  onChange={(e) => setTtFilterDay(e.target.value)}
                  className="min-h-[34px] px-2.5 rounded-lg bg-[#0B1325] border border-slate-700 text-xs text-white"
                >
                  <option value="ALL">All Days</option>
                  {DAYS.map((d, idx) => (
                    <option key={d} value={String(idx)}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {filteredTimetable.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">No timetable periods match your filter.</p>
            ) : (
              <div className="divide-y divide-slate-800 text-xs max-h-96 overflow-y-auto">
                {filteredTimetable.map((slot) => {
                  const sub = subjects.find((s) => s.id === slot.subjectId);
                  const fac = faculty.find((f) => f.id === slot.facultyId);
                  const rm = classrooms.find((r) => r.id === slot.classroomId);
                  const cls = classes.find((c) => c.id === slot.classId);
                  return (
                    <div key={slot.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-white">
                          {DAYS[slot.dayOfWeek]} · {sub?.subjectName || slot.subjectId}{' '}
                          <span className="font-mono text-blue-300">({sub?.subjectCode || ''})</span>
                        </p>
                        <p className="text-slate-400 font-mono text-[11px] mt-0.5">
                          {slot.startTime}–{slot.endTime} IST · Room {rm?.roomName || slot.classroomId} ·{' '}
                          {cls ? `Sem ${cls.semester} ${cls.section}` : slot.classId} ·{' '}
                          <span className="text-slate-200 font-sans">{fac?.fullName || slot.facultyId}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTtId(slot.id);
                            setTtSubjectId(slot.subjectId);
                            setTtFacultyId(slot.facultyId);
                            setTtClassroomId(slot.classroomId);
                            setTtDay(slot.dayOfWeek);
                            setTtStart(slot.startTime);
                            setTtEnd(slot.endTime);
                          }}
                          className="px-2.5 py-1 rounded-lg border border-slate-700 text-slate-200 hover:bg-slate-800 inline-flex items-center gap-1"
                        >
                          <Edit3 className="w-3 h-3" />
                          Edit
                        </button>
                        {confirmDelete === `tt:${slot.id}` ? (
                          <span className="inline-flex gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                void deleteTimetableSlot(slot.id)
                                  .then(() => {
                                    setConfirmDelete(null);
                                    onMessage('Deleted timetable period.');
                                    return onRefresh();
                                  })
                                  .catch((err) => onError(formatErr(err, 'Could not delete period.')))
                              }
                              className="px-2 py-1 rounded-lg bg-rose-600 text-white font-semibold"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(null)}
                              className="px-1.5 py-1 rounded-lg border border-slate-700 text-slate-400"
                            >
                              No
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(`tt:${slot.id}`)}
                            className="px-2 py-1 rounded-lg border border-rose-500/40 text-rose-300 hover:bg-rose-500/10"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Campus mode: Departments, Classes, Classrooms & GPS Geofences
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Departments */}
        <div className="rounded-2xl bg-[#111C33] border border-slate-800 p-5 space-y-4">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Building2 className="w-4 h-4 text-blue-400" />
            Departments ({departments.length})
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSavingDept(true);
              void createDepartment({ departmentName: deptName, departmentCode: deptCode })
                .then(() => {
                  setDeptName('');
                  setDeptCode('');
                  onMessage('Department created.');
                  return onRefresh();
                })
                .catch((err) => onError(formatErr(err, 'Could not create department.')))
                .finally(() => setSavingDept(false));
            }}
            className="flex flex-wrap gap-2"
          >
            <input
              type="text"
              required
              value={deptCode}
              onChange={(e) => setDeptCode(e.target.value.toUpperCase())}
              placeholder="Code (CSE)"
              className="w-28 min-h-[40px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white font-mono uppercase"
            />
            <input
              type="text"
              required
              value={deptName}
              onChange={(e) => setDeptName(e.target.value)}
              placeholder="Department full name"
              className="flex-1 min-w-[140px] min-h-[40px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white"
            />
            <button
              type="submit"
              disabled={savingDept}
              className="min-h-[40px] px-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
            >
              Add
            </button>
          </form>
          <div className="divide-y divide-slate-800 text-xs max-h-48 overflow-y-auto">
            {departments.map((d) => (
              <div key={d.id} className="py-2.5 flex items-center justify-between gap-2">
                <span>
                  <strong className="font-mono text-blue-300">{d.departmentCode}</strong> · {d.departmentName}
                </span>
                {confirmDelete === `dept:${d.id}` ? (
                  <span className="inline-flex gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        void deleteDepartment(d.id)
                          .then(() => {
                            setConfirmDelete(null);
                            onMessage(`Deleted department ${d.departmentCode}.`);
                            return onRefresh();
                          })
                          .catch((err) => onError(formatErr(err, 'Could not delete department.')))
                      }
                      className="px-2 py-1 rounded bg-rose-600 text-white font-semibold"
                    >
                      Confirm
                    </button>
                    <button type="button" onClick={() => setConfirmDelete(null)} className="px-1.5 py-1 text-slate-400">
                      No
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(`dept:${d.id}`)}
                    className="p-1 rounded text-rose-300 hover:bg-rose-500/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Classes */}
        <div className="rounded-2xl bg-[#111C33] border border-slate-800 p-5 space-y-4">
          <h2 className="text-base font-semibold text-white">
            Class Sections ({classes.length})
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const targetDept = clsDeptId || departments[0]?.id || '';
              setSavingCls(true);
              void createClassSection({
                departmentId: targetDept,
                year: clsYear,
                semester: clsSem,
                section: clsSection,
              })
                .then(() => {
                  onMessage('Class section created.');
                  return onRefresh();
                })
                .catch((err) => onError(formatErr(err, 'Could not create class section.')))
                .finally(() => setSavingCls(false));
            }}
            className="grid grid-cols-2 sm:grid-cols-5 gap-2"
          >
            <select
              value={clsDeptId || departments[0]?.id || ''}
              onChange={(e) => setClsDeptId(e.target.value)}
              className="col-span-2 sm:col-span-1 min-h-[40px] px-2 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white"
            >
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.departmentCode}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              max={6}
              value={clsYear}
              onChange={(e) => setClsYear(Number(e.target.value))}
              aria-label="Year"
              className="min-h-[40px] px-2.5 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white font-mono"
            />
            <input
              type="number"
              min={1}
              max={12}
              value={clsSem}
              onChange={(e) => setClsSem(Number(e.target.value))}
              aria-label="Semester"
              className="min-h-[40px] px-2.5 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white font-mono"
            />
            <input
              type="text"
              required
              value={clsSection}
              onChange={(e) => setClsSection(e.target.value.toUpperCase())}
              placeholder="Sec"
              className="min-h-[40px] px-2.5 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white font-mono uppercase"
            />
            <button
              type="submit"
              disabled={savingCls || departments.length === 0}
              className="col-span-2 sm:col-span-1 min-h-[40px] px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
            >
              Add
            </button>
          </form>
          <div className="divide-y divide-slate-800 text-xs max-h-48 overflow-y-auto">
            {classes.map((c) => {
              const dept = departments.find((d) => d.id === c.departmentId);
              return (
                <div key={c.id} className="py-2.5 flex items-center justify-between gap-2">
                  <span>
                    <strong className="text-white">{dept?.departmentCode || c.departmentId}</strong> · Year {c.year} · Sem {c.semester} · Sec {c.section}
                  </span>
                  {confirmDelete === `cls:${c.id}` ? (
                    <span className="inline-flex gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          void deleteClassSection(c.id)
                            .then(() => {
                              setConfirmDelete(null);
                              onMessage('Deleted class section.');
                              return onRefresh();
                            })
                            .catch((err) => onError(formatErr(err, 'Could not delete class.')))
                        }
                        className="px-2 py-1 rounded bg-rose-600 text-white font-semibold"
                      >
                        Confirm
                      </button>
                      <button type="button" onClick={() => setConfirmDelete(null)} className="px-1.5 py-1 text-slate-400">
                        No
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(`cls:${c.id}`)}
                      className="p-1 rounded text-rose-300 hover:bg-rose-500/10"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Classrooms & GPS Geofencing */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={(e) => void handleSaveRoom(e)}
          className="lg:col-span-5 rounded-2xl bg-[#111C33] border border-slate-800 p-5 space-y-3.5"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <MapPin className="w-4 h-4 text-blue-400" />
              {editingRoomId ? 'Edit Classroom Geofence' : 'Add Classroom Geofence'}
            </h2>
            {editingRoomId && (
              <button
                type="button"
                onClick={() => {
                  setEditingRoomId(null);
                  setRoomName('');
                  setBuildingName('');
                }}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="block space-y-1 text-xs">
              <span className="text-slate-300 font-medium">Room Name</span>
              <input
                type="text"
                required
                value={roomName}
                onChange={(e) => setRoomName(e.target.value.toUpperCase())}
                placeholder="CSE-301"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white font-mono uppercase"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-slate-300 font-medium">Building</span>
              <input
                type="text"
                value={buildingName}
                onChange={(e) => setBuildingName(e.target.value)}
                placeholder="Academic Block"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="block space-y-1 text-xs">
              <span className="text-slate-300 font-medium">Floor</span>
              <input
                type="text"
                required
                value={floor}
                onChange={(e) => setFloor(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-slate-300 font-medium">Status</span>
              <select
                value={roomStatus}
                onChange={(e) => setRoomStatus(e.target.value as 'ACTIVE' | 'MAINTENANCE' | 'INACTIVE')}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white"
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="MAINTENANCE">MAINTENANCE</option>
                <option value="INACTIVE">INACTIVE</option>
              </select>
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="block space-y-1 text-xs">
              <span className="text-slate-300 font-medium">Department (Optional)</span>
              <select
                value={roomDeptId}
                onChange={(e) => setRoomDeptId(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white"
              >
                <option value="">Any / Shared</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.departmentCode}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-slate-300 font-medium">Class (Optional)</span>
              <select
                value={roomClassId}
                onChange={(e) => setRoomClassId(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white"
              >
                <option value="">Any / Shared</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    Sem {c.semester} Sec {c.section}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="block space-y-1 text-xs">
              <span className="text-slate-300 font-medium">Latitude</span>
              <input
                type="number"
                step="any"
                required
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white font-mono"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-slate-300 font-medium">Longitude</span>
              <input
                type="number"
                step="any"
                required
                value={lng}
                onChange={(e) => setLng(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white font-mono"
              />
            </label>
          </div>
          <button
            type="button"
            disabled={locatingGps}
            onClick={() => void handleCaptureGps()}
            className="w-full min-h-[38px] rounded-xl border border-blue-500/40 text-blue-300 hover:bg-blue-500/10 text-xs font-medium inline-flex items-center justify-center gap-1.5"
          >
            {locatingGps ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LocateFixed className="w-3.5 h-3.5" />}
            Use My Current GPS Coordinates
          </button>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="block space-y-1 text-xs">
              <span className="text-slate-300 font-medium">Allowed Radius (m)</span>
              <input
                type="number"
                min={5}
                max={2000}
                required
                value={radius}
                onChange={(e) => setRadius(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white font-mono"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-slate-300 font-medium">Max GPS Accuracy (m)</span>
              <input
                type="number"
                min={5}
                max={500}
                required
                value={maxAcc}
                onChange={(e) => setMaxAcc(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white font-mono"
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={savingRoom}
            className="w-full min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
          >
            {savingRoom ? <Loader2 className="w-4 h-4 animate-spin" /> : <MapPin className="w-4 h-4" />}
            {editingRoomId ? 'Update Geofence' : 'Save Classroom Geofence'}
          </button>
        </form>

        <div className="lg:col-span-7 rounded-2xl bg-[#111C33] border border-slate-800 p-5 space-y-4">
          <h2 className="text-base font-semibold text-white">
            Registered Classrooms ({classrooms.length})
          </h2>
          {classrooms.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No classrooms registered yet.</p>
          ) : (
            <div className="divide-y divide-slate-800 text-xs">
              {classrooms.map((rm) => (
                <div key={rm.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-white">
                      {rm.roomName}{' '}
                      <span className="text-slate-400 font-normal">
                        {rm.buildingName ? `· ${rm.buildingName}` : ''} {rm.floor ? `· ${rm.floor}` : ''}
                      </span>
                    </p>
                    <p className="font-mono text-[11px] text-slate-400 mt-0.5">
                      {rm.latitude.toFixed(6)}, {rm.longitude.toFixed(6)} · Radius ±{rm.allowedRadiusMeters}m · Max Acc ±{rm.maxGpsAccuracyMeters ?? 50}m ·{' '}
                      <span className={rm.status === 'ACTIVE' ? 'text-emerald-400' : 'text-amber-300'}>
                        {rm.status}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <a
                      href={buildOpenStreetMapLink(rm.latitude, rm.longitude)}
                      target="_blank"
                      rel="noreferrer"
                      className="px-2 py-1 rounded-lg border border-slate-700 text-blue-300 hover:bg-slate-800 inline-flex items-center gap-1"
                    >
                      Map
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingRoomId(rm.id);
                        setRoomName(rm.roomName);
                        setBuildingName(rm.buildingName || '');
                        setFloor(rm.floor || '');
                        setRoomDeptId(rm.departmentId || '');
                        setRoomClassId(rm.classId || '');
                        setLat(String(rm.latitude));
                        setLng(String(rm.longitude));
                        setRadius(String(rm.allowedRadiusMeters));
                        setMaxAcc(String(rm.maxGpsAccuracyMeters ?? 50));
                        setRoomStatus(rm.status);
                      }}
                      className="px-2 py-1 rounded-lg border border-slate-700 text-slate-200 hover:bg-slate-800 inline-flex items-center gap-1"
                    >
                      <Edit3 className="w-3 h-3" />
                      Edit
                    </button>
                    {confirmDelete === `rm:${rm.id}` ? (
                      <span className="inline-flex gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            void deleteClassroom(rm.id)
                              .then(() => {
                                setConfirmDelete(null);
                                onMessage(`Deleted classroom ${rm.roomName}.`);
                                return onRefresh();
                              })
                              .catch((err) => onError(formatErr(err, 'Could not delete classroom.')))
                          }
                          className="px-2 py-1 rounded bg-rose-600 text-white font-semibold"
                        >
                          Confirm
                        </button>
                        <button type="button" onClick={() => setConfirmDelete(null)} className="px-1.5 py-1 text-slate-400">
                          No
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(`rm:${rm.id}`)}
                        className="px-2 py-1 rounded-lg border border-rose-500/40 text-rose-300 hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
