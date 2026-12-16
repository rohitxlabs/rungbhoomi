'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Lock, ArrowLeft, Shield, ClipboardCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert } from '@/components/ui/feedback';
import { Input, Label } from '@/components/ui/input';
import { authApi } from '@/lib/api';
import type { UserRole } from '@/lib/types';
import { useState } from 'react';

const loginSchema = z.object({
  identifier: z.string().min(2, 'Enter your username or email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function StaffLoginForm({ expectedRole }: { expectedRole: UserRole }) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: '', password: '' },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const { user } = await authApi.login(values.identifier, values.password);
      if (user.role === 'ADMIN' && expectedRole === 'REFEREE') {
        router.push('/admin');
        return;
      }
      if (user.role !== expectedRole) {
        await authApi.logout();
        setServerError(`This portal is for ${expectedRole} accounts only.`);
        return;
      }
      router.push(expectedRole === 'ADMIN' ? '/admin' : '/referee');
    } catch (err) {
      setServerError((err as Error).message || 'Login failed');
    }
  };

  const isReferee = expectedRole === 'REFEREE';

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12 dark:bg-slate-950">
      <div className="mb-6 w-full max-w-md">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Public Sports Hub
        </Link>
      </div>

      <Card className="w-full max-w-md shadow-xl">
        <CardHeader className="space-y-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white">
            {isReferee ? <ClipboardCheck className="h-5 w-5" /> : <Shield className="h-5 w-5" />}
          </div>
          <div>
            <CardTitle className="text-xl">
              {isReferee ? 'Referee Panel Login' : 'Admin Control Login'}
            </CardTitle>
            <CardDescription className="mt-1">
              {isReferee
                ? 'Sign in with your assigned referee username or email to manage matches.'
                : 'Sign in with your administrator credentials to manage the sports day.'}
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {serverError ? <Alert variant="error">{serverError}</Alert> : null}

            <div className="space-y-1.5">
              <Label htmlFor="identifier">Username or Email</Label>
              <Input
                id="identifier"
                type="text"
                autoComplete="username"
                placeholder={isReferee ? 'e.g. ref_kabaddi or ref@college.edu' : 'admin@college.edu'}
                {...form.register('identifier')}
              />
              {form.formState.errors.identifier ? (
                <p className="text-xs text-rose-600">{form.formState.errors.identifier.message}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                {...form.register('password')}
              />
              {form.formState.errors.password ? (
                <p className="text-xs text-rose-600">{form.formState.errors.password.message}</p>
              ) : null}
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full"
              disabled={form.formState.isSubmitting}
            >
              <Lock className="h-4 w-4" />
              {form.formState.isSubmitting ? 'Signing in...' : 'Sign In'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
