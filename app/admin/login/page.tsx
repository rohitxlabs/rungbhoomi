import { StaffLoginForm } from '@/components/shared/staff-login-form';

export default function AdminLoginPage() {
  return <StaffLoginForm expectedRole="ADMIN" />;
}
