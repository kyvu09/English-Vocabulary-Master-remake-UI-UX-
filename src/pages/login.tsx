import { mountPage } from './mountPage';
import { LoginPage } from '@/features/auth/LoginPage';

mountPage(LoginPage, { requireAuth: false });
