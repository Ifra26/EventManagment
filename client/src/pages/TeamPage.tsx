import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Plus, UserCog, CheckCircle2, Trash2, Edit3, Shield, ClipboardList } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { Modal } from '../components/Modal';
import type { EventTask, TeamMember } from '../types';

const ROLES = [
  'Main Organizer',
  'Event Manager',
  'Registration Manager',
  'Email Manager',
  'Check-in Staff',
  'Volunteer',
];

export function TeamPage() {
  const { eventId } = useParams();
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [tasks, setTasks] = useState<EventTask[]>([]);
  const [rolePermissions, setRolePermissions] = useState<Record<string, string[]>>({});

  const [memberModal, setMemberModal] = useState(false);
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [memberForm, setMemberForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    role: 'Volunteer',
    responsibilities: '',
  });

  const [taskModal, setTaskModal] = useState(false);
  const [taskForm, setTaskForm] = useState({
    title: '',
    description: '',
    assigned_to: '',
    priority: 'Medium' as EventTask['priority'],
    status: 'Pending' as EventTask['status'],
    due_date: '',
  });
  const [error, setError] = useState('');

  const load = async () => {
    if (!eventId) return;
    const [mRes, tRes] = await Promise.all([
      apiFetch<{ members: TeamMember[]; rolePermissions: Record<string, string[]> }>(`/api/events/${eventId}/team`),
      apiFetch<{ tasks: EventTask[] }>(`/api/events/${eventId}/team/tasks`),
    ]);
    setMembers(mRes.members);
    setRolePermissions(mRes.rolePermissions || {});
    setTasks(tRes.tasks);
  };

  useEffect(() => {
    load();
  }, [eventId]);

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      if (editingMember) {
        await apiFetch(`/api/events/${eventId}/team/${editingMember.id}`, {
          method: 'PUT',
          body: JSON.stringify(memberForm),
        });
      } else {
        await apiFetch(`/api/events/${eventId}/team`, {
          method: 'POST',
          body: JSON.stringify(memberForm),
        });
      }
      setMemberModal(false);
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch(`/api/events/${eventId}/team/tasks`, {
      method: 'POST',
      body: JSON.stringify(taskForm),
    });
    setTaskModal(false);
    setTaskForm({ title: '', description: '', assigned_to: '', priority: 'Medium', status: 'Pending', due_date: '' });
    await load();
  };

  const updateTaskStatus = async (task: EventTask, status: EventTask['status']) => {
    await apiFetch(`/api/events/${eventId}/team/tasks/${task.id}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Team, Volunteers & Task Management</h1>
          <p className="text-sm text-slate-500">Assign role-based permissions, manage staff & volunteers, and track tasks.</p>
        </div>
        <div className="flex gap-2.5">
          <button
            onClick={() => setTaskModal(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ClipboardList className="h-4 w-4 text-indigo-600" /> Assign Task
          </button>
          <button
            onClick={() => {
              setEditingMember(null);
              setMemberForm({ full_name: '', email: '', phone: '', role: 'Volunteer', responsibilities: '' });
              setError('');
              setMemberModal(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" /> Add Team Member
          </button>
        </div>
      </div>

      {/* Team Members */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {members.map((m) => {
          let perms: string[] = [];
          try {
            perms = JSON.parse(m.permissions_json || '[]');
          } catch {
            perms = [];
          }
          if (perms.length === 0) perms = rolePermissions[m.role] || [];
          return (
            <div key={m.id} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 shadow-2xs">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700 font-bold text-sm">
                    {m.full_name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900">{m.full_name}</h3>
                    <p className="text-xs text-slate-500">{m.email}</p>
                  </div>
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() => {
                      setEditingMember(m);
                      setMemberForm({
                        full_name: m.full_name,
                        email: m.email,
                        phone: m.phone || '',
                        role: m.role,
                        responsibilities: m.responsibilities || '',
                      });
                      setError('');
                      setMemberModal(true);
                    }}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    onClick={async () => {
                      try {
                        await apiFetch(`/api/events/${eventId}/team/${m.id}`, { method: 'DELETE' });
                        load();
                      } catch (e: any) {
                        alert(e.message);
                      }
                    }}
                    className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700">
                  <Shield className="h-3 w-3" /> {m.role}
                </span>
                <span className="text-xs text-slate-500">
                  {m.completed_task_count || 0}/{m.task_count || 0} tasks done
                </span>
              </div>

              {m.responsibilities && <p className="text-xs text-slate-600">{m.responsibilities}</p>}

              <div className="flex flex-wrap gap-1 pt-1">
                {perms.slice(0, 4).map((p) => (
                  <span key={p} className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono text-slate-600">
                    {p === '*' ? 'Full Access' : p}
                  </span>
                ))}
                {perms.length > 4 && <span className="text-[10px] text-slate-400">+{perms.length - 4} more</span>}
              </div>
            </div>
          );
        })}
      </div>

      {/* Tasks List */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UserCog className="h-5 w-5 text-indigo-600" />
            <h3 className="font-bold text-slate-900">Event Tasks ({tasks.length})</h3>
          </div>
        </div>
        <div className="divide-y divide-slate-100">
          {tasks.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">No tasks assigned yet.</div>
          ) : (
            tasks.map((t) => (
              <div key={t.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <CheckCircle2
                      className={`h-4 w-4 ${
                        t.status === 'Completed' ? 'text-emerald-600' : 'text-slate-300'
                      }`}
                    />
                    <span className={`font-semibold text-sm ${t.status === 'Completed' ? 'line-through text-slate-400' : 'text-slate-900'}`}>
                      {t.title}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        t.priority === 'High'
                          ? 'bg-rose-100 text-rose-700'
                          : t.priority === 'Medium'
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {t.priority}
                    </span>
                  </div>
                  {t.description && <p className="text-xs text-slate-500 pl-6">{t.description}</p>}
                  <p className="text-[11px] text-slate-400 pl-6">
                    Assigned to: <strong>{t.assignee_name || 'Unassigned'}</strong>
                    {t.due_date ? ` • Due: ${t.due_date}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={t.status}
                    onChange={(e) => updateTaskStatus(t, e.target.value as EventTask['status'])}
                    className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold bg-white"
                  >
                    <option value="Pending">Pending</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                  </select>
                  <button
                    onClick={async () => {
                      await apiFetch(`/api/events/${eventId}/team/tasks/${t.id}`, { method: 'DELETE' });
                      load();
                    }}
                    className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Add/Edit Team Member Modal */}
      <Modal
        open={memberModal}
        onClose={() => setMemberModal(false)}
        title={editingMember ? 'Edit Team Member' : 'Add Team Member'}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveMember} className="space-y-4">
          {error && <div className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
            <input
              required
              value={memberForm.full_name}
              onChange={(e) => setMemberForm({ ...memberForm, full_name: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email *</label>
            <input
              type="email"
              required
              disabled={Boolean(editingMember)}
              value={memberForm.email}
              onChange={(e) => setMemberForm({ ...memberForm, email: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
              <input
                value={memberForm.phone}
                onChange={(e) => setMemberForm({ ...memberForm, phone: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Role *</label>
              <select
                value={memberForm.role}
                onChange={(e) => setMemberForm({ ...memberForm, role: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Responsibilities</label>
            <textarea
              rows={2}
              value={memberForm.responsibilities}
              onChange={(e) => setMemberForm({ ...memberForm, responsibilities: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setMemberModal(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm">
              Cancel
            </button>
            <button type="submit" className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">
              Save Member
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Task Modal */}
      <Modal open={taskModal} onClose={() => setTaskModal(false)} title="Assign Event Task" maxWidth="max-w-md">
        <form onSubmit={handleSaveTask} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Task Title *</label>
            <input
              required
              value={taskForm.title}
              onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={taskForm.description}
              onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Assign To</label>
              <select
                value={taskForm.assigned_to}
                onChange={(e) => setTaskForm({ ...taskForm, assigned_to: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name} ({m.role})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Priority</label>
              <select
                value={taskForm.priority}
                onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value as EventTask['priority'] })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Due Date</label>
            <input
              type="date"
              value={taskForm.due_date}
              onChange={(e) => setTaskForm({ ...taskForm, due_date: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setTaskModal(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm">
              Cancel
            </button>
            <button type="submit" className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">
              Create Task
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
