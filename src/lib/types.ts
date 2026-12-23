export interface StaffProfile {
  user_id: string;
  role: 'owner' | 'staff';
  password_change_required: boolean;
  active: boolean;
}

export interface StaffSession {
  profile: StaffProfile;
  branchIds: string[];
  isOwner: boolean;
}
