import React, { createContext, useContext, useEffect, useState } from 'react';
import { UserProfile, UserRole } from '../types/crm';
import { db } from '../lib/database-adapter';

interface AuthContextType {
  currentUser: UserProfile;
  profiles: UserProfile[];
  isAuthenticated: boolean;
  switchUser: (userId: string) => void;
  login: (email: string, password?: string) => { success: boolean; error?: string };
  logout: () => void;
  changePassword: (newPassword: string) => boolean;
  can: (action: PermissionAction) => boolean;
  isMasterAdmin: boolean;
  isManager: boolean;
  isCounselor: boolean;
  isProcessingOfficer: boolean;
  isFinanceOfficer: boolean;
  isAuditor: boolean;
  isViewer: boolean;
}

export type PermissionAction =
  | 'manage_users'
  | 'view_all_clients'
  | 'create_client'
  | 'edit_client'
  | 'delete_client'
  | 'merge_clients'
  | 'manage_applications'
  | 'approve_stage'
  | 'manage_finance'
  | 'view_audit_logs'
  | 'manage_settings'
  | 'export_reports'
  | 'upload_documents'
  | 'review_documents'
  | 'delete_task';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<UserProfile>(() => db.getCurrentUser());
  const [profiles, setProfiles] = useState<UserProfile[]>(() => db.getProfiles());
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const authSession = sessionStorage.getItem('vcp_auth_session');
      return authSession === 'true';
    }
    return false;
  });

  useEffect(() => {
    const unsubscribe = db.subscribe(() => {
      setCurrentUser(db.getCurrentUser());
      setProfiles(db.getProfiles());
    });
    return unsubscribe;
  }, []);

  const switchUser = (userId: string) => {
    if (currentUser.role !== 'master_admin') return;
    db.setCurrentUserId(userId);
    const user = db.getProfileById(userId);
    if (user) {
      setCurrentUser(user);
    }
  };

  const login = (email: string, password?: string): { success: boolean; error?: string } => {
    const all = db.getProfiles();
    const cleanEmail = email.trim().toLowerCase();
    const found = all.find((p) => p.email.toLowerCase() === cleanEmail);

    if (!found) {
      return { success: false, error: 'No account registered with this email address.' };
    }

    if (!found.is_active) {
      return { success: false, error: 'This account has been deactivated by the Master Administrator.' };
    }

    // Strictly verify password whenever set on the account
    if (found.password) {
      if (!password || found.password !== password.trim()) {
        return { success: false, error: 'Invalid password. Please check your credentials.' };
      }
    }

    db.setCurrentUserId(found.id);
    setCurrentUser(found);
    setIsAuthenticated(true);
    sessionStorage.setItem('vcp_auth_session', 'true');

    db.logAudit({
      action: 'USER_LOGIN_SUCCESS',
      resource_type: 'AUTH',
      resource_id: found.id,
      metadata: { email: found.email, role: found.role },
    });

    return { success: true };
  };

  const changePassword = (newPassword: string): boolean => {
    if (currentUser.role === 'viewer') return false;
    if (!newPassword || newPassword.trim().length < 4) return false;
    const updated = db.updateProfile(currentUser.id, { password: newPassword.trim() });
    if (updated) {
      setCurrentUser(updated);
      db.logAudit({
        action: 'PASSWORD_CHANGED',
        resource_type: 'AUTH',
        resource_id: currentUser.id,
        metadata: { role: currentUser.role, email: currentUser.email },
      });
      return true;
    }
    return false;
  };

  const logout = () => {
    setIsAuthenticated(false);
    sessionStorage.removeItem('vcp_auth_session');

    db.logAudit({
      action: 'USER_LOGOUT',
      resource_type: 'AUTH',
      resource_id: currentUser.id,
    });
  };

  const role = currentUser.role;

  const can = (action: PermissionAction): boolean => {
    if (role === 'master_admin') return true;
    if (role === 'viewer') return action === 'export_reports';

    switch (action) {
      case 'manage_users':
      case 'delete_client':
      case 'manage_settings':
      case 'delete_task':
        return false; // Only master_admin

      case 'merge_clients':
        return role === 'manager';

      case 'view_all_clients':
      case 'export_reports':
        return ['manager', 'auditor', 'finance_officer'].includes(role);

      case 'create_client':
      case 'edit_client':
      case 'manage_applications':
        return ['manager', 'counselor', 'processing_officer'].includes(role);

      case 'approve_stage':
        return role === 'manager';

      case 'manage_finance':
        return ['finance_officer', 'manager'].includes(role);

      case 'view_audit_logs':
        return role === 'auditor';

      case 'upload_documents':
        return ['manager', 'counselor', 'processing_officer'].includes(role);

      case 'review_documents':
        return ['manager', 'processing_officer'].includes(role);

      default:
        return false;
    }
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        profiles,
        isAuthenticated,
        switchUser,
        login,
        logout,
        changePassword,
        can,
        isMasterAdmin: role === 'master_admin',
        isManager: role === 'manager',
        isCounselor: role === 'counselor',
        isProcessingOfficer: role === 'processing_officer',
        isFinanceOfficer: role === 'finance_officer',
        isAuditor: role === 'auditor',
        isViewer: role === 'viewer',
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
