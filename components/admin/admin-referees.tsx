'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Plus, UserCheck, UserX, Edit2 } from 'lucide-react';
import { useToast } from '@/components/providers';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Input, Label } from '@/components/ui/input';
import { adminApi } from '@/lib/api';
import type { Profile } from '@/lib/types';

export function AdminRefereesPanel({ referees }: { referees: Profile[] }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    fullName: '',
    username: '',
    email: '',
    password: '',
    phone: '',
    assignedSportSpecialty: '',
  });

  const [editTarget, setEditTarget] = useState<Profile | null>(null);
  const [editForm, setEditForm] = useState({
    fullName: '',
    username: '',
    phone: '',
    assignedSportSpecialty: '',
  });

  const [resetTarget, setResetTarget] = useState<Profile | null>(null);
  const [newPassword, setNewPassword] = useState('');

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['admin'] });

  const createMutation = useMutation({
    mutationFn: () => adminApi.createReferee(createForm),
    onSuccess: () => {
      setCreateOpen(false);
      setCreateForm({
        fullName: '',
        username: '',
        email: '',
        password: '',
        phone: '',
        assignedSportSpecialty: '',
      });
      invalidate();
      toast('Referee account created securely', 'success');
    },
    onError: (err) => toast((err as Error).message, 'error'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Parameters<typeof adminApi.updateReferee>[1] }) =>
      adminApi.updateReferee(id, payload),
    onSuccess: () => {
      setEditTarget(null);
      invalidate();
      toast('Referee account updated', 'success');
    },
    onError: (err) => toast((err as Error).message, 'error'),
  });

  const resetMutation = useMutation({
    mutationFn: () => adminApi.resetRefereePassword(resetTarget!.id, newPassword),
    onSuccess: () => {
      setResetTarget(null);
      setNewPassword('');
      toast('Referee password reset successfully', 'success');
    },
    onError: (err) => toast((err as Error).message, 'error'),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Referee Accounts ({referees.length})
          </h2>
          <p className="text-xs text-slate-500">
            Create referee logins, manage access, edit details, or reset credentials.
          </p>
        </div>

        <Button variant="primary" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          Create Referee Account
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {referees.length === 0 ? (
          <Card className="md:col-span-2">
            <CardContent className="p-8 text-center text-sm text-slate-500">
              No referees registered yet. Create a referee account to assign matches.
            </CardContent>
          </Card>
        ) : (
          referees.map((ref) => (
            <Card key={ref.id}>
              <CardContent className="flex flex-col justify-between gap-4 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-base font-bold text-slate-900 dark:text-white">
                        {ref.full_name}
                      </p>
                      <Badge variant={ref.is_active ? 'completed' : 'cancelled'}>
                        {ref.is_active ? 'ACTIVE' : 'DISABLED'}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      @{ref.username ?? 'no-username'} · {ref.email}
                    </p>
                    {ref.assigned_sport_specialty ? (
                      <p className="mt-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                        Specialty: {ref.assigned_sport_specialty}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditTarget(ref);
                      setEditForm({
                        fullName: ref.full_name,
                        username: ref.username ?? '',
                        phone: ref.phone ?? '',
                        assignedSportSpecialty: ref.assigned_sport_specialty ?? '',
                      });
                    }}
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                    Edit
                  </Button>

                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setResetTarget(ref);
                      setNewPassword('');
                    }}
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Reset Password
                  </Button>

                  <Button
                    size="sm"
                    variant={ref.is_active ? 'ghost' : 'primary'}
                    onClick={() =>
                      updateMutation.mutate({
                        id: ref.id,
                        payload: { isActive: !ref.is_active },
                      })
                    }
                  >
                    {ref.is_active ? (
                      <>
                        <UserX className="h-3.5 w-3.5 text-rose-500" />
                        Disable
                      </>
                    ) : (
                      <>
                        <UserCheck className="h-3.5 w-3.5" />
                        Enable
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Create Referee Dialog */}
      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Referee Account"
        description="Passwords are hashed via Supabase Auth and never stored in plaintext."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <Label>Full Name</Label>
            <Input
              required
              placeholder="e.g. Coach Arjun Verma"
              value={createForm.fullName}
              onChange={(e) => setCreateForm((f) => ({ ...f, fullName: e.target.value }))}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Username</Label>
              <Input
                required
                placeholder="ref_kabaddi"
                value={createForm.username}
                onChange={(e) => setCreateForm((f) => ({ ...f, username: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input
                type="email"
                required
                placeholder="arjun@college.edu"
                value={createForm.email}
                onChange={(e) => setCreateForm((f) => ({ ...f, email: e.target.value }))}
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Initial Password (min 8 chars)</Label>
              <Input
                type="password"
                required
                minLength={8}
                value={createForm.password}
                onChange={(e) => setCreateForm((f) => ({ ...f, password: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Sport Specialty</Label>
              <Input
                placeholder="e.g. Kabaddi & Athletics"
                value={createForm.assignedSportSpecialty}
                onChange={(e) =>
                  setCreateForm((f) => ({ ...f, assignedSportSpecialty: e.target.value }))
                }
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Creating...' : 'Create Account'}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Edit Referee Dialog */}
      <Dialog
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title={`Edit Referee: ${editTarget?.full_name ?? ''}`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateMutation.mutate({
              id: editTarget!.id,
              payload: {
                fullName: editForm.fullName,
                username: editForm.username,
                phone: editForm.phone || null,
                assignedSportSpecialty: editForm.assignedSportSpecialty || null,
              },
            });
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <Label>Full Name</Label>
            <Input
              required
              value={editForm.fullName}
              onChange={(e) => setEditForm((f) => ({ ...f, fullName: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Username</Label>
            <Input
              required
              value={editForm.username}
              onChange={(e) => setEditForm((f) => ({ ...f, username: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Sport Specialty</Label>
            <Input
              value={editForm.assignedSportSpecialty}
              onChange={(e) =>
                setEditForm((f) => ({ ...f, assignedSportSpecialty: e.target.value }))
              }
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setEditTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={updateMutation.isPending}>
              Save Details
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Reset Password Dialog */}
      <Dialog
        open={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title={`Reset Password for ${resetTarget?.full_name ?? ''}`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            resetMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <Label>New Password (min 8 chars)</Label>
            <Input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setResetTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="destructive" disabled={resetMutation.isPending}>
              Reset Password
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
