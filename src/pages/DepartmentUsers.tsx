import React, { useState, useEffect, useCallback } from 'react';
import { usersService, User } from '@/services';
import { useAuth } from '@/context/AuthContext';
import MainLayout from '@/components/layout/MainLayout';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, UsersRound, AlertCircle } from 'lucide-react';

const ROLE_BADGE: Record<string, string> = {
  super_admin: 'bg-purple-600 text-white dark:bg-purple-500',
  admin:  'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900',
  editor: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 border border-blue-200 dark:border-blue-700',
  viewer: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 dark:border-slate-700',
};

// A department-scoped admin's user list — narrower than the full
// UserManagement page super_admin gets. An "admin" caller can only change
// a teammate's role to editor or viewer (enforced server-side too, in
// AuthService.UpdateUserRoleScoped); this page never offers admin/super_admin
// as options so there's nothing to reject in the common case.
const DepartmentUsers: React.FC = () => {
  const { currentUser } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const list = await usersService.listMyDepartment();
      setUsers(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load team');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleRoleChange = async (userId: string, role: 'editor' | 'viewer') => {
    setSavingId(userId);
    setError('');
    try {
      const updated = await usersService.updateRole(userId, role);
      setUsers(prev => prev.map(u => u.id === userId ? updated : u));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to update role');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <MainLayout>
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-indigo-500/10 flex items-center justify-center shrink-0">
            <UsersRound className="h-5 w-5 text-indigo-500" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">My Team</h1>
            <p className="text-sm text-muted-foreground">
              {currentUser?.role === 'super_admin'
                ? 'Everyone in the workspace'
                : currentUser?.department
                  ? `Editors and viewers in ${currentUser.department}`
                  : 'Your department'}
            </p>
          </div>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {isLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead className="w-40">Change Role</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                      No teammates found
                    </TableCell>
                  </TableRow>
                ) : users.map(user => {
                  const isSelf = user.id === currentUser?.id;
                  const canRetarget = user.role === 'editor' || user.role === 'viewer';
                  return (
                    <TableRow key={user.id}>
                      <TableCell className="font-medium">{user.name}</TableCell>
                      <TableCell className="text-muted-foreground">{user.email}</TableCell>
                      <TableCell className="text-muted-foreground">{user.department ?? '—'}</TableCell>
                      <TableCell>
                        <Badge className={ROLE_BADGE[user.role] ?? ROLE_BADGE.viewer}>
                          {user.role === 'super_admin' ? 'Super Admin' : user.role === 'admin' ? 'Admin' : user.role === 'editor' ? 'Editor' : 'Viewer'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {isSelf || !canRetarget ? (
                          <span className="text-xs text-muted-foreground">—</span>
                        ) : (
                          <Select
                            value={user.role}
                            disabled={savingId === user.id}
                            onValueChange={v => handleRoleChange(user.id, v as 'editor' | 'viewer')}
                          >
                            <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="editor">Editor</SelectItem>
                              <SelectItem value="viewer">Viewer</SelectItem>
                            </SelectContent>
                          </Select>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>
    </MainLayout>
  );
};

export default DepartmentUsers;
