import { ShieldCheck } from 'lucide-react'
import type { IconSvgElement } from '@hugeicons/react'
import {
  DashboardSquare01Icon,
  FileTextIcon,
  FileAddIcon,
  ClipboardCheckIcon,
  HistoryIcon,
  ShoppingCart01Icon,
  Building02Icon,
  PieChartIcon,
  Wallet01Icon,
  UserGroupIcon,
  Key01Icon,
  Settings01Icon,
  Audit01Icon,
} from '@hugeicons/core-free-icons'
import type { RoleName } from '../types'

export interface NavItem { label: string; to: string; icon: IconSvgElement; end?: boolean }

export const ROLE_LABEL: Record<RoleName, string> = {
  REQUESTER: 'Requester',
  APPROVER: 'Approver',
  PROCUREMENT_OFFICER: 'Procurement Officer',
  FINANCE_CONTROLLER: 'Finance Controller',
  ADMIN: 'Administrator',
  SUPPLIER: 'Supplier',
}

/** URL section owned by each role. Used for routing only; the backend is the source of truth. */
export const ROLE_BASE: Record<RoleName, string> = {
  REQUESTER: '/requester',
  APPROVER: '/approver',
  PROCUREMENT_OFFICER: '/procurement',
  FINANCE_CONTROLLER: '/finance',
  ADMIN: '/admin',
  SUPPLIER: '/supplier',
}

export const ROLE_DASHBOARD: Record<RoleName, string> = {
  REQUESTER: '/requester/dashboard',
  APPROVER: '/approver/dashboard',
  PROCUREMENT_OFFICER: '/procurement/dashboard',
  FINANCE_CONTROLLER: '/finance/dashboard',
  ADMIN: '/admin/dashboard',
  SUPPLIER: '/supplier/dashboard',
}

export const NAV: Record<RoleName, NavItem[]> = {
  REQUESTER: [
    { label: 'Dashboard', to: '/requester/dashboard', icon: DashboardSquare01Icon },
    { label: 'My requisitions', to: '/requester/requisitions', icon: FileTextIcon, end: true },
    { label: 'Create requisition', to: '/requester/requisitions/new', icon: FileAddIcon },
  ],
  APPROVER: [
    { label: 'Dashboard', to: '/approver/dashboard', icon: DashboardSquare01Icon },
    { label: 'Approval queue', to: '/approver/queue', icon: ClipboardCheckIcon },
    { label: 'Decision history', to: '/approver/history', icon: HistoryIcon },
  ],
  PROCUREMENT_OFFICER: [
    { label: 'Dashboard', to: '/procurement/dashboard', icon: DashboardSquare01Icon },
    { label: 'Approved requisitions', to: '/procurement/requisitions', icon: ClipboardCheckIcon },
    { label: 'Purchase orders', to: '/procurement/orders', icon: ShoppingCart01Icon },
    { label: 'Suppliers', to: '/procurement/suppliers', icon: Building02Icon },
    { label: 'Spending report', to: '/procurement/spending', icon: PieChartIcon },
  ],
  FINANCE_CONTROLLER: [
    { label: 'Dashboard', to: '/finance/dashboard', icon: DashboardSquare01Icon },
    { label: 'Budget reviews', to: '/finance/reviews', icon: Wallet01Icon },
    { label: 'Decision history', to: '/finance/history', icon: HistoryIcon },
    { label: 'Spending report', to: '/finance/spending', icon: PieChartIcon },
  ],
  ADMIN: [
    { label: 'Dashboard', to: '/admin/dashboard', icon: DashboardSquare01Icon },
    { label: 'Users', to: '/admin/users', icon: UserGroupIcon },
    { label: 'Departments', to: '/admin/departments', icon: Building02Icon },
    { label: 'Roles', to: '/admin/roles', icon: Key01Icon },
    { label: 'Approval policy', to: '/admin/settings', icon: Settings01Icon },
    { label: 'Audit log', to: '/admin/audit', icon: Audit01Icon },
  ],
  SUPPLIER: [
    { label: 'Dashboard', to: '/supplier/dashboard', icon: DashboardSquare01Icon },
    { label: 'Purchase orders', to: '/supplier/orders', icon: ShoppingCart01Icon },
    { label: 'Delivery updates', to: '/supplier/delivery-updates', icon: ClipboardCheckIcon },
    { label: 'Order history', to: '/supplier/history', icon: HistoryIcon },
    { label: 'Company profile', to: '/supplier/profile', icon: Building02Icon },
  ],
}

export interface BranchedNavItem {
  value?: string;
  label: string;
  icon?: IconSvgElement;
  children?: {
    value: string;
    label: string;
    icon?: IconSvgElement;
  }[];
}

export const BRANCHED_NAV: Record<RoleName, BranchedNavItem[]> = {
  REQUESTER: [
    {
      label: 'Overview',
      children: [
        { value: '/requester/dashboard', label: 'Dashboard', icon: DashboardSquare01Icon },
      ],
    },
    {
      label: 'Requisitions',
      children: [
        { value: '/requester/requisitions', label: 'My requisitions', icon: FileTextIcon },
        { value: '/requester/requisitions/new', label: 'Create requisition', icon: FileAddIcon },
      ],
    },
  ],
  APPROVER: [
    {
      label: 'Overview',
      children: [
        { value: '/approver/dashboard', label: 'Dashboard', icon: DashboardSquare01Icon },
      ],
    },
    {
      label: 'Approvals',
      children: [
        { value: '/approver/queue', label: 'Approval queue', icon: ClipboardCheckIcon },
        { value: '/approver/history', label: 'Decision history', icon: HistoryIcon },
      ],
    },
  ],
  PROCUREMENT_OFFICER: [
    {
      label: 'Overview',
      children: [
        { value: '/procurement/dashboard', label: 'Dashboard', icon: DashboardSquare01Icon },
      ],
    },
    {
      label: 'Procurement',
      children: [
        { value: '/procurement/requisitions', label: 'Approved requisitions', icon: ClipboardCheckIcon },
        { value: '/procurement/orders', label: 'Purchase orders', icon: ShoppingCart01Icon },
        { value: '/procurement/suppliers', label: 'Suppliers', icon: Building02Icon },
        { value: '/procurement/spending', label: 'Spending report', icon: PieChartIcon },
      ],
    },
  ],
  FINANCE_CONTROLLER: [
    {
      label: 'Overview',
      children: [
        { value: '/finance/dashboard', label: 'Dashboard', icon: DashboardSquare01Icon },
      ],
    },
    {
      label: 'Finance',
      children: [
        { value: '/finance/reviews', label: 'Budget reviews', icon: Wallet01Icon },
        { value: '/finance/history', label: 'Decision history', icon: HistoryIcon },
        { value: '/finance/spending', label: 'Spending report', icon: PieChartIcon },
      ],
    },
  ],
  ADMIN: [
    {
      label: 'Overview',
      children: [
        { value: '/admin/dashboard', label: 'Dashboard', icon: DashboardSquare01Icon },
      ],
    },
    {
      label: 'Management',
      children: [
        { value: '/admin/users', label: 'Users', icon: UserGroupIcon },
        { value: '/admin/departments', label: 'Departments', icon: Building02Icon },
        { value: '/admin/roles', label: 'Roles', icon: Key01Icon },
        { value: '/admin/settings', label: 'Approval policy', icon: Settings01Icon },
        { value: '/admin/audit', label: 'Audit log', icon: Audit01Icon },
      ],
    },
  ],
  SUPPLIER: [
    {
      label: 'Overview',
      children: [
        { value: '/supplier/dashboard', label: 'Dashboard', icon: DashboardSquare01Icon },
      ],
    },
    {
      label: 'Supplier Portal',
      children: [
        { value: '/supplier/orders', label: 'Purchase orders', icon: ShoppingCart01Icon },
        { value: '/supplier/delivery-updates', label: 'Delivery updates', icon: ClipboardCheckIcon },
        { value: '/supplier/history', label: 'Order history', icon: HistoryIcon },
        { value: '/supplier/profile', label: 'Company profile', icon: Building02Icon },
      ],
    },
  ],
}

export const ROLE_ICON = ShieldCheck

export function roleForPath(pathname: string): RoleName | null {
  const hit = (Object.keys(ROLE_BASE) as RoleName[]).find(
    (r) => pathname === ROLE_BASE[r] || pathname.startsWith(ROLE_BASE[r] + '/'),
  )
  return hit ?? null
}

/** Default dashboard for a user's assigned roles (mirrors the backend's priority policy). */
export function defaultDashboard(roles: RoleName[], backendPath?: string): string {
  if (backendPath) return backendPath
  const order: RoleName[] = ['ADMIN', 'FINANCE_CONTROLLER', 'PROCUREMENT_OFFICER', 'APPROVER', 'REQUESTER', 'SUPPLIER']
  const r = order.find((o) => roles.includes(o))
  return r ? ROLE_DASHBOARD[r] : '/unauthorized'
}
