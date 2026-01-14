
import React, { useState, useMemo, useRef } from 'react';
import { User, UserRole, AttendanceRecord, AttendanceStatus, Course } from '../types';
import { MOCK_COURSES, LUMINA_STUDENT_ROSTER } from '../constants';

interface AttendancePageProps {
  user: User;
}

const INITIAL_STUDENTS = LUMINA_STUDENT_ROSTER.map((name, idx) => ({
  id: `std-${idx}`,
  name: name,
  email: `${name.replace(/\s+/g, '.').toLowerCase()}@lumina.edu`
}));

const AttendancePage: React.FC<AttendancePageProps> = ({ user }) => {
  const isStaff = user.role === UserRole.INSTRUCTOR || user.role === UserRole.ADMIN;
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [selectedCourseId, setSelectedCourseId] = useState(MOCK_COURSES[0].id);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [viewMode, setViewMode] = useState<'MARK' | 'STATS' | 'HISTORY'>('MARK');
  const [students, setStudents] = useState(INITIAL_STUDENTS);
  
  const [records, setRecords] = useState<AttendanceRecord[]>([]);

  const [instructorRegister, setInstructorRegister] = useState<Record<string, AttendanceStatus>>(
    students.reduce((acc, s) => ({ ...acc, [s.id]: AttendanceStatus.PRESENT }), {})
  );

  const [isSaving, setIsSaving] = useState(false);

  // Requirement: "if that faculty click late mark as present"
  const calculateStatsForStudent = (studentId: string) => {
    const userRecords = records.filter(r => r.studentId === studentId);
    const total = userRecords.length;
    if (total === 0) return { total: 0, present: 0, absent: 0, late: 0, percentage: 0 };
    
    const presentCount = userRecords.filter(r => r.status === AttendanceStatus.PRESENT).length;
    const lateCount = userRecords.filter(r => r.status === AttendanceStatus.LATE).length;
    // Per requirement, late counts as present for the score/percentage
    const effectivePresence = presentCount + lateCount; 
    const percentage = Math.round((effectivePresence / total) * 100);
    
    return {
      percentage,
      total,
      present: presentCount,
      absent: userRecords.filter(r => r.status === AttendanceStatus.ABSENT).length,
      late: lateCount
    };
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const rows = text.split('\n').filter(row => row.trim() !== '');
      // Assuming CSV format: Name, Email
      const newStudents = rows.slice(1).map(row => {
        const [name, email] = row.split(',').map(s => s.trim());
        return {
          id: 'up-' + Math.random().toString(36).substr(2, 5),
          name: name || 'Unknown Student',
          email: email || 'no-email@lumina.edu'
        };
      });

      setStudents(prev => [...prev, ...newStudents]);
      const newReg = { ...instructorRegister };
      newStudents.forEach(s => { newReg[s.id] = AttendanceStatus.PRESENT; });
      setInstructorRegister(newReg);
      alert(`Successfully synchronized ${newStudents.length} students from roster.`);
    };
    reader.readAsText(file);
  };

  const exportLateComers = () => {
    const lateRecords = records.filter(r => r.status === AttendanceStatus.LATE);
    if (lateRecords.length === 0) {
      alert("No latecomer records found to export.");
      return;
    }

    const csvRows = [
      ['Student Name', 'Date', 'Course', 'Status'],
      ...lateRecords.map(r => [
        r.studentName,
        r.date,
        MOCK_COURSES.find(c => c.id === r.courseId)?.title || 'Unknown Course',
        r.status
      ])
    ];

    const csvContent = "data:text/csv;charset=utf-8," + csvRows.map(e => e.join(",")).join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `LateComers_Report_${selectedDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const studentStats = useMemo(() => calculateStatsForStudent(user.id), [records, user.id]);

  const handleStatusToggle = (studentId: string, status: AttendanceStatus) => {
    setInstructorRegister(prev => ({ ...prev, [studentId]: status }));
  };

  const saveAttendance = () => {
    setIsSaving(true);
    setTimeout(() => {
      const newRecords: AttendanceRecord[] = Object.entries(instructorRegister).map(([sId, status]) => ({
        id: Math.random().toString(36).substr(2, 9),
        studentId: sId,
        studentName: students.find(s => s.id === sId)?.name || 'Unknown',
        courseId: selectedCourseId,
        date: selectedDate,
        status: status as AttendanceStatus
      }));
      setRecords(prev => [...newRecords, ...prev]);
      setIsSaving(false);
      alert(`Attendance recorded for ${selectedDate}!`);
    }, 1000);
  };

  const recentDates = useMemo(() => {
    const dates = new Set<string>(records.map(r => r.date));
    return Array.from(dates).sort((a: string, b: string) => b.localeCompare(a)).slice(0, 20);
  }, [records]);

  const renderStudentView = () => (
    <div className="space-y-8 animate-fadeIn">
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-1 bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm flex flex-col items-center justify-center text-center">
          <div className="relative w-40 h-40 mb-6">
            <svg className="w-full h-full transform -rotate-90">
              <circle cx="80" cy="80" r="70" stroke="#f3f4f6" strokeWidth="12" fill="transparent" />
              <circle 
                cx="80" cy="80" r="70" 
                stroke="#8b5cf6" strokeWidth="12" fill="transparent" 
                strokeDasharray={439.8}
                strokeDashoffset={439.8 - (439.8 * studentStats.percentage) / 100}
                strokeLinecap="round"
                className="transition-all duration-1000 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-4xl font-black text-gray-900">{studentStats.percentage}%</span>
              <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Attendance</span>
            </div>
          </div>
          <h3 className="text-xl font-bold text-gray-900 mb-2">Academic Standing</h3>
          <div className="px-4 py-1.5 bg-purple-50 text-[#8b5cf6] rounded-full text-xs font-black uppercase tracking-widest">
            {studentStats.percentage >= 75 ? 'Regular' : 'Review Required'}
          </div>
        </div>

        <div className="lg:col-span-3 grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Total Sessions', value: studentStats.total, icon: '📅', color: 'bg-indigo-50 text-indigo-600' },
            { label: 'Present Days', value: studentStats.present + studentStats.late, icon: '✅', color: 'bg-emerald-50 text-emerald-600' },
            { label: 'Absent Count', value: studentStats.absent, icon: '❌', color: 'bg-rose-50 text-rose-600' },
            { label: 'Late Arrival', value: studentStats.late, icon: '⏰', color: 'bg-amber-50 text-amber-600' },
          ].map((stat, i) => (
            <div key={i} className="p-8 rounded-[2rem] bg-white border border-gray-100 shadow-sm flex flex-col items-center justify-center text-center group">
              <div className={`w-12 h-12 rounded-2xl ${stat.color} flex items-center justify-center text-xl mb-4 shadow-sm group-hover:scale-110 transition-transform`}>
                {stat.icon}
              </div>
              <span className="text-3xl font-black text-gray-900 mb-1">{stat.value}</span>
              <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">{stat.label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-[2.5rem] p-10 border border-gray-100 shadow-sm">
        <h3 className="text-2xl font-black text-gray-900 mb-8">Personal Attendance Log (Last 30 Days)</h3>
        {records.filter(r => r.studentId === user.id).length > 0 ? (
          <div className="space-y-4">
            {records.filter(r => r.studentId === user.id).sort((a,b) => b.date.localeCompare(a.date)).map((record) => (
              <div key={record.id} className="flex items-center justify-between p-6 rounded-2xl bg-gray-50 hover:bg-white border border-transparent hover:border-gray-200 transition-all">
                <div className="flex items-center gap-6">
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-white font-bold shadow-sm ${
                    record.status === AttendanceStatus.PRESENT ? 'bg-emerald-500' :
                    record.status === AttendanceStatus.ABSENT ? 'bg-rose-500' : 'bg-amber-500'
                  }`}>
                    {record.status[0]}
                  </div>
                  <div>
                    <h4 className="font-bold text-gray-800">{MOCK_COURSES.find(c => c.id === record.courseId)?.title}</h4>
                    <p className="text-xs text-gray-400 font-bold uppercase tracking-widest">{record.date}</p>
                  </div>
                </div>
                <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest ${
                    record.status === AttendanceStatus.PRESENT ? 'bg-emerald-50 text-emerald-600' :
                    record.status === AttendanceStatus.ABSENT ? 'bg-rose-50 text-rose-600' : 'bg-amber-50 text-amber-600'
                  }`}>
                  {record.status === AttendanceStatus.LATE ? 'LATE (PRESENT)' : record.status}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-gray-400 text-center py-12">No attendance records found yet.</p>
        )}
      </div>
    </div>
  );

  const renderStaffView = () => (
    <div className="space-y-8 animate-fadeIn">
      <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
        <div className="bg-white p-1.5 rounded-2xl shadow-sm border border-gray-100 flex gap-1">
          <button onClick={() => setViewMode('MARK')} className={`px-8 py-3 rounded-xl font-bold text-sm transition-all ${viewMode === 'MARK' ? 'bg-[#8b5cf6] text-white shadow-lg' : 'text-gray-400'}`}>Daily Register</button>
          <button onClick={() => setViewMode('HISTORY')} className={`px-8 py-3 rounded-xl font-bold text-sm transition-all ${viewMode === 'HISTORY' ? 'bg-[#8b5cf6] text-white shadow-lg' : 'text-gray-400'}`}>Class History</button>
          <button onClick={() => setViewMode('STATS')} className={`px-8 py-3 rounded-xl font-bold text-sm transition-all ${viewMode === 'STATS' ? 'bg-[#8b5cf6] text-white shadow-lg' : 'text-gray-400'}`}>Analytics</button>
        </div>

        <div className="flex gap-3">
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileUpload} 
            accept=".csv" 
            className="hidden" 
          />
          <button 
            onClick={() => fileInputRef.current?.click()}
            className="bg-white text-gray-700 px-6 py-3 rounded-xl font-black text-xs uppercase tracking-widest border border-gray-200 shadow-sm hover:bg-gray-50 transition-all flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
            Sync Roster
          </button>
          <button 
            onClick={exportLateComers}
            className="bg-amber-50 text-amber-600 px-6 py-3 rounded-xl font-black text-xs uppercase tracking-widest border border-amber-100 shadow-sm hover:bg-amber-100 transition-all flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
            Export Latecomers
          </button>
        </div>
      </div>

      {viewMode === 'MARK' && (
        <div className="bg-white rounded-[2.5rem] p-10 border border-gray-100 shadow-sm">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-12">
            <div>
              <h3 className="text-3xl font-black text-gray-900">Mark Attendance</h3>
              <p className="text-gray-500 font-medium">Capturing presence for {students.length} students.</p>
            </div>
            <div className="flex gap-4">
              <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} className="bg-gray-50 border-none rounded-xl px-6 py-3 font-bold" />
              <select value={selectedCourseId} onChange={(e) => setSelectedCourseId(e.target.value)} className="bg-gray-50 border-none rounded-xl px-6 py-3 font-bold">
                {MOCK_COURSES.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
              </select>
            </div>
          </div>
          <div className="overflow-hidden border border-gray-50 rounded-3xl mb-10 max-h-[600px] overflow-y-auto">
            <table className="w-full text-left">
              <thead className="bg-gray-50 text-[10px] font-black text-gray-400 uppercase tracking-widest sticky top-0 z-20">
                <tr><th className="px-8 py-4">Student</th><th className="px-8 py-4 text-center">Status Action</th></tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {students.map((student) => (
                  <tr key={student.id} className="hover:bg-purple-50/30">
                    <td className="px-8 py-6 flex items-center gap-4">
                      <div className="w-10 h-10 rounded-xl bg-purple-100 flex items-center justify-center text-[#8b5cf6] font-bold text-sm">{student.name.split(' ').map(n => n[0]).join('')}</div>
                      <div>
                        <p className="font-bold text-gray-800">{student.name}</p>
                        <p className="text-[10px] text-gray-400 font-medium uppercase tracking-widest">{student.email}</p>
                      </div>
                    </td>
                    <td className="px-8 py-6 flex justify-center gap-2">
                      {[AttendanceStatus.PRESENT, AttendanceStatus.ABSENT, AttendanceStatus.LATE].map(status => (
                        <button 
                          key={status} 
                          onClick={() => handleStatusToggle(student.id, status)} 
                          className={`px-5 py-2.5 rounded-xl text-[10px] font-black uppercase transition-all flex items-center gap-2 ${
                            instructorRegister[student.id] === status 
                              ? (status === AttendanceStatus.LATE ? 'bg-amber-500 text-white shadow-amber-200' : 'bg-[#8b5cf6] text-white shadow-purple-200')
                              : 'bg-gray-100 text-gray-400'
                          } shadow-lg`}
                        >
                          {status === AttendanceStatus.LATE ? 'LATE (PRESENT)' : status}
                        </button>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button onClick={saveAttendance} disabled={isSaving} className="w-full bg-[#8b5cf6] text-white py-5 rounded-[2rem] font-black text-xl hover:bg-[#7c3aed] transition-all shadow-xl shadow-purple-100">
            {isSaving ? 'Processing Records...' : 'Finalize Session Attendance'}
          </button>
        </div>
      )}

      {viewMode === 'HISTORY' && (
        <div className="bg-white rounded-[2.5rem] p-10 border border-gray-100 shadow-sm">
          <div className="flex justify-between items-center mb-8">
            <h3 className="text-2xl font-black text-gray-900">Global Class History</h3>
            <div className="flex gap-2">
               <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-emerald-500"></div><span className="text-[10px] font-black uppercase text-gray-400">Present</span></div>
               <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-rose-500"></div><span className="text-[10px] font-black uppercase text-gray-400">Absent</span></div>
               <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-amber-500"></div><span className="text-[10px] font-black uppercase text-gray-400">Late (Present)</span></div>
            </div>
          </div>
          {recentDates.length > 0 ? (
            <div className="overflow-x-auto custom-scrollbar">
              <table className="w-full text-left min-w-[1200px] border-collapse">
                <thead className="bg-gray-50 text-[10px] font-black text-gray-400 uppercase tracking-widest sticky top-0">
                  <tr>
                    <th className="px-8 py-4 bg-gray-50 border-r border-gray-100 sticky left-0 z-10">Student Profile</th>
                    {recentDates.map(date => <th key={date} className="px-4 py-4 text-center border-r border-gray-100">{date.split('-').slice(1).reverse().join('/')}</th>)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {students.map(student => (
                    <tr key={student.id} className="hover:bg-gray-50 group">
                      <td className="px-8 py-6 font-bold text-gray-800 bg-white group-hover:bg-gray-50 border-r border-gray-100 sticky left-0 z-10">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center text-[10px] font-black">
                            {student.name.split(' ').map(n => n[0]).join('')}
                          </div>
                          {student.name}
                        </div>
                      </td>
                      {recentDates.map(date => {
                        const record = records.find(r => r.studentId === student.id && r.date === date);
                        return (
                          <td key={date} className="px-4 py-6 text-center border-r border-gray-100 last:border-r-0">
                            <div className={`w-4 h-4 rounded-full mx-auto transition-transform hover:scale-125 cursor-help ${
                              !record ? 'bg-gray-100 ring-1 ring-gray-200 ring-inset' :
                              record.status === AttendanceStatus.PRESENT ? 'bg-emerald-500 shadow-sm shadow-emerald-100' :
                              record.status === AttendanceStatus.ABSENT ? 'bg-rose-500 shadow-sm shadow-rose-100' : 'bg-amber-500 shadow-sm shadow-amber-100'
                            }`} title={record ? `${record.status} on ${date}` : 'No Record'}></div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-gray-400 text-center py-20">No history records to display yet. Mark attendance to see the grid.</p>
          )}
          <p className="mt-8 text-xs text-gray-400 font-medium italic">Requirement: Students marked Late are counted as Present in historical metrics.</p>
        </div>
      )}

      {viewMode === 'STATS' && (
        <div className="bg-white rounded-[2.5rem] p-10 border border-gray-100 shadow-sm">
          <h3 className="text-2xl font-black text-gray-900 mb-8">Cohort Performance Metrics</h3>
          <div className="grid grid-cols-1 gap-4 max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
            {students.map(student => {
              const stats = calculateStatsForStudent(student.id);
              return (
                <div key={student.id} className="flex items-center justify-between p-6 bg-gray-50 rounded-3xl hover:bg-white border border-transparent hover:border-gray-200 transition-all">
                  <div className="flex items-center gap-6">
                    <div className="w-12 h-12 rounded-2xl bg-white border border-gray-100 flex items-center justify-center font-black text-[#8b5cf6]">
                      {stats.percentage}%
                    </div>
                    <div>
                      <p className="font-black text-gray-900">{student.name}</p>
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{stats.total} Sessions Logged</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-10">
                    <div className="flex gap-6 text-[10px] font-black uppercase tracking-widest">
                       <div className="flex flex-col items-center"><span className="text-emerald-600 mb-1">{stats.present + stats.late}</span><span className="text-gray-400">Total Pres</span></div>
                       <div className="flex flex-col items-center"><span className="text-rose-600 mb-1">{stats.absent}</span><span className="text-gray-400">Abs</span></div>
                       <div className="flex flex-col items-center"><span className="text-amber-600 mb-1">{stats.late}</span><span className="text-gray-400">Late Only</span></div>
                    </div>
                    <div className="w-40 h-2.5 bg-gray-200 rounded-full overflow-hidden shadow-inner">
                       <div className="h-full bg-gradient-to-r from-[#8b5cf6] to-[#a78bfa] rounded-full transition-all duration-1000" style={{ width: `${stats.percentage}%` }}></div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto py-8 px-4 pb-24">
      <div className="mb-12">
        <h2 className="text-4xl font-black text-gray-900">Attendance Intelligence</h2>
        <p className="text-gray-500 font-medium tracking-tight">Sync roster from Google Sheets (CSV) and export latecomers for administrative review.</p>
      </div>
      {user.role === UserRole.STUDENT ? renderStudentView() : renderStaffView()}
      <style>{`
        .custom-scrollbar::-webkit-scrollbar { height: 8px; width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: #f9fafb; border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #e5e7eb; border-radius: 10px; border: 2px solid #f9fafb; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #d1d5db; }
      `}</style>
    </div>
  );
};

export default AttendancePage;
